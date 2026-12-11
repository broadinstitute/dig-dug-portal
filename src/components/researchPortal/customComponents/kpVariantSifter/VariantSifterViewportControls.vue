<template>
    <div class="vks-viewport-controls" role="toolbar" aria-label="Canvas controls">
        <div
            class="vks-zoom-group"
            ref="zoomGroup"
            @mouseenter="onZoomGroupEnter"
            @mouseleave="onZoomGroupLeave"
        >
            <button
                type="button"
                class="vks-control-btn"
                :class="{ 'is-active': zoomPanelOpen || isZoomed }"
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
                class="vks-zoom-panel"
                role="dialog"
                aria-label="Region zoom"
            >
                <span class="vks-zoom-panel-label">Region zoom</span>
                <div class="vks-zoom-slider-slot">
                    <div
                        class="vks-zoom-slider-shell"
                        :class="{
                            'is-zoom-out-limit': zoomOutDisabled,
                            'is-zoom-out-active': localSlider < 0,
                            'is-zoom-in-active': localSlider > 0,
                            'is-raw-data-zoom': rawDataZoom,
                            'is-dragging': isDragging,
                        }"
                    >
                        <div class="vks-zoom-slider-track" aria-hidden="true">
                            <div
                                class="vks-zoom-slider-fill vks-zoom-slider-fill--out"
                                :style="zoomOutFillStyle"
                            ></div>
                            <div
                                class="vks-zoom-slider-fill vks-zoom-slider-fill--in"
                                :style="zoomInFillStyle"
                            ></div>
                        </div>
                        <input
                            :id="zoomInputId"
                            v-model.number="localSlider"
                            type="range"
                            class="vks-zoom-slider"
                            :min="sliderMin"
                            :max="sliderMax"
                            :step="1"
                            :aria-valuetext="zoomHandleLabel"
                            aria-label="Region zoom"
                            @pointerdown="onZoomPointerDown"
                            @input="onZoomInput"
                            @change="onZoomCommit"
                        />
                        <div
                            class="vks-zoom-slider-thumb"
                            :style="thumbStyle"
                            aria-hidden="true"
                        >
                            {{ zoomHandleLabel }}
                        </div>
                        <button
                            v-if="showZoomZeroReset"
                            type="button"
                            class="vks-zoom-zero-reset"
                            :style="zoomZeroResetStyle"
                            title="Reset zoom to 0"
                            aria-label="Reset zoom to 0"
                            @pointerdown.stop.prevent
                            @click.stop.prevent="onZoomZeroReset"
                        ></button>
                    </div>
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
            <VariantSifterSectionsMenu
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
import {
    VKS_REGION_ZOOM_SLIDER_MAX,
    sliderValueFromZoom,
    snapZoomSliderValue,
    zoomFromSliderValue,
} from "./variantSifterRegionZoom.js";
import { formatRegionWidthLabel } from "./variantSifterRegionPan.js";
import VariantSifterSectionsMenu from "./VariantSifterSectionsMenu.vue";

let zoomInputCounter = 0;
const ZOOM_PANEL_LEAVE_MS = 160;

export default {
    name: "VariantSifterViewportControls",
    components: {
        VariantSifterSectionsMenu,
    },
    props: {
        regionZoom: {
            type: Number,
            default: 0,
        },
        regionZoomOut: {
            type: Number,
            default: 0,
        },
        /** Search region already at max searchable width — block zoom-out entirely. */
        zoomOutDisabled: {
            type: Boolean,
            default: false,
        },
        /**
         * Max zoom-out magnitude (0–100). Slider min becomes `-maxRegionZoomOut`
         * so the handle can reach the end without snapping back to 0.
         */
        maxRegionZoomOut: {
            type: Number,
            default: 100,
        },
        /** Current viewing/active region width (bp) for the handle label. */
        viewRegionWidthBp: {
            type: Number,
            default: 0,
        },
        /** True when zoom-in viewing window is ≤100 kb (raw association data). */
        rawDataZoom: {
            type: Boolean,
            default: false,
        },
        regionViewArea: {
            type: Number,
            default: 0,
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
        settingsOpen: {
            type: Boolean,
            default: false,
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
    },
    data() {
        zoomInputCounter += 1;
        return {
            zoomInputId: `vks-zoom-${zoomInputCounter}`,
            zoomPanelId: `vks-zoom-panel-${zoomInputCounter}`,
            localSlider: sliderValueFromZoom(this.regionZoom, this.regionZoomOut),
            isDragging: false,
            zoomPanelOpen: false,
            zoomPanelPinned: false,
            zoomLeaveTimer: null,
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
                return `Variant Sifter actions, ${count} result${count === 1 ? "" : "s"}`;
            }
            return "Variant Sifter actions";
        },
        isZoomed() {
            return Math.round(Number(this.localSlider) || 0) !== 0;
        },
        allowedZoomOutMagnitude() {
            if (this.zoomOutDisabled) {
                return 0;
            }
            const maxOut = Math.round(Number(this.maxRegionZoomOut));
            if (!Number.isFinite(maxOut) || maxOut <= 0) {
                return 0;
            }
            return Math.min(100, maxOut);
        },
        sliderMin() {
            return this.allowedZoomOutMagnitude > 0
                ? -this.allowedZoomOutMagnitude
                : 0;
        },
        sliderMax() {
            return VKS_REGION_ZOOM_SLIDER_MAX;
        },
        sliderPercent() {
            const range = this.sliderMax - this.sliderMin;
            if (!range) {
                return 50;
            }
            return ((this.localSlider - this.sliderMin) / range) * 100;
        },
        zoomHandleLabel() {
            return formatRegionWidthLabel(this.viewRegionWidthBp);
        },
        showZoomZeroReset() {
            return this.isZoomed;
        },
        zoomZeroCenterPercent() {
            const range = this.sliderMax - this.sliderMin;
            if (!range) {
                return 0;
            }
            return ((0 - this.sliderMin) / range) * 100;
        },
        zoomZeroResetStyle() {
            return {
                left: `${this.zoomZeroCenterPercent}%`,
            };
        },
        thumbStyle() {
            return {
                left: `${this.sliderPercent}%`,
            };
        },
        zoomOutFillStyle() {
            if (this.localSlider >= 0) {
                return { width: "0%" };
            }
            const centerPct = this.zoomZeroCenterPercent;
            const thumbPct = this.sliderPercent;
            return {
                left: `${thumbPct}%`,
                width: `${centerPct - thumbPct}%`,
            };
        },
        zoomInFillStyle() {
            if (this.localSlider <= 0) {
                return { width: "0%" };
            }
            const centerPct = this.zoomZeroCenterPercent;
            const thumbPct = this.sliderPercent;
            return {
                left: `${centerPct}%`,
                width: `${thumbPct - centerPct}%`,
            };
        },
    },
    watch: {
        regionZoom() {
            if (!this.isDragging) {
                this.syncLocalSlider();
            }
        },
        regionZoomOut() {
            if (!this.isDragging) {
                this.syncLocalSlider();
            }
        },
        sliderMin(nextMin) {
            if (this.localSlider < nextMin) {
                this.localSlider = nextMin;
                if (!this.isDragging) {
                    this.emitZoomFromSlider({ snap: true });
                }
            }
        },
    },
    mounted() {
        document.addEventListener("mousedown", this.onDocumentMouseDown, true);
        document.addEventListener("keydown", this.onDocumentKeyDown, true);
    },
    beforeDestroy() {
        this.clearZoomLeaveTimer();
        this.endZoomDragListeners();
        document.removeEventListener("mousedown", this.onDocumentMouseDown, true);
        document.removeEventListener("keydown", this.onDocumentKeyDown, true);
    },
    methods: {
        clearZoomLeaveTimer() {
            if (this.zoomLeaveTimer != null) {
                clearTimeout(this.zoomLeaveTimer);
                this.zoomLeaveTimer = null;
            }
        },
        openZoomPanel({ pinned = false } = {}) {
            this.clearZoomLeaveTimer();
            this.zoomPanelOpen = true;
            if (pinned) {
                this.zoomPanelPinned = true;
            }
        },
        closeZoomPanel() {
            this.clearZoomLeaveTimer();
            this.zoomPanelOpen = false;
            this.zoomPanelPinned = false;
        },
        toggleZoomPanel() {
            if (this.zoomPanelOpen && this.zoomPanelPinned) {
                this.closeZoomPanel();
                return;
            }
            this.openZoomPanel({ pinned: true });
        },
        onZoomGroupEnter() {
            this.clearZoomLeaveTimer();
            this.openZoomPanel();
        },
        onZoomGroupLeave() {
            if (this.zoomPanelPinned || this.isDragging) {
                return;
            }
            this.clearZoomLeaveTimer();
            this.zoomLeaveTimer = setTimeout(() => {
                this.zoomLeaveTimer = null;
                if (!this.zoomPanelPinned && !this.isDragging) {
                    this.zoomPanelOpen = false;
                }
            }, ZOOM_PANEL_LEAVE_MS);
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
        clampLocalSlider(value, { snap = false } = {}) {
            const raw = snap
                ? snapZoomSliderValue(value)
                : Math.round(Number(value) || 0);
            return Math.max(this.sliderMin, Math.min(this.sliderMax, raw));
        },
        syncLocalSlider() {
            this.localSlider = this.clampLocalSlider(
                sliderValueFromZoom(this.regionZoom, this.regionZoomOut)
            );
        },
        onZoomPointerDown() {
            this.isDragging = true;
            this.openZoomPanel({ pinned: true });
            window.addEventListener("pointerup", this.onZoomPointerUp);
            window.addEventListener("pointercancel", this.onZoomPointerUp);
        },
        onZoomPointerUp() {
            this.isDragging = false;
            this.endZoomDragListeners();
        },
        endZoomDragListeners() {
            window.removeEventListener("pointerup", this.onZoomPointerUp);
            window.removeEventListener("pointercancel", this.onZoomPointerUp);
        },
        onZoomInput() {
            // When zoom-out is disabled, ignore any attempt to move left of 0.
            if (this.zoomOutDisabled && Number(this.localSlider) < 0) {
                this.localSlider = 0;
            }
            this.localSlider = this.clampLocalSlider(this.localSlider);
            this.emitZoomFromSlider({ snap: false });
        },
        onZoomCommit() {
            this.localSlider = this.clampLocalSlider(this.localSlider, { snap: true });
            this.isDragging = false;
            this.endZoomDragListeners();
            this.emitZoomFromSlider({ snap: true });
            this.$emit("zoom-slider-commit");
        },
        emitZoomFromSlider({ snap = false } = {}) {
            const { regionZoom, regionZoomOut } = zoomFromSliderValue(this.localSlider, {
                snap,
            });
            this.$emit("update:regionZoom", regionZoom);
            this.$emit("update:regionZoomOut", regionZoomOut);
        },
        onZoomZeroReset() {
            this.localSlider = 0;
            this.isDragging = false;
            this.endZoomDragListeners();
            this.emitZoomFromSlider({ snap: true });
            this.$emit("zoom-slider-commit");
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

.vks-zoom-panel {
    position: absolute;
    top: calc(100% + 8px);
    left: 0;
    z-index: 40;
    display: flex;
    flex-wrap: nowrap;
    align-items: center;
    gap: 10px;
    width: max-content;
    min-width: 220px;
    padding: 12px 14px;
    border: 1px solid var(--cfde-border, #e6e1d6);
    border-radius: 8px;
    background: #ffffff;
    box-shadow: 0 8px 24px rgba(20, 22, 30, 0.16);
}

.vks-zoom-panel-label {
    margin: 0;
    flex: 0 0 auto;
    font-size: 12px;
    font-weight: 700;
    color: var(--cfde-ink, #33363d);
    white-space: nowrap;
}

.vks-zoom-slider-slot {
    position: relative;
    width: 168px;
    height: 28px;
    flex-shrink: 0;
}

.vks-zoom-slider-shell {
    position: absolute;
    left: 0;
    top: 50%;
    z-index: 2;
    width: 168px;
    height: 28px;
    display: flex;
    align-items: center;
    transform: translateY(-50%);
}

.vks-zoom-slider-shell.is-dragging {
    height: 36px;
}

.vks-zoom-slider-track {
    position: absolute;
    left: 0;
    right: 0;
    height: 8px;
    border-radius: 999px;
    background: #f3f1ec;
    border: 1px solid var(--cfde-border, #e6e1d6);
    overflow: hidden;
    pointer-events: none;
}

.vks-zoom-slider-fill {
    position: absolute;
    top: 0;
    bottom: 0;
    border-radius: 999px;
}

.vks-zoom-slider-fill--in {
    background: var(--cfde-blue, #2c5c97);
}

.vks-zoom-slider-fill--out {
    background: var(--cfde-orange, #e07b39);
}

.vks-zoom-slider-shell.is-zoom-out-limit .vks-zoom-slider-fill--out {
    opacity: 0.28;
}

.vks-zoom-slider {
    position: relative;
    z-index: 2;
    width: 100%;
    height: 28px;
    margin: 0;
    background: transparent;
    cursor: pointer;
    -webkit-appearance: none;
    appearance: none;
}

.vks-zoom-slider-shell.is-dragging .vks-zoom-slider {
    height: 36px;
}

.vks-zoom-slider:focus-visible {
    outline: 2px solid var(--cfde-orange, #e07b39);
    outline-offset: 2px;
    border-radius: 4px;
}

.vks-zoom-slider::-webkit-slider-runnable-track {
    height: 8px;
    background: transparent;
}

.vks-zoom-slider::-webkit-slider-thumb {
    -webkit-appearance: none;
    width: 24px;
    height: 18px;
    margin-top: -5px;
    border-radius: 999px;
    border: none;
    background: transparent;
    box-shadow: none;
    cursor: pointer;
}

.vks-zoom-slider-shell.is-dragging .vks-zoom-slider::-webkit-slider-thumb {
    width: 36px;
    height: 27px;
    margin-top: -9.5px;
}

.vks-zoom-slider::-moz-range-track {
    height: 8px;
    background: transparent;
    border: none;
}

.vks-zoom-slider::-moz-range-thumb {
    width: 24px;
    height: 18px;
    border-radius: 999px;
    border: none;
    background: transparent;
    box-shadow: none;
    cursor: pointer;
}

.vks-zoom-slider-shell.is-dragging .vks-zoom-slider::-moz-range-thumb {
    width: 36px;
    height: 27px;
}

.vks-zoom-slider-thumb {
    position: absolute;
    top: 50%;
    z-index: 1;
    display: inline-flex;
    align-items: center;
    justify-content: center;
    min-width: 36px;
    height: 18px;
    padding: 0 6px;
    border-radius: 999px;
    border: 2px solid #ffffff;
    background: var(--cfde-blue, #2c5c97);
    color: #ffffff;
    font-size: 10px;
    font-weight: 700;
    letter-spacing: -0.02em;
    line-height: 1;
    box-shadow: 0 1px 4px rgba(20, 22, 30, 0.2);
    transform: translate(-50%, -50%);
    pointer-events: none;
    user-select: none;
    white-space: nowrap;
    transition: transform 80ms ease-out, min-width 80ms ease-out, height 80ms ease-out,
        font-size 80ms ease-out, background-color 120ms ease-out;
}

.vks-zoom-slider-shell.is-dragging .vks-zoom-slider-thumb {
    min-width: 36px;
    height: 27px;
    padding: 0 7px;
    font-size: 12px;
    box-shadow: 0 2px 8px rgba(20, 22, 30, 0.28);
}

.vks-zoom-slider-shell.is-zoom-out-active:not(.is-zoom-out-limit)
    .vks-zoom-slider-thumb {
    background: var(--cfde-orange, #e07b39);
}

.vks-zoom-slider-shell.is-zoom-out-limit .vks-zoom-slider-thumb {
    background: #9a9a9a;
}

.vks-zoom-slider-shell.is-raw-data-zoom .vks-zoom-slider-thumb {
    background: #207163;
}

.vks-zoom-slider-shell.is-raw-data-zoom .vks-zoom-slider-fill--in {
    background: #52bd88;
}

.vks-zoom-zero-reset {
    position: absolute;
    top: 50%;
    z-index: 3;
    width: 10px;
    height: 10px;
    padding: 0;
    border: 2px solid #ffffff;
    border-radius: 50%;
    background: #c62828;
    box-shadow: 0 1px 3px rgba(20, 22, 30, 0.25);
    transform: translate(-50%, -50%);
    cursor: pointer;
}

.vks-zoom-zero-reset:hover {
    background: #b71c1c;
    transform: translate(-50%, -50%) scale(1.15);
}

.vks-zoom-zero-reset:focus-visible {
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
