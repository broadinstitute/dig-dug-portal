<template>
    <div
        class="gp2-gwas-vs-qtl-drawer"
        data-gp2-download-section="gwas-vs-qtl"
    >
        <p class="vks-ui-intro">
            Compare GWAS and QTL effect sizes and significance for variants that
            appear in both. Points use the Associations and QTL filters currently
            active in the workspace (change QTL type/tissue/gene filters in the
            QTL evidences drawer).
        </p>

        <div v-if="associationsLoading || qtlLoading" class="vks-ui-status">
            Loading compare data…
        </div>
        <div
            v-else-if="associationsError || qtlError"
            class="vks-ui-error"
            role="alert"
        >
            {{ associationsError || qtlError }}
        </div>
        <template v-else>
            <p class="vks-ui-status">
                {{ comparePoints.length.toLocaleString() }} overlapping
                variant{{ comparePoints.length === 1 ? "" : "s" }}
                ({{ associationRowCount.toLocaleString() }} GWAS ·
                {{ qtlRowCount.toLocaleString() }} QTL after filters)
            </p>

            <div
                v-if="!comparePoints.length"
                class="vks-ui-status"
                role="status"
            >
                No overlapping variants between the current GWAS and QTL
                selections.
            </div>
            <template v-else>
                <div
                    class="gp2-gwas-vs-qtl-legend"
                    data-gp2-download-include="legend"
                    aria-label="LD color legend"
                >
                    <span class="gp2-gwas-vs-qtl-legend-item">
                        <span
                            class="gp2-gwas-vs-qtl-legend-dot"
                            style="background-color: #82409950"
                        ></span>
                        r2 == 1
                    </span>
                    <span class="gp2-gwas-vs-qtl-legend-item">
                        <span
                            class="gp2-gwas-vs-qtl-legend-dot"
                            style="background-color: #d0363350"
                        ></span>
                        ≥ 0.8
                    </span>
                    <span class="gp2-gwas-vs-qtl-legend-item">
                        <span
                            class="gp2-gwas-vs-qtl-legend-dot"
                            style="background-color: #ee982d50"
                        ></span>
                        ≥ 0.6
                    </span>
                    <span class="gp2-gwas-vs-qtl-legend-item">
                        <span
                            class="gp2-gwas-vs-qtl-legend-dot"
                            style="background-color: #4db05250"
                        ></span>
                        ≥ 0.4
                    </span>
                    <span class="gp2-gwas-vs-qtl-legend-item">
                        <span
                            class="gp2-gwas-vs-qtl-legend-dot"
                            style="background-color: #32afd550"
                        ></span>
                        ≥ 0.2
                    </span>
                    <span class="gp2-gwas-vs-qtl-legend-item">
                        <span
                            class="gp2-gwas-vs-qtl-legend-dot"
                            style="background-color: #2074b650"
                        ></span>
                        &gt; 0
                    </span>
                    <span class="gp2-gwas-vs-qtl-legend-item">
                        <span
                            class="gp2-gwas-vs-qtl-legend-dot"
                            style="background-color: #33333320"
                        ></span>
                        No data
                    </span>
                </div>
                <div class="gp2-gwas-vs-qtl-plots-row">
                    <section class="gp2-gwas-vs-qtl-plot-section">
                        <h4 class="gp2-gwas-vs-qtl-plot-title">GWAS β vs QTL β</h4>
                        <div
                            ref="betaPlotWrap"
                            class="gp2-gwas-vs-qtl-plot-wrap"
                        >
                            <canvas
                                ref="betaCanvas"
                                class="gp2-gwas-vs-qtl-canvas"
                                :class="{ 'is-dot-hover': Boolean(hoveredVariantId) }"
                                @mousemove="onPlotMouseMove('beta', $event)"
                                @mouseleave="onPlotMouseLeave('beta')"
                                @click="onPlotClick('beta', $event)"
                            ></canvas>
                            <div
                                ref="betaTooltip"
                                class="gp2-gwas-vs-qtl-plot-tooltip hidden"
                            ></div>
                        </div>
                    </section>
                    <section class="gp2-gwas-vs-qtl-plot-section">
                        <h4 class="gp2-gwas-vs-qtl-plot-title">
                            GWAS −log10(P) vs QTL −log10(P)
                        </h4>
                        <div
                            ref="pvalPlotWrap"
                            class="gp2-gwas-vs-qtl-plot-wrap"
                        >
                            <canvas
                                ref="pvalCanvas"
                                class="gp2-gwas-vs-qtl-canvas"
                                :class="{ 'is-dot-hover': Boolean(hoveredVariantId) }"
                                @mousemove="onPlotMouseMove('pval', $event)"
                                @mouseleave="onPlotMouseLeave('pval')"
                                @click="onPlotClick('pval', $event)"
                            ></canvas>
                            <div
                                ref="pvalTooltip"
                                class="gp2-gwas-vs-qtl-plot-tooltip hidden"
                            ></div>
                        </div>
                    </section>
                </div>
                <GP2BrowserGwasVsQtlTable
                    :rows="comparePoints"
                    :starred-variant-ids="starredVariantIds"
                    :utils="utils"
                    @toggle-star-variant="$emit('toggle-star-variant', $event)"
                />
            </template>
        </template>
    </div>
</template>

<script>
import {
    filterQtlRows,
    filterQtlRowsByDeselectedGenes,
    filterQtlRowsByGenes,
    filterQtlRowsByPValueMax,
} from "./gp2BrowserQtlApi.js";
import { buildGwasQtlComparePoints } from "./gp2BrowserGwasQtlCompare.js";
import {
    addMissingStarredAssociationRows,
    stripZoomRefetchedRows,
} from "./gp2BrowserAssociationsDownsample.js";
import plotUtils from "@/utils/plotUtils.js";
import { getLdDotColor } from "../kpVariantSifter/variantSifterPlotShared.js";
import { clampAnchoredPopupPosition } from "../kpVariantSifter/variantSifterPopupPosition.js";
import { isVariantStarred } from "../kpVariantSifter/variantSifterPlotMarkers.js";
import GP2BrowserGwasVsQtlTable from "./GP2BrowserGwasVsQtlTable.vue";

const PLOT_MARGIN = { top: 20, right: 20, bottom: 44, left: 56 };
const PLOT_SIZE_PX = 400;
const DOT_RADIUS = 3.5;
const HIT_RADIUS = 7;
const HOVER_STROKE = "#FF0000";
/** Match Associations star/dot proportion, sized for this CSS-pixel scatter. */
const STAR_OUTER_RADIUS = DOT_RADIUS * 1.4;
const STAR_INNER_RADIUS = DOT_RADIUS * 0.85;
const STAR_SPIKES = 5;

function renderCompareStarDot(ctx, x, y, color) {
    // plotUtils.renderStar(ctx, cx, cy, spikes, outerR, innerR, stroke, fill)
    // Keep spikes as an integer — fractional counts leave a stray spike.
    plotUtils.renderStar(
        ctx,
        x,
        y,
        STAR_SPIKES,
        STAR_OUTER_RADIUS,
        STAR_INNER_RADIUS,
        color,
        color
    );
}

function niceExtent(values, padFraction = 0.08) {
    const finite = values.filter((value) => Number.isFinite(value));
    if (!finite.length) {
        return { min: -1, max: 1 };
    }
    let min = Math.min(...finite);
    let max = Math.max(...finite);
    if (min === max) {
        const pad = Math.max(Math.abs(min) * 0.1, 0.1);
        return { min: min - pad, max: max + pad };
    }
    const pad = (max - min) * padFraction;
    return { min: min - pad, max: max + pad };
}

export default {
    name: "GP2BrowserGwasVsQtlDrawer",
    components: {
        GP2BrowserGwasVsQtlTable,
    },
    props: {
        associationsState: {
            type: Object,
            default: () => ({
                loading: false,
                error: null,
                rows: [],
            }),
        },
        qtlState: {
            type: Object,
            default: () => ({
                loading: false,
                error: null,
                rawRows: [],
                downsampledRows: [],
                selectedTypes: [],
                selectedTissues: [],
                selectedGenes: [],
                deselectedGenes: [],
                pValueMax: "",
            }),
        },
        plotMarkers: {
            type: Object,
            default: () => ({
                starredVariants: [],
            }),
        },
        utils: {
            type: Object,
            default: null,
        },
    },
    data() {
        return {
            hoveredVariantId: null,
            hoveredPlotKey: null,
            hoverTooltipX: 0,
            hoverTooltipY: 0,
            betaDotPositions: [],
            pvalDotPositions: [],
        };
    },
    computed: {
        associationsLoading() {
            return Boolean(this.associationsState?.loading);
        },
        associationsError() {
            return this.associationsState?.error || null;
        },
        qtlLoading() {
            return Boolean(this.qtlState?.loading);
        },
        qtlError() {
            return this.qtlState?.error || null;
        },
        associationRows() {
            const baseline = stripZoomRefetchedRows(
                this.associationsState?.rows || []
            );
            return addMissingStarredAssociationRows(
                baseline,
                this.plotMarkers?.starredVariants
            );
        },
        associationRowCount() {
            return this.associationRows.length;
        },
        filteredQtlRows() {
            const typeTissueFiltered = filterQtlRows(
                this.qtlState?.downsampledRows || [],
                {
                    types: this.qtlState?.selectedTypes || [],
                    tissues: this.qtlState?.selectedTissues || [],
                }
            );
            const geneFiltered = filterQtlRowsByGenes(
                typeTissueFiltered,
                this.qtlState?.selectedGenes
            );
            const pFiltered = filterQtlRowsByPValueMax(
                geneFiltered,
                this.qtlState?.pValueMax
            );
            return filterQtlRowsByDeselectedGenes(
                pFiltered,
                this.qtlState?.deselectedGenes
            );
        },
        qtlRowCount() {
            return this.filteredQtlRows.length;
        },
        comparePoints() {
            return buildGwasQtlComparePoints(
                this.associationRows,
                this.filteredQtlRows
            );
        },
        starredVariantIds() {
            return (this.plotMarkers?.starredVariants || [])
                .map((entry) => String(entry?.variantId || "").trim())
                .filter(Boolean);
        },
        starredVariants() {
            return this.plotMarkers?.starredVariants || [];
        },
    },
    watch: {
        comparePoints: {
            handler() {
                this.hoveredVariantId = null;
                this.$nextTick(() => this.renderPlots());
            },
            deep: true,
        },
        hoveredVariantId() {
            this.renderPlots();
        },
        starredVariantIds() {
            this.$nextTick(() => {
                this.renderPlots();
                this.refreshHoveredTooltip();
            });
        },
    },
    mounted() {
        this.$nextTick(() => this.renderPlots());
    },
    methods: {
        pointVariantId(point) {
            return String(
                point?.["Variant ID"] || point?.variantId || ""
            ).trim();
        },
        isPointStarred(point) {
            return isVariantStarred(
                this.starredVariants,
                this.pointVariantId(point)
            );
        },
        findPointByVariantId(variantId) {
            const id = String(variantId || "").trim();
            if (!id) {
                return null;
            }
            return (
                this.comparePoints.find(
                    (point) => this.pointVariantId(point) === id
                ) || null
            );
        },
        onPlotMouseMove(plotKey, event) {
            const positions =
                plotKey === "beta" ? this.betaDotPositions : this.pvalDotPositions;
            const hit = this.findDotAt(positions, event.offsetX, event.offsetY);
            const nextId = hit?.point ? this.pointVariantId(hit.point) : null;
            if (nextId !== this.hoveredVariantId) {
                this.hoveredVariantId = nextId;
            }
            if (hit?.point) {
                this.hoveredPlotKey = plotKey;
                this.hoverTooltipX = event.offsetX;
                this.hoverTooltipY = event.offsetY;
                this.showTooltip(plotKey, hit.point, event.offsetX, event.offsetY);
            } else {
                this.hoveredPlotKey = null;
                this.hideTooltip(plotKey);
            }
        },
        onPlotMouseLeave(plotKey) {
            this.hoveredVariantId = null;
            this.hoveredPlotKey = null;
            this.hideTooltip(plotKey);
            this.hideTooltip(plotKey === "beta" ? "pval" : "beta");
        },
        onPlotClick(plotKey, event) {
            const positions =
                plotKey === "beta" ? this.betaDotPositions : this.pvalDotPositions;
            const hit = this.findDotAt(positions, event.offsetX, event.offsetY);
            if (!hit?.point) {
                return;
            }
            this.hoveredPlotKey = plotKey;
            this.hoverTooltipX = event.offsetX;
            this.hoverTooltipY = event.offsetY;
            this.toggleStarForPoint(hit.point);
        },
        toggleStarForPoint(point) {
            const variantId = this.pointVariantId(point);
            if (!variantId) {
                return;
            }
            this.$emit("toggle-star-variant", {
                ...point,
                "Variant ID": variantId,
                Position: Number.isFinite(Number(point?.Position))
                    ? Number(point.Position)
                    : null,
            });
        },
        refreshHoveredTooltip() {
            if (!this.hoveredPlotKey || !this.hoveredVariantId) {
                return;
            }
            const point = this.findPointByVariantId(this.hoveredVariantId);
            if (!point) {
                return;
            }
            this.showTooltip(
                this.hoveredPlotKey,
                point,
                this.hoverTooltipX,
                this.hoverTooltipY
            );
        },
        tooltipRef(plotKey) {
            return plotKey === "beta" ? this.$refs.betaTooltip : this.$refs.pvalTooltip;
        },
        plotWrapRef(plotKey) {
            return plotKey === "beta"
                ? this.$refs.betaPlotWrap
                : this.$refs.pvalPlotWrap;
        },
        formatTooltipNumber(value, digits = 4) {
            const number = Number(value);
            if (!Number.isFinite(number)) {
                return "—";
            }
            if (number !== 0 && Math.abs(number) < 1e-4) {
                return number.toExponential(2);
            }
            return number.toFixed(digits);
        },
        formatTooltipLd(value) {
            const number = Number(value);
            if (!Number.isFinite(number)) {
                return "—";
            }
            return number.toFixed(3);
        },
        showTooltip(plotKey, point, x, y) {
            const tooltip = this.tooltipRef(plotKey);
            const wrap = this.plotWrapRef(plotKey);
            if (!tooltip || !wrap || !point) {
                return;
            }
            const starred = this.isPointStarred(point);
            tooltip.innerHTML = [
                `<strong>${point.variantId || ""}</strong>`,
                `GWAS β: ${this.formatTooltipNumber(point.gwasBeta)}`,
                `QTL β: ${this.formatTooltipNumber(point.qtlBeta)}`,
                `GWAS −log10(P): ${this.formatTooltipNumber(point.gwasNegLog10P)}`,
                `QTL −log10(P): ${this.formatTooltipNumber(point.qtlNegLog10P)}`,
                `LD r²: ${this.formatTooltipLd(point.ldScore)}`,
                point.gene ? `Gene: ${point.gene}` : null,
                point.tissue ? `Tissue: ${point.tissue}` : null,
                point.dataset ? `Dataset: ${point.dataset}` : null,
                starred
                    ? `<em>Click to unstar variant</em>`
                    : `<em>Click to star variant</em>`,
            ]
                .filter(Boolean)
                .join("<br />");
            tooltip.classList.remove("hidden");
            this.$nextTick(() => {
                // Clamp against the plot wrap itself (not its offsetParent) so
                // the tooltip flips left near the right edge instead of clipping.
                const { x: left, y: top } = clampAnchoredPopupPosition({
                    containerWidth: wrap.clientWidth,
                    containerHeight: wrap.clientHeight,
                    anchorX: x,
                    anchorY: y,
                    popupWidth: tooltip.offsetWidth,
                    popupHeight: tooltip.offsetHeight,
                });
                tooltip.style.left = `${left}px`;
                tooltip.style.top = `${top}px`;
            });
        },
        hideTooltip(plotKey) {
            const tooltip = this.tooltipRef(plotKey);
            if (tooltip) {
                tooltip.classList.add("hidden");
            }
        },
        findDotAt(positions, x, y) {
            let best = null;
            let bestDist = HIT_RADIUS;
            (positions || []).forEach((entry) => {
                const dx = entry.x - x;
                const dy = entry.y - y;
                const dist = Math.sqrt(dx * dx + dy * dy);
                if (dist <= bestDist) {
                    bestDist = dist;
                    best = entry;
                }
            });
            return best;
        },
        renderPlots() {
            this.betaDotPositions = this.renderScatter({
                canvas: this.$refs.betaCanvas,
                xKey: "qtlBeta",
                yKey: "gwasBeta",
                xLabel: "QTL Beta",
                yLabel: "GWAS Beta",
            });
            this.pvalDotPositions = this.renderScatter({
                canvas: this.$refs.pvalCanvas,
                xKey: "qtlNegLog10P",
                yKey: "gwasNegLog10P",
                xLabel: "−log10(P) QTL",
                yLabel: "−log10(P) GWAS",
            });
        },
        renderScatter({ canvas, xKey, yKey, xLabel, yLabel }) {
            if (!canvas || !this.comparePoints.length) {
                return [];
            }
            const width = PLOT_SIZE_PX;
            const height = PLOT_SIZE_PX;
            const dpr = window.devicePixelRatio || 1;
            canvas.width = Math.round(width * dpr);
            canvas.height = Math.round(height * dpr);
            canvas.style.width = `${width}px`;
            canvas.style.height = `${height}px`;
            const ctx = canvas.getContext("2d");
            ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
            ctx.clearRect(0, 0, width, height);

            const plotWidth = width - PLOT_MARGIN.left - PLOT_MARGIN.right;
            const plotHeight = height - PLOT_MARGIN.top - PLOT_MARGIN.bottom;
            const xExtent = niceExtent(this.comparePoints.map((p) => p[xKey]));
            const yExtent = niceExtent(this.comparePoints.map((p) => p[yKey]));
            const xScale = (value) =>
                PLOT_MARGIN.left +
                ((value - xExtent.min) / (xExtent.max - xExtent.min)) * plotWidth;
            const yScale = (value) =>
                PLOT_MARGIN.top +
                plotHeight -
                ((value - yExtent.min) / (yExtent.max - yExtent.min)) *
                    plotHeight;

            ctx.strokeStyle = "#c8c8c8";
            ctx.lineWidth = 1;
            ctx.beginPath();
            ctx.moveTo(PLOT_MARGIN.left, PLOT_MARGIN.top);
            ctx.lineTo(PLOT_MARGIN.left, PLOT_MARGIN.top + plotHeight);
            ctx.lineTo(
                PLOT_MARGIN.left + plotWidth,
                PLOT_MARGIN.top + plotHeight
            );
            ctx.stroke();

            ctx.strokeStyle = "#e0e0e0";
            if (xExtent.min < 0 && xExtent.max > 0) {
                const x0 = xScale(0);
                ctx.beginPath();
                ctx.moveTo(x0, PLOT_MARGIN.top);
                ctx.lineTo(x0, PLOT_MARGIN.top + plotHeight);
                ctx.stroke();
            }
            if (yExtent.min < 0 && yExtent.max > 0) {
                const y0 = yScale(0);
                ctx.beginPath();
                ctx.moveTo(PLOT_MARGIN.left, y0);
                ctx.lineTo(PLOT_MARGIN.left + plotWidth, y0);
                ctx.stroke();
            }

            ctx.fillStyle = "#555555";
            ctx.font = "11px sans-serif";
            ctx.textAlign = "center";
            ctx.fillText(
                xLabel,
                PLOT_MARGIN.left + plotWidth / 2,
                height - 10
            );
            ctx.save();
            ctx.translate(14, PLOT_MARGIN.top + plotHeight / 2);
            ctx.rotate(-Math.PI / 2);
            ctx.fillText(yLabel, 0, 0);
            ctx.restore();

            ctx.fillStyle = "#777777";
            ctx.font = "10px sans-serif";
            ctx.textAlign = "center";
            ctx.fillText(
                xExtent.min.toFixed(2),
                PLOT_MARGIN.left,
                PLOT_MARGIN.top + plotHeight + 14
            );
            ctx.fillText(
                xExtent.max.toFixed(2),
                PLOT_MARGIN.left + plotWidth,
                PLOT_MARGIN.top + plotHeight + 14
            );
            ctx.textAlign = "right";
            ctx.fillText(
                yExtent.max.toFixed(2),
                PLOT_MARGIN.left - 6,
                PLOT_MARGIN.top + 4
            );
            ctx.fillText(
                yExtent.min.toFixed(2),
                PLOT_MARGIN.left - 6,
                PLOT_MARGIN.top + plotHeight
            );

            const hovered = String(this.hoveredVariantId || "").trim();
            const positions = [];
            this.comparePoints.forEach((point) => {
                const x = xScale(point[xKey]);
                const y = yScale(point[yKey]);
                positions.push({ x, y, point });
                const color = getLdDotColor(point.ldScore);
                const variantId = this.pointVariantId(point);
                const starred = isVariantStarred(this.starredVariants, variantId);
                if (starred) {
                    renderCompareStarDot(ctx, x, y, color);
                } else {
                    ctx.beginPath();
                    ctx.arc(x, y, DOT_RADIUS, 0, Math.PI * 2);
                    ctx.fillStyle = color;
                    ctx.fill();
                }
                if (hovered && variantId === hovered) {
                    ctx.lineWidth = 1.5;
                    ctx.strokeStyle = HOVER_STROKE;
                    ctx.beginPath();
                    ctx.arc(
                        x,
                        y,
                        starred ? STAR_OUTER_RADIUS + 1.5 : DOT_RADIUS,
                        0,
                        Math.PI * 2
                    );
                    ctx.stroke();
                }
            });
            return positions;
        },
    },
};
</script>

<style scoped>
.gp2-gwas-vs-qtl-drawer {
    display: flex;
    flex-direction: column;
    gap: 12px;
}

.gp2-gwas-vs-qtl-plots-row {
    display: flex;
    flex-wrap: wrap;
    align-items: flex-start;
    gap: 16px;
}

.gp2-gwas-vs-qtl-plot-section {
    display: flex;
    flex-direction: column;
    gap: 6px;
    flex: 0 0 auto;
}

.gp2-gwas-vs-qtl-plot-title {
    margin: 0;
    font-size: 13px;
    font-weight: 700;
    color: var(--cfde-ink, #33363d);
}

.gp2-gwas-vs-qtl-plot-wrap {
    position: relative;
    width: 400px;
    height: 400px;
    background: #ffffff;
    overflow: visible;
}

.gp2-gwas-vs-qtl-plot-tooltip {
    position: absolute;
    z-index: 5;
    padding: 6px 8px;
    border: 1px solid #cccccc;
    border-radius: 4px;
    background: #ffffff;
    font-size: 12px;
    line-height: 1.4;
    pointer-events: none;
    box-shadow: 0 2px 6px rgba(0, 0, 0, 0.12);
    white-space: nowrap;
}

.gp2-gwas-vs-qtl-plot-tooltip.hidden {
    display: none;
}

.gp2-gwas-vs-qtl-canvas {
    display: block;
    width: 400px;
    height: 400px;
    cursor: default;
}

.gp2-gwas-vs-qtl-canvas.is-dot-hover {
    cursor: pointer;
}

.gp2-gwas-vs-qtl-legend {
    display: flex;
    flex-wrap: wrap;
    gap: 8px 14px;
    font-size: 11px;
    color: #555555;
}

.gp2-gwas-vs-qtl-legend-item {
    display: inline-flex;
    align-items: center;
    gap: 5px;
}

.gp2-gwas-vs-qtl-legend-dot {
    width: 10px;
    height: 10px;
    border-radius: 50%;
    flex-shrink: 0;
}
</style>
