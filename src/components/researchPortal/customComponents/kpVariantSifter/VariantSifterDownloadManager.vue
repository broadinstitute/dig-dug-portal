<template>
    <div
        v-if="open"
        class="vks-download-backdrop"
        role="presentation"
        @click="onBackdropClick"
    >
        <div
            class="vks-download-modal"
            role="dialog"
            aria-modal="true"
            aria-labelledby="vks-download-title"
            @click.stop
        >
            <header class="vks-download-head">
                <h2 id="vks-download-title">Download manager</h2>
                <button
                    type="button"
                    class="vks-download-close"
                    aria-label="Close Download manager"
                    @click="$emit('close')"
                >
                    &times;
                </button>
            </header>

            <div class="vks-ui-tabs" role="tablist" aria-label="Download panels">
                <button
                    v-for="tab in tabs"
                    :id="`vks-download-tab-${tab.id}`"
                    :key="tab.id"
                    type="button"
                    role="tab"
                    class="vks-ui-tab"
                    :class="{ 'is-active': activeTab === tab.id }"
                    :aria-selected="activeTab === tab.id ? 'true' : 'false'"
                    :aria-controls="`vks-download-panel-${tab.id}`"
                    @click="activeTab = tab.id"
                >
                    {{ tab.label }}
                </button>
            </div>

            <div class="vks-download-body">
                <div
                    v-show="activeTab === 'data'"
                    id="vks-download-panel-data"
                    class="vks-download-panel"
                    role="tabpanel"
                    aria-labelledby="vks-download-tab-data"
                >
                    <h3 class="vks-download-section-title">Sections</h3>
                    <p v-if="!downloadSections.length" class="vks-download-hint">
                        No sections with workspace data are available. Load data
                        for a checked section, then reopen Download manager.
                    </p>
                    <ul v-else class="vks-download-checklist">
                        <li
                            v-for="section in downloadSections"
                            :key="`data-${section.id}`"
                            class="vks-download-section-block"
                        >
                            <label class="vks-download-check">
                                <input
                                    type="checkbox"
                                    :checked="dataSelectedIds.includes(section.id)"
                                    @change="onToggleDataSection(section.id, $event)"
                                />
                                <span>{{ section.label }}</span>
                            </label>
                            <div
                                v-if="
                                    section.id === 'global-enrichment' &&
                                        dataSelectedIds.includes('global-enrichment')
                                "
                                class="vks-download-annotation-block"
                            >
                                <div class="vks-download-annotation-head">
                                    <span class="vks-download-annotation-title"
                                        >Annotations</span
                                    >
                                    <label class="vks-download-check">
                                        <input
                                            type="checkbox"
                                            :checked="allGeAnnotationsSelected"
                                            :indeterminate.prop="
                                                someGeAnnotationsSelected &&
                                                    !allGeAnnotationsSelected
                                            "
                                            @change="onToggleAllGeAnnotations($event)"
                                        />
                                        <span>Select all</span>
                                    </label>
                                </div>
                                <p
                                    v-if="!geAnnotationOptions.length"
                                    class="vks-download-hint"
                                >
                                    No annotations loaded for Global enrichment.
                                </p>
                                <ul
                                    v-else
                                    class="vks-download-checklist vks-download-annotation-list"
                                >
                                    <li
                                        v-for="annotation in geAnnotationOptions"
                                        :key="`ge-ann-${annotation}`"
                                    >
                                        <label class="vks-download-check">
                                            <input
                                                type="checkbox"
                                                :checked="
                                                    geSelectedAnnotationIds.includes(
                                                        annotation
                                                    )
                                                "
                                                @change="
                                                    onToggleGeAnnotation(
                                                        annotation,
                                                        $event
                                                    )
                                                "
                                            />
                                            <span>{{ annotation }}</span>
                                        </label>
                                    </li>
                                </ul>
                            </div>
                        </li>
                    </ul>

                    <h3 class="vks-download-section-title">Formats</h3>
                    <ul class="vks-download-checklist vks-download-checklist--inline">
                        <li v-for="format in dataFormats" :key="`df-${format}`">
                            <label class="vks-download-check">
                                <input
                                    type="checkbox"
                                    :checked="selectedDataFormats.includes(format)"
                                    @change="onToggleDataFormat(format, $event)"
                                />
                                <span>{{ format.toUpperCase() }}</span>
                            </label>
                        </li>
                    </ul>
                </div>

                <div
                    v-show="activeTab === 'visualizers'"
                    id="vks-download-panel-visualizers"
                    class="vks-download-panel"
                    role="tabpanel"
                    aria-labelledby="vks-download-tab-visualizers"
                >
                    <h3 class="vks-download-section-title">Sections</h3>
                    <p v-if="!downloadSections.length" class="vks-download-hint">
                        No sections with workspace data are available. Load data
                        for a checked section, then reopen Download manager.
                    </p>
                    <ul v-else class="vks-download-checklist">
                        <li
                            v-for="section in downloadSections"
                            :key="`viz-${section.id}`"
                            class="vks-download-section-block"
                        >
                            <label class="vks-download-check">
                                <input
                                    type="checkbox"
                                    :checked="vizSelectedIds.includes(section.id)"
                                    @change="onToggleVizSection(section.id, $event)"
                                />
                                <span>{{ section.label }}</span>
                            </label>
                            <div
                                v-if="
                                    section.id === 'global-enrichment' &&
                                        vizSelectedIds.includes('global-enrichment')
                                "
                                class="vks-download-annotation-block"
                            >
                                <div class="vks-download-annotation-head">
                                    <span class="vks-download-annotation-title"
                                        >Annotations</span
                                    >
                                    <label class="vks-download-check">
                                        <input
                                            type="checkbox"
                                            :checked="allGeVizAnnotationsSelected"
                                            :indeterminate.prop="
                                                someGeVizAnnotationsSelected &&
                                                    !allGeVizAnnotationsSelected
                                            "
                                            @change="onToggleAllGeVizAnnotations($event)"
                                        />
                                        <span>Select all</span>
                                    </label>
                                </div>
                                <p
                                    v-if="!geAnnotationOptions.length"
                                    class="vks-download-hint"
                                >
                                    No annotations loaded for Global enrichment.
                                </p>
                                <ul
                                    v-else
                                    class="vks-download-checklist vks-download-annotation-list"
                                >
                                    <li
                                        v-for="annotation in geAnnotationOptions"
                                        :key="`ge-viz-ann-${annotation}`"
                                    >
                                        <label class="vks-download-check">
                                            <input
                                                type="checkbox"
                                                :checked="
                                                    geVizAnnotationIds.includes(
                                                        annotation
                                                    )
                                                "
                                                @change="
                                                    onToggleGeVizAnnotation(
                                                        annotation,
                                                        $event
                                                    )
                                                "
                                            />
                                            <span>{{ annotation }}</span>
                                        </label>
                                    </li>
                                </ul>
                            </div>
                            <div
                                v-if="vizSelectedIds.includes(section.id)"
                                class="vks-download-figure-fields"
                            >
                                <label class="vks-download-field">
                                    <span>Figure name</span>
                                    <input
                                        type="text"
                                        class="vks-download-input"
                                        :value="figureMeta[section.id]?.name || ''"
                                        placeholder="Optional"
                                        @input="
                                            onFigureField(
                                                section.id,
                                                'name',
                                                $event.target.value
                                            )
                                        "
                                    />
                                </label>
                                <label class="vks-download-field">
                                    <span>Figure description</span>
                                    <textarea
                                        class="vks-download-input vks-download-textarea"
                                        rows="2"
                                        :value="
                                            figureMeta[section.id]?.description || ''
                                        "
                                        placeholder="Optional"
                                        @input="
                                            onFigureField(
                                                section.id,
                                                'description',
                                                $event.target.value
                                            )
                                        "
                                    />
                                </label>
                            </div>
                        </li>
                    </ul>

                    <h3 class="vks-download-section-title">Formats</h3>
                    <ul class="vks-download-checklist vks-download-checklist--inline">
                        <li v-for="format in vizFormats" :key="`vf-${format}`">
                            <label class="vks-download-check">
                                <input
                                    type="checkbox"
                                    :checked="selectedVizFormats.includes(format)"
                                    @change="onToggleVizFormat(format, $event)"
                                />
                                <span>{{ format.toUpperCase() }}</span>
                            </label>
                        </li>
                    </ul>

                    <h3 class="vks-download-section-title">Include</h3>
                    <ul class="vks-download-checklist vks-download-checklist--inline">
                        <li
                            v-for="option in includeOptions"
                            :key="`inc-${option.id}`"
                        >
                            <label class="vks-download-check">
                                <input
                                    type="checkbox"
                                    :checked="includeIds.includes(option.id)"
                                    @change="onToggleInclude(option.id, $event)"
                                />
                                <span>{{ option.label }}</span>
                            </label>
                        </li>
                        <li v-if="hasFigureCaptionFields">
                            <label class="vks-download-check">
                                <input
                                    type="checkbox"
                                    :checked="includeFigureDescription"
                                    @change="onToggleFigureDescription($event)"
                                />
                                <span>Figure description</span>
                            </label>
                        </li>
                    </ul>
                    <div
                        v-if="hasFigureCaptionFields && includeFigureDescription"
                        class="vks-download-caption-options"
                    >
                        <div class="vks-download-caption-row">
                            <span class="vks-download-caption-label">Font size</span>
                            <div
                                class="vks-download-choice-group"
                                role="radiogroup"
                                aria-label="Figure caption font size"
                            >
                                <label
                                    v-for="size in figureFontSizes"
                                    :key="`fs-${size.id}`"
                                    class="vks-download-choice"
                                >
                                    <input
                                        type="radio"
                                        name="vks-download-figure-font"
                                        :value="size.id"
                                        :checked="figureFontSize === size.id"
                                        @change="figureFontSize = size.id"
                                    />
                                    <span>{{ size.label }}</span>
                                </label>
                            </div>
                        </div>
                        <div class="vks-download-caption-row">
                            <span class="vks-download-caption-label">Alignment</span>
                            <div
                                class="vks-download-choice-group"
                                role="radiogroup"
                                aria-label="Figure caption alignment"
                            >
                                <label
                                    v-for="align in figureAligns"
                                    :key="`fa-${align.id}`"
                                    class="vks-download-choice"
                                >
                                    <input
                                        type="radio"
                                        name="vks-download-figure-align"
                                        :value="align.id"
                                        :checked="figureAlign === align.id"
                                        @change="figureAlign = align.id"
                                    />
                                    <span>{{ align.label }}</span>
                                </label>
                            </div>
                        </div>
                    </div>
                </div>
            </div>

            <footer class="vks-download-footer">
                <p v-if="errorMessage" class="vks-download-error" role="alert">
                    {{ errorMessage }}
                </p>
                <button
                    type="button"
                    class="vks-download-submit"
                    :disabled="!canDownload || busy"
                    @click="onDownload"
                >
                    {{ busy ? "Preparing…" : "Download" }}
                </button>
            </footer>
        </div>
    </div>
</template>

<script>
import {
    VKS_DOWNLOAD_DATA_FORMATS,
    VKS_DOWNLOAD_FIGURE_ALIGNS,
    VKS_DOWNLOAD_FIGURE_FONT_SIZES,
    VKS_DOWNLOAD_INCLUDE_OPTIONS,
    VKS_DOWNLOAD_VIZ_FORMATS,
    downloadVariantSifterBundle,
    listGeDownloadAnnotations,
    listVksDownloadSections,
} from "./variantSifterDownloadManager.js";
import { VARIANT_SIFTER_SECTIONS } from "./variantSifterSections.js";

export default {
    name: "VariantSifterDownloadManager",
    props: {
        open: {
            type: Boolean,
            default: false,
        },
        visibleSectionIds: {
            type: Array,
            default: () => [],
        },
        sectionRegistry: {
            type: Array,
            default: () => VARIANT_SIFTER_SECTIONS,
        },
        /** Live workspace snapshot used to serialize tabular data. */
        snapshot: {
            type: Object,
            default: () => ({}),
        },
    },
    data() {
        return {
            activeTab: "data",
            tabs: [
                { id: "data", label: "Data" },
                { id: "visualizers", label: "Visualizers" },
            ],
            dataFormats: VKS_DOWNLOAD_DATA_FORMATS,
            vizFormats: VKS_DOWNLOAD_VIZ_FORMATS,
            includeOptions: VKS_DOWNLOAD_INCLUDE_OPTIONS,
            figureFontSizes: VKS_DOWNLOAD_FIGURE_FONT_SIZES,
            figureAligns: VKS_DOWNLOAD_FIGURE_ALIGNS,
            dataSelectedIds: [],
            vizSelectedIds: [],
            selectedDataFormats: ["csv"],
            selectedVizFormats: ["png"],
            includeIds: [],
            includeFigureDescription: true,
            figureFontSize: "medium",
            figureAlign: "left",
            figureMeta: {},
            geSelectedAnnotationIds: [],
            geVizAnnotationIds: [],
            busy: false,
            errorMessage: "",
        };
    },
    computed: {
        downloadSections() {
            return listVksDownloadSections(
                this.visibleSectionIds,
                this.sectionRegistry,
                this.snapshot
            );
        },
        geAnnotationOptions() {
            return listGeDownloadAnnotations(this.snapshot?.globalEnrichmentState);
        },
        allGeAnnotationsSelected() {
            return (
                this.geAnnotationOptions.length > 0 &&
                this.geAnnotationOptions.every((annotation) =>
                    this.geSelectedAnnotationIds.includes(annotation)
                )
            );
        },
        someGeAnnotationsSelected() {
            return this.geAnnotationOptions.some((annotation) =>
                this.geSelectedAnnotationIds.includes(annotation)
            );
        },
        allGeVizAnnotationsSelected() {
            return (
                this.geAnnotationOptions.length > 0 &&
                this.geAnnotationOptions.every((annotation) =>
                    this.geVizAnnotationIds.includes(annotation)
                )
            );
        },
        someGeVizAnnotationsSelected() {
            return this.geAnnotationOptions.some((annotation) =>
                this.geVizAnnotationIds.includes(annotation)
            );
        },
        hasFigureCaptionFields() {
            return this.vizSelectedIds.some((id) => {
                const meta = this.figureMeta[id] || {};
                return (
                    Boolean(String(meta.name || "").trim()) ||
                    Boolean(String(meta.description || "").trim())
                );
            });
        },
        canDownload() {
            const hasData =
                this.dataSelectedIds.length > 0 &&
                this.selectedDataFormats.length > 0;
            const hasViz =
                this.vizSelectedIds.length > 0 &&
                this.selectedVizFormats.length > 0;
            return hasData || hasViz;
        },
    },
    watch: {
        open(isOpen) {
            if (isOpen) {
                this.errorMessage = "";
                this.activeTab = "data";
                this.pruneSelections();
                this.syncGeAnnotationDefaults();
                this.syncGeVizAnnotationDefaults();
            }
        },
        visibleSectionIds() {
            this.pruneSelections();
        },
        snapshot: {
            deep: true,
            handler() {
                this.pruneSelections();
            },
        },
        geAnnotationOptions() {
            this.syncGeAnnotationDefaults();
            this.syncGeVizAnnotationDefaults();
        },
        hasFigureCaptionFields(hasFields) {
            if (hasFields && !this.includeIds.includes("figure-description")) {
                this.includeFigureDescription = true;
            }
            if (!hasFields) {
                this.includeFigureDescription = false;
            }
        },
    },
    methods: {
        onBackdropClick() {
            if (!this.busy) {
                this.$emit("close");
            }
        },
        pruneSelections() {
            const allowed = new Set(
                this.downloadSections.map((section) => section.id)
            );
            this.dataSelectedIds = this.dataSelectedIds.filter((id) =>
                allowed.has(id)
            );
            this.vizSelectedIds = this.vizSelectedIds.filter((id) =>
                allowed.has(id)
            );
        },
        syncGeAnnotationDefaults() {
            const options = this.geAnnotationOptions;
            if (!options.length) {
                this.geSelectedAnnotationIds = [];
                return;
            }
            const allowed = new Set(options);
            const kept = this.geSelectedAnnotationIds.filter((id) =>
                allowed.has(id)
            );
            // Default to all annotations when opening / when catalog first appears.
            this.geSelectedAnnotationIds = kept.length
                ? kept
                : [...options];
        },
        syncGeVizAnnotationDefaults() {
            const options = this.geAnnotationOptions;
            if (!options.length) {
                this.geVizAnnotationIds = [];
                return;
            }
            const allowed = new Set(options);
            const kept = this.geVizAnnotationIds.filter((id) => allowed.has(id));
            // Default to all loaded annotations so off-workspace tracks can export.
            this.geVizAnnotationIds = kept.length ? kept : [...options];
        },
        onToggleDataSection(sectionId, event) {
            const checked = Boolean(event?.target?.checked);
            const next = new Set(this.dataSelectedIds);
            if (checked) {
                next.add(sectionId);
                if (sectionId === "global-enrichment") {
                    this.syncGeAnnotationDefaults();
                }
            } else {
                next.delete(sectionId);
            }
            this.dataSelectedIds = [...next];
        },
        onToggleGeAnnotation(annotation, event) {
            const checked = Boolean(event?.target?.checked);
            const next = new Set(this.geSelectedAnnotationIds);
            if (checked) {
                next.add(annotation);
            } else {
                next.delete(annotation);
            }
            this.geSelectedAnnotationIds = this.geAnnotationOptions.filter((id) =>
                next.has(id)
            );
        },
        onToggleAllGeAnnotations(event) {
            const checked = Boolean(event?.target?.checked);
            this.geSelectedAnnotationIds = checked
                ? [...this.geAnnotationOptions]
                : [];
        },
        onToggleGeVizAnnotation(annotation, event) {
            const checked = Boolean(event?.target?.checked);
            const next = new Set(this.geVizAnnotationIds);
            if (checked) {
                next.add(annotation);
            } else {
                next.delete(annotation);
            }
            this.geVizAnnotationIds = this.geAnnotationOptions.filter((id) =>
                next.has(id)
            );
        },
        onToggleAllGeVizAnnotations(event) {
            const checked = Boolean(event?.target?.checked);
            this.geVizAnnotationIds = checked
                ? [...this.geAnnotationOptions]
                : [];
        },
        onToggleVizSection(sectionId, event) {
            const checked = Boolean(event?.target?.checked);
            const next = new Set(this.vizSelectedIds);
            if (checked) {
                next.add(sectionId);
                if (sectionId === "global-enrichment") {
                    this.syncGeVizAnnotationDefaults();
                }
                if (!this.figureMeta[sectionId]) {
                    this.$set
                        ? this.$set(this.figureMeta, sectionId, {
                              name: "",
                              description: "",
                          })
                        : (this.figureMeta = {
                              ...this.figureMeta,
                              [sectionId]: { name: "", description: "" },
                          });
                }
            } else {
                next.delete(sectionId);
            }
            this.vizSelectedIds = [...next];
        },
        onToggleDataFormat(format, event) {
            const checked = Boolean(event?.target?.checked);
            const next = new Set(this.selectedDataFormats);
            if (checked) {
                next.add(format);
            } else {
                next.delete(format);
            }
            this.selectedDataFormats = [...next];
        },
        onToggleVizFormat(format, event) {
            const checked = Boolean(event?.target?.checked);
            const next = new Set(this.selectedVizFormats);
            if (checked) {
                next.add(format);
            } else {
                next.delete(format);
            }
            this.selectedVizFormats = [...next];
        },
        onToggleInclude(optionId, event) {
            const checked = Boolean(event?.target?.checked);
            const next = new Set(this.includeIds);
            if (checked) {
                next.add(optionId);
            } else {
                next.delete(optionId);
            }
            this.includeIds = [...next];
        },
        onToggleFigureDescription(event) {
            this.includeFigureDescription = Boolean(event?.target?.checked);
        },
        onFigureField(sectionId, field, value) {
            const prev = this.figureMeta[sectionId] || {
                name: "",
                description: "",
            };
            const next = { ...prev, [field]: value };
            if (this.$set) {
                this.$set(this.figureMeta, sectionId, next);
            } else {
                this.figureMeta = { ...this.figureMeta, [sectionId]: next };
            }
        },
        async onDownload() {
            if (!this.canDownload || this.busy) {
                return;
            }
            this.busy = true;
            this.errorMessage = "";
            try {
                const figuresBySection = {};
                this.vizSelectedIds.forEach((id) => {
                    figuresBySection[id] = {
                        name: this.figureMeta[id]?.name || "",
                        description: this.figureMeta[id]?.description || "",
                    };
                });
                await downloadVariantSifterBundle({
                    dataSectionIds: this.dataSelectedIds,
                    dataFormats: this.selectedDataFormats,
                    visualizerSectionIds: this.vizSelectedIds,
                    visualizerFormats: this.selectedVizFormats,
                    includeGenes: this.includeIds.includes("genes"),
                    includeLegend: this.includeIds.includes("legend"),
                    includeFigureDescription:
                        this.hasFigureCaptionFields &&
                        this.includeFigureDescription,
                    figureFontSize: this.figureFontSize,
                    figureAlign: this.figureAlign,
                    figuresBySection,
                    snapshot: {
                        ...this.snapshot,
                        geDownloadAnnotationIds: this.dataSelectedIds.includes(
                            "global-enrichment"
                        )
                            ? [...this.geSelectedAnnotationIds]
                            : null,
                        geVizAnnotationIds: this.vizSelectedIds.includes(
                            "global-enrichment"
                        )
                            ? [...this.geVizAnnotationIds]
                            : null,
                    },
                });
            } catch (error) {
                this.errorMessage =
                    error?.message || "Could not create the download package.";
            } finally {
                this.busy = false;
            }
        },
    },
};
</script>

<style scoped>
.vks-download-backdrop {
    position: fixed;
    inset: 0;
    z-index: 1300;
    display: flex;
    align-items: center;
    justify-content: center;
    padding: 24px;
    background: rgba(24, 26, 32, 0.45);
}

.vks-download-modal {
    width: min(640px, 100%);
    max-height: min(84vh, 760px);
    display: flex;
    flex-direction: column;
    border-radius: 12px;
    background: #ffffff;
    box-shadow: 0 16px 48px rgba(20, 22, 30, 0.18);
    overflow: hidden;
}

.vks-download-head {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 12px;
    padding: 18px 22px 0;
}

.vks-download-head h2 {
    margin: 0;
    font-size: 1.15rem;
    font-weight: 700;
    color: var(--cfde-ink, #33363d);
}

.vks-download-close {
    appearance: none;
    border: none;
    background: transparent;
    width: 32px;
    height: 32px;
    border-radius: 6px;
    font-size: 1.5rem;
    line-height: 1;
    color: #69727c;
    cursor: pointer;
}

.vks-download-close:hover {
    background: #f3f1ec;
    color: #1b2430;
}

.vks-download-modal > .vks-ui-tabs {
    margin: 12px 22px 0;
}

.vks-download-body {
    flex: 1;
    overflow: auto;
    padding: 16px 22px;
}

.vks-download-section-title {
    margin: 0 0 8px;
    font-size: 13px;
    font-weight: 700;
    color: var(--cfde-blue, #2c5c97);
}

.vks-download-panel > .vks-download-section-title:not(:first-child) {
    margin-top: 18px;
}

.vks-download-hint {
    margin: 0 0 10px;
    font-size: 13px;
    line-height: 1.45;
    color: var(--cfde-muted, #6b6b6b);
}

.vks-download-checklist {
    list-style: none;
    margin: 0;
    padding: 0;
    display: flex;
    flex-direction: column;
    gap: 8px;
}

.vks-download-checklist--inline {
    flex-direction: row;
    flex-wrap: wrap;
    gap: 10px 16px;
}

.vks-download-caption-options {
    display: grid;
    gap: 10px;
    margin-top: 12px;
    padding: 10px 12px;
    border: 1px solid var(--cfde-border, #e6e1d6);
    border-radius: 8px;
    background: #faf9f7;
}

.vks-download-caption-row {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 8px 14px;
}

.vks-download-caption-label {
    flex: 0 0 72px;
    font-size: 12px;
    font-weight: 700;
    color: var(--cfde-ink, #33363d);
}

.vks-download-choice-group {
    display: flex;
    flex-wrap: wrap;
    gap: 8px 14px;
}

.vks-download-choice {
    display: inline-flex;
    align-items: center;
    gap: 6px;
    font-size: 13px;
    color: #4a4a4a;
    cursor: pointer;
}

.vks-download-check {
    display: inline-flex;
    align-items: center;
    gap: 8px;
    font-size: 13px;
    color: #4a4a4a;
    cursor: pointer;
}

.vks-download-section-block {
    display: flex;
    flex-direction: column;
    gap: 8px;
}

.vks-download-annotation-block {
    margin-left: 24px;
    padding: 8px 10px;
    border: 1px solid var(--cfde-border, #e6e1d6);
    border-radius: 8px;
    background: #faf9f7;
}

.vks-download-annotation-head {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    justify-content: space-between;
    gap: 8px 12px;
    margin-bottom: 8px;
}

.vks-download-annotation-title {
    font-size: 12px;
    font-weight: 700;
    color: var(--cfde-ink, #33363d);
}

.vks-download-annotation-list {
    max-height: 160px;
    overflow: auto;
}

.vks-download-figure-fields {
    display: grid;
    gap: 8px;
    margin-left: 24px;
    padding: 8px 10px;
    border: 1px solid var(--cfde-border, #e6e1d6);
    border-radius: 8px;
    background: #faf9f7;
}

.vks-download-field {
    display: flex;
    flex-direction: column;
    gap: 4px;
    font-size: 12px;
    font-weight: 600;
    color: var(--cfde-ink, #33363d);
}

.vks-download-input {
    box-sizing: border-box;
    width: 100%;
    min-height: 34px;
    padding: 6px 8px;
    border: 1px solid var(--cfde-border, #e6e1d6);
    border-radius: 6px;
    background: #ffffff;
    font-size: 13px;
    font-weight: 400;
    color: var(--cfde-ink, #33363d);
}

.vks-download-textarea {
    resize: vertical;
    min-height: 56px;
}

.vks-download-footer {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    justify-content: flex-end;
    gap: 10px;
    padding: 12px 22px 18px;
    border-top: 1px solid var(--cfde-border, #e6e1d6);
}

.vks-download-error {
    flex: 1 1 180px;
    margin: 0;
    font-size: 12px;
    color: #a94442;
}

.vks-download-submit {
    margin: 0;
    padding: 8px 16px;
    border: none;
    border-radius: 6px;
    background: var(--cfde-blue, #2c5c97);
    color: #ffffff;
    font-size: 13px;
    font-weight: 700;
    cursor: pointer;
}

.vks-download-submit:disabled {
    opacity: 0.55;
    cursor: default;
}
</style>

<style>
/* Capture-time toggles for Include options (applied on <html>). */
html.gp2-download-hide-legends [data-gp2-download-include="legend"] {
    display: none !important;
}

html.gp2-download-hide-genes [data-gp2-download-include="genes"] {
    display: none !important;
}
</style>
