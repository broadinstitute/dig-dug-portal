<template>
    <div ref="container" class="gp2-qtl-region-plot">
        <div
            v-if="showLegend"
            class="gp2-qtl-region-plot-legend"
            data-gp2-download-include="legend"
        >
            <span class="vks-legend-item">
                <span class="plot-legend-triangle plot-legend-triangle--up" aria-hidden="true"></span>
                <span>Positive effect (&beta; &gt; 0)</span>
            </span>
            <span class="vks-legend-item">
                <span class="plot-legend-triangle plot-legend-triangle--down" aria-hidden="true"></span>
                <span>Negative effect (&beta; &lt; 0)</span>
            </span>
            <span class="vks-legend-item">
                <span
                    class="plot-legend-band"
                    :style="{ backgroundColor: recombinationBandFill }"
                    aria-hidden="true"
                ></span>
                <span>Recombination hotspot (&gt; {{ recombinationBandMinRate }} cM/Mb)</span>
            </span>
        </div>
        <div
            v-if="showLegend && isGwasLdColorMode"
            class="gp2-qtl-region-plot-legend gp2-qtl-region-plot-ld-legend"
            data-gp2-download-include="legend"
        >
            <span class="vks-legend-item">
                <span class="plot-legend-dot" style="background-color: #82409950"></span>
                <span>r2 == 1</span>
            </span>
            <span class="vks-legend-item">
                <span class="plot-legend-dot" style="background-color: #d0363350"></span>
                <span>1 &gt; r2 &gt;= 0.8</span>
            </span>
            <span class="vks-legend-item">
                <span class="plot-legend-dot" style="background-color: #ee982d50"></span>
                <span>0.8 &gt; r2 &gt;= 0.6</span>
            </span>
            <span class="vks-legend-item">
                <span class="plot-legend-dot" style="background-color: #4db05250"></span>
                <span>0.6 &gt; r2 &gt;= 0.4</span>
            </span>
            <span class="vks-legend-item">
                <span class="plot-legend-dot" style="background-color: #32afd550"></span>
                <span>0.4 &gt; r2 &gt;= 0.2</span>
            </span>
            <span class="vks-legend-item">
                <span class="plot-legend-dot" style="background-color: #2074b650"></span>
                <span>0.2 &gt; r2 &gt; 0</span>
            </span>
            <span class="vks-legend-item">
                <span class="plot-legend-dot" style="background-color: #33333320"></span>
                <span>No data</span>
            </span>
        </div>
        <div
            v-if="showLegend"
            class="gp2-qtl-color-controls"
            data-gp2-download-include="legend"
        >
            <label class="gp2-qtl-color-mode">
                <span>Color variants with</span>
                <select
                    class="gp2-qtl-color-mode-select"
                    :value="colorMode"
                    aria-label="Color variants with"
                    @change="onColorModeChange"
                >
                    <option value="gwasLd">GWAS LD score</option>
                    <option value="qtlGene">QTL gene</option>
                </select>
            </label>
            <div
                v-if="isQtlGeneColorMode && legendGenes.length"
                class="gp2-qtl-region-plot-gene-legend-wrap"
            >
                <button
                    type="button"
                    class="gp2-qtl-gene-legend-toggle"
                    :aria-expanded="geneLegendExpanded ? 'true' : 'false'"
                    :title="
                        geneLegendExpanded
                            ? 'Collapse gene list'
                            : 'Expand gene list'
                    "
                    @click="geneLegendExpanded = !geneLegendExpanded"
                >
                    <span class="gp2-qtl-gene-legend-toggle-chevron" aria-hidden="true">
                        {{ geneLegendExpanded ? "▾" : "▸" }}
                    </span>
                    <span class="gp2-qtl-gene-legend-toggle-label">
                        Genes
                        <span class="gp2-qtl-gene-legend-toggle-count">
                            {{ selectedLegendGeneCount }}/{{ legendGenes.length }}
                            selected
                        </span>
                    </span>
                </button>
                <div
                    v-show="geneLegendExpanded"
                    class="gp2-qtl-region-plot-legend gp2-qtl-region-plot-gene-legend"
                >
                    <label
                        v-for="entry in legendGenes"
                        :key="entry.gene"
                        class="vks-legend-item gp2-qtl-gene-legend-item"
                        @mouseenter="$emit('hover-gene', entry.gene)"
                        @mouseleave="$emit('hover-gene', null)"
                    >
                        <input
                            type="checkbox"
                            :style="{ accentColor: entry.color }"
                            :checked="!deselectedGenes.includes(entry.gene)"
                            @change="onToggleGeneChecked(entry.gene, $event)"
                        />
                        <span>{{ entry.gene }}</span>
                    </label>
                    <label class="vks-legend-item gp2-qtl-gene-legend-item gp2-qtl-gene-legend-all">
                        <input
                            type="checkbox"
                            :checked="deselectedGenes.length === 0"
                            @change="onToggleAllGenesChecked($event)"
                        />
                        <span>Select / unselect all</span>
                    </label>
                </div>
            </div>
        </div>
        <div ref="canvasWrap" class="gp2-qtl-region-plot-canvas-wrap">
            <canvas
                ref="canvas"
                class="gp2-qtl-region-plot-canvas"
                :class="{
                    'is-pannable': canPan,
                    'is-x-axis-hover': xAxisBandHover,
                    'is-dot-hover': dotHover,
                }"
                @mousedown="onMouseDown"
                @mousemove="onMouseMove"
                @mouseout="onMouseOut"
                @mouseup="onMouseUp"
                @click="onCanvasClick"
            ></canvas>
            <div
                v-if="showViewRegionHandle && viewRegionHandleStyle"
                class="gp2-view-region-handle"
                :class="{
                    'is-dragging': isDraggingViewHandle,
                    'is-hovered': isHoveringViewHandle,
                }"
                :style="viewRegionHandleStyle"
                role="slider"
                tabindex="0"
                :aria-label="`Viewing region (${viewingRegionWidthLabel}) handle — drag to move viewing region`"
                :title="viewRegionHandleTitle"
                @mouseenter="isHoveringViewHandle = true"
                @mouseleave="isHoveringViewHandle = false"
                @mousedown.stop.prevent="onViewHandleMouseDown"
                @keydown="onViewHandleKeyDown"
            >
                <div class="gp2-view-region-handle-bracket" aria-hidden="true">
                    <span class="gp2-view-region-handle-edge gp2-view-region-handle-edge--left"></span>
                    <span class="gp2-view-region-handle-bar"></span>
                    <span class="gp2-view-region-handle-edge gp2-view-region-handle-edge--right"></span>
                </div>
            </div>
            <div
                v-if="showViewRegionBridge && viewRegionConnectorStyle"
                class="gp2-view-region-connector"
                :class="{
                    'is-active': isHoveringViewHandle || isDraggingViewHandle,
                }"
                :style="viewRegionConnectorStyle"
                aria-hidden="true"
            ></div>
            <div
                v-if="showViewRegionBridge && viewRegionBridgeStyle"
                class="gp2-view-region-bridge"
                :class="{
                    'is-active': isHoveringViewHandle || isDraggingViewHandle,
                }"
                :style="viewRegionBridgeStyle"
                aria-hidden="true"
            >
                <span class="gp2-view-region-bridge-top"></span>
                <span class="gp2-view-region-bridge-edge gp2-view-region-bridge-edge--left"></span>
                <span class="gp2-view-region-bridge-edge gp2-view-region-bridge-edge--right"></span>
            </div>
        </div>
        <VariantSifterVariantDotMenu
            :open="dotMenuOpen"
            :variant-id="dotMenuVariantId"
            :is-starred="dotMenuIsStarred"
            :anchor-x="dotMenuX"
            :anchor-y="dotMenuY"
            @set-reference="onDotMenuSetReference"
            @toggle-star="onDotMenuToggleStar"
        />
        <div
            ref="tooltip"
            class="gp2-qtl-region-plot-tooltip hidden"
        ></div>
    </div>
</template>

<script>
import {
    canvasXToGenomicPosition,
    genomicPositionToCanvasX,
    isCanvasPointInXAxisInteractionZone,
    isVariantStarred,
    renderGeneRegionXAxisBands,
    renderLivePositionGuideline,
    renderPlotMarkerLines,
    renderStarDot,
    renderXAxisBandHoverHighlight,
} from "../kpVariantSifter/variantSifterPlotMarkers.js";
import {
    computeViewRegion,
    computeVisibleWindowWidth,
    resolveHandPanFromDrag,
} from "../kpVariantSifter/variantSifterRegionPan.js";
import {
    VKS_PLOT_DISPLAY_HEIGHT,
    attachPlotResizeObserver,
    canvasPointerPosition,
    computeNegLog10Extents,
    getInternalPlotHeight,
    measureAssociationCanvasWidth,
    normalizePlotMargin,
    renderTrackHighlightBands,
    setupPlotCanvas,
    VKS_DEFAULT_DOT_RADIUS,
    VKS_RECOMB_SIGNAL_BAND_MIN_RATE,
    VKS_TRACK_HIGHLIGHT_BAND_FILL,
} from "../kpVariantSifter/variantSifterPlotShared.js";
import { positionAnchoredPopupElement } from "../kpVariantSifter/variantSifterPopupPosition.js";
import VariantSifterVariantDotMenu from "../kpVariantSifter/VariantSifterVariantDotMenu.vue";
import {
    GP2_VIEWING_REGION_HALF_BP,
    clampViewingCenterBp,
} from "./gp2BrowserViewingRegion.js";
import {
    renderCompactSearchingPlotAxis,
    renderGp2FullPlotAxisNoSecondary,
} from "./gp2BrowserRegionPlotAxis.js";
import {
    getLdDotColor,
    resolveRowLdScore,
} from "../kpVariantSifter/variantSifterPlotShared.js";
import { getLatestGp2LdScoreMap } from "./gp2BrowserLdServer.js";
import {
    GP2_QTL_COLOR_MODE_GWAS_LD,
    GP2_QTL_COLOR_MODE_QTL_GENE,
    gp2QtlColorForGene,
    gp2QtlDotFillColor,
} from "./gp2BrowserQtlPlotData.js";

/** Upward triangle (beta > 0) or downward triangle (beta < 0), filled solid. */
const GP2_QTL_HOVER_HIGHLIGHT_COLOR = "#FF0000";

function renderQtlTriangleDot(ctx, xPos, yPos, color, size, pointingUp, highlighted = false) {
    ctx.beginPath();
    if (pointingUp) {
        ctx.moveTo(xPos, yPos - size);
        ctx.lineTo(xPos - size, yPos + size);
        ctx.lineTo(xPos + size, yPos + size);
    } else {
        ctx.moveTo(xPos, yPos + size);
        ctx.lineTo(xPos - size, yPos - size);
        ctx.lineTo(xPos + size, yPos - size);
    }
    ctx.closePath();
    ctx.fillStyle = color;
    ctx.fill();
    if (highlighted) {
        ctx.lineWidth = 1.5;
        ctx.strokeStyle = GP2_QTL_HOVER_HIGHLIGHT_COLOR;
        ctx.stroke();
    }
}

export default {
    name: "GP2BrowserQtlRegionPlot",
    components: {
        VariantSifterVariantDotMenu,
    },
    props: {
        plotRows: {
            type: Array,
            default: () => [],
        },
        showLegend: {
            type: Boolean,
            default: true,
        },
        displayHeight: {
            type: Number,
            default: VKS_PLOT_DISPLAY_HEIGHT,
        },
        panMode: {
            type: String,
            default: "searching",
        },
        highlightViewRegion: {
            type: Object,
            default: null,
        },
        showViewRegionHandle: {
            type: Boolean,
            default: false,
        },
        showViewRegionBridge: {
            type: Boolean,
            default: false,
        },
        viewingCenterBp: {
            type: Number,
            default: null,
        },
        viewingRegionHalfWidthBp: {
            type: Number,
            default: null,
        },
        region: {
            type: Object,
            default: null,
        },
        geneColorMap: {
            type: Object,
            default: () => ({}),
        },
        /** `gwasLd` | `qtlGene` — shared by searching + viewing QTL tracks. */
        colorMode: {
            type: String,
            default: GP2_QTL_COLOR_MODE_QTL_GENE,
        },
        /** When Associations LD finishes/refreshes, recolor QTL in GWAS LD mode. */
        ldLoading: {
            type: Boolean,
            default: false,
        },
        ldReferenceVariant: {
            type: String,
            default: null,
        },
        deselectedGenes: {
            type: Array,
            default: () => [],
        },
        hoveredLegendGene: {
            type: String,
            default: null,
        },
        plotMargin: {
            type: Object,
            default: null,
        },
        sharedCanvasWidth: {
            type: Number,
            default: null,
        },
        regionZoom: {
            type: Number,
            default: 0,
        },
        regionShiftBp: {
            type: Number,
            default: 0,
        },
        regionViewArea: {
            type: Number,
            default: 0,
        },
        viewRegion: {
            type: Object,
            default: null,
        },
        plotMarkers: {
            type: Object,
            default: () => ({
                starredVariants: [],
                positionMarkers: [],
            }),
        },
        recombPeakIntervals: {
            type: Array,
            default: () => [],
        },
        utils: {
            type: Object,
            default: null,
        },
    },
    data() {
        return {
            /** Collapsed by default so association + QTL plots stay closer. */
            geneLegendExpanded: false,
            dotPositions: [],
            canvasWidth: 0,
            canvasHeight: 0,
            plotWidth: 0,
            isPanning: false,
            panStartX: 0,
            panStartRegionShiftBp: 0,
            panStartRegionViewArea: 0,
            panStartViewingCenterBp: null,
            panDidChangeShift: false,
            panMoved: false,
            isDraggingViewHandle: false,
            isHoveringViewHandle: false,
            handleDragStartX: 0,
            handleDragStartCenterBp: null,
            handleDidMove: false,
            livePositionMarkerX: null,
            xAxisBandHover: false,
            dotHover: false,
            dotMenuOpen: false,
            dotMenuRow: null,
            dotMenuX: 0,
            dotMenuY: 0,
        };
    },
    computed: {
        isGwasLdColorMode() {
            return this.colorMode === GP2_QTL_COLOR_MODE_GWAS_LD;
        },
        isQtlGeneColorMode() {
            return this.colorMode !== GP2_QTL_COLOR_MODE_GWAS_LD;
        },
        /** `{gene, color}` pairs for the gene-color legend, sorted alphabetically. */
        legendGenes() {
            return Object.keys(this.geneColorMap || {})
                .sort((a, b) => a.localeCompare(b))
                .map((gene) => ({ gene, color: this.geneColorMap[gene] }));
        },
        selectedLegendGeneCount() {
            const deselected = new Set(this.deselectedGenes || []);
            return this.legendGenes.filter((entry) => !deselected.has(entry.gene))
                .length;
        },
        recombinationBandFill() {
            return VKS_TRACK_HIGHLIGHT_BAND_FILL;
        },
        recombinationBandMinRate() {
            return VKS_RECOMB_SIGNAL_BAND_MIN_RATE;
        },
        isCompactPlot() {
            return Number(this.displayHeight) > 0 && Number(this.displayHeight) <= 36;
        },
        effectiveHalfWidthBp() {
            return Number(this.viewingRegionHalfWidthBp) || GP2_VIEWING_REGION_HALF_BP;
        },
        starredVariants() {
            return this.plotMarkers?.starredVariants || [];
        },
        positionMarkers() {
            return this.plotMarkers?.positionMarkers || [];
        },
        geneRegionMarkers() {
            return this.plotMarkers?.geneRegionMarkers || [];
        },
        dotMenuVariantId() {
            return this.dotMenuRow?.["Variant ID"] || "";
        },
        dotMenuIsStarred() {
            return isVariantStarred(this.starredVariants, this.dotMenuVariantId);
        },
        margin() {
            const base = normalizePlotMargin(this.plotMargin);
            if (this.isCompactPlot) {
                return {
                    ...base,
                    top: 20,
                    bottom: 132,
                };
            }
            return base;
        },
        plotHeight() {
            return getInternalPlotHeight(this.displayHeight || VKS_PLOT_DISPLAY_HEIGHT);
        },
        yExtents() {
            return computeNegLog10Extents(this.plotRows);
        },
        visibleRegion() {
            if (this.viewRegion) {
                return this.viewRegion;
            }
            return computeViewRegion(
                this.region,
                this.regionShiftBp,
                this.regionZoom,
                this.regionViewArea
            );
        },
        visibleWidthBp() {
            const view = this.visibleRegion;
            if (view) {
                return Math.max(1, view.end - view.start);
            }
            return computeVisibleWindowWidth(this.region, this.regionZoom);
        },
        canPan() {
            return Boolean(this.region && this.plotRows?.length);
        },
        deselectedGeneSet() {
            return new Set(
                (this.deselectedGenes || [])
                    .map((gene) => String(gene || "").trim())
                    .filter(Boolean)
            );
        },
        viewingRegionWidthLabel() {
            const widthBp = this.effectiveHalfWidthBp * 2;
            if (!Number.isFinite(widthBp) || widthBp <= 0) {
                return "50 kb";
            }
            return `${Math.round(widthBp / 1000)} kb`;
        },
        viewRegionHandleTitle() {
            if (!this.highlightViewRegion) {
                return `Viewing region (${this.viewingRegionWidthLabel}) — drag to move`;
            }
            const { chr, start, end } = this.highlightViewRegion;
            return `Viewing region: ${chr}:${ Number(start).toLocaleString() }-${ Number(end).toLocaleString() } (${this.viewingRegionWidthLabel}) — drag to move`;
        },
        viewRegionHandleBox() {
            if (
                !this.highlightViewRegion ||
                !this.visibleRegion ||
                !this.canvasWidth ||
                !this.plotWidth
            ) {
                return null;
            }
            const xMin = Number(this.visibleRegion.start);
            const xMax = Number(this.visibleRegion.end);
            const span = xMax - xMin;
            if (!Number.isFinite(span) || span <= 0) {
                return null;
            }
            const startBp = Math.max(xMin, Number(this.highlightViewRegion.start));
            const endBp = Math.min(xMax, Number(this.highlightViewRegion.end));
            if (endBp <= startBp) {
                return null;
            }

            const margin = this.margin;
            const bump = margin.bump ?? 11;
            const xPosByPixel = this.plotWidth / span;
            const internalX1 = margin.left + (startBp - xMin) * xPosByPixel;
            const internalX2 = margin.left + (endBp - xMin) * xPosByPixel;
            const internalWidth = Math.max(12, internalX2 - internalX1);

            const leftPct = (internalX1 / this.canvasWidth) * 100;
            const widthPct = (internalWidth / this.canvasWidth) * 100;
            const topCssPx = (margin.top + this.plotHeight + bump * 4 + 10) / 2;

            return { leftPct, widthPct, topCssPx };
        },
        viewRegionHandleStyle() {
            if (!this.showViewRegionHandle || !this.viewRegionHandleBox) {
                return null;
            }
            const { leftPct, widthPct, topCssPx } = this.viewRegionHandleBox;
            return {
                left: `${leftPct}%`,
                width: `${widthPct}%`,
                top: `${topCssPx}px`,
            };
        },
        viewRegionBridgeStyle() {
            if (
                !this.showViewRegionBridge ||
                !this.canvasWidth ||
                !this.plotWidth
            ) {
                return null;
            }
            const margin = this.margin;
            const leftPct = (margin.left / this.canvasWidth) * 100;
            const widthPct = (this.plotWidth / this.canvasWidth) * 100;
            return {
                left: `${leftPct}%`,
                width: `${widthPct}%`,
                bottom: `0px`,
            };
        },
        viewRegionConnectorStyle() {
            if (
                !this.showViewRegionBridge ||
                !this.viewRegionHandleBox ||
                !this.canvasHeight
            ) {
                return null;
            }
            const { leftPct, widthPct, topCssPx } = this.viewRegionHandleBox;
            const handleBracketHeight = 12;
            const bridgeHeight = 11;
            const connectorTop = topCssPx + handleBracketHeight;
            const connectorBottomGap = bridgeHeight;
            if (connectorTop >= this.canvasHeight - connectorBottomGap) {
                return null;
            }
            return {
                left: `${leftPct + widthPct / 2}%`,
                top: `${connectorTop}px`,
                bottom: `${connectorBottomGap}px`,
            };
        },
    },
    watch: {
        plotRows: {
            handler() {
                this.$nextTick(() => this.renderPlot());
            },
            deep: true,
        },
        displayHeight() {
            this.renderPlot();
        },
        highlightViewRegion: {
            handler() {
                this.renderPlot();
            },
            deep: true,
        },
        region: {
            handler() {
                this.$nextTick(() => this.renderPlot());
            },
            deep: true,
        },
        geneColorMap: {
            handler() {
                this.renderPlot();
            },
            deep: true,
        },
        colorMode() {
            this.renderPlot();
        },
        ldLoading(next, prev) {
            if (prev && !next) {
                this.renderPlot();
            }
        },
        ldReferenceVariant() {
            this.renderPlot();
        },
        hoveredLegendGene() {
            this.renderPlot();
        },
        deselectedGenes: {
            handler() {
                this.renderPlot();
            },
            deep: true,
        },
        regionZoom() {
            this.renderPlot();
        },
        regionShiftBp() {
            this.renderPlot();
        },
        regionViewArea() {
            this.renderPlot();
        },
        viewRegion: {
            handler() {
                this.renderPlot();
            },
            deep: true,
        },
        sharedCanvasWidth() {
            this.renderPlot();
        },
        plotMarkers: {
            handler() {
                this.renderPlot();
            },
            deep: true,
        },
        recombPeakIntervals: {
            handler() {
                this.renderPlot();
            },
            deep: true,
        },
    },
    mounted() {
        this.$nextTick(() => this.renderPlot());
        window.addEventListener("resize", this.onResize);
        document.addEventListener("mousedown", this.onDocumentMouseDown);
        this.resizeObserver = attachPlotResizeObserver(this, "container", () => {
            if (this.plotRows?.length) {
                this.renderPlot();
            }
        });
    },
    beforeDestroy() {
        window.removeEventListener("resize", this.onResize);
        document.removeEventListener("mousedown", this.onDocumentMouseDown);
        this.endPanListeners();
        this.endViewHandleListeners();
        if (this.resizeObserver) {
            this.resizeObserver.disconnect();
        }
    },
    methods: {
        onColorModeChange(event) {
            const next = String(event?.target?.value || "").trim();
            if (
                next !== GP2_QTL_COLOR_MODE_GWAS_LD &&
                next !== GP2_QTL_COLOR_MODE_QTL_GENE
            ) {
                return;
            }
            this.$emit("update:colorMode", next);
        },
        resolveQtlDotColor(row) {
            if (this.isGwasLdColorMode) {
                const ldScore = resolveRowLdScore(row, getLatestGp2LdScoreMap());
                return getLdDotColor(ldScore);
            }
            return gp2QtlDotFillColor(
                gp2QtlColorForGene(row?.Gene, this.geneColorMap)
            );
        },
        onResize() {
            this.renderPlot();
        },
        clearCanvas() {
            const canvas = this.$refs.canvas;
            if (!canvas) {
                return;
            }
            const ctx = canvas.getContext("2d");
            ctx.clearRect(0, 0, canvas.width, canvas.height);
            this.dotPositions = [];
        },
        renderPlot() {
            const canvas = this.$refs.canvas;
            const container = this.$refs.container;
            if (!canvas || !container || !this.plotRows?.length || !this.region) {
                this.clearCanvas();
                return;
            }

            const margin = this.margin;
            const canvasWidth =
                this.sharedCanvasWidth ?? measureAssociationCanvasWidth(container);
            if (!canvasWidth) {
                return;
            }
            const plotWidth = canvasWidth - margin.left * 2;
            const plotHeight = this.plotHeight;
            const canvasHeight = plotHeight + margin.top + margin.bottom;
            const ctx = setupPlotCanvas(canvas, canvasWidth, canvasHeight);

            const { yMin, yMax } = this.yExtents;
            const visibleRegion = this.visibleRegion || this.region;
            const xMin = visibleRegion.start;
            const xMax = visibleRegion.end;
            const xPosByPixel = plotWidth / (xMax - xMin || 1);
            const yPosByPixel = plotHeight / (yMax - yMin || 1);
            const xStart = margin.left;
            const yStart = margin.top + plotHeight;

            if (this.isCompactPlot) {
                renderCompactSearchingPlotAxis(ctx, {
                    margin,
                    plotWidth,
                    plotHeight,
                    yMin,
                    yMax,
                    xMin,
                    xMax,
                    utils: this.utils,
                    showSecondaryAxis: false,
                });
            } else {
                renderGp2FullPlotAxisNoSecondary(ctx, {
                    margin,
                    plotWidth,
                    plotHeight,
                    yMin,
                    yMax,
                    xMin,
                    xMax,
                    utils: this.utils,
                    yAxisLabel: "-log10(p-value)",
                    xAxisLabel: "",
                });
            }

            renderTrackHighlightBands(ctx, {
                intervals: this.recombPeakIntervals,
                visibleRegion,
                margin,
                plotWidth,
                plotHeight,
            });

            const dotRadius = this.isCompactPlot ? 6 : VKS_DEFAULT_DOT_RADIUS;
            const deselected = this.deselectedGeneSet;
            const hoveredGene = String(this.hoveredLegendGene || "").trim();
            this.dotPositions = [];
            this.plotRows.forEach((row) => {
                const gene = String(row.Gene || "").trim();
                const isHovered = Boolean(hoveredGene) && gene === hoveredGene;
                // Keep axes with an empty landscape when all genes are unchecked;
                // hovering a legend gene still previews its dots.
                if (deselected.has(gene) && !isHovered) {
                    return;
                }

                const position = row.Position;
                const negLog10 = row["-log10(P-Value)"];
                if (
                    position == null ||
                    negLog10 == null ||
                    Number.isNaN(negLog10) ||
                    position < xMin ||
                    position > xMax
                ) {
                    return;
                }

                const xPos = xStart + (position - xMin) * xPosByPixel;
                const yPos = yStart - (negLog10 - yMin) * yPosByPixel;
                const dotColor = this.resolveQtlDotColor(row);
                const pointingUp = !(Number(row.Beta) < 0);
                const variantId = row["Variant ID"];
                const isStarred = isVariantStarred(this.starredVariants, variantId);

                this.dotPositions.push({
                    x: xPos,
                    y: yPos,
                    row,
                });

                if (isStarred) {
                    renderStarDot(ctx, xPos, yPos, dotColor);
                } else {
                    renderQtlTriangleDot(
                        ctx,
                        xPos,
                        yPos,
                        dotColor,
                        dotRadius,
                        pointingUp,
                        isHovered
                    );
                }
            });

            renderPlotMarkerLines(ctx, {
                starredVariants: this.starredVariants,
                positionMarkers: this.positionMarkers,
                visibleRegion,
                margin,
                plotWidth,
                plotHeight,
                canvasHeight,
            });

            renderGeneRegionXAxisBands(ctx, {
                geneRegionMarkers: this.geneRegionMarkers,
                visibleRegion,
                margin,
                plotWidth,
                plotHeight,
                canvasHeight,
            });

            if (this.xAxisBandHover && this.livePositionMarkerX != null) {
                renderXAxisBandHoverHighlight(ctx, {
                    margin,
                    plotWidth,
                    plotHeight,
                    canvasHeight,
                });
                renderLivePositionGuideline(ctx, this.livePositionMarkerX, {
                    margin,
                    plotHeight,
                });
            }

            this.canvasWidth = canvasWidth;
            this.canvasHeight = canvasHeight;
            this.plotWidth = plotWidth;
        },
        isInXAxisInteractionZone(x, y, canvasWidth, canvasHeight) {
            return isCanvasPointInXAxisInteractionZone(
                x,
                y,
                canvasWidth,
                canvasHeight,
                this.margin,
                this.plotHeight
            );
        },
        clearXAxisHover() {
            const hadHover = this.xAxisBandHover || this.livePositionMarkerX != null;
            this.xAxisBandHover = false;
            this.livePositionMarkerX = null;
            if (hadHover) {
                this.renderPlot();
            }
        },
        setDotHover(isHovering) {
            if (this.dotHover !== isHovering) {
                this.dotHover = isHovering;
            }
        },
        updateXAxisHover(x, canvasWidth) {
            const visibleRegion = this.visibleRegion || this.region;
            const position = canvasXToGenomicPosition(
                x,
                canvasWidth,
                this.margin,
                visibleRegion
            );
            if (position == null) {
                this.clearXAxisHover();
                return;
            }
            const nextX = genomicPositionToCanvasX(
                position,
                visibleRegion,
                this.margin,
                this.plotWidth || canvasWidth - this.margin.left * 2
            );
            if (this.livePositionMarkerX === nextX && this.xAxisBandHover) {
                return;
            }
            this.xAxisBandHover = true;
            this.livePositionMarkerX = nextX;
            this.renderPlot();
        },
        findDotAtCanvasPoint(x, y) {
            const hitRadius = (this.isCompactPlot ? 6 : VKS_DEFAULT_DOT_RADIUS) + 4;
            return this.dotPositions.find(
                (dot) => Math.hypot(dot.x - x, dot.y - y) <= hitRadius
            );
        },
        onViewHandleMouseDown(event) {
            if (event.button !== 0 || !this.visibleRegion) {
                return;
            }
            this.isDraggingViewHandle = true;
            this.handleDragStartX = event.clientX;
            const currentCenter =
                this.viewingCenterBp != null
                    ? this.viewingCenterBp
                    : this.highlightViewRegion
                    ? Math.round(
                          (Number(this.highlightViewRegion.start) +
                              Number(this.highlightViewRegion.end)) /
                              2
                      )
                    : Math.round(
                          (Number(this.visibleRegion.start) +
                              Number(this.visibleRegion.end)) /
                              2
                      );
            this.handleDragStartCenterBp = currentCenter;
            this.handleDidMove = false;
            this.hideTooltip();
            this.closeDotMenu();
            document.addEventListener("mousemove", this.onViewHandleMouseMove);
            document.addEventListener("mouseup", this.onViewHandleMouseUp);
        },
        onViewHandleMouseMove(event) {
            if (!this.isDraggingViewHandle || !this.visibleRegion) {
                return;
            }
            const canvas = this.$refs.canvas;
            const rect = canvas?.getBoundingClientRect();
            if (!rect || !rect.width || !this.canvasWidth || !this.plotWidth) {
                return;
            }
            const deltaClientX = event.clientX - this.handleDragStartX;
            const cssPlotWidth = (this.plotWidth / this.canvasWidth) * rect.width;
            if (cssPlotWidth <= 0) {
                return;
            }
            const searchSpanBp =
                Number(this.visibleRegion.end) - Number(this.visibleRegion.start);
            const deltaBp = Math.round((deltaClientX / cssPlotWidth) * searchSpanBp);
            const nextCenter = clampViewingCenterBp(
                this.handleDragStartCenterBp + deltaBp,
                this.visibleRegion,
                this.effectiveHalfWidthBp
            );
            if (nextCenter != null && nextCenter !== this.viewingCenterBp) {
                this.handleDidMove = true;
                this.$emit("update:viewingCenterBp", nextCenter);
            }
        },
        onViewHandleMouseUp() {
            if (!this.isDraggingViewHandle) {
                return;
            }
            const didMove = this.handleDidMove;
            this.isDraggingViewHandle = false;
            this.handleDidMove = false;
            this.endViewHandleListeners();
            if (didMove) {
                this.$emit("commit-viewing-region");
            }
        },
        endViewHandleListeners() {
            document.removeEventListener("mousemove", this.onViewHandleMouseMove);
            document.removeEventListener("mouseup", this.onViewHandleMouseUp);
        },
        onViewHandleKeyDown(event) {
            if (!this.visibleRegion) {
                return;
            }
            let stepBp = 0;
            if (event.key === "ArrowLeft") {
                stepBp = -5000;
            } else if (event.key === "ArrowRight") {
                stepBp = 5000;
            } else {
                return;
            }
            event.preventDefault();
            const baseCenter =
                this.viewingCenterBp ??
                Math.round(
                    (Number(this.visibleRegion.start) +
                        Number(this.visibleRegion.end)) /
                        2
                );
            const nextCenter = clampViewingCenterBp(
                baseCenter + stepBp,
                this.visibleRegion,
                this.effectiveHalfWidthBp
            );
            if (nextCenter != null && nextCenter !== this.viewingCenterBp) {
                this.$emit("update:viewingCenterBp", nextCenter);
                this.$emit("commit-viewing-region");
            }
        },
        closeDotMenu() {
            this.dotMenuOpen = false;
            this.dotMenuRow = null;
        },
        onDocumentMouseDown(event) {
            if (!this.dotMenuOpen) {
                return;
            }
            const menu = this.$el?.querySelector(".vks-variant-dot-menu");
            if (menu?.contains(event.target)) {
                return;
            }
            this.closeDotMenu();
        },
        openDotMenu(row, anchorX, anchorY) {
            this.dotMenuRow = row;
            this.dotMenuX = anchorX;
            this.dotMenuY = anchorY;
            this.dotMenuOpen = true;
        },
        /**
         * Dot-menu actions emit the full raw QTL row (plus an injected
         * "Variant ID") rather than the trimmed plot row, so the shared
         * `toggleStarredVariant` / `rowToLdVariant` / `onSetReferenceVariant`
         * handlers in GP2Browser.vue work unmodified, and the starred entry
         * retains every field the QTL table needs to redisplay it later.
         */
        qtlRowForEmit(plotRow) {
            if (!plotRow) {
                return null;
            }
            return { ...plotRow.row, "Variant ID": plotRow["Variant ID"] };
        },
        onDotMenuSetReference() {
            const row = this.qtlRowForEmit(this.dotMenuRow);
            this.closeDotMenu();
            if (row) {
                this.$emit("set-reference-variant", row);
            }
        },
        onDotMenuToggleStar() {
            const row = this.qtlRowForEmit(this.dotMenuRow);
            this.closeDotMenu();
            if (row) {
                this.$emit("toggle-star-variant", row);
            }
        },
        onCanvasClick(event) {
            const canvas = this.$refs.canvas;
            if (!canvas || !this.region) {
                return;
            }

            const { x, y } = canvasPointerPosition(event, canvas);
            const hit = this.findDotAtCanvasPoint(x, y);
            if (hit) {
                this.panMoved = false;
                this.openDotMenu(hit.row, event.offsetX, event.offsetY);
                return;
            }

            if (this.panMoved) {
                return;
            }

            const margin = this.margin;
            const canvasHeight = this.plotHeight + margin.top + margin.bottom;
            if (!this.isInXAxisInteractionZone(x, y, this.canvasWidth, canvasHeight)) {
                return;
            }

            const visibleRegion = this.visibleRegion || this.region;
            const position = canvasXToGenomicPosition(
                x,
                this.canvasWidth,
                margin,
                visibleRegion
            );
            if (position == null) {
                return;
            }
            this.$emit("toggle-position-marker", position);
        },
        onMouseDown(event) {
            if (!this.canPan || event.button !== 0) {
                return;
            }
            const canvas = this.$refs.canvas;
            if (canvas) {
                const { x, y } = canvasPointerPosition(event, canvas);
                if (this.findDotAtCanvasPoint(x, y)) {
                    this.panMoved = false;
                    return;
                }
                const margin = this.margin;
                const canvasHeight = this.plotHeight + margin.top + margin.bottom;
                if (this.isInXAxisInteractionZone(x, y, this.canvasWidth, canvasHeight)) {
                    return;
                }
            }
            this.isPanning = true;
            this.panMoved = false;
            this.panDidChangeShift = false;
            this.panStartX = event.clientX;
            this.panStartRegionShiftBp = this.regionShiftBp;
            this.panStartRegionViewArea = this.regionViewArea;
            this.panStartViewingCenterBp =
                this.viewingCenterBp != null
                    ? this.viewingCenterBp
                    : this.visibleRegion
                    ? Math.round(
                          (Number(this.visibleRegion.start) +
                              Number(this.visibleRegion.end)) /
                              2
                      )
                    : null;
            this.hideTooltip();
            this.closeDotMenu();
            document.addEventListener("mousemove", this.onDocumentMouseMove);
            document.addEventListener("mouseup", this.onDocumentMouseUp);
        },
        onDocumentMouseMove(event) {
            if (!this.isPanning) {
                return;
            }
            const deltaX = event.clientX - this.panStartX;
            if (Math.abs(deltaX) > 3) {
                this.panMoved = true;
            }
            if (this.panMode === "viewing" && this.region) {
                const cssPlotWidth = (this.plotWidth || 1) / 2;
                const deltaBp = -Math.round(
                    (deltaX / cssPlotWidth) * this.visibleWidthBp
                );
                const nextCenter = clampViewingCenterBp(
                    (this.panStartViewingCenterBp || 0) + deltaBp,
                    this.region,
                    this.effectiveHalfWidthBp
                );
                if (nextCenter != null && nextCenter !== this.viewingCenterBp) {
                    this.panDidChangeShift = true;
                    this.$emit("update:viewingCenterBp", nextCenter);
                }
                return;
            }
            const pan = resolveHandPanFromDrag({
                regionZoom: this.regionZoom,
                panStartRegionViewArea: this.panStartRegionViewArea,
                panStartRegionShiftBp: this.panStartRegionShiftBp,
                deltaXPixels: deltaX,
                plotWidthPx: this.plotWidth,
                visibleWidthBp: this.visibleWidthBp,
            });
            if (pan.mode === "viewArea") {
                if (pan.regionViewArea !== this.regionViewArea) {
                    this.panDidChangeShift = true;
                }
                this.$emit("update:regionViewArea", pan.regionViewArea);
                return;
            }
            if (pan.regionShiftBp !== this.regionShiftBp) {
                this.panDidChangeShift = true;
            }
            this.$emit("update:regionShiftBp", pan.regionShiftBp);
        },
        onDocumentMouseUp() {
            this.stopPanning();
        },
        onMouseUp() {
            this.stopPanning();
        },
        stopPanning() {
            if (!this.isPanning) {
                return;
            }
            const didChangeShift = this.panDidChangeShift;
            this.isPanning = false;
            this.panMoved = false;
            this.panDidChangeShift = false;
            this.endPanListeners();
            if (didChangeShift) {
                if (this.panMode === "viewing") {
                    this.$emit("commit-viewing-region");
                } else {
                    this.$emit("pan-end");
                }
            }
        },
        endPanListeners() {
            document.removeEventListener("mousemove", this.onDocumentMouseMove);
            document.removeEventListener("mouseup", this.onDocumentMouseUp);
        },
        onMouseOut(event) {
            if (this.isPanning) {
                return;
            }
            if (event.relatedTarget && this.$refs.container?.contains(event.relatedTarget)) {
                return;
            }
            this.clearXAxisHover();
            this.setDotHover(false);
            this.hideTooltip();
        },
        onMouseMove(event) {
            if (this.isPanning) {
                return;
            }
            const canvas = this.$refs.canvas;
            if (!canvas || !this.region) {
                return;
            }

            const { x, y } = canvasPointerPosition(event, canvas);
            const margin = this.margin;
            const canvasWidth =
                this.canvasWidth ||
                this.sharedCanvasWidth ||
                measureAssociationCanvasWidth(this.$refs.container);
            const canvasHeight = this.plotHeight + margin.top + margin.bottom;

            if (this.isInXAxisInteractionZone(x, y, canvasWidth, canvasHeight)) {
                this.setDotHover(false);
                this.hideTooltip();
                this.updateXAxisHover(x, canvasWidth);
                return;
            }

            this.clearXAxisHover();

            const hit = this.findDotAtCanvasPoint(x, y);
            this.setDotHover(Boolean(hit));

            const tooltip = this.$refs.tooltip;
            if (!tooltip || !this.dotPositions.length || !hit) {
                if (!hit) {
                    this.hideTooltip();
                }
                return;
            }

            const row = hit.row;
            const ldScore = this.isGwasLdColorMode
                ? resolveRowLdScore(row, getLatestGp2LdScoreMap())
                : null;
            tooltip.innerHTML = [
                `<strong>${row["Variant ID"] || ""}</strong>`,
                `P-value: ${row["P-Value"] ?? ""}`,
                `Beta: ${row.Beta ?? ""}`,
                ldScore != null && Number.isFinite(ldScore)
                    ? `LD r²: ${ldScore.toFixed(3)}`
                    : null,
                row.Gene ? `Gene: ${row.Gene}` : null,
                row.Tissue ? `Tissue: ${row.Tissue}` : null,
                row.Dataset ? `Dataset: ${row.Dataset}` : null,
            ]
                .filter(Boolean)
                .join("<br />");
            tooltip.classList.remove("hidden");
            this.$nextTick(() => {
                positionAnchoredPopupElement(
                    tooltip,
                    event.offsetX,
                    event.offsetY,
                    this.$refs.container
                );
            });
        },
        hideTooltip() {
            const tooltip = this.$refs.tooltip;
            if (tooltip) {
                tooltip.classList.add("hidden");
            }
        },
        onToggleGeneChecked(gene, event) {
            const checked = Boolean(event?.target?.checked);
            const next = new Set(this.deselectedGenes);
            if (checked) {
                next.delete(gene);
            } else {
                next.add(gene);
            }
            this.$emit(
                "update:deselectedGenes",
                this.legendGenes.map((entry) => entry.gene).filter((name) => next.has(name))
            );
        },
        onToggleAllGenesChecked(event) {
            const checked = Boolean(event?.target?.checked);
            this.$emit(
                "update:deselectedGenes",
                checked ? [] : this.legendGenes.map((entry) => entry.gene)
            );
        },
    },
};
</script>

<style scoped>
.gp2-qtl-region-plot {
    position: relative;
}

.gp2-qtl-region-plot-canvas-wrap {
    position: relative;
}

.gp2-qtl-region-plot-legend {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    row-gap: 6px;
    text-align: left;
    padding: 4px 6px 14px;
    font-size: 12px;
    color: #333333;
}

.gp2-qtl-color-controls {
    display: flex;
    flex-wrap: wrap;
    align-items: flex-start;
    gap: 12px 20px;
    padding: 0 6px 10px;
}

.gp2-qtl-region-plot-gene-legend-wrap {
    flex: 1 1 220px;
    min-width: 0;
    padding: 0;
}

.gp2-qtl-gene-legend-toggle {
    display: inline-flex;
    align-items: center;
    gap: 6px;
    margin: 0 0 4px;
    padding: 2px 4px;
    border: 0;
    background: transparent;
    color: var(--cfde-blue, #2c5c97);
    font-size: 12px;
    font-weight: 700;
    line-height: 1.3;
    cursor: pointer;
}

.gp2-qtl-gene-legend-toggle:hover {
    color: var(--cfde-ink, #1b365d);
}

.gp2-qtl-gene-legend-toggle-chevron {
    display: inline-block;
    width: 0.9em;
    text-align: center;
}

.gp2-qtl-gene-legend-toggle-count {
    margin-left: 4px;
    font-weight: 600;
    color: var(--cfde-muted, #6b6b6b);
}

.gp2-qtl-region-plot-gene-legend {
    padding-top: 2px;
    padding-bottom: 4px;
    display: flex;
    flex-wrap: wrap;
    row-gap: 6px;
}

.gp2-qtl-gene-legend-item {
    cursor: pointer;
}

.gp2-qtl-gene-legend-item input[type="checkbox"] {
    margin: 0;
    cursor: pointer;
}

.gp2-qtl-gene-legend-all {
    padding-left: 10px;
    border-left: 1px solid var(--cfde-border, #e6e1d6);
    font-weight: 600;
}

.vks-legend-item {
    display: inline-flex;
    align-items: center;
    gap: 6px;
    margin-right: 20px;
}

.vks-legend-item:last-child {
    margin-right: 0;
}

.gp2-qtl-color-mode {
    display: inline-flex;
    align-items: center;
    justify-content: flex-start;
    gap: 8px;
    flex: 0 0 auto;
    margin: 0;
    padding: 0;
    font-size: 12px;
    font-weight: 700;
    color: var(--cfde-ink, #33363d);
    cursor: pointer;
}

.gp2-qtl-color-mode-select {
    margin: 0;
    padding: 2px 6px;
    border: 1px solid var(--cfde-border, #e6e1d6);
    border-radius: 4px;
    background: #ffffff;
    color: var(--cfde-ink, #33363d);
    font-size: 12px;
    font-weight: 600;
    line-height: 1.3;
    cursor: pointer;
}

.gp2-qtl-region-plot-ld-legend {
    padding-top: 0;
}

.plot-legend-dot {
    display: inline-block;
    width: 10px;
    height: 10px;
    border-radius: 50%;
    flex-shrink: 0;
    vertical-align: middle;
}

.plot-legend-band {
    display: inline-block;
    width: 12px;
    height: 12px;
    flex-shrink: 0;
    vertical-align: middle;
    border: 1px solid rgba(120, 120, 120, 0.6);
}

.plot-legend-triangle {
    display: inline-block;
    width: 0;
    height: 0;
    flex-shrink: 0;
    vertical-align: middle;
    border-left: 6px solid transparent;
    border-right: 6px solid transparent;
}

.plot-legend-triangle--up {
    border-bottom: 10px solid #333333cc;
}

.plot-legend-triangle--down {
    border-top: 10px solid #333333cc;
}

.gp2-qtl-region-plot-canvas {
    display: block;
    width: 100%;
}

.gp2-qtl-region-plot-canvas.is-pannable {
    cursor: grab;
    user-select: none;
}

.gp2-qtl-region-plot-canvas.is-x-axis-hover {
    cursor: crosshair;
}

.gp2-qtl-region-plot-canvas.is-dot-hover {
    cursor: default;
}

.gp2-qtl-region-plot-canvas.is-pannable:active {
    cursor: grabbing;
}

.gp2-view-region-handle {
    position: absolute;
    z-index: 4;
    display: flex;
    flex-direction: column;
    align-items: center;
    box-sizing: border-box;
    cursor: grab;
    user-select: none;
}

.gp2-view-region-handle.is-dragging {
    cursor: grabbing;
}

.gp2-view-region-handle-bracket {
    position: relative;
    width: 100%;
    height: 12px;
    pointer-events: none;
}

.gp2-view-region-handle-bar {
    position: absolute;
    left: 0;
    right: 0;
    bottom: 0;
    height: 5px;
    background: rgba(59, 115, 185, 0.5);
    transition: background-color 120ms ease;
    pointer-events: none;
}

.gp2-view-region-handle-edge {
    position: absolute;
    bottom: 0;
    width: 0.5px;
    height: 11px;
    background: rgba(59, 115, 185, 0.5);
    transition: background-color 120ms ease;
    pointer-events: none;
}

.gp2-view-region-handle-edge--left {
    left: 0;
}

.gp2-view-region-handle-edge--right {
    right: 0;
}

.gp2-view-region-handle:hover .gp2-view-region-handle-bar,
.gp2-view-region-handle:hover .gp2-view-region-handle-edge,
.gp2-view-region-handle.is-dragging .gp2-view-region-handle-bar,
.gp2-view-region-handle.is-dragging .gp2-view-region-handle-edge {
    background: #3b73b9;
}

.gp2-view-region-connector {
    position: absolute;
    z-index: 3;
    width: 0.5px;
    background: rgba(59, 115, 185, 0.5);
    transition: background-color 120ms ease;
    pointer-events: none;
    transform: translateX(-50%);
}

.gp2-view-region-connector.is-active {
    background: #3b73b9;
}

.gp2-view-region-bridge {
    position: absolute;
    z-index: 3;
    height: 11px;
    pointer-events: none;
}

.gp2-view-region-bridge-top {
    position: absolute;
    top: 0;
    left: 0;
    right: 0;
    height: 0.5px;
    background: rgba(59, 115, 185, 0.5);
    transition: background-color 120ms ease;
}

.gp2-view-region-bridge-edge {
    position: absolute;
    top: 0;
    bottom: 0;
    width: 0.5px;
    background: rgba(59, 115, 185, 0.5);
    transition: background-color 120ms ease;
}

.gp2-view-region-bridge-edge--left {
    left: 0;
}

.gp2-view-region-bridge-edge--right {
    right: 0;
}

.gp2-view-region-bridge.is-active .gp2-view-region-bridge-top,
.gp2-view-region-bridge.is-active .gp2-view-region-bridge-edge {
    background: #3b73b9;
}

.gp2-qtl-region-plot-tooltip {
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
}

.gp2-qtl-region-plot-tooltip.hidden {
    display: none;
}
</style>
