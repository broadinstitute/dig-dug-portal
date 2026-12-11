/**
 * Variant Sifter Literature evidence — PubMed + LLM synthesis (VS-only).
 *
 * Query shape (locked):
 *   phenotype AND (genes OR variants) AND (tissue1 OR tissue2 OR …)
 * Empty tissues omit the tissue clause so searches still run.
 *
 * Tissue source (locked): union of Si/QTL digest tissues ∪ GE selected/relevant.
 *
 * Phase 1: resolve genes → PubMed papers.
 * Phase 2: Bedrock LLM extracts grounded claims / excerpts / gaps.
 */

import { createLLMClient } from "@/utils/llmClient";
import { parseLlmJsonResponse } from "@/utils/llmUsageUtils";
import {
    GP2_LITERATURE_KG_RELATIONS,
    buildGp2LiteratureKgUserPrompt,
    parseGp2LiteratureKnowledgeGraph,
} from "../gp2Browser/gp2BrowserLiteratureEvidence.js";

/** Minimal phenotype → PubMed synonym map (expand later if needed). */
const VKS_PHENOTYPE_PUBMED_SYNONYMS = {};

/** First PubMed page size for a new LE run. */
export const VKS_LITERATURE_INITIAL_LIMIT = 30;
/** Cap genes OR’d into the PubMed term (locus gene tracks can be large). */
export const VKS_LITERATURE_MAX_GENES = 10;
export const VKS_LITERATURE_LLM_PROVIDER = "bedrock";
export const VKS_LITERATURE_ABSTRACT_MAX_CHARS = 2000;

/**
 * Always call NCBI directly. Dig-dug-server / static preview do not proxy
 * `/ncbi-eutils` (webpack-devServer only), so a relative path 404s there.
 * NCBI E-utilities are CORS-enabled for browser esearch/esummary/efetch.
 */
const PUBMED_BASE_URL = "https://eutils.ncbi.nlm.nih.gov/entrez/eutils";

const NCBI_MIN_INTERVAL_MS = 350;
const NCBI_MAX_RETRIES = 4;
let ncbiQueueTail = Promise.resolve();
let ncbiNextAvailableAt = 0;

function sleep(ms) {
    return new Promise((resolve) => {
        setTimeout(resolve, ms);
    });
}

async function fetchNcbi(url, { accept = "json" } = {}) {
    const run = async () => {
        let lastError = null;
        for (let attempt = 0; attempt <= NCBI_MAX_RETRIES; attempt++) {
            const waitMs = Math.max(0, ncbiNextAvailableAt - Date.now());
            if (waitMs) {
                // eslint-disable-next-line no-await-in-loop
                await sleep(waitMs);
            }
            ncbiNextAvailableAt = Date.now() + NCBI_MIN_INTERVAL_MS;

            let resp;
            try {
                // eslint-disable-next-line no-await-in-loop
                resp = await fetch(url);
            } catch (error) {
                lastError =
                    error instanceof Error
                        ? error
                        : new Error(String(error || "PubMed network error"));
                if (attempt === NCBI_MAX_RETRIES) {
                    throw lastError;
                }
                const backoff = Math.min(8000, 500 * 2 ** attempt);
                ncbiNextAvailableAt = Date.now() + backoff;
                // eslint-disable-next-line no-await-in-loop
                await sleep(backoff);
                continue;
            }

            if (resp.status === 429 || resp.status === 503) {
                lastError = new Error(
                    `PubMed rate limit (HTTP ${resp.status}). Please wait a moment and try again.`
                );
                if (attempt === NCBI_MAX_RETRIES) {
                    throw lastError;
                }
                const retryAfterRaw = Number(resp.headers.get("Retry-After"));
                const backoff =
                    Number.isFinite(retryAfterRaw) && retryAfterRaw > 0
                        ? Math.min(15000, retryAfterRaw * 1000)
                        : Math.min(8000, 700 * 2 ** attempt);
                ncbiNextAvailableAt = Date.now() + backoff;
                // eslint-disable-next-line no-await-in-loop
                await sleep(backoff);
                continue;
            }

            if (!resp.ok) {
                throw new Error(`PubMed request returned HTTP ${resp.status}.`);
            }
            // eslint-disable-next-line no-await-in-loop
            return accept === "text" ? resp.text() : resp.json();
        }
        throw lastError || new Error("PubMed request failed.");
    };

    const next = ncbiQueueTail.then(run, run);
    ncbiQueueTail = next.then(
        () => undefined,
        () => undefined
    );
    return next;
}

/** Local copy of GE selected-tissue resolve (avoids heavy GE module import). */
function resolveSelectedTissuesByAnnotation({
    selectedTissuesByAnnotation = null,
    selectedTissues = null,
    activeAnnotation = null,
} = {}) {
    const normalized = {};
    Object.entries(selectedTissuesByAnnotation || {}).forEach(
        ([annotation, list]) => {
            if (!annotation || !Array.isArray(list) || !list.length) {
                return;
            }
            const tissues = [...new Set(list.filter(Boolean))];
            if (tissues.length) {
                normalized[annotation] = tissues;
            }
        }
    );
    if (Object.keys(normalized).length) {
        return normalized;
    }
    if (
        activeAnnotation &&
        Array.isArray(selectedTissues) &&
        selectedTissues.length
    ) {
        return {
            [activeAnnotation]: [...new Set(selectedTissues.filter(Boolean))],
        };
    }
    return {};
}

function isGeAnnotationTissueForceDisabled(
    annotation,
    tissue,
    disabledAnnotationTissues = {}
) {
    if (!annotation || !tissue) {
        return false;
    }
    const tissues = disabledAnnotationTissues?.[annotation];
    return Array.isArray(tissues) && tissues.includes(tissue);
}

function pubmedTermPart(text) {
    const value = String(text || "").trim();
    if (!value) {
        return null;
    }
    return /\s/.test(value)
        ? `"${value}"[Title/Abstract]`
        : `${value}[Title/Abstract]`;
}

export function phenotypePubmedSynonyms(phenotype) {
    const name = String(phenotype || "").trim();
    if (!name) {
        return [];
    }
    return VKS_PHENOTYPE_PUBMED_SYNONYMS[name] || [name];
}

/** Normalize a tissue/biosample label for PubMed (`_` → space, trim). */
export function normalizePubmedTissueLabel(tissue) {
    return String(tissue || "")
        .trim()
        .replace(/_/g, " ")
        .replace(/\s+/g, " ")
        .trim();
}

/**
 * Dedupe + sort tissue labels for stable query strings / UI meta.
 * @returns {string[]}
 */
export function normalizePubmedTissueList(tissues = []) {
    const seen = new Set();
    const out = [];
    (tissues || []).forEach((raw) => {
        const label = normalizePubmedTissueLabel(raw);
        if (!label) {
            return;
        }
        const key = label.toLowerCase();
        if (seen.has(key)) {
            return;
        }
        seen.add(key);
        out.push(label);
    });
    return out.sort((a, b) => a.localeCompare(b));
}

/**
 * PubMed Title/Abstract query:
 *   (phenotype…) AND (genes|variants…) [AND (tissues…)]
 * Omits the tissue clause when `tissues` is empty.
 * @returns {string|null}
 */
export function buildVksPubmedQueryTerm({
    phenotype,
    genes = [],
    variants = [],
    tissues = [],
} = {}) {
    const phenotypeParts = phenotypePubmedSynonyms(phenotype)
        .map(pubmedTermPart)
        .filter(Boolean);
    const geneParts = Array.from(new Set(genes || []))
        .map(pubmedTermPart)
        .filter(Boolean);
    const variantParts = Array.from(new Set(variants || []))
        .map((value) => String(value || "").trim())
        .filter(Boolean)
        .map(pubmedTermPart)
        .filter(Boolean);
    const entityParts = [...geneParts, ...variantParts];
    if (!phenotypeParts.length || !entityParts.length) {
        return null;
    }

    const clauses = [
        `(${phenotypeParts.join(" OR ")})`,
        `(${entityParts.join(" OR ")})`,
    ];

    const tissueParts = normalizePubmedTissueList(tissues)
        .map(pubmedTermPart)
        .filter(Boolean);
    if (tissueParts.length) {
        clauses.push(`(${tissueParts.join(" OR ")})`);
    }

    return clauses.join(" AND ");
}

/**
 * Tissues from Si / QTL digest (`qtlByGene`), optionally limited to PubMed genes.
 * @returns {string[]}
 */
export function collectSiDigestPubmedTissues(digest, { genes = null } = {}) {
    const geneFilter =
        Array.isArray(genes) && genes.length
            ? new Set(genes.map((g) => String(g || "").trim()).filter(Boolean))
            : null;
    const tissues = [];
    const pushTissue = (tissue, gene = null) => {
        if (!tissue) {
            return;
        }
        const geneName = String(gene || "").trim();
        if (geneFilter && geneName && !geneFilter.has(geneName)) {
            return;
        }
        tissues.push(tissue);
    };
    (digest?.qtlByGene || []).forEach((entry) => {
        pushTissue(entry?.tissue, entry?.gene);
    });
    // Si digest GE block (phenotype-level top enrichments).
    (digest?.topEnrichments || []).forEach((entry) => {
        pushTissue(entry?.tissue, null);
    });
    (digest?.geRelevance?.relevantTissues || []).forEach((tissue) => {
        pushTissue(tissue, null);
    });
    return normalizePubmedTissueList(tissues);
}

/**
 * GE selected tissues ∪ phenotype-relevant tissues, minus force-disabled
 * annotation/tissue pairs where applicable.
 * @returns {string[]}
 */
export function collectGePubmedTissues(globalEnrichmentState = {}) {
    const geState = globalEnrichmentState || {};
    const tissues = new Set();
    const llmRelevance = geState.llmRelevance || null;
    const disabledAnnotationTissues = geState.disabledAnnotationTissues || {};

    (llmRelevance?.relevantTissues || []).forEach((tissue) => {
        if (tissue) {
            tissues.add(tissue);
        }
    });
    Object.values(llmRelevance?.relevantTissuesByAnnotation || {}).forEach(
        (list) => {
            (list || []).forEach((tissue) => {
                if (tissue) {
                    tissues.add(tissue);
                }
            });
        }
    );

    const selectedByAnnotation = resolveSelectedTissuesByAnnotation({
        selectedTissuesByAnnotation: geState.selectedTissuesByAnnotation,
        selectedTissues: geState.selectedTissues,
        activeAnnotation: geState.activeAnnotation,
    });
    Object.entries(selectedByAnnotation).forEach(([annotation, list]) => {
        (list || []).forEach((tissue) => {
            if (!tissue) {
                return;
            }
            if (
                isGeAnnotationTissueForceDisabled(
                    annotation,
                    tissue,
                    disabledAnnotationTissues
                )
            ) {
                return;
            }
            tissues.add(tissue);
        });
    });

    return normalizePubmedTissueList([...tissues]);
}

/**
 * Union of Si/QTL digest tissues and GE selected/relevant tissues.
 * @returns {string[]}
 */
export function collectVksPubmedTissues({
    siDigest = null,
    globalEnrichmentState = null,
    genes = null,
} = {}) {
    return normalizePubmedTissueList([
        ...collectSiDigestPubmedTissues(siDigest, { genes }),
        ...collectGePubmedTissues(globalEnrichmentState),
    ]);
}

function pickLeadAssociationRow(rows = []) {
    if (!Array.isArray(rows) || !rows.length) {
        return null;
    }
    let lead = rows[0];
    rows.forEach((row) => {
        const pValue = row?.["P-Value"];
        const leadP = lead?.["P-Value"];
        if (typeof pValue === "number" && (leadP == null || pValue < leadP)) {
            lead = row;
        }
    });
    return lead;
}

function associationRowPosition(row) {
    if (typeof row?.Position === "number" && Number.isFinite(row.Position)) {
        return row.Position;
    }
    const id = String(row?.["Variant ID"] || row?.varId || "");
    const match = id.match(/^(?:\d+|X|Y|MT):(\d+)/i);
    return match ? Number(match[1]) : null;
}

function geneTypeOf(gene) {
    return gene?.gene_type || gene?.type || null;
}

function geneNameOf(gene) {
    return String(gene?.gene_name || gene?.geneName || gene?.symbol || "").trim();
}

/** Lead association row → PubMed display terms (rsID preferred). */
export function leadVariantSearchTerms(associationRows = []) {
    const lead = pickLeadAssociationRow(associationRows);
    if (!lead) {
        return [];
    }
    const rs = String(lead.rsID || lead.dbSNP || "").trim();
    const varId = String(lead["Variant ID"] || lead.varId || "").trim();
    if (rs) {
        return [rs];
    }
    if (varId) {
        return [varId];
    }
    return [];
}

/**
 * Prefer protein-coding genes overlapping the lead, then nearest by midpoint.
 * Falls back to Si digest genes when present. Caps at {@link VKS_LITERATURE_MAX_GENES}.
 */
export function resolveVksLiteratureGenePlan({
    genes = [],
    associationRows = [],
    siDigest = null,
} = {}) {
    const geneReasons = new Map();
    const addReason = (name, reason) => {
        if (!name) {
            return;
        }
        if (!geneReasons.has(name)) {
            geneReasons.set(name, new Set());
        }
        if (reason) {
            geneReasons.get(name).add(reason);
        }
    };

    (siDigest?.qtlByGene || []).forEach((entry) => {
        const name = String(entry?.gene || "").trim();
        if (!name) {
            return;
        }
        const tissue = normalizePubmedTissueLabel(entry.tissue) || "tissue";
        addReason(name, `Si/QTL digest (${tissue})`);
    });

    const digestLead = siDigest?.leadVariant || null;
    (digestLead?.consequenceGenes || []).forEach((name) => {
        addReason(String(name || "").trim(), "Si digest: exon overlap with lead");
    });
    (digestLead?.nearestGenes || []).forEach((name) => {
        addReason(String(name || "").trim(), "Si digest: nearest gene to lead");
    });
    (siDigest?.highLdCluster?.missenseVariants || []).forEach((variant) => {
        (variant?.consequenceGenes || []).forEach((name) => {
            addReason(
                String(name || "").trim(),
                "Si digest: missense in high-LD cluster"
            );
        });
    });

    const lead = pickLeadAssociationRow(associationRows);
    const leadPos = associationRowPosition(lead);
    const coding = (Array.isArray(genes) ? genes : [])
        .filter((gene) => {
            const type = geneTypeOf(gene);
            return !type || type === "protein_coding";
        })
        .map((gene) => {
            const name = geneNameOf(gene);
            const start = Number(gene?.start);
            const end = Number(gene?.end);
            const mid =
                Number.isFinite(start) && Number.isFinite(end)
                    ? (start + end) / 2
                    : null;
            const overlaps =
                leadPos != null &&
                Number.isFinite(start) &&
                Number.isFinite(end) &&
                start <= leadPos &&
                end >= leadPos;
            const distance =
                leadPos != null && mid != null
                    ? Math.abs(mid - leadPos)
                    : Number.POSITIVE_INFINITY;
            return { name, overlaps, distance };
        })
        .filter((entry) => entry.name);

    coding
        .filter((entry) => entry.overlaps)
        .forEach((entry) => addReason(entry.name, "Overlaps lead association variant"));

    coding
        .filter((entry) => !entry.overlaps)
        .sort((a, b) => a.distance - b.distance)
        .forEach((entry) => {
            if (geneReasons.size >= VKS_LITERATURE_MAX_GENES) {
                return;
            }
            addReason(
                entry.name,
                Number.isFinite(entry.distance)
                    ? "Nearest protein-coding gene to lead"
                    : "Protein-coding gene in locus"
            );
        });

    // If still empty (no coding track), take any gene names present.
    if (!geneReasons.size) {
        coding.slice(0, VKS_LITERATURE_MAX_GENES).forEach((entry) => {
            addReason(entry.name, "Locus gene track");
        });
    }

    let geneNames = Array.from(geneReasons.keys());
    if (geneNames.length > VKS_LITERATURE_MAX_GENES) {
        const overlapFirst = coding
            .filter((entry) => entry.overlaps && geneReasons.has(entry.name))
            .map((entry) => entry.name);
        const rest = geneNames.filter((name) => !overlapFirst.includes(name));
        geneNames = [...overlapFirst, ...rest].slice(0, VKS_LITERATURE_MAX_GENES);
    }

    const variantsSearched = leadVariantSearchTerms(associationRows);
    return {
        genes: geneNames,
        variants: variantsSearched,
        geneReasons: geneNames.map((gene) => ({
            gene,
            reasons: Array.from(geneReasons.get(gene) || []),
        })),
    };
}

export function emptyLiteratureEvidenceState() {
    return {
        loaded: false,
        loading: false,
        synthesizing: false,
        aiSupport: true,
        phenotype: null,
        query: null,
        genesSearched: [],
        variantsSearched: [],
        tissuesSearched: [],
        highlightTerms: [],
        pubmedHits: { total: null, byEntity: [] },
        geneReasons: [],
        digestFindings: [],
        usedLocusDigest: false,
        papers: [],
        totalCount: null,
        claims: [],
        excerpts: [],
        gaps: [],
        kg: null,
        kgLoading: false,
        kgError: null,
        progressLabel: null,
        error: null,
        synthesisError: null,
    };
}

/** Terms for abstract highlighting in the LE panel. */
export function buildVksLiteratureHighlightTerms({
    phenotype = null,
    genes = [],
    variants = [],
    tissues = [],
} = {}) {
    const terms = [];
    const seen = new Set();
    const push = (value) => {
        const term = String(value || "").trim();
        if (!term) {
            return;
        }
        const key = term.toLowerCase();
        if (seen.has(key)) {
            return;
        }
        seen.add(key);
        terms.push(term);
    };
    push(phenotype);
    (genes || []).forEach(push);
    (variants || []).forEach(push);
    (tissues || []).forEach(push);
    return terms;
}

/** Minimal pubmedHits shape for the shared LE panel header. */
export function buildVksPubmedHitsSummary({
    totalCount = null,
    genes = [],
    variants = [],
} = {}) {
    const byEntity = [
        ...(genes || []).filter(Boolean).map((term) => ({
            term: String(term),
            kind: "gene",
            count: null,
        })),
        ...(variants || []).filter(Boolean).map((term) => ({
            term: String(term),
            kind: "variant",
            count: null,
        })),
    ];
    const total =
        totalCount != null && Number.isFinite(Number(totalCount))
            ? Number(totalCount)
            : null;
    return { total, byEntity };
}

/**
 * Build LE search meta (tissues + optional query) without fetching PubMed.
 */
export function buildLiteratureEvidenceSearchMeta({
    phenotype = null,
    genes = [],
    variants = [],
    siDigest = null,
    globalEnrichmentState = null,
} = {}) {
    const tissuesSearched = collectVksPubmedTissues({
        siDigest,
        globalEnrichmentState,
        genes,
    });
    const query = buildVksPubmedQueryTerm({
        phenotype,
        genes,
        variants,
        tissues: tissuesSearched,
    });
    return {
        phenotype: phenotype ? String(phenotype).trim() : null,
        genesSearched: Array.from(new Set(genes || [])).filter(Boolean),
        variantsSearched: Array.from(new Set(variants || [])).filter(Boolean),
        tissuesSearched,
        query,
    };
}

export function formatSearchedTissuesLabel(tissues = []) {
    const list = normalizePubmedTissueList(tissues);
    if (!list.length) {
        return "No tissues AND’d into the PubMed query (tissue clause omitted).";
    }
    return `Searched tissues: ${list.join(", ")}`;
}

async function fetchPubmedEsearch(term, limit = VKS_LITERATURE_INITIAL_LIMIT, retstart = 0) {
    const url = `${PUBMED_BASE_URL}/esearch.fcgi?db=pubmed&retmode=json&retmax=${limit}&retstart=${retstart}&sort=relevance&term=${encodeURIComponent(
        term
    )}`;
    const json = await fetchNcbi(url, { accept: "json" });
    const result = json?.esearchresult || {};
    const ids = Array.isArray(result.idlist) ? result.idlist : [];
    const countRaw = Number(result.count);
    return {
        ids,
        count: Number.isFinite(countRaw) ? countRaw : ids.length,
    };
}

async function fetchPubmedEsummary(pmids) {
    if (!pmids.length) {
        return [];
    }
    const url = `${PUBMED_BASE_URL}/esummary.fcgi?db=pubmed&retmode=json&id=${pmids.join(",")}`;
    const json = await fetchNcbi(url, { accept: "json" });
    const result = json?.result || {};
    return pmids
        .filter((id) => result[id])
        .map((id) => {
            const row = result[id];
            return {
                pmid: id,
                title: row.title || "",
                journal: row.fulljournalname || row.source || "",
                pubdate: row.pubdate || "",
                authors: Array.isArray(row.authors)
                    ? row.authors.map((author) => author.name).filter(Boolean)
                    : [],
            };
        });
}

function parseAbstractXml(xmlText) {
    const doc = new DOMParser().parseFromString(xmlText, "text/xml");
    const abstractsByPmid = new Map();
    Array.from(doc.getElementsByTagName("PubmedArticle")).forEach((article) => {
        const pmidNode = article.getElementsByTagName("PMID")[0];
        const pmid = pmidNode ? pmidNode.textContent.trim() : null;
        if (!pmid) {
            return;
        }
        const text = Array.from(article.getElementsByTagName("AbstractText"))
            .map((node) => {
                const label = node.getAttribute("Label");
                const content = node.textContent || "";
                return label ? `${label}: ${content}` : content;
            })
            .join(" ")
            .trim();
        abstractsByPmid.set(pmid, text);
    });
    return abstractsByPmid;
}

async function fetchPubmedAbstracts(pmids) {
    if (!pmids.length) {
        return new Map();
    }
    const url = `${PUBMED_BASE_URL}/efetch.fcgi?db=pubmed&id=${pmids.join(
        ","
    )}&rettype=abstract&retmode=xml`;
    const xmlText = await fetchNcbi(url, { accept: "text" });
    return parseAbstractXml(xmlText);
}

export async function fetchVksLiteraturePapersPage(
    term,
    { retstart = 0, limit = VKS_LITERATURE_INITIAL_LIMIT } = {}
) {
    let search;
    try {
        search = await fetchPubmedEsearch(term, limit, retstart);
    } catch (error) {
        return { ok: false, reason: "fetch-error", error };
    }

    const pmids = search?.ids || [];
    const totalCount = Number.isFinite(search?.count) ? search.count : null;
    if (!pmids.length) {
        return { ok: true, papers: [], totalCount: totalCount ?? 0 };
    }

    let summaries;
    let abstractsByPmid;
    try {
        summaries = await fetchPubmedEsummary(pmids);
        abstractsByPmid = await fetchPubmedAbstracts(pmids);
    } catch (error) {
        return { ok: false, reason: "fetch-error", error };
    }

    const papers = summaries.map((paper) => ({
        ...paper,
        abstract: abstractsByPmid.get(paper.pmid) || "",
    }));

    return { ok: true, papers, totalCount };
}

/**
 * Phase 1 LE: resolve genes/tissues → PubMed papers.
 * @returns {{ ok: true, ... } | { ok: false, reason, error? }}
 */
export async function fetchVksLiteraturePapers({
    phenotype = null,
    genes = [],
    associationRows = [],
    siDigest = null,
    globalEnrichmentState = null,
} = {}) {
    const pheno = String(phenotype || "").trim();
    if (!pheno) {
        return { ok: false, reason: "no-data" };
    }

    const plan = resolveVksLiteratureGenePlan({
        genes,
        associationRows,
        siDigest,
    });
    const meta = buildLiteratureEvidenceSearchMeta({
        phenotype: pheno,
        genes: plan.genes,
        variants: plan.variants,
        siDigest,
        globalEnrichmentState,
    });
    if ((!meta.genesSearched.length && !meta.variantsSearched.length) || !meta.query) {
        return { ok: false, reason: "no-genes" };
    }

    const pageResult = await fetchVksLiteraturePapersPage(meta.query, {
        retstart: 0,
        limit: VKS_LITERATURE_INITIAL_LIMIT,
    });
    if (!pageResult.ok) {
        return pageResult;
    }

    return {
        ok: true,
        phenotype: meta.phenotype,
        query: meta.query,
        genesSearched: meta.genesSearched,
        variantsSearched: meta.variantsSearched,
        tissuesSearched: meta.tissuesSearched,
        geneReasons: plan.geneReasons,
        papers: pageResult.papers,
        totalCount: pageResult.totalCount,
    };
}

export function formatLiteraturePapersSummary({
    papers = [],
    totalCount = null,
    genesSearched = [],
    tissuesSearched = [],
    query = null,
} = {}) {
    const shown = Array.isArray(papers) ? papers.length : 0;
    const total =
        totalCount != null && Number.isFinite(Number(totalCount))
            ? Number(totalCount)
            : shown;
    const genePart = genesSearched.length
        ? `Genes: ${genesSearched.join(", ")}.`
        : "No genes in query.";
    const tissuePart = formatSearchedTissuesLabel(tissuesSearched);
    const countPart =
        total > shown
            ? `Showing ${shown} of ${total.toLocaleString()} PubMed hits.`
            : `Found ${shown} PubMed paper${shown === 1 ? "" : "s"}.`;
    const queryPart = query ? ` Query: ${query}` : "";
    return `${countPart} ${genePart} ${tissuePart}${queryPart}`;
}

function trimAbstract(text, maxChars = VKS_LITERATURE_ABSTRACT_MAX_CHARS) {
    const value = String(text || "").trim();
    if (value.length <= maxChars) {
        return value;
    }
    return `${value.slice(0, maxChars)}…`;
}

function normalizeForQuoteMatch(text) {
    return String(text || "")
        .toLowerCase()
        .replace(/\s+/g, " ")
        .trim();
}

export function buildVksLiteratureDigest({
    phenotype,
    geneNames,
    papers,
    tissuesSearched = [],
    locusDigest = null,
}) {
    const orderedPapers = [...(papers || [])].sort((a, b) =>
        String(a?.pmid || "").localeCompare(String(b?.pmid || ""), undefined, {
            numeric: true,
        })
    );
    return {
        phenotype,
        genesSearched: geneNames,
        tissuesSearched: normalizePubmedTissueList(tissuesSearched),
        papers: orderedPapers.map((paper) => ({
            pmid: paper.pmid,
            title: paper.title,
            journal: paper.journal,
            pubdate: paper.pubdate,
            abstract: trimAbstract(paper.abstract),
        })),
        locusDigest: locusDigest || null,
    };
}

export const VKS_LITERATURE_SYSTEM_PROMPT = `You extract grounded literature claims for a human GWAS locus linked to a phenotype.
Same input must yield the same JSON. Be conservative, mechanical, and maximally granular — do not brainstorm or summarize at a high level.

Granularity (critical — apply to every claim and excerpt):
- ATOMIC CLAIMS: exactly one subject–predicate–object relationship per claim. Never combine two mechanisms, two targets, two phenotypes, or a mechanism-plus-phenotype into one claim.
- Split compound sentences. Prefer the most specific entity names in the abstract.
- Do NOT roll several findings into a broad summary claim. If unsure whether to split, split.
- EXCERPTS MUST BE AS SHORT AS POSSIBLE while remaining a contiguous verbatim substring that supports that one claim. Prefer a clause or phrase (often 5–20 words) over a full sentence.
- One primary excerpt per claim (extra excerpts only for independent-paper corroboration).

Determinism (follow exactly):
1. Process "papers" in the given array order. Never reorder papers.
2. Prefer searched genes over peripheral pathway members mentioned only as context — but if a peripheral molecule is the explicit object of a relationship with a searched gene, keep that granular edge as its own claim.
3. Prefer gene–phenotype and gene–mechanism relationships; tissue/biosample context from "tissuesSearched" is supporting context, not a reason to invent claims.
4. Skip speculative, future-work, and background-review sentences that do not assert a concrete finding.
5. Cap: at most 16 claims, at most 24 excerpts, at most 6 gaps. Use the room to stay granular rather than merging.
6. Claim wording: one short factual sentence close to the abstract language. Template "<subject> <predicate> <object>".
7. Do not invent synonyms or alternate gene/protein names (keep the exact symbol/name used in the abstract).
8. Excerpts must be verbatim substrings of that paper's "abstract" (exact characters aside from surrounding whitespace). No paraphrase, no ellipsis, no truncation mid-word.
9. Number excerpts 1..N in the order claims first reference them. Reuse an excerpt number only when another claim cites the exact same quote span.
10. Order claims by ascending primary supporting PMID, then claim text A→Z.
11. Order gaps by text A→Z.

Content rules:
- Use only "papers" abstracts and, if present, "locusDigest". Never invent a claim, excerpt, PMID, or fact.
- Every claim MUST cite ≥1 excerpt number; unsupported claims are discarded.
- Mentions without relationship: if a paper names a searched gene and the phenotype but does not study their relationship, say so in its own claim (with excerpt).
- If "locusDigest" is present, include whether any paper discusses that specific locus finding versus only general gene–phenotype relevance.
- Gaps: phrase as properties of THIS retrieved set ("The retrieved papers do not address X").

Respond with JSON only: {"claims":[{"text":"...","excerptNumbers":[1]}],"excerpts":[{"number":1,"pmid":"...","quote":"..."}],"gaps":[{"text":"...","excerptNumbers":[]}]}`;

export function buildVksLiteratureUserPrompt(digest) {
    const tissues =
        Array.isArray(digest.tissuesSearched) && digest.tissuesSearched.length
            ? digest.tissuesSearched.join(", ")
            : "(none)";
    return [
        `Phenotype: ${digest.phenotype}. Genes searched: ${(digest.genesSearched || []).join(", ")}. Tissues searched: ${tissues}.`,
        "Extract claims/excerpts/gaps per the system rules. Same input → same JSON. Keep claims atomic and excerpts as short/verbatim as possible.",
        `Papers and locus digest (JSON): ${JSON.stringify({
            papers: digest.papers,
            tissuesSearched: digest.tissuesSearched || [],
            locusDigest: digest.locusDigest,
        })}`,
        'Respond with JSON only: {"claims":[{"text":"...","excerptNumbers":[1]}],"excerpts":[{"number":1,"pmid":"...","quote":"..."}],"gaps":[{"text":"...","excerptNumbers":[]}]}',
    ].join("\n");
}

function callVksLiteratureLlm({ systemPrompt, userPrompt }) {
    return new Promise((resolve, reject) => {
        const client = createLLMClient({
            llm: VKS_LITERATURE_LLM_PROVIDER,
            expectJson: true,
            system_prompt: systemPrompt,
        });
        client.sendPrompt({
            userPrompt,
            onResponse: (raw) => resolve(raw),
            onError: (err) =>
                reject(
                    err instanceof Error
                        ? err
                        : new Error(String(err || "Literature evidence LLM request failed"))
                ),
        });
    });
}

/**
 * Parse LLM claims/excerpts/gaps and drop unverifiable excerpts/claims.
 */
export function parseVksLiteratureResponse(raw, { papers = [] } = {}) {
    const { ok, json } = parseLlmJsonResponse(raw);
    if (!ok || !json || typeof json !== "object") {
        return null;
    }

    const abstractByPmid = new Map(
        papers.map((paper) => [
            String(paper.pmid),
            normalizeForQuoteMatch(paper.abstract),
        ])
    );

    const verifiedExcerptNumbers = new Set();
    const excerpts = (Array.isArray(json.excerpts) ? json.excerpts : [])
        .map((entry) => {
            const number = Number(entry?.number);
            const pmid = entry?.pmid != null ? String(entry.pmid) : "";
            const quote = String(entry?.quote || "").trim();
            if (!Number.isFinite(number) || !pmid || !quote) {
                return null;
            }
            const abstract = abstractByPmid.get(pmid);
            if (!abstract || !abstract.includes(normalizeForQuoteMatch(quote))) {
                return null;
            }
            verifiedExcerptNumbers.add(number);
            return { number, pmid, quote };
        })
        .filter(Boolean);

    const claims = (Array.isArray(json.claims) ? json.claims : [])
        .map((entry) => {
            const text = String(entry?.text || "").trim();
            const excerptNumbers = (
                Array.isArray(entry?.excerptNumbers) ? entry.excerptNumbers : []
            )
                .map((number) => Number(number))
                .filter((number) => verifiedExcerptNumbers.has(number));
            if (!text || !excerptNumbers.length) {
                return null;
            }
            return {
                text,
                excerptNumbers: [...new Set(excerptNumbers)].sort((a, b) => a - b),
            };
        })
        .filter(Boolean)
        .sort((a, b) => {
            const aMin = Math.min(...a.excerptNumbers);
            const bMin = Math.min(...b.excerptNumbers);
            if (aMin !== bMin) {
                return aMin - bMin;
            }
            return a.text.localeCompare(b.text);
        })
        .slice(0, 16);

    const gaps = (Array.isArray(json.gaps) ? json.gaps : [])
        .map((entry) => {
            const text = String(entry?.text || "").trim();
            if (!text) {
                return null;
            }
            const excerptNumbers = (
                Array.isArray(entry?.excerptNumbers) ? entry.excerptNumbers : []
            )
                .map((number) => Number(number))
                .filter((number) => verifiedExcerptNumbers.has(number));
            return {
                text,
                excerptNumbers: [...new Set(excerptNumbers)].sort((a, b) => a - b),
            };
        })
        .filter(Boolean)
        .sort((a, b) => a.text.localeCompare(b.text))
        .slice(0, 6);

    if (!claims.length && !gaps.length) {
        return null;
    }

    const citedExcerptNumbers = new Set([
        ...claims.flatMap((claim) => claim.excerptNumbers),
        ...gaps.flatMap((gap) => gap.excerptNumbers),
    ]);
    const citedExcerpts = excerpts
        .filter((excerpt) => citedExcerptNumbers.has(excerpt.number))
        .sort(
            (a, b) =>
                a.number - b.number ||
                String(a.pmid).localeCompare(String(b.pmid))
        )
        .slice(0, 24);

    return {
        claims,
        excerpts: citedExcerpts,
        gaps,
    };
}

/**
 * Phase 2: LLM synthesis over papers from phase 1.
 * On failure returns `{ ok: false }` — caller should keep papers visible.
 */
export async function synthesizeVksLiteratureFindings({
    phenotype,
    geneNames,
    papers,
    tissuesSearched = [],
    locusDigest = null,
} = {}) {
    if (!Array.isArray(papers) || !papers.length) {
        return {
            ok: true,
            claims: [],
            excerpts: [],
            gaps: [
                {
                    text: "No PubMed abstracts were available to synthesize evidences.",
                    excerptNumbers: [],
                },
            ],
        };
    }

    const digest = buildVksLiteratureDigest({
        phenotype,
        geneNames,
        papers,
        tissuesSearched,
        locusDigest,
    });

    let raw;
    try {
        raw = await callVksLiteratureLlm({
            systemPrompt: VKS_LITERATURE_SYSTEM_PROMPT,
            userPrompt: buildVksLiteratureUserPrompt(digest),
        });
    } catch (error) {
        return { ok: false, reason: "llm-error", error };
    }

    const parsed = parseVksLiteratureResponse(raw, { papers: digest.papers });
    if (!parsed) {
        return { ok: false, reason: "llm-error" };
    }

    return { ok: true, ...parsed };
}

export function formatLiteratureSynthesisSummary({
    claims = [],
    excerpts = [],
    gaps = [],
    synthesisError = null,
} = {}) {
    if (synthesisError) {
        return `LLM synthesis failed (${synthesisError}). Papers above are still available.`;
    }
    const claimCount = Array.isArray(claims) ? claims.length : 0;
    const excerptCount = Array.isArray(excerpts) ? excerpts.length : 0;
    const gapCount = Array.isArray(gaps) ? gaps.length : 0;
    return `Extracted ${claimCount} evidence${claimCount === 1 ? "" : "s"}, ${excerptCount} excerpt${excerptCount === 1 ? "" : "s"}, and ${gapCount} gap${gapCount === 1 ? "" : "s"}.`;
}

/** Closed KG prompt for VS (phenotype-generic; same schema as GP2). */
export const VKS_LITERATURE_KG_SYSTEM_PROMPT = `You build a small knowledge graph from already-verified literature claims about a GWAS locus.
Same claims must yield the same graph. Be mechanical and preserve claim granularity — do not invent, embellish, or coarsen.

Determinism (follow exactly):
1. Use ONLY the numbered claims. Never invent a variant, gene, mechanism, phenotype, or relationship not explicitly stated in at least one claim.
2. Node types must be exactly one of: "variant", "gene", "mechanism", "phenotype".
3. Entity labels: copy the exact name/symbol from the claim text. Do not expand synonyms or introduce alternate gene/protein names.
4. Node "id" = lowercase slug of the label (letters/digits/underscores only).
5. Create a "variant" node only when a claim names a specific variant (rsID or chr:pos allele).
6. Mechanism labels: keep the MOST SPECIFIC noun phrase from the claim. Do NOT collapse distinct mechanisms into a broader parent node.
7. Phenotype label: use the phenotype string from the user prompt unless a claim names a more specific phenotype — then use that exact string.
8. "relation" MUST be one of: ${GP2_LITERATURE_KG_RELATIONS.join(", ")}. Pick the single closest match; do not invent new predicates.
9. Emit exactly one edge per concrete relationship claim (at most one edge per claim unless the claim explicitly states two distinct relationships). No multi-hop paths that are not stated. Do not merge two claims into one edge.
10. Each edge MUST include "claimNumbers" (1-based indices into the claims list). Drop edges that cannot cite ≥1 claim.
11. If two claims conflict, keep both edges and set "conflict": true on each — do not choose a winner.
12. Ignore vague "mentioned in context" / no-relationship claims.
13. Cap: at most 24 nodes and 28 edges. Prefer keeping granular mechanisms over dropping them to fit a coarser graph.
14. Sort nodes by type order variant → gene → mechanism → phenotype, then label A→Z. Sort edges by min(claimNumbers), then from, then to, then relation.

Respond with JSON only: {"nodes":[{"id":"...","type":"gene","label":"..."}],"edges":[{"from":"...","to":"...","relation":"...","claimNumbers":[1],"conflict":false}]}`;

/**
 * Phase 3: second LLM pass over verified claims → knowledge graph for network viz.
 * Returns `{ ok: false, reason: "no-claims" | "llm-error", error? }`.
 */
export async function extractVksLiteratureKnowledgeGraph({ phenotype, claims }) {
    const claimList = (claims || []).filter((claim) => String(claim?.text || "").trim());
    if (!claimList.length) {
        return { ok: false, reason: "no-claims" };
    }

    let raw;
    try {
        raw = await callVksLiteratureLlm({
            systemPrompt: VKS_LITERATURE_KG_SYSTEM_PROMPT,
            userPrompt: buildGp2LiteratureKgUserPrompt({
                phenotype,
                claims: claimList,
            }),
        });
    } catch (error) {
        return { ok: false, reason: "llm-error", error };
    }

    const kg = parseGp2LiteratureKnowledgeGraph(raw, { claims: claimList });
    if (!kg) {
        return { ok: false, reason: "llm-error" };
    }

    return { ok: true, kg };
}
