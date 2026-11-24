<template>
    <div class="gp2-gp-advanced">
        <label class="gp2-gp-advanced-toggle">
            <input
                type="checkbox"
                :checked="dynamicEnabled"
                @change="onDynamicEnabledChange"
            />
            <span>Dynamically calculate evidences</span>
        </label>

        <div v-if="dynamicEnabled" class="gp2-gp-advanced-weights">
            <p class="gp2-gp-advanced-hint">
                Weights (0–4) for each normalized score. Evidence Score =
                Σ(weight × column). Adjust Evidence Category thresholds below to
                reclassify genes.
            </p>
            <div class="gp2-gp-filter-row gp2-gp-filter-row-sliders">
                <div
                    v-for="field in weightFields"
                    :key="field.field"
                    class="gp2-gp-filter gp2-gp-filter-slider gp2-gp-filter-slider-compact"
                >
                    <label
                        class="gp2-gp-filter-label"
                        :for="`gp2-gp-weight-${field.field}`"
                    >
                        {{ field.label }}
                    </label>
                    <div class="gp2-gp-slider-row">
                        <span class="gp2-gp-slider-value">
                            {{ weightValue(field.field) }}
                        </span>
                        <span class="gp2-gp-slider-bound">{{ weightMin }}</span>
                        <input
                            :id="`gp2-gp-weight-${field.field}`"
                            type="range"
                            class="gp2-gp-slider"
                            :min="weightMin"
                            :max="weightMax"
                            step="1"
                            :value="weightValue(field.field)"
                            @input="onWeightInput(field.field, $event)"
                        />
                        <span class="gp2-gp-slider-bound">{{ weightMax }}</span>
                    </div>
                </div>
            </div>

            <section class="gp2-gp-advanced-categories" aria-label="Evidence categories">
                <h4 class="gp2-gp-advanced-section-title">Evidence categories</h4>
                <p class="gp2-gp-advanced-hint">
                    Genes are classified with strict greater-than cutoffs. None is
                    score ≤ Low (default Low 0 → None = 0).
                </p>
                <div
                    class="gp2-gp-advanced-legend"
                    aria-label="Evidence Category thresholds"
                >
                    <span class="gp2-gp-advanced-legend-title">Legend</span>
                    <ul class="gp2-gp-advanced-legend-list">
                        <li
                            v-for="entry in categoryLegend"
                            :key="entry.category"
                            class="gp2-gp-advanced-legend-item"
                        >
                            <span
                                class="gp2-gp-advanced-legend-swatch"
                                :style="{ background: categoryColor(entry.category) }"
                            ></span>
                            <span class="gp2-gp-advanced-legend-label">{{ entry.label }}</span>
                            <span class="gp2-gp-advanced-legend-rule">{{ entry.rule }}</span>
                        </li>
                    </ul>
                </div>
                <div class="gp2-gp-filter-row gp2-gp-filter-row-sliders">
                    <div
                        v-for="field in categoryThresholdFields"
                        :key="field.key"
                        class="gp2-gp-filter gp2-gp-filter-slider gp2-gp-filter-slider-category"
                    >
                        <label
                            class="gp2-gp-filter-label"
                            :for="`gp2-gp-category-${field.key}`"
                        >
                            {{ field.label }}
                        </label>
                        <div class="gp2-gp-slider-row">
                            <span class="gp2-gp-slider-value">
                                {{ formatThreshold(thresholdValue(field.key)) }}
                            </span>
                            <span class="gp2-gp-slider-bound">0</span>
                            <input
                                :id="`gp2-gp-category-${field.key}`"
                                type="range"
                                class="gp2-gp-slider"
                                min="0"
                                :max="categoryThresholdMax"
                                :step="categoryThresholdStep"
                                :value="thresholdValue(field.key)"
                                @input="onThresholdInput(field.key, $event)"
                            />
                            <span class="gp2-gp-slider-bound">
                                {{ formatThreshold(categoryThresholdMax) }}
                            </span>
                        </div>
                    </div>
                </div>
            </section>
        </div>
    </div>
</template>

<script>
import {
    GP2_GENE_PRIORITIZATION_CATEGORY_THRESHOLD_FIELDS,
    GP2_GENE_PRIORITIZATION_CATEGORY_THRESHOLD_STEP,
    GP2_GENE_PRIORITIZATION_WEIGHT_FIELDS,
    GP2_GENE_PRIORITIZATION_WEIGHT_MAX,
    GP2_GENE_PRIORITIZATION_WEIGHT_MIN,
    gp2GenePrioritizationCategoryThresholdLegend,
    gp2GenePrioritizationMaxWeightedScore,
    gp2GenePrioritizationNormalizeCategoryThresholds,
} from "./gp2BrowserGenePrioritizationApi.js";
import { locusSummaryCategoryColor } from "./gp2BrowserLocusSummaryApi.js";

export default {
    name: "GP2BrowserGenePrioritizationAdvanced",
    props: {
        dynamicEnabled: {
            type: Boolean,
            default: false,
        },
        weights: {
            type: Object,
            required: true,
        },
        categoryThresholds: {
            type: Object,
            required: true,
        },
    },
    computed: {
        weightFields() {
            return GP2_GENE_PRIORITIZATION_WEIGHT_FIELDS;
        },
        weightMin() {
            return GP2_GENE_PRIORITIZATION_WEIGHT_MIN;
        },
        weightMax() {
            return GP2_GENE_PRIORITIZATION_WEIGHT_MAX;
        },
        categoryThresholdFields() {
            return GP2_GENE_PRIORITIZATION_CATEGORY_THRESHOLD_FIELDS;
        },
        categoryThresholdStep() {
            return GP2_GENE_PRIORITIZATION_CATEGORY_THRESHOLD_STEP;
        },
        categoryThresholdMax() {
            return gp2GenePrioritizationMaxWeightedScore(this.weights);
        },
        categoryLegend() {
            return gp2GenePrioritizationCategoryThresholdLegend(
                this.categoryThresholds
            );
        },
    },
    methods: {
        categoryColor(category) {
            return locusSummaryCategoryColor(category);
        },
        formatThreshold(value) {
            const number = Number(value);
            if (!Number.isFinite(number)) {
                return "0";
            }
            return (Math.round(number * 100) / 100).toString();
        },
        weightValue(field) {
            const value = Number(this.weights[field]);
            if (!Number.isFinite(value)) {
                return this.weightMin;
            }
            return Math.max(
                this.weightMin,
                Math.min(this.weightMax, Math.round(value))
            );
        },
        thresholdValue(key) {
            const normalized = gp2GenePrioritizationNormalizeCategoryThresholds(
                this.categoryThresholds,
                { max: this.categoryThresholdMax }
            );
            return normalized[key] ?? 0;
        },
        onDynamicEnabledChange(event) {
            this.$emit("update:dynamicEnabled", Boolean(event?.target?.checked));
        },
        onWeightInput(field, event) {
            const raw = Number(event?.target?.value);
            const value = Number.isFinite(raw)
                ? Math.max(this.weightMin, Math.min(this.weightMax, Math.round(raw)))
                : this.weightMin;
            this.$emit("update:weights", {
                ...this.weights,
                [field]: value,
            });
        },
        onThresholdInput(key, event) {
            const raw = Number(event?.target?.value);
            const next = gp2GenePrioritizationNormalizeCategoryThresholds(
                {
                    ...this.categoryThresholds,
                    [key]: Number.isFinite(raw) ? raw : 0,
                },
                {
                    changedKey: key,
                    max: this.categoryThresholdMax,
                }
            );
            this.$emit("update:categoryThresholds", next);
        },
    },
};
</script>

<style scoped>
.gp2-gp-advanced {
    display: flex;
    flex-direction: column;
    gap: 12px;
    padding: 12px 14px;
    margin-bottom: 10px;
    border: 1px solid var(--cfde-border, #e6e1d6);
    border-radius: 8px;
    background: #fafafa;
}

.gp2-gp-advanced-toggle {
    display: inline-flex;
    align-items: center;
    gap: 8px;
    margin: 0;
    font-size: 13px;
    font-weight: 700;
    color: var(--cfde-ink, #33363d);
    cursor: pointer;
}

.gp2-gp-advanced-hint {
    margin: 0 0 4px;
    font-size: 12px;
    line-height: 1.4;
    color: var(--cfde-muted, #6b6b6b);
}

.gp2-gp-advanced-categories {
    display: flex;
    flex-direction: column;
    gap: 8px;
    margin-top: 4px;
    padding-top: 12px;
    border-top: 1px solid var(--cfde-border, #e6e1d6);
}

.gp2-gp-advanced-section-title {
    margin: 0;
    font-size: 13px;
    font-weight: 700;
    color: var(--cfde-ink, #33363d);
}

.gp2-gp-advanced-legend {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 8px 14px;
    padding: 8px 10px;
    border: 1px solid var(--cfde-border, #e6e1d6);
    border-radius: 6px;
    background: #fff;
}

.gp2-gp-advanced-legend-title {
    font-size: 12px;
    font-weight: 700;
    color: var(--cfde-ink, #33363d);
}

.gp2-gp-advanced-legend-list {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 8px 16px;
    margin: 0;
    padding: 0;
    list-style: none;
}

.gp2-gp-advanced-legend-item {
    display: inline-flex;
    align-items: center;
    gap: 6px;
    font-size: 12px;
    line-height: 1.2;
    color: var(--cfde-ink, #33363d);
}

.gp2-gp-advanced-legend-swatch {
    width: 12px;
    height: 12px;
    border-radius: 999px;
    flex-shrink: 0;
}

.gp2-gp-advanced-legend-label {
    font-weight: 700;
}

.gp2-gp-advanced-legend-rule {
    color: var(--cfde-muted, #6b6b6b);
}

.gp2-gp-filter-row {
    display: flex;
    flex-wrap: wrap;
    align-items: flex-end;
    gap: 14px 22px;
}

.gp2-gp-filter {
    display: flex;
    flex-direction: column;
    gap: 4px;
}

.gp2-gp-filter-label {
    margin: 0;
    font-size: 12px;
    font-weight: 700;
    line-height: 1.2;
    color: var(--cfde-ink, #33363d);
    white-space: normal;
    word-break: break-word;
}

.gp2-gp-filter-row-sliders .gp2-gp-filter-label {
    min-height: 2.4em;
}

.gp2-gp-filter-slider-compact {
    min-width: 110px;
    width: 110px;
}

.gp2-gp-filter-slider-category {
    min-width: 140px;
    width: 160px;
}

.gp2-gp-slider-row {
    display: grid;
    grid-template-columns: auto 1fr auto;
    grid-template-rows: auto auto;
    align-items: center;
    column-gap: 6px;
}

.gp2-gp-slider-value {
    grid-column: 1 / 4;
    grid-row: 1;
    justify-self: center;
    font-size: 11px;
    font-weight: 700;
    color: var(--cfde-blue, #2c5c97);
}

.gp2-gp-slider {
    grid-column: 2;
    grid-row: 2;
    width: 100%;
}

.gp2-gp-slider-bound {
    grid-row: 2;
    font-size: 10px;
    color: var(--cfde-muted, #6b6b6b);
}
</style>
