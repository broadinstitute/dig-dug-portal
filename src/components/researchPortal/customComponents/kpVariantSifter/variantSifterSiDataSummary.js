/**
 * Variant Sifter Si data summary — compact locus digest → Bedrock prose.
 *
 * All reduction is client-side. Never send raw association arrays, annoData
 * intervals, or biosample caches to the LLM.
 */

import { createLLMClient } from "@/utils/llmClient";
import { parseLlmJsonResponse } from "@/utils/llmUsageUtils";
import {
    fetchLdScoreMap,
    lookupLdScore,
    pickLeadVariantRow,
} from "./variantSifterLdServer.js";
import {
    computeEnrichmentFold,
    isGeLlmFilterComplete,
} from "./variantSifterGlobalEnrichmentData.js";
import { VKS_DEFAULT_GENOME_BUILD } from "./variantSifterToolSettings.js";

export const VKS_SI_LD_HIGH_R2 = 0.8;
export const VKS_SI_LD_MODERATE_R2 = 0.2;
export const VKS_SI_TOP_ENRICHMENTS = 15;
export const VKS_SI_MODERATE_MISSENSE_CAP = 10;
export const VKS_SI_LLM_PROVIDER = "bedrock";

export function vksSiLdBucket(r2) {
    if (r2 == null || Number.isNaN(Number(r2))) {
        return "no-data";
    }
    if (r2 >= VKS_SI_LD_HIGH_R2) {
        return "high";
    }
    if (r2 >= VKS_SI_LD_MODERATE_R2) {
        return "moderate";
    }
    return "unlinked";
}

export function tagRowsWithLd(rows, scoreMap) {
    return (rows || []).map((row) => {
        const r2 = lookupLdScore(scoreMap, row);
        return {
            ...row,
            _ld: r2 != null ? Number(r2) : null,
            _ldBucket: vksSiLdBucket(r2),
        };
    });
}

function round(value, digits = 4) {
    if (value == null || Number.isNaN(Number(value))) {
        return null;
    }
    const factor = 10 ** digits;
    return Math.round(Number(value) * factor) / factor;
}

export function associationRowPosition(row) {
    const value = row?.Position ?? row?.position;
    return value != null && value !== "" ? Number(value) : null;
}

export function associationRowPValue(row) {
    const value = row?.["P-Value"] ?? row?.pValue;
    return value != null && value !== "" ? Number(value) : null;
}

export function associationRowConsequence(row) {
    return row?.Consequence || row?.consequence || null;
}

export function associationRowNearest(row) {
    if (Array.isArray(row?.nearest)) {
        return row.nearest.filter(Boolean);
    }
    if (Array.isArray(row?.Nearest)) {
        return row.Nearest.filter(Boolean);
    }
    return [];
}

export function findExonOverlapGenes(position, genes) {
    if (position == null || !Array.isArray(genes) || !genes.length) {
        return [];
    }
    const pos = Number(position);
    const names = new Set();
    genes.forEach((gene) => {
        const exons = Array.isArray(gene?.exons) ? gene.exons : [];
        const hit = exons.some(
            (exon) => pos >= Number(exon.start) && pos <= Number(exon.end)
        );
        if (hit && gene.gene_name) {
            names.add(gene.gene_name);
        }
    });
    return Array.from(names);
}

function variantSummary(row, r2, genes) {
    if (!row) {
        return null;
    }
    const position = associationRowPosition(row);
    return {
        varId: row["Variant ID"] || row.varId || null,
        dbSNP: row.rsID || row.dbSNP || null,
        position,
        pValue: associationRowPValue(row),
        beta: round(row.Beta ?? row.beta, 4),
        stdErr: round(row["Standard Error"] ?? row.stdErr, 4),
        maf: round(row.MAF ?? row.maf, 4),
        consequence: associationRowConsequence(row),
        nearestGenes: associationRowNearest(row),
        consequenceGenes: findExonOverlapGenes(position, genes),
        r2: round(r2 != null ? r2 : row._ld, 3),
    };
}

function geneBiotypeLookup(geneNames, genes) {
    if (!geneNames.size || !Array.isArray(genes) || !genes.length) {
        return {};
    }
    const biotypeByName = new Map();
    genes.forEach((gene) => {
        if (gene?.gene_name && !biotypeByName.has(gene.gene_name)) {
            biotypeByName.set(gene.gene_name, gene.gene_type || gene.type || null);
        }
    });
    const result = {};
    geneNames.forEach((name) => {
        if (biotypeByName.has(name)) {
            result[name] = biotypeByName.get(name);
        }
    });
    return result;
}

function phenotypeNameOf(session) {
    const phenotype = session?.phenotype;
    if (!phenotype) {
        return null;
    }
    if (typeof phenotype === "string") {
        return phenotype.trim() || null;
    }
    return String(phenotype.name || phenotype.phenotype || "").trim() || null;
}

function phenotypeDescriptionOf(session) {
    const phenotype = session?.phenotype;
    if (!phenotype || typeof phenotype === "string") {
        return null;
    }
    return String(phenotype.description || "").trim() || null;
}

/**
 * Top phenotype-level GE enrichments (not locus intervals).
 */
export function buildTopEnrichments(
    geRows = [],
    { phenotype = null, ancestry = null, limit = VKS_SI_TOP_ENRICHMENTS } = {}
) {
    const pheno = phenotype ? String(phenotype).trim() : null;
    const ancestryFilter = ancestry || "Mixed";
    const scored = [];

    (geRows || []).forEach((row) => {
        if (pheno && row?.phenotype && row.phenotype !== pheno) {
            return;
        }
        // When session ancestry is Mixed, keep all ancestries; otherwise require match.
        if (
            ancestryFilter &&
            ancestryFilter !== "Mixed" &&
            row?.ancestry &&
            row.ancestry !== ancestryFilter
        ) {
            return;
        }
        const pValue = Number(row?.pValue);
        if (!Number.isFinite(pValue)) {
            return;
        }
        const snps = row?.SNPs ?? row?.snps ?? null;
        const expectedSnps = row?.expectedSNPs ?? row?.expectedSnps ?? null;
        const fold = computeEnrichmentFold(snps, expectedSnps);
        scored.push({
            annotation: row.annotation || null,
            tissue: row.tissue || null,
            pValue,
            fold: fold != null ? round(fold, 4) : null,
            snps: snps != null ? Number(snps) : null,
            expectedSnps: expectedSnps != null ? Number(expectedSnps) : null,
        });
    });

    scored.sort((a, b) => {
        if (a.pValue !== b.pValue) {
            return a.pValue - b.pValue;
        }
        const foldA = a.fold == null ? -1 : a.fold;
        const foldB = b.fold == null ? -1 : b.fold;
        return foldB - foldA;
    });

    return scored.slice(0, Math.max(0, limit));
}

function buildGeSelection(globalEnrichmentState = {}) {
    const geState = globalEnrichmentState || {};
    const selectedTissues = Array.isArray(geState.selectedTissues)
        ? geState.selectedTissues.filter(Boolean)
        : [];
    const selectedByAnnotation = geState.selectedTissuesByAnnotation || {};
    let selectedTissueCount = selectedTissues.length;
    if (!selectedTissueCount) {
        Object.values(selectedByAnnotation).forEach((list) => {
            selectedTissueCount += Array.isArray(list) ? list.filter(Boolean).length : 0;
        });
    }
    const selectedBiosampleCount = Array.isArray(geState.selectedBiosamples)
        ? geState.selectedBiosamples.filter(Boolean).length
        : 0;

    const note =
        selectedTissueCount === 0
            ? "No tissues selected; enrichments are phenotype-level, not locus-interval overlaps."
            : "User has selected tissues; digest still omits annotation intervals.";

    return {
        selectedTissueCount,
        selectedBiosampleCount,
        note,
    };
}

function buildGeRelevanceSnippet(globalEnrichmentState = {}) {
    const llmRelevance = globalEnrichmentState?.llmRelevance;
    if (!isGeLlmFilterComplete(llmRelevance)) {
        return null;
    }
    return {
        relevantTissues: Array.isArray(llmRelevance.relevantTissues)
            ? llmRelevance.relevantTissues.filter(Boolean).slice(0, 20)
            : [],
        relevantAnnotations: Array.isArray(llmRelevance.relevantAnnotations)
            ? llmRelevance.relevantAnnotations.filter(Boolean).slice(0, 20)
            : [],
    };
}

function buildCredibleSetsSnippet(credibleSetsState = {}, leadVarId = null) {
    const selectedIds = Array.isArray(credibleSetsState?.selectedIds)
        ? credibleSetsState.selectedIds
        : [];
    const variantsBySet = credibleSetsState?.variantsBySet || {};
    if (!selectedIds.length) {
        return [];
    }

    const snippets = [];
    selectedIds.slice(0, 2).forEach((id) => {
        const variants = Array.isArray(variantsBySet[id]) ? variantsBySet[id] : [];
        const containsLead =
            leadVarId &&
            variants.some(
                (row) =>
                    row?.["Variant ID"] === leadVarId ||
                    row?.varId === leadVarId
            );
        snippets.push({
            id: String(id),
            memberCount: variants.length,
            containsLead: Boolean(containsLead),
        });
    });
    return snippets;
}

/**
 * Pure digest builder. `associationRows` must already carry `_ld` / `_ldBucket`.
 */
export function buildVksSiDigest({
    session = null,
    region = null,
    leadRow = null,
    associationRows = [],
    genes = [],
    globalEnrichmentState = null,
    credibleSetsState = null,
    genomeBuild = VKS_DEFAULT_GENOME_BUILD,
} = {}) {
    const activeRegion = region || session?.region || null;
    const phenotype = phenotypeNameOf(session);
    const ancestry = session?.ancestry || "Mixed";
    const leadVarId = leadRow?.["Variant ID"] || leadRow?.varId || null;
    const lead = variantSummary(leadRow, 1, genes);

    const highLdRows = associationRows.filter(
        (row) =>
            row._ldBucket === "high" &&
            (row["Variant ID"] || row.varId) !== leadVarId
    );
    const highLdVariants = [
        lead,
        ...highLdRows.map((row) => variantSummary(row, row._ld, genes)),
    ].filter(Boolean);
    const positions = highLdVariants
        .map((variant) => variant.position)
        .filter((position) => position != null)
        .sort((a, b) => a - b);

    const highLdCluster = {
        r2Threshold: VKS_SI_LD_HIGH_R2,
        variantCount: highLdVariants.length,
        span: positions.length
            ? { start: positions[0], end: positions[positions.length - 1] }
            : null,
        missenseVariants: highLdVariants.filter(
            (variant) => variant.consequence === "missense_variant"
        ),
    };

    const moderateLdMissense = associationRows
        .filter(
            (row) =>
                row._ldBucket === "moderate" &&
                associationRowConsequence(row) === "missense_variant"
        )
        .map((row) => variantSummary(row, row._ld, genes))
        .filter(Boolean)
        .slice(0, VKS_SI_MODERATE_MISSENSE_CAP);

    const geState = globalEnrichmentState || {};
    const geRows = Array.isArray(geState.geRows) ? geState.geRows : [];
    const catalog = geState.catalog || {};
    const topEnrichments = buildTopEnrichments(geRows, {
        phenotype,
        ancestry,
        limit: VKS_SI_TOP_ENRICHMENTS,
    });
    const geCatalogCounts = {
        annotationCount: Array.isArray(catalog.annotations)
            ? catalog.annotations.length
            : Object.keys(geState.annoData || {}).length,
        tissueCount: Array.isArray(catalog.tissues)
            ? catalog.tissues.length
            : 0,
        geRowCount: geRows.length,
    };
    const geSelection = buildGeSelection(geState);
    const geRelevance = buildGeRelevanceSnippet(geState);
    const credibleSets = buildCredibleSetsSnippet(credibleSetsState, leadVarId);

    const referencedGeneNames = new Set();
    [...highLdVariants, ...moderateLdMissense].forEach((variant) => {
        (variant.nearestGenes || []).forEach((name) => referencedGeneNames.add(name));
        (variant.consequenceGenes || []).forEach((name) =>
            referencedGeneNames.add(name)
        );
    });

    return {
        phenotype,
        phenotypeDescription: phenotypeDescriptionOf(session),
        ancestry,
        genomeBuild: genomeBuild || VKS_DEFAULT_GENOME_BUILD,
        region: activeRegion
            ? {
                  chr: activeRegion.chr,
                  start: activeRegion.start,
                  end: activeRegion.end,
              }
            : null,
        leadVariant: lead,
        highLdCluster,
        moderateLdMissense,
        geCatalogCounts,
        topEnrichments,
        geSelection,
        geRelevance,
        credibleSets,
        geneAnnotations: geneBiotypeLookup(referencedGeneNames, genes),
        /** Alias for LE tissue helpers that still look for qtlByGene tissues. */
        qtlByGene: topEnrichments
            .filter((entry) => entry.tissue)
            .map((entry) => ({
                gene: null,
                tissue: entry.tissue,
                annotation: entry.annotation,
                pValue: entry.pValue,
            })),
    };
}

export const VKS_SI_SYSTEM_PROMPT = `You write a short scientific summary of a human GWAS locus for a researcher, using only the structured data you are given.
Rules:
- Use only the facts and numbers in the provided JSON digest. Never invent, estimate, or recompute a number (p-value, beta, r2, fold, position) that is not explicitly given.
- "Linked" and "unlinked" for variants are based only on pairwise LD (r2) to the lead GWAS variant: high (r2>=0.8), moderate (0.2<=r2<0.8), or unlinked/no-data (r2<0.2 or unavailable). Use hedged language.
- Each variant has "nearestGenes" (nearest-TSS proximity) and "consequenceGenes" (exon overlap from the gene track). Prefer consequenceGenes for coding/missense statements; if empty or disagrees with nearestGenes, say so.
- Global enrichment: "topEnrichments" are phenotype-level annotation×tissue enrichment stats, NOT proof that intervals overlap this locus. Respect "geSelection.note". Do not claim tissue colocalization from enrichments alone.
- Do not invent QTL, credible-set causality, or annotation-interval overlaps that are not in the digest. If "credibleSets" is empty, say fine-mapping sets were not selected.
- "summary": one paragraph (3-6 sentences) covering the lead variant, high-LD cluster / coding variants, and the strongest GE enrichments (with the caveat above).
- "recommendedNextSteps": 2-4 sentences naming only what this digest could not resolve and a concrete follow-up for each (e.g. select GE tissues / load biosamples, SuSiE fine-mapping, coloc). No generic advice.
Respond with JSON only: {"summary":"...","recommendedNextSteps":"..."}`;

export function buildVksSiUserPrompt(digest, session) {
    const phenotype =
        digest?.phenotype ||
        phenotypeNameOf(session) ||
        "the searched phenotype";
    const ancestry = digest?.ancestry || session?.ancestry || "Mixed";
    return [
        `Phenotype: ${phenotype}. Ancestry: ${ancestry}.`,
        `Locus digest (JSON): ${JSON.stringify(digest)}`,
        'Respond with JSON only: {"summary":"...","recommendedNextSteps":"..."}',
    ].join("\n");
}

function callVksSiLlm({ systemPrompt, userPrompt }) {
    return new Promise((resolve, reject) => {
        const client = createLLMClient({
            llm: VKS_SI_LLM_PROVIDER,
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
                        : new Error(String(err || "Si data summary LLM request failed"))
                ),
        });
    });
}

export function parseVksSiResponse(raw) {
    const { ok, json } = parseLlmJsonResponse(raw);
    if (!ok || !json || typeof json !== "object") {
        return null;
    }
    const summary = String(json.summary || "").trim();
    const recommendedNextSteps = String(json.recommendedNextSteps || "").trim();
    if (!summary) {
        return null;
    }
    return { summary, recommendedNextSteps };
}

export function formatVksSiSummaryMessage({ summary, recommendedNextSteps }) {
    const parts = [summary];
    if (recommendedNextSteps) {
        parts.push(`Recommended Next Steps: ${recommendedNextSteps}`);
    }
    return parts.join("\n\n");
}

function formatCompactPValue(pValue) {
    if (pValue == null || !Number.isFinite(Number(pValue))) {
        return null;
    }
    const value = Number(pValue);
    if (value === 0) {
        return "0";
    }
    if (value >= 0.001) {
        return value.toPrecision(3);
    }
    return value.toExponential(2);
}

function variantDisplayName(variant) {
    if (!variant) {
        return "variant";
    }
    return (
        String(variant.dbSNP || "").trim() ||
        String(variant.varId || "").trim() ||
        "variant"
    );
}

/**
 * Bullet list of structured Si digest facts for the LE "Summary digest" tab.
 */
export function describeVksSiDigestFindings(digest) {
    if (!digest?.leadVariant) {
        return [];
    }
    const bullets = [];
    const lead = digest.leadVariant;
    const leadName = variantDisplayName(lead);
    const leadBits = [`Lead variant ${leadName}`];
    const leadP = formatCompactPValue(lead.pValue);
    if (leadP) {
        leadBits.push(`p=${leadP}`);
    }
    if (lead.consequence) {
        leadBits.push(String(lead.consequence).replace(/_/g, " "));
    }
    const leadGenes = [
        ...(lead.consequenceGenes || []),
        ...(lead.nearestGenes || []),
    ].filter(Boolean);
    if (leadGenes.length) {
        leadBits.push(`genes ${Array.from(new Set(leadGenes)).join(", ")}`);
    }
    bullets.push(`${leadBits.join(" — ")}.`);

    const cluster = digest.highLdCluster;
    if (cluster) {
        const missenseCount = (cluster.missenseVariants || []).length;
        let clusterText = `High-LD cluster (r²≥${cluster.r2Threshold}): ${
            cluster.variantCount || 0
        } variant${cluster.variantCount === 1 ? "" : "s"}`;
        if (missenseCount) {
            clusterText += `, ${missenseCount} missense`;
        }
        if (cluster.span?.start != null && cluster.span?.end != null) {
            clusterText += `, span ${cluster.span.start.toLocaleString()}-${cluster.span.end.toLocaleString()}`;
        }
        bullets.push(`${clusterText}.`);
    }

    const moderate = digest.moderateLdMissense || [];
    if (moderate.length) {
        const names = moderate.map(variantDisplayName).slice(0, 4);
        const more =
            moderate.length > names.length
                ? ` (+${moderate.length - names.length} more)`
                : "";
        bullets.push(
            `Moderate-LD missense (0.2≤r²<0.8): ${names.join(", ")}${more}.`
        );
    }

    const enrichments = digest.topEnrichments || [];
    if (enrichments.length) {
        const top = enrichments.slice(0, 4).map((entry) => {
            const pValue = formatCompactPValue(entry.pValue);
            const tissue = entry.tissue || "tissue";
            const annotation = entry.annotation || "annotation";
            return pValue
                ? `${annotation} / ${tissue} (p=${pValue})`
                : `${annotation} / ${tissue}`;
        });
        const more =
            enrichments.length > top.length
                ? ` (+${enrichments.length - top.length} more)`
                : "";
        bullets.push(
            `Top phenotype enrichments (not locus-interval proof): ${top.join("; ")}${more}.`
        );
    } else if (digest.geSelection?.note) {
        bullets.push(String(digest.geSelection.note));
    }

    const relevant = digest.geRelevance?.relevantTissues || [];
    if (relevant.length) {
        bullets.push(
            `GE phenotype-relevant tissues: ${relevant.slice(0, 8).join(", ")}${
                relevant.length > 8 ? "…" : ""
            }.`
        );
    }

    return bullets;
}

/**
 * LD → digest (no LLM). Returns `{ ok: false, reason: "no-data" | "no-ld" }`.
 */
export async function resolveVksSiDigest({
    session,
    region = null,
    associationRows = [],
    genes = [],
    globalEnrichmentState = null,
    credibleSetsState = null,
    genomeBuild = VKS_DEFAULT_GENOME_BUILD,
} = {}) {
    const activeRegion = region || session?.region;
    if (!Array.isArray(associationRows) || !associationRows.length || !activeRegion) {
        return { ok: false, reason: "no-data" };
    }

    const leadRow = pickLeadVariantRow(associationRows);
    if (!leadRow) {
        return { ok: false, reason: "no-data" };
    }

    const { scoreMap } = await fetchLdScoreMap(associationRows, session, activeRegion);
    if (!scoreMap || !scoreMap.size) {
        return { ok: false, reason: "no-ld" };
    }

    const taggedAssoc = tagRowsWithLd(associationRows, scoreMap);
    const digest = buildVksSiDigest({
        session,
        region: activeRegion,
        leadRow,
        associationRows: taggedAssoc,
        genes,
        globalEnrichmentState,
        credibleSetsState,
        genomeBuild,
    });

    return { ok: true, digest };
}

/**
 * Full Si action: digest → Bedrock → parsed prose.
 */
export async function fetchVksSiDataSummary({
    session,
    region = null,
    associationRows = [],
    genes = [],
    globalEnrichmentState = null,
    credibleSetsState = null,
    genomeBuild = VKS_DEFAULT_GENOME_BUILD,
} = {}) {
    const resolved = await resolveVksSiDigest({
        session,
        region,
        associationRows,
        genes,
        globalEnrichmentState,
        credibleSetsState,
        genomeBuild,
    });
    if (!resolved.ok) {
        return resolved;
    }
    const { digest } = resolved;

    let raw;
    try {
        raw = await callVksSiLlm({
            systemPrompt: VKS_SI_SYSTEM_PROMPT,
            userPrompt: buildVksSiUserPrompt(digest, session),
        });
    } catch (error) {
        return { ok: false, reason: "llm-error", error, digest };
    }

    const parsed = parseVksSiResponse(raw);
    if (!parsed) {
        return { ok: false, reason: "llm-error", digest };
    }

    return { ok: true, digest, ...parsed };
}
