<template>
    <div ref="container" class="vks-genes-track">
        <canvas
            ref="canvas"
            class="vks-genes-track-canvas"
            :class="{ 'is-gene-hover': Boolean(hoveredGene) }"
            @mousemove="onMouseMove"
            @mouseout="onMouseOut"
            @click="onCanvasClick"
        ></canvas>
        <div
            v-if="hoveredGene"
            ref="infoPanel"
            class="vks-genes-track-info-panel"
            role="status"
            @mouseenter="onInfoPanelEnter"
            @mouseleave="onInfoPanelLeave"
        >
            <p class="vks-genes-track-info-name">{{ hoveredGene.gene_name }}</p>
            <p class="vks-genes-track-info-row">
                <span class="vks-genes-track-info-label">Region</span>
                <span>{{ geneRegionLabel }}</span>
            </p>
            <p class="vks-genes-track-info-row">
                <span class="vks-genes-track-info-label">Type</span>
                <span class="vks-genes-track-info-type">
                    <span
                        class="vks-genes-track-info-swatch"
                        :style="{ backgroundColor: hoveredGeneColor }"
                        aria-hidden="true"
                    ></span>
                    <span>{{ geneTypeLabel }}</span>
                </span>
            </p>
            <button
                type="button"
                class="vks-genes-track-info-zoom"
                @click.stop="onZoomToHoveredGene"
            >
                Click to zoom to this gene
            </button>
        </div>
    </div>
</template>

<script>
import { computeVisibleRegion } from "../kpVariantSifter/variantSifterRegionZoom.js";
import {
    attachPlotResizeObserver,
    canvasPointerPosition,
    measureVksPlotStackCanvasWidth,
    normalizePlotMargin,
    renderTrackHighlightBands,
    setupPlotCanvas,
} from "../kpVariantSifter/variantSifterPlotShared.js";
import {
    computeGeneTrackHitRegions,
    computeGenesTrackCanvasHeight,
    findGeneHitAtCanvasPoint,
    layoutGenesInLanes,
    renderGenesTrack,
} from "./gp2BrowserGenesTrackRender.js";
import {
    formatGeneRegion,
    formatGeneTypeLabel,
    resolveGeneType,
} from "../kpVariantSifter/variantSifterGenesFilter.js";
import { geneColorForGene } from "../kpVariantSifter/variantSifterGenesColors.js";
import {
    geneRegionMarkerNameSet,
    renderPlotMarkerLines,
} from "../kpVariantSifter/variantSifterPlotMarkers.js";
import { positionAnchoredPopupElement } from "../kpVariantSifter/variantSifterPopupPosition.js";

export default {
    name: "GP2BrowserGenesTrack",
    props: {
        genes: {
            type: Array,
            default: () => [],
        },
        region: {
            type: Object,
            default: null,
        },
        plotMargin: {
            type: Object,
            default: null,
        },
        regionZoom: {
            type: Number,
            default: 0,
        },
        viewRegion: {
            type: Object,
            default: null,
        },
        sharedCanvasWidth: {
            type: Number,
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
        colorByGeneType: {
            type: Object,
            default: () => ({}),
        },
        /** Collapsed view: hide gene-symbol labels (exons + strand arrow only). */
        showLabels: {
            type: Boolean,
            default: true,
        },
    },
    data() {
        return {
            geneHitRegions: [],
            hoveredGene: null,
            hoverAnchorX: 0,
            hoverAnchorY: 0,
            infoPanelPinned: false,
            hoverClearTimer: null,
        };
    },
    computed: {
        margin() {
            return normalizePlotMargin(this.plotMargin);
        },
        visibleRegion() {
            if (this.viewRegion) {
                return this.viewRegion;
            }
            return computeVisibleRegion(this.region, this.regionZoom, 0);
        },
        geneRegionLabel() {
            if (!this.hoveredGene) {
                return "";
            }
            return formatGeneRegion(this.hoveredGene, this.region?.chr);
        },
        geneTypeLabel() {
            if (!this.hoveredGene) {
                return "";
            }
            return formatGeneTypeLabel(resolveGeneType(this.hoveredGene));
        },
        hoveredGeneColor() {
            if (!this.hoveredGene) {
                return "";
            }
            return geneColorForGene(this.hoveredGene, this.colorByGeneType);
        },
        highlightedGeneNames() {
            return geneRegionMarkerNameSet(this.plotMarkers?.geneRegionMarkers);
        },
    },
    watch: {
        genes: {
            handler() {
                this.renderTrack();
            },
            deep: true,
        },
        region: {
            handler() {
                this.renderTrack();
            },
            deep: true,
        },
        regionZoom() {
            this.renderTrack();
        },
        viewRegion: {
            handler() {
                this.renderTrack();
            },
            deep: true,
        },
        sharedCanvasWidth() {
            this.renderTrack();
        },
        plotMarkers: {
            handler() {
                this.renderTrack();
            },
            deep: true,
        },
        recombPeakIntervals: {
            handler() {
                this.renderTrack();
            },
            deep: true,
        },
        colorByGeneType: {
            handler() {
                this.renderTrack();
            },
            deep: true,
        },
        showLabels() {
            this.renderTrack();
        },
        hoveredGene() {
            this.$nextTick(() => this.positionInfoPanel());
        },
    },
    mounted() {
        this.renderTrack();
        window.addEventListener("resize", this.onResize);
        this.resizeObserver = attachPlotResizeObserver(this, "container", () => {
            if (!this.sharedCanvasWidth) {
                this.renderTrack();
            }
        });
    },
    beforeDestroy() {
        window.removeEventListener("resize", this.onResize);
        if (this.resizeObserver) {
            this.resizeObserver.disconnect();
        }
        this.cancelHoverClear();
    },
    methods: {
        onResize() {
            this.renderTrack();
        },
        resolveCanvasWidth() {
            if (this.sharedCanvasWidth) {
                return this.sharedCanvasWidth;
            }
            const dock = this.$refs.container?.parentElement;
            return measureVksPlotStackCanvasWidth(dock);
        },
        cancelHoverClear() {
            if (this.hoverClearTimer) {
                clearTimeout(this.hoverClearTimer);
                this.hoverClearTimer = null;
            }
        },
        clearHover() {
            this.cancelHoverClear();
            this.hoveredGene = null;
            this.infoPanelPinned = false;
        },
        scheduleHoverClear() {
            this.cancelHoverClear();
            this.hoverClearTimer = setTimeout(() => {
                this.hoverClearTimer = null;
                if (!this.infoPanelPinned) {
                    this.hoveredGene = null;
                }
            }, 160);
        },
        positionInfoPanel() {
            const panel = this.$refs.infoPanel;
            if (!panel || !this.hoveredGene) {
                return;
            }
            positionAnchoredPopupElement(
                panel,
                this.hoverAnchorX / 2,
                this.hoverAnchorY / 2,
                this.$refs.container
            );
        },
        onInfoPanelEnter() {
            this.cancelHoverClear();
            this.infoPanelPinned = true;
        },
        onInfoPanelLeave() {
            this.infoPanelPinned = false;
            this.clearHover();
        },
        emitZoomToGene(gene) {
            if (!gene) {
                return;
            }
            this.$emit("zoom-to-gene", {
                gene: gene.gene_name || gene.gene,
                start: gene.start,
                end: gene.end,
            });
            this.clearHover();
        },
        onZoomToHoveredGene() {
            this.emitZoomToGene(this.hoveredGene);
        },
        onCanvasClick(event) {
            const canvas = this.$refs.canvas;
            if (!canvas || !this.geneHitRegions.length) {
                return;
            }
            const { x, y } = canvasPointerPosition(event, canvas);
            const hit = findGeneHitAtCanvasPoint(this.geneHitRegions, x, y);
            if (!hit?.gene) {
                return;
            }
            this.emitZoomToGene(hit.gene);
        },
        onMouseMove(event) {
            const canvas = this.$refs.canvas;
            if (!canvas || !this.geneHitRegions.length) {
                if (!this.infoPanelPinned) {
                    this.scheduleHoverClear();
                }
                return;
            }

            const { x, y } = canvasPointerPosition(event, canvas);
            const hit = findGeneHitAtCanvasPoint(this.geneHitRegions, x, y);
            if (!hit) {
                if (!this.infoPanelPinned) {
                    this.scheduleHoverClear();
                }
                return;
            }

            this.cancelHoverClear();
            this.hoverAnchorX = x;
            this.hoverAnchorY = y;
            this.hoveredGene = hit.gene;
        },
        onMouseOut(event) {
            if (event.relatedTarget && this.$refs.container?.contains(event.relatedTarget)) {
                return;
            }
            if (this.infoPanelPinned) {
                return;
            }
            this.scheduleHoverClear();
        },
        renderTrack() {
            const canvas = this.$refs.canvas;
            const container = this.$refs.container;
            if (!canvas || !container || !this.region) {
                this.geneHitRegions = [];
                this.clearHover();
                this.$emit("track-layout", { height: 0 });
                return;
            }

            const canvasWidth = this.resolveCanvasWidth();
            if (!canvasWidth) {
                return;
            }

            const visibleRegion = this.visibleRegion;
            if (!visibleRegion) {
                this.geneHitRegions = [];
                this.clearHover();
                return;
            }

            const margin = this.margin;
            const plotWidth = canvasWidth - margin.left * 2;
            const xMin = Number(visibleRegion.start);
            const xMax = Number(visibleRegion.end);
            const xStart = margin.left;
            const xPosByPixel = plotWidth / (xMax - xMin || 1);
            // Measure real label widths (not just a flat estimate) so lane
            // packing is as tight as possible — the whole point of moving
            // labels beside the gene body instead of centered above it.
            const measureCtx = canvas.getContext("2d");
            const { laneCount } = layoutGenesInLanes(
                this.genes,
                xMin,
                xMax,
                xStart,
                xPosByPixel,
                measureCtx,
                this.showLabels
            );

            const canvasHeight = computeGenesTrackCanvasHeight(margin, laneCount);
            if (!canvasHeight) {
                const ctx = canvas.getContext("2d");
                ctx.clearRect(0, 0, canvas.width, canvas.height);
                canvas.style.height = "0px";
                this.geneHitRegions = [];
                this.clearHover();
                this.$emit("track-layout", { height: 0 });
                return;
            }

            const ctx = setupPlotCanvas(canvas, canvasWidth, canvasHeight);
            const plotHeight = canvasHeight - margin.top - margin.bottom;

            renderTrackHighlightBands(ctx, {
                intervals: this.recombPeakIntervals,
                visibleRegion,
                margin,
                plotWidth,
                plotHeight,
            });

            renderGenesTrack(ctx, {
                genes: this.genes,
                visibleRegion,
                margin,
                canvasWidth,
                canvasHeight,
                colorByGeneType: this.colorByGeneType,
                showLabels: this.showLabels,
                highlightedGeneNames: this.highlightedGeneNames,
            });

            renderPlotMarkerLines(ctx, {
                starredVariants: this.plotMarkers?.starredVariants || [],
                positionMarkers: this.plotMarkers?.positionMarkers || [],
                visibleRegion,
                margin,
                plotWidth,
                plotHeight,
                canvasHeight,
            });

            this.geneHitRegions = computeGeneTrackHitRegions(
                this.genes,
                visibleRegion,
                margin,
                canvasWidth,
                ctx,
                this.showLabels
            );

            const displayHeight = canvas.height ? canvas.height / 2 : 0;
            this.$emit("track-layout", { height: displayHeight });
        },
    },
};
</script>

<style scoped>
.vks-genes-track {
    position: relative;
}

.vks-genes-track-canvas {
    display: block;
    width: 100%;
    cursor: default;
    background: transparent;
}

.vks-genes-track-canvas.is-gene-hover {
    cursor: pointer;
}

.vks-genes-track-info-panel {
    position: absolute;
    z-index: 4;
    min-width: 180px;
    max-width: min(92%, 280px);
    padding: 10px 12px;
    border-radius: 10px;
    background: #ffffff;
    border: 1px solid var(--cfde-border, #e6e1d6);
    box-shadow: 0 8px 20px rgba(20, 22, 30, 0.14);
    pointer-events: auto;
}

.vks-genes-track-info-name {
    margin: 0 0 8px;
    font-size: 13px;
    font-weight: 700;
    line-height: 1.35;
    color: var(--cfde-ink, #33363d);
}

.vks-genes-track-info-row {
    display: grid;
    grid-template-columns: 52px 1fr;
    gap: 8px;
    margin: 0 0 4px;
    font-size: 12px;
    line-height: 1.4;
    color: var(--cfde-ink, #33363d);
}

.vks-genes-track-info-row:last-of-type {
    margin-bottom: 0;
}

.vks-genes-track-info-zoom {
    display: block;
    width: 100%;
    margin-top: 8px;
    padding: 0;
    border: none;
    background: none;
    font-size: 12px;
    font-weight: 600;
    line-height: 1.35;
    color: var(--cfde-muted, #6b6b6b);
    text-align: left;
    text-decoration: none;
    cursor: pointer;
}

.vks-genes-track-info-zoom:hover {
    color: var(--cfde-blue, #2c5c97);
}

.vks-genes-track-info-type {
    display: inline-flex;
    align-items: center;
    gap: 6px;
}

.vks-genes-track-info-swatch {
    width: 10px;
    height: 10px;
    border-radius: 2px;
    flex-shrink: 0;
}

.vks-genes-track-info-label {
    color: var(--cfde-muted, #6b6b6b);
    font-weight: 600;
}
</style>
