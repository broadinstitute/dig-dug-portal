/**
 * Loci prioritization — group gene-scoring-dataset rows by locus and
 * filter / sort with multi-field aggregates, composition, and genomic rules.
 */
import { formatRegion } from "../kpVariantSifter/variantSifterSearchUtils.js";
import { GP2_LOCUS_SUMMARY_EVIDENCE_ROWS } from "./gp2BrowserLocusSummaryApi.js";

export const GP2_LOCI_PRIORITIZATION_SCORE_TYPES = [
    { id: "highest", label: "Highest" },
    { id: "lowest", label: "Lowest" },
    { id: "average", label: "Average" },
    { id: "median", label: "Median" },
    { id: "spread", label: "Spread (high − low)" },
];

/** Numeric evidence fields that can be aggregated per locus. */
export const GP2_LOCI_PRIORITIZATION_SCORE_FIELDS = [
    { field: "Evidence_Score", label: "Evidence score" },
    { field: "Normalized_Score", label: "Normalized score" },
    { field: "Locus_Normalized_Score", label: "Locus normalized score" },
    { field: "Proposed_Causal_Norm", label: "Proposed causal" },
    { field: "QTL_Coloc_Norm", label: "QTL colocalization" },
    { field: "Coding_Variant_Norm", label: "Coding variant" },
    { field: "Burden_Norm", label: "Burden" },
    { field: "Expressed_Localization_Norm", label: "Expression localization" },
    { field: "Disease_Association_Norm", label: "Disease association" },
];

export const GP2_LOCI_PRIORITIZATION_SORT_OPTIONS = [
    { id: "aggregate", label: "Filter aggregate" },
    { id: "compareAggregate", label: "Sort by aggregate" },
    { id: "spread", label: "Score spread" },
    { id: "geneCount", label: "Gene count" },
    { id: "highPct", label: "% High genes" },
    { id: "mediumOrHighPct", label: "% Medium+High genes" },
    { id: "weightDelta", label: "Weight improvement" },
    { id: "peaked", label: "Most peaked (high spread)" },
    { id: "balanced", label: "Most balanced (low spread)" },
    { id: "locusNumber", label: "Locus number" },
    { id: "chromosome", label: "Chromosome" },
    { id: "regionSize", label: "Locus size (bp)" },
];

export const GP2_LOCI_PRIORITIZATION_SECONDARY_SORT_OPTIONS = [
    { id: "none", label: "None" },
    { id: "geneCount", label: "Gene count" },
    { id: "locusNumber", label: "Locus number" },
    { id: "chromosome", label: "Chromosome" },
    { id: "aggregate", label: "Filter aggregate" },
    { id: "compareAggregate", label: "Sort by aggregate" },
    { id: "regionSize", label: "Locus size (bp)" },
];

export const GP2_LOCI_PRIORITIZATION_CATEGORY_OPTIONS = [
    { id: "", label: "Any" },
    { id: "High", label: "High" },
    { id: "Medium", label: "Medium" },
    { id: "Low", label: "Low" },
    { id: "None", label: "None" },
];

function finiteFieldScores(genes, field) {
    return (genes || [])
        .map((gene) => Number(gene?.scoreRow?.[field]))
        .filter((value) => Number.isFinite(value));
}

export function gp2LocusFieldScoreStats(genes, field = "Evidence_Score") {
    const scores = finiteFieldScores(genes, field).sort((a, b) => a - b);
    if (!scores.length) {
        return {
            highest: null,
            lowest: null,
            average: null,
            median: null,
            spread: null,
        };
    }
    const sum = scores.reduce((total, value) => total + value, 0);
    const mid = Math.floor(scores.length / 2);
    const median =
        scores.length % 2 === 0
            ? (scores[mid - 1] + scores[mid]) / 2
            : scores[mid];
    const highest = scores[scores.length - 1];
    const lowest = scores[0];
    return {
        highest,
        lowest,
        average: sum / scores.length,
        median,
        spread: highest - lowest,
    };
}

/** @deprecated Prefer {@link gp2LocusFieldScoreStats}. */
export function gp2LocusEvidenceScoreStats(genes) {
    return gp2LocusFieldScoreStats(genes, "Evidence_Score");
}

function normalizeCategory(value) {
    const raw = String(value || "").trim();
    if (!raw) {
        return "None";
    }
    const lower = raw.toLowerCase();
    if (lower === "high") {
        return "High";
    }
    if (lower === "medium") {
        return "Medium";
    }
    if (lower === "low") {
        return "Low";
    }
    if (lower === "none") {
        return "None";
    }
    return raw;
}

function categoryCountsForGenes(genes) {
    const counts = { High: 0, Medium: 0, Low: 0, None: 0 };
    (genes || []).forEach((gene) => {
        const category = normalizeCategory(gene?.scoreRow?.Evidence_Category);
        counts[category] = (counts[category] || 0) + 1;
    });
    return counts;
}

function dominantCategoryFromCounts(counts, geneCount) {
    if (!geneCount) {
        return null;
    }
    let best = null;
    let bestCount = -1;
    Object.keys(counts || {}).forEach((category) => {
        const count = counts[category] || 0;
        if (count > bestCount) {
            best = category;
            bestCount = count;
        }
    });
    return best;
}

function leadGeneFromGenes(genes, field = "Evidence_Score") {
    let lead = null;
    let leadScore = -Infinity;
    (genes || []).forEach((gene) => {
        const score = Number(gene?.scoreRow?.[field]);
        if (!Number.isFinite(score)) {
            return;
        }
        if (score > leadScore) {
            lead = gene;
            leadScore = score;
        }
    });
    return lead;
}

function locusRegionFromRow(row) {
    const chr = String(row?.chromosome ?? "").trim();
    const start = Number(row?.start);
    const end = Number(row?.end);
    if (!chr || !Number.isFinite(start) || !Number.isFinite(end)) {
        return null;
    }
    return { chr, start, end };
}

function chromosomeSortKey(chr) {
    const raw = String(chr || "")
        .replace(/^chr/i, "")
        .toUpperCase();
    if (raw === "X") {
        return 23;
    }
    if (raw === "Y") {
        return 24;
    }
    if (raw === "MT" || raw === "M") {
        return 25;
    }
    const number = Number(raw);
    return Number.isFinite(number) ? number : 100;
}

function sameChromosome(a, b) {
    return (
        String(a || "")
            .replace(/^chr/i, "")
            .toLowerCase() ===
        String(b || "")
            .replace(/^chr/i, "")
            .toLowerCase()
    );
}

function regionsOverlap(a, b) {
    if (!a || !b) {
        return false;
    }
    if (!sameChromosome(a.chr, b.chr)) {
        return false;
    }
    const aStart = Number(a.start);
    const aEnd = Number(a.end);
    const bStart = Number(b.start);
    const bEnd = Number(b.end);
    if (
        !Number.isFinite(aStart) ||
        !Number.isFinite(aEnd) ||
        !Number.isFinite(bStart) ||
        !Number.isFinite(bEnd)
    ) {
        return false;
    }
    return aStart <= bEnd && aEnd >= bStart;
}

function buildFieldStatsMap(genes) {
    const map = {};
    GP2_LOCI_PRIORITIZATION_SCORE_FIELDS.forEach(({ field }) => {
        map[field] = gp2LocusFieldScoreStats(genes, field);
    });
    return map;
}

function enrichLocusEntry(entry, { baselineByLocusId = null } = {}) {
    const genes = entry.genes
        .slice()
        .sort((a, b) => a.symbol.localeCompare(b.symbol));
    const fieldStats = buildFieldStatsMap(genes);
    const evidenceStats = fieldStats.Evidence_Score;
    const categoryCounts = categoryCountsForGenes(genes);
    const geneCount = genes.length;
    const highCount = categoryCounts.High || 0;
    const mediumCount = categoryCounts.Medium || 0;
    const highPct = geneCount ? highCount / geneCount : 0;
    const mediumOrHighPct = geneCount
        ? (highCount + mediumCount) / geneCount
        : 0;
    const leadGene = leadGeneFromGenes(genes, "Evidence_Score");
    const regionBp =
        entry.region &&
        Number.isFinite(entry.region.start) &&
        Number.isFinite(entry.region.end)
            ? Math.max(0, entry.region.end - entry.region.start)
            : null;

    const baseline = baselineByLocusId?.get(entry.locusId) || null;
    const baselineHighest = baseline?.evidenceStats?.highest;
    const weightedHighest = evidenceStats?.highest;
    let weightDelta = null;
    if (
        Number.isFinite(baselineHighest) &&
        Number.isFinite(weightedHighest)
    ) {
        weightDelta = weightedHighest - baselineHighest;
    }

    return {
        ...entry,
        genes,
        fieldStats,
        evidenceStats,
        categoryCounts,
        geneCount,
        highCount,
        mediumCount,
        highPct,
        mediumOrHighPct,
        dominantCategory: dominantCategoryFromCounts(categoryCounts, geneCount),
        leadGene,
        leadGeneSymbol: leadGene?.symbol || null,
        leadGeneCategory: normalizeCategory(
            leadGene?.scoreRow?.Evidence_Category
        ),
        leadGeneScore: Number.isFinite(
            Number(leadGene?.scoreRow?.Evidence_Score)
        )
            ? Number(leadGene.scoreRow.Evidence_Score)
            : null,
        regionBp,
        chromosome: entry.region?.chr || null,
        weightDelta,
    };
}

/**
 * Group gene prioritization rows by locus and attach aggregates / composition.
 * Pass `baselineRows` (unweighted) when `rows` are weight-adjusted to compute
 * weightDelta.
 */
export function buildGp2LociPrioritizationModel(
    rows = [],
    { baselineRows = null } = {}
) {
    const byLocus = new Map();
    (rows || []).forEach((row) => {
        const locusId = String(row?.Locus_ID || "").trim();
        // Require a gene symbol up front so we never create empty locus shells
        // from metadata-only rows (those looked like "locus with no gene" after
        // score filtering).
        const symbol = String(row?.Gene || "").trim();
        if (!locusId || !symbol) {
            return;
        }
        let entry = byLocus.get(locusId);
        if (!entry) {
            const region = locusRegionFromRow(row);
            entry = {
                locusId,
                locusNumber:
                    row?.Locus_Number != null &&
                    Number.isFinite(Number(row.Locus_Number))
                        ? Number(row.Locus_Number)
                        : null,
                region,
                regionLabel: region ? formatRegion(region) : locusId,
                genes: [],
            };
            byLocus.set(locusId, entry);
        }
        if (entry.genes.some((gene) => gene.symbol === symbol)) {
            return;
        }
        entry.genes.push({
            symbol,
            scoreRow: row,
            trackGene: null,
            start: null,
            end: null,
            strand: null,
        });
    });

    let baselineByLocusId = null;
    if (Array.isArray(baselineRows) && baselineRows.length) {
        const baselineModel = buildGp2LociPrioritizationModel(baselineRows);
        baselineByLocusId = new Map(
            (baselineModel.loci || []).map((locus) => [locus.locusId, locus])
        );
    }

    const loci = Array.from(byLocus.values())
        .filter((entry) => (entry.genes || []).length > 0)
        .map((entry) => enrichLocusEntry(entry, { baselineByLocusId }))
        .sort((a, b) => {
            if (
                a.locusNumber != null &&
                b.locusNumber != null &&
                a.locusNumber !== b.locusNumber
            ) {
                return a.locusNumber - b.locusNumber;
            }
            return String(a.locusId).localeCompare(String(b.locusId));
        });

    return {
        loci,
        // Workspace Gene scores owns PubMed hit loading; omit that row here.
        evidenceRows: GP2_LOCUS_SUMMARY_EVIDENCE_ROWS.filter(
            (row) => row.field !== "PubMed_Hits"
        ),
        chromosomes: Array.from(
            new Set(loci.map((locus) => locus.chromosome).filter(Boolean))
        ).sort(
            (a, b) => chromosomeSortKey(a) - chromosomeSortKey(b) ||
                String(a).localeCompare(String(b))
        ),
    };
}

export function gp2LociPrioritizationAggregateValue(
    locus,
    scoreType = "highest",
    scoreField = "Evidence_Score"
) {
    const stats =
        locus?.fieldStats?.[scoreField] ||
        (scoreField === "Evidence_Score" ? locus?.evidenceStats : null);
    if (!stats) {
        return null;
    }
    const value = stats[scoreType];
    return Number.isFinite(value) ? value : null;
}

function sortValueForLocus(locus, sortId, filters) {
    const scoreField = filters?.scoreField || "Evidence_Score";
    const scoreType = filters?.scoreType || "highest";
    const compareType = filters?.compareScoreType || "median";
    switch (sortId) {
        case "aggregate":
            return gp2LociPrioritizationAggregateValue(
                locus,
                scoreType,
                scoreField
            );
        case "compareAggregate":
            return gp2LociPrioritizationAggregateValue(
                locus,
                compareType,
                scoreField
            );
        case "spread":
        case "peaked":
            return gp2LociPrioritizationAggregateValue(
                locus,
                "spread",
                scoreField
            );
        case "balanced": {
            const spread = gp2LociPrioritizationAggregateValue(
                locus,
                "spread",
                scoreField
            );
            return spread == null ? null : -spread;
        }
        case "geneCount":
            return locus?.geneCount ?? 0;
        case "highPct":
            return locus?.highPct ?? 0;
        case "mediumOrHighPct":
            return locus?.mediumOrHighPct ?? 0;
        case "weightDelta":
            return locus?.weightDelta;
        case "locusNumber":
            return locus?.locusNumber;
        case "chromosome":
            return chromosomeSortKey(locus?.chromosome);
        case "regionSize":
            return locus?.regionBp;
        default:
            return gp2LociPrioritizationAggregateValue(
                locus,
                scoreType,
                scoreField
            );
    }
}

function compareNullableNumbers(a, b, ascending = false) {
    const aNull = a == null || !Number.isFinite(Number(a));
    const bNull = b == null || !Number.isFinite(Number(b));
    if (aNull && bNull) {
        return 0;
    }
    if (aNull) {
        return 1;
    }
    if (bNull) {
        return -1;
    }
    if (Number(a) === Number(b)) {
        return 0;
    }
    const cmp = Number(a) > Number(b) ? 1 : -1;
    return ascending ? cmp : -cmp;
}

export function gp2LociPrioritizationDefaultFilters() {
    return {
        scoreField: "Evidence_Score",
        scoreType: "highest",
        compareScoreType: "median",
        minScore: null,
        minGeneCount: 1,
        minHighGenes: 0,
        minMediumOrHighGenes: 0,
        requireHasHigh: false,
        excludeAllLowNone: false,
        dominantCategory: "",
        leadGeneCategory: "",
        leadGeneMinScore: 0,
        chromosome: "",
        minRegionBp: 0,
        maxRegionBp: 0,
        locusNumberMin: 0,
        locusNumberMax: 0,
        overlapCurrentRegion: false,
        weightImprovedOnly: false,
        pinnedOnly: false,
        // Filter uses scoreType + minScore; compareScoreType drives default sort.
        sortPrimary: "compareAggregate",
        sortSecondary: "aggregate",
        sortAscending: false,
    };
}

/**
 * Filter + sort loci with the full prioritization rule set.
 *
 * Score thresholds apply to the locus aggregate only (highest / lowest /
 * average / median / spread of the selected field). Matching loci keep their
 * full gene lists — genes are never stripped by the score slider.
 */
export function filterGp2LociPrioritization(
    loci = [],
    filters = {},
    { searchRegion = null, pinnedLocusIds = [] } = {}
) {
    const opts = {
        ...gp2LociPrioritizationDefaultFilters(),
        ...(filters || {}),
    };
    const pinned = new Set(
        (pinnedLocusIds || []).map((id) => String(id || "").trim()).filter(Boolean)
    );
    const scoreField = opts.scoreField || "Evidence_Score";
    const scoreType = opts.scoreType || "highest";
    const threshold =
        opts.minScore == null || !Number.isFinite(Number(opts.minScore))
            ? null
            : Number(opts.minScore);
    const minGeneCount = Math.max(
        1,
        Number.isFinite(Number(opts.minGeneCount))
            ? Number(opts.minGeneCount)
            : 1
    );

    const filtered = (loci || []).filter((locus) => {
        // Never keep empty locus shells.
        const geneCount = Array.isArray(locus?.genes)
            ? locus.genes.length
            : Number(locus?.geneCount) || 0;
        if (geneCount < minGeneCount) {
            return false;
        }

        // Locus-level score gate (aggregate of all genes, not per-gene drop).
        const aggregate = gp2LociPrioritizationAggregateValue(
            locus,
            scoreType,
            scoreField
        );
        if (threshold != null) {
            if (aggregate == null || aggregate < threshold) {
                return false;
            }
        }
        if ((locus.highCount || 0) < Number(opts.minHighGenes || 0)) {
            return false;
        }
        if (
            (locus.highCount || 0) + (locus.mediumCount || 0) <
            Number(opts.minMediumOrHighGenes || 0)
        ) {
            return false;
        }
        if (opts.requireHasHigh && !(locus.highCount > 0)) {
            return false;
        }
        if (opts.excludeAllLowNone) {
            const onlyWeak =
                (locus.highCount || 0) + (locus.mediumCount || 0) === 0;
            if (onlyWeak) {
                return false;
            }
        }
        if (
            opts.dominantCategory &&
            locus.dominantCategory !== opts.dominantCategory
        ) {
            return false;
        }
        if (
            opts.leadGeneCategory &&
            locus.leadGeneCategory !== opts.leadGeneCategory
        ) {
            return false;
        }
        if (Number(opts.leadGeneMinScore) > 0) {
            const leadScore = Number(locus.leadGeneScore);
            if (
                !Number.isFinite(leadScore) ||
                leadScore < Number(opts.leadGeneMinScore)
            ) {
                return false;
            }
        }
        if (opts.chromosome && !sameChromosome(locus.chromosome, opts.chromosome)) {
            return false;
        }
        if (Number(opts.minRegionBp) > 0) {
            if (
                locus.regionBp == null ||
                locus.regionBp < Number(opts.minRegionBp)
            ) {
                return false;
            }
        }
        if (Number(opts.maxRegionBp) > 0) {
            if (
                locus.regionBp == null ||
                locus.regionBp > Number(opts.maxRegionBp)
            ) {
                return false;
            }
        }
        if (Number(opts.locusNumberMin) > 0) {
            if (
                locus.locusNumber == null ||
                locus.locusNumber < Number(opts.locusNumberMin)
            ) {
                return false;
            }
        }
        if (Number(opts.locusNumberMax) > 0) {
            if (
                locus.locusNumber == null ||
                locus.locusNumber > Number(opts.locusNumberMax)
            ) {
                return false;
            }
        }
        if (opts.overlapCurrentRegion) {
            if (!regionsOverlap(locus.region, searchRegion)) {
                return false;
            }
        }
        if (opts.weightImprovedOnly) {
            if (!(Number(locus.weightDelta) > 0)) {
                return false;
            }
        }
        if (opts.pinnedOnly && !pinned.has(locus.locusId)) {
            return false;
        }
        return true;
    });

    const primary = opts.sortPrimary || "aggregate";
    const secondary = opts.sortSecondary || "none";
    const ascending = Boolean(opts.sortAscending);
    // Peaked/balanced encode direction in the sort value; keep desc for peaked.
    const primaryAscending =
        primary === "balanced" ? false : primary === "peaked" ? false : ascending;

    return filtered.slice().sort((a, b) => {
        const aPinned = pinned.has(a.locusId) ? 1 : 0;
        const bPinned = pinned.has(b.locusId) ? 1 : 0;
        if (aPinned !== bPinned) {
            return bPinned - aPinned;
        }

        const primaryCmp = compareNullableNumbers(
            sortValueForLocus(a, primary, opts),
            sortValueForLocus(b, primary, opts),
            primaryAscending
        );
        if (primaryCmp !== 0) {
            return primaryCmp;
        }

        if (secondary && secondary !== "none") {
            const secondaryCmp = compareNullableNumbers(
                sortValueForLocus(a, secondary, opts),
                sortValueForLocus(b, secondary, opts),
                false
            );
            if (secondaryCmp !== 0) {
                return secondaryCmp;
            }
        }

        if (
            a.locusNumber != null &&
            b.locusNumber != null &&
            a.locusNumber !== b.locusNumber
        ) {
            return a.locusNumber - b.locusNumber;
        }
        return String(a.locusId).localeCompare(String(b.locusId));
    });
}

export function gp2LociPrioritizationSliderMax(
    loci = [],
    scoreType = "highest",
    scoreField = "Evidence_Score"
) {
    let max = 0;
    (loci || []).forEach((locus) => {
        const value = gp2LociPrioritizationAggregateValue(
            locus,
            scoreType,
            scoreField
        );
        if (value != null) {
            max = Math.max(max, value);
        }
    });
    return max > 0 ? max : 1;
}

export function gp2LociPrioritizationSliderMin(
    loci = [],
    scoreType = "highest",
    scoreField = "Evidence_Score"
) {
    let min = null;
    (loci || []).forEach((locus) => {
        const value = gp2LociPrioritizationAggregateValue(
            locus,
            scoreType,
            scoreField
        );
        if (value == null) {
            return;
        }
        if (min == null || value < min) {
            min = value;
        }
    });
    return min == null ? 0 : min;
}
