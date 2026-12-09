<template>
    <div class="vks-viewport-controls" role="toolbar" aria-label="Canvas controls">
        <div class="vks-zoom-group" ref="zoomGroup">
            <button
                type="button"
                class="vks-control-btn"
                :class="{ 'is-active': zoomPanelOpen || viewingRegionWidthBp > 0 }"
                title="Zoom"
                aria-label="Zoom"
                :aria-expanded="zoomPanelOpen ? 'true' : 'false'"
                :aria-controls="zoomPanelId"
                @click="toggleZoomPanel"
            >
                <b-icon icon="zoom-in" aria-hidden="true" />
            </button>
            <div
                v-if="zoomPanelOpen"
                :id="zoomPanelId"
                class="gp2-zoom-panel"
                role="dialog"
                aria-label="Zoom"
            >
                <div class="gp2-zoom-panel-row gp2-zoom-panel-row-slider">
                    <span class="gp2-zoom-panel-label">Zoom</span>
                    <div class="gp2-zoom-slider-wrap">
                        <span class="gp2-zoom-slider-bound">{{ formatWidthLabel(sliderMaxBp) }}</span>
                        <input
                            :id="zoomSliderId"
                            type="range"
                            class="gp2-zoom-slider"
                            :min="sliderMinBp"
                            :max="sliderMaxBp"
                            step="1000"
                            :value="sliderValueBp"
                            :aria-valuetext="formatWidthLabel(sliderValueBp)"
                            aria-label="Zoom width"
                            @input="onSliderInput"
                        />
                        <span class="gp2-zoom-slider-bound">10 kb</span>
                    </div>
                    <select
                        :id="zoomSelectId"
                        class="gp2-zoom-level-select"
                        :value="dropdownValue"
                        aria-label="Bp range"
                        @change="onZoomLevelChange"
                    >
                        <option
                            v-for="option in dropdownOptions"
                            :key="`zoom-opt-${option.widthBp}-${option.label}`"
                            :value="option.widthBp"
                        >
                            {{ option.label }}
                        </option>
                    </select>
                </div>
                <div class="gp2-zoom-panel-row">
                    <label class="gp2-zoom-panel-label" :for="zoomGeneSelectId">Gene</label>
                    <select
                        :id="zoomGeneSelectId"
                        class="gp2-zoom-gene-select"
                        :value="selectedGeneSymbol"
                        aria-label="Zoom to gene"
                        @change="onGeneSelectChange"
                    >
                        <option value="">Select a gene…</option>
                        <option
                            v-for="gene in geneOptions"
                            :key="`zoom-gene-${gene.symbol}`"
                            :value="gene.symbol"
                        >
                            {{ gene.symbol }}
                        </option>
                    </select>
                </div>
                <div class="gp2-zoom-panel-row gp2-zoom-panel-row-actions">
                    <button
                        type="button"
                        class="gp2-zoom-reset-btn"
                        :disabled="!canResetZoom"
                        @click="onResetZoom"
                    >
                        Reset zoom
                    </button>
                </div>
            </div>
        </div>
        <div class="vks-viewport-actions">
            <button
                type="button"
                class="vks-control-btn"
                :class="{ 'is-active': dataTableOpen }"
                title="Variant data table"
                aria-label="Variant data table"
                :aria-expanded="dataTableOpen ? 'true' : 'false'"
                @click="$emit('update:dataTableOpen', !dataTableOpen)"
            >
                <b-icon icon="table" aria-hidden="true" />
            </button>
            <button
                type="button"
                class="vks-control-btn"
                :class="{ 'is-active': downloadManagerOpen }"
                title="Download manager"
                aria-label="Download manager"
                :aria-expanded="downloadManagerOpen ? 'true' : 'false'"
                @click="$emit('toggle-download-manager')"
            >
                <b-icon icon="download" aria-hidden="true" />
            </button>
            <button
                type="button"
                class="vks-control-btn vks-control-btn--assistant"
                :class="{ 'is-active': aiAssistantOpen }"
                :title="actionsButtonTitle"
                :aria-label="actionsButtonTitle"
                :aria-expanded="aiAssistantOpen ? 'true' : 'false'"
                @click="$emit('toggle-assistant')"
            >
                <span class="vks-control-ai-label" aria-hidden="true">Actions</span>
                <span
                    v-if="actionResultsCount > 0"
                    class="vks-control-results-bubble"
                    aria-hidden="true"
                >
                    {{ actionResultsCountLabel }}
                </span>
            </button>
            <GP2BrowserSectionsMenu
                :sections="sections"
                :open-drawer-id="openDrawerId"
                @open-section="$emit('open-section', $event)"
            />
            <button
                type="button"
                class="vks-control-btn"
                :class="{ 'is-active': settingsOpen }"
                title="Settings"
                aria-label="Settings"
                :aria-expanded="settingsOpen ? 'true' : 'false'"
                @click="$emit('toggle-settings')"
            >
                <b-icon icon="gear-fill" aria-hidden="true" />
            </button>
        </div>
    </div>
</template>

<script>
import { GP2_ZOOM_MIN_WIDTH_BP } from "./gp2BrowserViewingRegion.js";
import GP2BrowserSectionsMenu from "./GP2BrowserSectionsMenu.vue";

let zoomSelectCounter = 0;

/**
 * Viewing-region width options (bp), applied to the focused viewing
 * plots. `widthBp: 0` ("None") hides the focused viewing tracks entirely.
 */
export const GP2_ZOOM_LEVEL_OPTIONS = [
    { widthBp: 0, label: "None" },
    { widthBp: 100000, label: "100 kb" },
    { widthBp: 50000, label: "50 kb" },
    { widthBp: 25000, label: "25 kb" },
    { widthBp: 10000, label: "10 kb" },
];

function formatKbLabel(widthBp) {
    const width = Number(widthBp);
    if (!Number.isFinite(width) || width <= 0) {
        return "None";
    }
    if (width >= 1000) {
        const kb = width / 1000;
        const rounded = Math.round(kb * 10) / 10;
        return `${rounded} kb`;
    }
    return `${Math.round(width)} bp`;
}

export default {
    name: "GP2BrowserViewportControls",
    components: {
        GP2BrowserSectionsMenu,
    },
    props: {
        viewingRegionWidthBp: {
            type: Number,
            default: 0,
        },
        /** Full search-region span in bp (slider "zoomed out" end). */
        searchRegionWidthBp: {
            type: Number,
            default: 0,
        },
        /** Genes in the search region: `{ symbol, start, end }[]`. */
        geneOptions: {
            type: Array,
            default: () => [],
        },
        selectedGeneSymbol: {
            type: String,
            default: "",
        },
        dataTableOpen: {
            type: Boolean,
            default: false,
        },
        downloadManagerOpen: {
            type: Boolean,
            default: false,
        },
        aiAssistantOpen: {
            type: Boolean,
            default: false,
        },
        /** Successful reopenable Action Results count for the Actions badge bubble. */
        actionResultsCount: {
            type: Number,
            default: 0,
        },
        /** Checked/visible sections for the Sections menu. */
        sections: {
            type: Array,
            default: () => [],
        },
        openDrawerId: {
            type: String,
            default: null,
        },
        settingsOpen: {
            type: Boolean,
            default: false,
        },
    },
    data() {
        zoomSelectCounter += 1;
        return {
            zoomSelectId: `gp2-zoom-level-${zoomSelectCounter}`,
            zoomSliderId: `gp2-zoom-slider-${zoomSelectCounter}`,
            zoomGeneSelectId: `gp2-zoom-gene-${zoomSelectCounter}`,
            zoomPanelId: `gp2-zoom-panel-${zoomSelectCounter}`,
            zoomPanelOpen: false,
            zoomLevelOptions: GP2_ZOOM_LEVEL_OPTIONS,
        };
    },
    computed: {
        actionResultsCountLabel() {
            const count = Math.max(0, Math.round(Number(this.actionResultsCount) || 0));
            return count > 99 ? "99+" : String(count);
        },
        actionsButtonTitle() {
            const count = Number(this.actionResultsCount);
            if (Number.isFinite(count) && count > 0) {
                return `GP2 Browser actions, ${count} result${count === 1 ? "" : "s"}`;
            }
            return "GP2 Browser actions";
        },
        sliderMinBp() {
            return GP2_ZOOM_MIN_WIDTH_BP;
        },
        sliderMaxBp() {
            const search = Math.round(Number(this.searchRegionWidthBp) || 0);
            return Math.max(this.sliderMinBp, search || GP2_ZOOM_LEVEL_OPTIONS[1].widthBp);
        },
        /**
         * Slider stores width with max = search (None). Invert the range input
         * visually so dragging right zooms in (toward 10 kb).
         */
        sliderValueBp() {
            const width = Number(this.viewingRegionWidthBp);
            if (!Number.isFinite(width) || width <= 0) {
                return this.sliderMaxBp;
            }
            return Math.max(
                this.sliderMinBp,
                Math.min(this.sliderMaxBp, Math.round(width))
            );
        },
        dropdownOptions() {
            const width = Number(this.viewingRegionWidthBp);
            const presets = this.zoomLevelOptions;
            if (
                Number.isFinite(width) &&
                width > 0 &&
                !presets.some((option) => option.widthBp === width)
            ) {
                return [
                    ...presets,
                    { widthBp: width, label: `Custom (${formatKbLabel(width)})` },
                ];
            }
            return presets;
        },
        dropdownValue() {
            const width = Number(this.viewingRegionWidthBp);
            if (!Number.isFinite(width) || width <= 0) {
                return 0;
            }
            return Math.round(width);
        },
        canResetZoom() {
            return (
                Number(this.viewingRegionWidthBp) > 0 ||
                Boolean(String(this.selectedGeneSymbol || "").trim())
            );
        },
    },
    mounted() {
        document.addEventListener("mousedown", this.onDocumentMouseDown, true);
        document.addEventListener("keydown", this.onDocumentKeyDown, true);
    },
    beforeDestroy() {
        document.removeEventListener("mousedown", this.onDocumentMouseDown, true);
        document.removeEventListener("keydown", this.onDocumentKeyDown, true);
    },
    methods: {
        formatWidthLabel(widthBp) {
            return formatKbLabel(widthBp);
        },
        toggleZoomPanel() {
            this.zoomPanelOpen = !this.zoomPanelOpen;
        },
        closeZoomPanel() {
            this.zoomPanelOpen = false;
        },
        onDocumentMouseDown(event) {
            if (!this.zoomPanelOpen) {
                return;
            }
            const root = this.$refs.zoomGroup;
            if (root && event.target && root.contains(event.target)) {
                return;
            }
            this.closeZoomPanel();
        },
        onDocumentKeyDown(event) {
            if (event.key === "Escape" && this.zoomPanelOpen) {
                this.closeZoomPanel();
            }
        },
        emitWidth(widthBp) {
            const width = Number(widthBp);
            if (!Number.isFinite(width) || width < 0) {
                return;
            }
            // Slider at full search width means None (no focused view).
            if (width >= this.sliderMaxBp) {
                this.$emit("update:viewingRegionWidthBp", 0);
                return;
            }
            this.$emit(
                "update:viewingRegionWidthBp",
                Math.max(this.sliderMinBp, Math.round(width))
            );
        },
        onSliderInput(event) {
            this.emitWidth(event?.target?.value);
        },
        onZoomLevelChange(event) {
            const widthBp = Number(event?.target?.value);
            if (!Number.isFinite(widthBp) || widthBp < 0) {
                return;
            }
            this.$emit("update:viewingRegionWidthBp", widthBp);
        },
        onGeneSelectChange(event) {
            const symbol = String(event?.target?.value || "").trim();
            if (!symbol) {
                this.$emit("update:selectedGeneSymbol", "");
                return;
            }
            const gene = (this.geneOptions || []).find(
                (entry) => String(entry.symbol) === symbol
            );
            this.$emit("update:selectedGeneSymbol", symbol);
            if (gene) {
                this.$emit("zoom-to-gene", {
                    gene: gene.symbol,
                    start: gene.start,
                    end: gene.end,
                });
            }
        },
        onResetZoom() {
            if (!this.canResetZoom) {
                return;
            }
            this.$emit("update:selectedGeneSymbol", "");
            this.$emit("update:viewingRegionWidthBp", 0);
        },
    },
};
</script>

<style scoped>
.vks-viewport-controls {
    display: flex;
    flex-wrap: nowrap;
    align-items: center;
    gap: var(--vks-toolbar-gap, 12px);
    flex-shrink: 0;
    margin-left: auto;
}

.vks-zoom-group {
    position: relative;
    display: inline-flex;
    align-items: center;
    gap: 8px;
    padding-right: var(--vks-toolbar-gap, 12px);
    border-right: 1px solid var(--cfde-border, #e6e1d6);
}

.gp2-zoom-panel {
    position: absolute;
    top: calc(100% + 8px);
    right: 0;
    z-index: 40;
    display: flex;
    flex-direction: column;
    gap: 12px;
    width: min(420px, 92vw);
    min-width: min(420px, 92vw);
    padding: 12px 14px;
    border: 1px solid var(--cfde-border, #e6e1d6);
    border-radius: 8px;
    background: #ffffff;
    box-shadow: 0 8px 24px rgba(20, 22, 30, 0.16);
}

.gp2-zoom-panel-row {
    display: flex;
    flex-wrap: nowrap;
    align-items: center;
    gap: 8px 10px;
}

.gp2-zoom-panel-row-slider {
    align-items: center;
}

.gp2-zoom-panel-label {
    margin: 0;
    flex: 0 0 auto;
    font-size: 12px;
    font-weight: 700;
    color: var(--cfde-ink, #33363d);
}

.gp2-zoom-slider-wrap {
    display: grid;
    grid-template-columns: auto 1fr auto;
    align-items: center;
    column-gap: 6px;
    flex: 1 1 auto;
    min-width: 180px;
}

.gp2-zoom-slider {
    width: 100%;
    direction: rtl;
}

.gp2-zoom-slider-bound {
    font-size: 10px;
    color: var(--cfde-muted, #6b6b6b);
    white-space: nowrap;
}

.gp2-zoom-level-select,
.gp2-zoom-gene-select {
    flex: 0 0 auto;
    border: 1px solid var(--cfde-border, #e6e1d6);
    border-radius: 6px;
    background: #ffffff;
    color: var(--cfde-ink, #33363d);
    font-size: 13px;
    line-height: 1.3;
    padding: 4px 8px;
    cursor: pointer;
}

.gp2-zoom-level-select {
    min-width: 92px;
}

.gp2-zoom-gene-select {
    flex: 1 1 auto;
    min-width: 0;
}

.gp2-zoom-panel-row-actions {
    justify-content: flex-end;
}

.gp2-zoom-reset-btn {
    margin: 0;
    padding: 5px 12px;
    border: 1px solid var(--cfde-border, #e6e1d6);
    border-radius: 6px;
    background: #ffffff;
    color: var(--cfde-blue, #2c5c97);
    font-size: 13px;
    font-weight: 600;
    line-height: 1.3;
    cursor: pointer;
}

.gp2-zoom-reset-btn:hover:not(:disabled) {
    color: #ffffff;
    background: var(--cfde-blue, #2c5c97);
    border-color: var(--cfde-blue, #2c5c97);
}

.gp2-zoom-reset-btn:disabled {
    opacity: 0.45;
    cursor: default;
}

.gp2-zoom-reset-btn:focus-visible {
    outline: 2px solid var(--cfde-orange, #e07b39);
    outline-offset: 2px;
}

.vks-viewport-actions {
    display: inline-flex;
    align-items: center;
    gap: var(--vks-toolbar-gap, 12px);
}

.vks-control-btn {
    box-sizing: border-box;
    display: inline-flex;
    align-items: center;
    justify-content: center;
    width: var(--vks-toolbar-row, 28px);
    height: var(--vks-toolbar-row, 28px);
    padding: 0;
    border: 1px solid var(--cfde-border, #e6e1d6);
    border-radius: 6px;
    background: #ffffff;
    color: var(--cfde-blue, #2c5c97);
    cursor: pointer;
}

.vks-control-btn >>> svg,
.vks-control-btn >>> .b-icon {
    width: var(--vks-toolbar-icon, 17px);
    height: var(--vks-toolbar-icon, 17px);
    font-size: var(--vks-toolbar-icon, 17px);
}

.vks-control-btn--assistant {
    position: relative;
    width: auto;
    min-width: var(--vks-toolbar-row, 28px);
    padding: 0 8px;
}

.vks-control-ai-label {
    font-size: 12px;
    font-weight: 700;
    letter-spacing: 0.02em;
    line-height: 1;
}

.vks-control-results-bubble {
    position: absolute;
    top: -7px;
    right: -7px;
    z-index: 1;
    box-sizing: border-box;
    min-width: 16px;
    height: 16px;
    padding: 0 4px;
    border-radius: 999px;
    background: var(--cfde-orange, #e07b39);
    color: #ffffff;
    font-size: 10px;
    font-weight: 700;
    line-height: 16px;
    text-align: center;
    pointer-events: none;
    box-shadow: 0 0 0 2px #ffffff;
}

.vks-control-btn:hover,
.vks-control-btn.is-active {
    color: #ffffff;
    background: var(--cfde-blue, #2c5c97);
    border-color: var(--cfde-blue, #2c5c97);
}

.vks-control-btn--assistant:hover .vks-control-results-bubble,
.vks-control-btn--assistant.is-active .vks-control-results-bubble {
    box-shadow: 0 0 0 2px var(--cfde-blue, #2c5c97);
}

.vks-control-btn:focus-visible {
    outline: 2px solid var(--cfde-orange, #e07b39);
    outline-offset: 2px;
}
</style>
