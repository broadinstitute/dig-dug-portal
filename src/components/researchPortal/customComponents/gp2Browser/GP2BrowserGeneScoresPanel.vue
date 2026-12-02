<template>
    <div class="gp2-gene-scores">
        <p v-if="!displayLoci.length" class="gp2-gene-scores-meta">
            No gene scores in this search region.
        </p>

        <div
            v-if="displayLoci.length && visibleEvidenceRows.length"
            class="gp2-gene-scores-board"
        >
            <!--
              One flex row: sticky labels + per-locus columns.
              Header and gene matrix share the same locus column so they
              cannot drift apart (separate title/matrix rows caused misalignment).
            -->
            <div class="gp2-gene-scores-aligned">
                <div class="gp2-gene-scores-row-labels" aria-hidden="true">
                    <div class="gp2-gene-scores-title-spacer"></div>
                    <div class="gp2-gene-scores-gene-head-spacer">Genes</div>
                    <div
                        v-for="evidence in visibleEvidenceRows"
                        :key="`label-${evidence.field}`"
                        class="gp2-gene-scores-row-label"
                    >
                        {{ evidence.label }}
                    </div>
                </div>

                <div class="gp2-gene-scores-loci">
                    <section
                        v-for="locus in displayLoci"
                        :key="locus.locusId"
                        class="gp2-gene-scores-locus"
                    >
                        <header class="gp2-gene-scores-locus-head">
                            <div class="gp2-gene-scores-locus-head-text">
                                <button
                                    v-if="showPinControls"
                                    type="button"
                                    class="gp2-gene-scores-locus-pin"
                                    :class="{
                                        'is-pinned': isLocusPinned(locus),
                                    }"
                                    :title="
                                        isLocusPinned(locus)
                                            ? 'Unpin locus'
                                            : 'Pin locus'
                                    "
                                    :aria-pressed="
                                        isLocusPinned(locus) ? 'true' : 'false'
                                    "
                                    @click="$emit('toggle-pin', locus.locusId)"
                                >
                                    {{ isLocusPinned(locus) ? "★" : "☆" }}
                                </button>
                                <h3>
                                    Locus
                                    {{
                                        locus.locusNumber != null
                                            ? locus.locusNumber
                                            : ""
                                    }}
                                </h3>
                                <button
                                    v-if="canNavigateLocusRegion(locus)"
                                    type="button"
                                    class="gp2-gene-scores-locus-region"
                                    :title="`Search ${locus.regionLabel}`"
                                    @click="onLocusRegionClick(locus)"
                                >
                                    {{ locus.regionLabel }}
                                </button>
                                <span v-else>{{ locus.regionLabel }}</span>
                                <span
                                    v-if="locusMetaLabel(locus)"
                                    class="gp2-gene-scores-locus-meta"
                                >
                                    {{ locusMetaLabel(locus) }}
                                </span>
                            </div>
                            <div
                                v-if="showLocusBar"
                                class="gp2-gene-scores-locus-bar"
                                aria-hidden="true"
                            ></div>
                        </header>
                        <div
                            class="gp2-gene-scores-matrix"
                            :style="{
                                gridTemplateColumns: locusGridColumns(locus),
                                gridTemplateRows: matrixRowTemplate,
                            }"
                        >
                            <button
                                v-for="gene in locus.genes"
                                :key="`gh-${locus.locusId}-${gene.symbol}`"
                                type="button"
                                class="gp2-gene-scores-gene-col-head"
                                :class="{
                                    'is-clickable': canHighlightGene(gene),
                                    'is-highlighted': isGeneHighlighted(gene),
                                    'is-static': isStaticGeneLabel(gene),
                                }"
                                :disabled="isGeneButtonDisabled(gene)"
                                :title="geneHighlightTitle(gene)"
                                @click="onGeneClick(gene)"
                            >
                                {{ geneLabel(gene) }}
                            </button>
                            <div
                                v-for="cell in matrixCells(locus)"
                                :key="cell.key"
                                class="gp2-gene-scores-cell"
                            >
                                <button
                                    v-if="isPubmedHitsCell(cell)"
                                    type="button"
                                    class="gp2-gene-scores-pill gp2-gene-scores-pill--hits"
                                    :class="
                                        pillClass(cell.evidence, cell.scoreRow)
                                    "
                                    :style="
                                        pillStyle(cell.evidence, cell.scoreRow)
                                    "
                                    :title="pubmedHitsTitle(cell)"
                                    @click="onPubmedHitsClick(cell)"
                                >
                                    {{
                                        cellDisplay(
                                            cell.evidence,
                                            cell.scoreRow
                                        )
                                    }}
                                </button>
                                <span
                                    v-else
                                    class="gp2-gene-scores-pill"
                                    :class="
                                        pillClass(cell.evidence, cell.scoreRow)
                                    "
                                    :style="
                                        pillStyle(cell.evidence, cell.scoreRow)
                                    "
                                >
                                    {{
                                        cellDisplay(
                                            cell.evidence,
                                            cell.scoreRow
                                        )
                                    }}
                                </span>
                            </div>
                        </div>
                    </section>
                </div>
            </div>
        </div>

        <p
            v-else-if="displayLoci.length && !visibleEvidenceRows.length"
            class="gp2-gene-scores-footnote"
        >
            Turn on at least one score column in the Gene scores drawer.
        </p>

        <p
            v-if="showUnmappedGeneFootnote && hasUnmappedGenes"
            class="gp2-gene-scores-footnote"
        >
            * Gene symbol has no match in the loaded gene track for this region.
        </p>
    </div>
</template>

<script>
import {
    locusSummaryCategoryColor,
    locusSummaryEvidenceCell,
    locusSummaryNormColor,
} from "./gp2BrowserLocusSummaryApi.js";

const COL_W = 88;
const GENE_HEAD_H = 28;
const ROW_H = 36;

export default {
    name: "GP2BrowserGeneScoresPanel",
    props: {
        model: {
            type: Object,
            required: true,
        },
        /** Evidence field ids currently shown (drawer toggles). */
        visibleFields: {
            type: Array,
            default: null,
        },
        /** Active gene-region highlights from plot markers. */
        geneRegionMarkers: {
            type: Array,
            default: () => [],
        },
        /** Bar under the locus title spanning that locus's gene columns. */
        showLocusBar: {
            type: Boolean,
            default: false,
        },
        showPinControls: {
            type: Boolean,
            default: false,
        },
        pinnedLocusIds: {
            type: Array,
            default: () => [],
        },
        /** Optional `(locus) => string` for extra head meta (aggregates, etc.). */
        locusMetaFormatter: {
            type: Function,
            default: null,
        },
        /**
         * When false (e.g. Tools → Loci prioritization), skip gene-track match
         * asterisks and the matching footnote — that view is not workspace-scoped.
         */
        showUnmappedGeneFootnote: {
            type: Boolean,
            default: true,
        },
    },
    computed: {
        displayLoci() {
            return (this.model?.loci || []).filter(
                (locus) => Array.isArray(locus?.genes) && locus.genes.length > 0
            );
        },
        visibleEvidenceRows() {
            const rows = this.model?.evidenceRows || [];
            if (!Array.isArray(this.visibleFields)) {
                return rows;
            }
            const allowed = new Set(this.visibleFields);
            return rows.filter((row) => allowed.has(row.field));
        },
        matrixRowTemplate() {
            const evidenceRows = this.visibleEvidenceRows.length;
            return `${GENE_HEAD_H}px repeat(${evidenceRows}, ${ROW_H}px)`;
        },
        hasUnmappedGenes() {
            return this.displayLoci.some((locus) =>
                locus.genes.some((gene) => !gene.trackGene)
            );
        },
        highlightedGeneNames() {
            return new Set(
                (this.geneRegionMarkers || [])
                    .map((marker) =>
                        String(
                            marker?.geneName ||
                                marker?.gene_name ||
                                marker?.symbol ||
                                ""
                        )
                            .trim()
                            .toUpperCase()
                    )
                    .filter(Boolean)
            );
        },
    },
    methods: {
        locusGridColumns(locus) {
            const count = Math.max(locus?.genes?.length || 0, 1);
            return `repeat(${count}, ${COL_W}px)`;
        },
        geneLabel(gene) {
            const symbol = String(gene?.symbol || "").trim();
            if (
                this.showUnmappedGeneFootnote &&
                symbol &&
                !gene?.trackGene
            ) {
                return `${symbol}*`;
            }
            return symbol;
        },
        canHighlightGene(gene) {
            return (
                Boolean(gene?.symbol) &&
                Number.isFinite(Number(gene?.start)) &&
                Number.isFinite(Number(gene?.end)) &&
                Number(gene.start) !== Number(gene.end)
            );
        },
        isStaticGeneLabel(gene) {
            return !this.canHighlightGene(gene) && !this.showUnmappedGeneFootnote;
        },
        isGeneButtonDisabled(gene) {
            if (this.canHighlightGene(gene)) {
                return false;
            }
            // Loci prioritization: plain labels, not "missing track" errors.
            return this.showUnmappedGeneFootnote;
        },
        isGeneHighlighted(gene) {
            const key = String(gene?.symbol || "")
                .trim()
                .toUpperCase();
            return Boolean(key) && this.highlightedGeneNames.has(key);
        },
        geneHighlightTitle(gene) {
            if (!this.canHighlightGene(gene)) {
                return this.showUnmappedGeneFootnote
                    ? `${gene.symbol} (no gene-track match)`
                    : String(gene?.symbol || "");
            }
            return this.isGeneHighlighted(gene)
                ? `Clear highlight for ${gene.symbol}`
                : `Highlight ${gene.symbol} on genes track and plots`;
        },
        onGeneClick(gene) {
            if (!this.canHighlightGene(gene)) {
                return;
            }
            this.$emit("toggle-gene-region", {
                geneName: gene.symbol,
                start: Number(gene.start),
                end: Number(gene.end),
            });
        },
        canNavigateLocusRegion(locus) {
            const region = locus?.region;
            return (
                Boolean(region) &&
                Number.isFinite(Number(region.start)) &&
                Number.isFinite(Number(region.end))
            );
        },
        onLocusRegionClick(locus) {
            if (!this.canNavigateLocusRegion(locus)) {
                return;
            }
            this.$emit("navigate-region", {
                chr: String(locus.region.chr),
                start: Number(locus.region.start),
                end: Number(locus.region.end),
            });
        },
        isLocusPinned(locus) {
            const id = String(locus?.locusId || "").trim();
            return Boolean(id) && (this.pinnedLocusIds || []).includes(id);
        },
        locusMetaLabel(locus) {
            if (typeof this.locusMetaFormatter !== "function") {
                return "";
            }
            return String(this.locusMetaFormatter(locus) || "").trim();
        },
        matrixCells(locus) {
            const cells = [];
            this.visibleEvidenceRows.forEach((evidence) => {
                (locus.genes || []).forEach((gene) => {
                    cells.push({
                        key: `${locus.locusId}-${evidence.field}-${gene.symbol}`,
                        evidence,
                        scoreRow: gene.scoreRow,
                    });
                });
            });
            return cells;
        },
        cellDisplay(evidence, scoreRow) {
            return locusSummaryEvidenceCell(scoreRow, evidence).display;
        },
        pillClass(evidence, scoreRow) {
            const cell = locusSummaryEvidenceCell(scoreRow, evidence);
            if (cell.display === "—") {
                return "is-empty";
            }
            if (cell.kind === "category") {
                return "is-category";
            }
            return "";
        },
        pillStyle(evidence, scoreRow) {
            const cell = locusSummaryEvidenceCell(scoreRow, evidence);
            if (cell.display === "—") {
                return {};
            }
            if (cell.kind === "category") {
                return {
                    background: locusSummaryCategoryColor(cell.value),
                    color: "#fff",
                };
            }
            if (cell.kind === "norm") {
                const bg = locusSummaryNormColor(cell.value);
                return {
                    background: bg,
                    color: Number(cell.value) >= 0.55 ? "#fff" : "#1f3d2a",
                };
            }
            if (cell.kind === "score") {
                return {
                    background: locusSummaryNormColor(
                        Math.min(1, Number(cell.value) / 5)
                    ),
                    color: "#1f3d2a",
                };
            }
            if (cell.kind === "count") {
                return {
                    background: "#eef4fb",
                    color: "#1b365d",
                };
            }
            return {};
        },
        isPubmedHitsCell(cell) {
            if (cell?.evidence?.field !== "PubMed_Hits") {
                return false;
            }
            const display = locusSummaryEvidenceCell(
                cell.scoreRow,
                cell.evidence
            );
            return display.display !== "—" && display.value != null;
        },
        pubmedHitsTitle(cell) {
            const gene = String(
                cell?.scoreRow?.Gene || cell?.gene?.symbol || ""
            ).trim();
            const count = locusSummaryEvidenceCell(
                cell.scoreRow,
                cell.evidence
            ).value;
            if (!gene) {
                return "Open PubMed papers";
            }
            if (Number.isFinite(Number(count))) {
                return `Open PubMed papers for ${gene} (${Number(
                    count
                ).toLocaleString()} hit${Number(count) === 1 ? "" : "s"})`;
            }
            return `Open PubMed papers for ${gene}`;
        },
        onPubmedHitsClick(cell) {
            const gene = String(cell?.scoreRow?.Gene || "").trim();
            if (!gene) {
                return;
            }
            const hitCount = locusSummaryEvidenceCell(
                cell.scoreRow,
                cell.evidence
            ).value;
            this.$emit("open-pubmed-hits", {
                gene,
                hitCount: Number.isFinite(Number(hitCount))
                    ? Number(hitCount)
                    : null,
            });
        },
    },
};
</script>

<style scoped>
.gp2-gene-scores {
    --gs-label-w: 150px;
    --gs-gene-h: 28px;
    --gs-row-h: 36px;
    display: flex;
    flex-direction: column;
    gap: 10px;
    width: 100%;
}

.gp2-gene-scores-meta {
    margin: 0;
    font-size: 13px;
    font-weight: 600;
    color: var(--cfde-ink, #33363d);
}

.gp2-gene-scores-board {
    display: flex;
    flex-direction: column;
    gap: 0;
    width: 100%;
    overflow-x: auto;
    padding-bottom: 6px;
}

.gp2-gene-scores-aligned {
    display: flex;
    align-items: flex-start;
    gap: 8px;
    min-width: max-content;
}

.gp2-gene-scores-row-labels {
    box-sizing: border-box;
    flex: 0 0 var(--gs-label-w);
    display: flex;
    flex-direction: column;
    position: sticky;
    left: 0;
    z-index: 2;
    background: #fff;
}

.gp2-gene-scores-title-spacer {
    box-sizing: border-box;
    min-height: 52px;
    margin-bottom: 8px;
}

.gp2-gene-scores-gene-head-spacer {
    box-sizing: border-box;
    display: flex;
    align-items: flex-end;
    height: var(--gs-gene-h);
    padding: 0 8px 4px 0;
    font-size: 11px;
    font-weight: 700;
    line-height: 1.2;
    color: var(--cfde-blue, #2c5c97);
}

.gp2-gene-scores-row-label {
    box-sizing: border-box;
    display: flex;
    align-items: center;
    height: var(--gs-row-h);
    padding: 0 8px 0 0;
    font-size: 12px;
    font-weight: 600;
    line-height: 1.2;
    color: var(--cfde-muted, #6b6b6b);
    border-bottom: 1px solid #f0eee8;
}

.gp2-gene-scores-loci {
    display: flex;
    align-items: flex-start;
    gap: 14px;
    flex: 1 1 auto;
}

.gp2-gene-scores-locus {
    box-sizing: border-box;
    flex: 0 0 auto;
    border: none;
    background: #fff;
    padding: 0;
}

.gp2-gene-scores-locus-head {
    box-sizing: border-box;
    display: flex;
    flex-direction: column;
    align-items: stretch;
    gap: 6px;
    min-height: 52px;
    margin-bottom: 8px;
    padding: 0 2px;
}

.gp2-gene-scores-locus-head-text {
    display: flex;
    flex-direction: row;
    flex-wrap: nowrap;
    align-items: baseline;
    gap: 8px;
    max-width: 100%;
    overflow: hidden;
}

.gp2-gene-scores-locus-bar {
    width: 100%;
    height: 4px;
    border-radius: 999px;
    background: var(--cfde-blue, #2c5c97);
    opacity: 0.55;
}

.gp2-gene-scores-locus-head h3 {
    margin: 0;
    font-size: 14px;
    font-weight: 700;
    line-height: 1.2;
    color: var(--cfde-ink, #33363d);
}

.gp2-gene-scores-locus-pin {
    margin: 0;
    padding: 0 2px;
    border: 0;
    background: transparent;
    color: #c5cad1;
    font-size: 14px;
    line-height: 1;
    cursor: pointer;
}

.gp2-gene-scores-locus-pin.is-pinned,
.gp2-gene-scores-locus-pin:hover {
    color: #e0a800;
}

.gp2-gene-scores-locus-region {
    margin: 0;
    padding: 0;
    border: 0;
    background: transparent;
    font-size: 11px;
    font-weight: 600;
    line-height: 1.2;
    color: var(--cfde-blue, #2c5c97);
    text-decoration: underline;
    cursor: pointer;
}

.gp2-gene-scores-locus-region:hover {
    color: var(--cfde-ink, #1b365d);
}

.gp2-gene-scores-locus-meta {
    min-width: 0;
    overflow: hidden;
    font-size: 11px;
    font-weight: 600;
    color: var(--cfde-muted, #6b6b6b);
    white-space: nowrap;
    text-overflow: ellipsis;
}

.gp2-gene-scores-locus-head span {
    font-size: 11px;
    line-height: 1.2;
    color: var(--cfde-muted, #6b6b6b);
}

.gp2-gene-scores-matrix {
    display: grid;
    column-gap: 6px;
    row-gap: 0;
}

.gp2-gene-scores-gene-col-head {
    box-sizing: border-box;
    display: flex;
    align-items: flex-end;
    justify-content: center;
    width: 100%;
    height: var(--gs-gene-h);
    margin: 0;
    padding: 0 0 4px;
    border: 0;
    background: transparent;
    text-align: center;
    font-size: 11px;
    font-weight: 700;
    line-height: 1.2;
    color: var(--cfde-blue, #2c5c97);
}

.gp2-gene-scores-gene-col-head.is-clickable {
    cursor: pointer;
    text-decoration: underline;
    text-decoration-thickness: 1px;
    text-underline-offset: 2px;
}

.gp2-gene-scores-gene-col-head.is-clickable:hover {
    color: var(--cfde-ink, #1b365d);
}

.gp2-gene-scores-gene-col-head.is-highlighted {
    color: #d32f2f;
}

.gp2-gene-scores-gene-col-head:disabled {
    cursor: default;
    opacity: 0.72;
    text-decoration: none;
}

.gp2-gene-scores-gene-col-head.is-static,
.gp2-gene-scores-gene-col-head.is-static:disabled {
    opacity: 1;
    cursor: default;
    text-decoration: none;
}

.gp2-gene-scores-cell {
    box-sizing: border-box;
    display: flex;
    align-items: center;
    justify-content: center;
    height: var(--gs-row-h);
    border-bottom: 1px solid #f0eee8;
}

.gp2-gene-scores-pill {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    min-width: 52px;
    max-width: 100%;
    padding: 4px 8px;
    border: 0;
    border-radius: 999px;
    font-size: 11px;
    font-weight: 700;
    line-height: 1.2;
    background: #eef2f0;
    color: #1f3d2a;
    text-align: center;
}

.gp2-gene-scores-pill--hits {
    cursor: pointer;
    text-decoration: underline;
    text-decoration-thickness: 1px;
    text-underline-offset: 2px;
}

.gp2-gene-scores-pill--hits:hover {
    filter: brightness(0.96);
}

.gp2-gene-scores-pill.is-empty {
    background: transparent;
    color: #9aa3ad;
    font-weight: 600;
}

.gp2-gene-scores-pill.is-category {
    text-transform: uppercase;
    letter-spacing: 0.02em;
}

.gp2-gene-scores-footnote {
    margin: 0;
    font-size: 12px;
    color: var(--cfde-muted, #6b6b6b);
}
</style>
