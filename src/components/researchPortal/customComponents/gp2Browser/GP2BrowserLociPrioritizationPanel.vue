<template>
    <div class="gp2-loci-prioritization">
        <div class="gp2-loci-prioritization-controls">
        <p class="gp2-loci-prioritization-intro">
            Prioritize loci from the gene scoring dataset. The score slider
            filters whole loci by their aggregate (all genes stay visible),
            with optional composition, genomic, weight, and shortlist rules.
        </p>

        <div
            class="gp2-loci-prioritization-tabs"
            role="tablist"
            aria-label="Prioritize loci"
        >
            <button
                type="button"
                role="tab"
                class="gp2-loci-prioritization-tab"
                :class="{
                    'gp2-loci-prioritization-tab-active': activeTab === 'filters',
                }"
                :aria-selected="activeTab === 'filters' ? 'true' : 'false'"
                @click="activeTab = 'filters'"
            >
                Filters
            </button>
            <button
                type="button"
                role="tab"
                class="gp2-loci-prioritization-tab"
                :class="{
                    'gp2-loci-prioritization-tab-active': activeTab === 'advanced',
                }"
                :aria-selected="activeTab === 'advanced' ? 'true' : 'false'"
                @click="activeTab = 'advanced'"
            >
                Advanced prioritization
            </button>
        </div>

        <div
            v-show="activeTab === 'filters'"
            class="gp2-loci-prioritization-tab-panel"
            role="tabpanel"
        >
        <section class="gp2-loci-prioritization-filters" aria-label="Score filters">
            <h3 class="gp2-loci-prioritization-section-title">Score</h3>
            <div class="gp2-loci-prioritization-filter-grid">
                <label class="gp2-loci-prioritization-field">
                    <span class="gp2-loci-prioritization-field-label">Score field</span>
                    <select
                        class="gp2-loci-prioritization-select"
                        :value="filters.scoreField"
                        @change="patchFilters({ scoreField: $event.target.value })"
                    >
                        <option
                            v-for="field in scoreFields"
                            :key="field.field"
                            :value="field.field"
                        >
                            {{ field.label }}
                        </option>
                    </select>
                </label>
                <label class="gp2-loci-prioritization-field">
                    <span class="gp2-loci-prioritization-field-label">Aggregate</span>
                    <select
                        class="gp2-loci-prioritization-select"
                        :value="filters.scoreType"
                        @change="onScoreTypeChange($event.target.value)"
                    >
                        <option
                            v-for="option in scoreTypeOptions"
                            :key="option.id"
                            :value="option.id"
                        >
                            {{ option.label }}
                        </option>
                    </select>
                </label>
                <label class="gp2-loci-prioritization-field">
                    <span class="gp2-loci-prioritization-field-label">
                        Sort by aggregate
                    </span>
                    <select
                        class="gp2-loci-prioritization-select"
                        :value="filters.compareScoreType"
                        @change="onCompareScoreTypeChange($event.target.value)"
                    >
                        <option
                            v-for="option in scoreTypeOptions"
                            :key="`cmp-${option.id}`"
                            :value="option.id"
                        >
                            {{ option.label }}
                        </option>
                    </select>
                </label>
                <label class="gp2-loci-prioritization-field gp2-loci-prioritization-field--slider">
                    <span class="gp2-loci-prioritization-field-label">
                        Minimum {{ scoreTypeLabel.toLowerCase() }}
                        <span class="gp2-loci-prioritization-field-value">
                            {{ formatScore(effectiveMinScore) }}
                        </span>
                    </span>
                    <div class="gp2-loci-prioritization-slider-row">
                        <span class="gp2-loci-prioritization-slider-bound">
                            {{ formatScore(sliderMax) }}
                        </span>
                        <input
                            type="range"
                            class="gp2-loci-prioritization-slider"
                            :min="sliderMin"
                            :max="sliderMax"
                            :step="sliderStep"
                            :value="effectiveMinScore"
                            :aria-valuetext="formatScore(effectiveMinScore)"
                            @input="onMinScoreInput"
                        />
                        <span class="gp2-loci-prioritization-slider-bound">
                            {{ formatScore(sliderMin) }}
                        </span>
                    </div>
                </label>
            </div>
        </section>

        <button
            type="button"
            class="gp2-loci-prioritization-more-toggle"
            :aria-expanded="moreFiltersOpen ? 'true' : 'false'"
            @click="moreFiltersOpen = !moreFiltersOpen"
        >
            {{ moreFiltersOpen ? "Hide" : "Show" }} more filters
            (composition, genomic, sort, shortlist)
        </button>

        <div v-show="moreFiltersOpen" class="gp2-loci-prioritization-more">
        <section
            class="gp2-loci-prioritization-filters"
            aria-label="Composition filters"
        >
            <h3 class="gp2-loci-prioritization-section-title">Composition</h3>
            <div class="gp2-loci-prioritization-filter-grid">
                <label class="gp2-loci-prioritization-field">
                    <span class="gp2-loci-prioritization-field-label">Min genes</span>
                    <input
                        type="number"
                        class="gp2-loci-prioritization-input"
                        min="1"
                        step="1"
                        :value="filters.minGeneCount"
                        @change="
                            patchFilters({
                                minGeneCount: Number($event.target.value) || 1,
                            })
                        "
                    />
                </label>
                <label class="gp2-loci-prioritization-field">
                    <span class="gp2-loci-prioritization-field-label">Min High genes</span>
                    <input
                        type="number"
                        class="gp2-loci-prioritization-input"
                        min="0"
                        step="1"
                        :value="filters.minHighGenes"
                        @change="
                            patchFilters({
                                minHighGenes: Number($event.target.value) || 0,
                            })
                        "
                    />
                </label>
                <label class="gp2-loci-prioritization-field">
                    <span class="gp2-loci-prioritization-field-label">
                        Min Medium+High genes
                    </span>
                    <input
                        type="number"
                        class="gp2-loci-prioritization-input"
                        min="0"
                        step="1"
                        :value="filters.minMediumOrHighGenes"
                        @change="
                            patchFilters({
                                minMediumOrHighGenes:
                                    Number($event.target.value) || 0,
                            })
                        "
                    />
                </label>
                <label class="gp2-loci-prioritization-field">
                    <span class="gp2-loci-prioritization-field-label">
                        Dominant category
                    </span>
                    <select
                        class="gp2-loci-prioritization-select"
                        :value="filters.dominantCategory"
                        @change="
                            patchFilters({ dominantCategory: $event.target.value })
                        "
                    >
                        <option
                            v-for="option in categoryOptions"
                            :key="`dom-${option.id || 'any'}`"
                            :value="option.id"
                        >
                            {{ option.label }}
                        </option>
                    </select>
                </label>
                <label class="gp2-loci-prioritization-field">
                    <span class="gp2-loci-prioritization-field-label">
                        Lead gene category
                    </span>
                    <select
                        class="gp2-loci-prioritization-select"
                        :value="filters.leadGeneCategory"
                        @change="
                            patchFilters({ leadGeneCategory: $event.target.value })
                        "
                    >
                        <option
                            v-for="option in categoryOptions"
                            :key="`lead-${option.id || 'any'}`"
                            :value="option.id"
                        >
                            {{ option.label }}
                        </option>
                    </select>
                </label>
                <label class="gp2-loci-prioritization-field">
                    <span class="gp2-loci-prioritization-field-label">
                        Lead gene min Evidence Score
                    </span>
                    <input
                        type="number"
                        class="gp2-loci-prioritization-input"
                        min="0"
                        step="0.05"
                        :value="filters.leadGeneMinScore"
                        @change="
                            patchFilters({
                                leadGeneMinScore: Number($event.target.value) || 0,
                            })
                        "
                    />
                </label>
                <label class="gp2-loci-prioritization-check">
                    <input
                        type="checkbox"
                        :checked="filters.requireHasHigh"
                        @change="
                            patchFilters({
                                requireHasHigh: Boolean($event.target.checked),
                            })
                        "
                    />
                    <span>Require ≥1 High gene</span>
                </label>
                <label class="gp2-loci-prioritization-check">
                    <input
                        type="checkbox"
                        :checked="filters.excludeAllLowNone"
                        @change="
                            patchFilters({
                                excludeAllLowNone: Boolean($event.target.checked),
                            })
                        "
                    />
                    <span>Exclude loci that are only Low/None</span>
                </label>
            </div>
        </section>

        <section class="gp2-loci-prioritization-filters" aria-label="Genomic filters">
            <h3 class="gp2-loci-prioritization-section-title">Genomic</h3>
            <div class="gp2-loci-prioritization-filter-grid">
                <label class="gp2-loci-prioritization-field">
                    <span class="gp2-loci-prioritization-field-label">Chromosome</span>
                    <select
                        class="gp2-loci-prioritization-select"
                        :value="filters.chromosome"
                        @change="patchFilters({ chromosome: $event.target.value })"
                    >
                        <option value="">Any</option>
                        <option
                            v-for="chr in chromosomes"
                            :key="`chr-${chr}`"
                            :value="chr"
                        >
                            {{ chr }}
                        </option>
                    </select>
                </label>
                <label class="gp2-loci-prioritization-field">
                    <span class="gp2-loci-prioritization-field-label">Min locus size (bp)</span>
                    <input
                        type="number"
                        class="gp2-loci-prioritization-input"
                        min="0"
                        step="1000"
                        :value="filters.minRegionBp"
                        @change="
                            patchFilters({
                                minRegionBp: Number($event.target.value) || 0,
                            })
                        "
                    />
                </label>
                <label class="gp2-loci-prioritization-field">
                    <span class="gp2-loci-prioritization-field-label">Max locus size (bp)</span>
                    <input
                        type="number"
                        class="gp2-loci-prioritization-input"
                        min="0"
                        step="1000"
                        :value="filters.maxRegionBp"
                        @change="
                            patchFilters({
                                maxRegionBp: Number($event.target.value) || 0,
                            })
                        "
                    />
                </label>
                <label class="gp2-loci-prioritization-field">
                    <span class="gp2-loci-prioritization-field-label">Locus number ≥</span>
                    <input
                        type="number"
                        class="gp2-loci-prioritization-input"
                        min="0"
                        step="1"
                        :value="filters.locusNumberMin"
                        @change="
                            patchFilters({
                                locusNumberMin: Number($event.target.value) || 0,
                            })
                        "
                    />
                </label>
                <label class="gp2-loci-prioritization-field">
                    <span class="gp2-loci-prioritization-field-label">Locus number ≤</span>
                    <input
                        type="number"
                        class="gp2-loci-prioritization-input"
                        min="0"
                        step="1"
                        :value="filters.locusNumberMax"
                        @change="
                            patchFilters({
                                locusNumberMax: Number($event.target.value) || 0,
                            })
                        "
                    />
                </label>
                <label class="gp2-loci-prioritization-check">
                    <input
                        type="checkbox"
                        :checked="filters.overlapCurrentRegion"
                        :disabled="!hasSearchRegion"
                        @change="
                            patchFilters({
                                overlapCurrentRegion: Boolean($event.target.checked),
                            })
                        "
                    />
                    <span>
                        Overlap current browser region
                        <template v-if="!hasSearchRegion">(no active search)</template>
                    </span>
                </label>
            </div>
        </section>

        <section class="gp2-loci-prioritization-filters" aria-label="Sort options">
            <h3 class="gp2-loci-prioritization-section-title">Sort</h3>
            <div class="gp2-loci-prioritization-filter-grid">
                <label class="gp2-loci-prioritization-field">
                    <span class="gp2-loci-prioritization-field-label">Primary</span>
                    <select
                        class="gp2-loci-prioritization-select"
                        :value="filters.sortPrimary"
                        @change="patchFilters({ sortPrimary: $event.target.value })"
                    >
                        <option
                            v-for="option in sortOptions"
                            :key="option.id"
                            :value="option.id"
                        >
                            {{ option.label }}
                        </option>
                    </select>
                </label>
                <label class="gp2-loci-prioritization-field">
                    <span class="gp2-loci-prioritization-field-label">Secondary</span>
                    <select
                        class="gp2-loci-prioritization-select"
                        :value="filters.sortSecondary"
                        @change="
                            patchFilters({ sortSecondary: $event.target.value })
                        "
                    >
                        <option
                            v-for="option in secondarySortOptions"
                            :key="option.id"
                            :value="option.id"
                        >
                            {{ option.label }}
                        </option>
                    </select>
                </label>
                <label class="gp2-loci-prioritization-check">
                    <input
                        type="checkbox"
                        :checked="filters.sortAscending"
                        @change="
                            patchFilters({
                                sortAscending: Boolean($event.target.checked),
                            })
                        "
                    />
                    <span>Ascending primary sort</span>
                </label>
            </div>
        </section>

        <section
            class="gp2-loci-prioritization-filters"
            aria-label="Shortlist and compare"
        >
            <h3 class="gp2-loci-prioritization-section-title">Shortlist & compare</h3>
            <div class="gp2-loci-prioritization-filter-grid">
                <label class="gp2-loci-prioritization-check">
                    <input
                        type="checkbox"
                        :checked="filters.pinnedOnly"
                        :disabled="!pinnedLocusIds.length"
                        @change="
                            patchFilters({
                                pinnedOnly: Boolean($event.target.checked),
                            })
                        "
                    />
                    <span>
                        Pinned only ({{ pinnedLocusIds.length }} pinned)
                    </span>
                </label>
                <label class="gp2-loci-prioritization-check">
                    <input
                        type="checkbox"
                        :checked="filters.weightImprovedOnly"
                        :disabled="!dynamicEnabled"
                        @change="
                            patchFilters({
                                weightImprovedOnly: Boolean($event.target.checked),
                            })
                        "
                    />
                    <span>
                        Only loci improved by custom weights
                        <template v-if="!dynamicEnabled">(enable weights)</template>
                    </span>
                </label>
                <button
                    type="button"
                    class="gp2-loci-prioritization-btn"
                    :disabled="!pinnedLocusIds.length"
                    @click="clearPins"
                >
                    Clear pins
                </button>
            </div>
        </section>
        </div>
        </div>

        <div
            v-show="activeTab === 'advanced'"
            class="gp2-loci-prioritization-tab-panel"
            role="tabpanel"
        >
            <GP2BrowserGenePrioritizationAdvanced
                :dynamic-enabled="dynamicEnabled"
                :weights="weights"
                :category-thresholds="categoryThresholds"
                @update:dynamicEnabled="onDynamicEnabledUpdate"
                @update:weights="onWeightsUpdate"
                @update:categoryThresholds="onCategoryThresholdsUpdate"
            />
        </div>
        </div>

        <div class="gp2-loci-prioritization-results">
            <p class="gp2-loci-prioritization-status">
                {{ filteredLoci.length.toLocaleString() }} of
                {{ allLoci.length.toLocaleString() }} loci ·
                {{ scoreFieldLabel }} {{ scoreTypeLabel.toLowerCase() }} ≥
                {{ formatScore(effectiveMinScore) }}
                · sorted by {{ compareScoreTypeLabel.toLowerCase() }}
            </p>

            <div
                v-if="!filteredLoci.length"
                class="gp2-loci-prioritization-empty"
                role="status"
            >
                No loci match the current filters.
            </div>
            <GP2BrowserGeneScoresPanel
                v-else
                :model="filteredModel"
                :show-locus-bar="true"
                :show-pin-controls="true"
                :show-unmapped-gene-footnote="false"
                :pinned-locus-ids="pinnedLocusIds"
                :locus-meta-formatter="locusMetaFormatter"
                @navigate-region="$emit('navigate-region', $event)"
                @toggle-pin="onTogglePin"
                @open-pubmed-hits="$emit('open-pubmed-hits', $event)"
            />
        </div>
    </div>
</template>

<script>
import GP2BrowserGenePrioritizationAdvanced from "./GP2BrowserGenePrioritizationAdvanced.vue";
import GP2BrowserGeneScoresPanel from "./GP2BrowserGeneScoresPanel.vue";
import {
    gp2GenePrioritizationApplyWeights,
    gp2GenePrioritizationDefaultCategoryThresholds,
    gp2GenePrioritizationDefaultWeights,
    gp2GenePrioritizationMaxWeightedScore,
    gp2GenePrioritizationNormalizeCategoryThresholds,
} from "./gp2BrowserGenePrioritizationApi.js";
import {
    GP2_LOCI_PRIORITIZATION_CATEGORY_OPTIONS,
    GP2_LOCI_PRIORITIZATION_SCORE_FIELDS,
    GP2_LOCI_PRIORITIZATION_SCORE_TYPES,
    GP2_LOCI_PRIORITIZATION_SECONDARY_SORT_OPTIONS,
    GP2_LOCI_PRIORITIZATION_SORT_OPTIONS,
    buildGp2LociPrioritizationModel,
    filterGp2LociPrioritization,
    gp2LociPrioritizationAggregateValue,
    gp2LociPrioritizationDefaultFilters,
    gp2LociPrioritizationSliderMax,
    gp2LociPrioritizationSliderMin,
} from "./gp2BrowserLociPrioritization.js";

export default {
    name: "GP2BrowserLociPrioritizationPanel",
    components: {
        GP2BrowserGenePrioritizationAdvanced,
        GP2BrowserGeneScoresPanel,
    },
    props: {
        rows: {
            type: Array,
            default: () => [],
        },
        searchRegion: {
            type: Object,
            default: null,
        },
    },
    data() {
        return {
            filters: gp2LociPrioritizationDefaultFilters(),
            scoreTypeOptions: GP2_LOCI_PRIORITIZATION_SCORE_TYPES,
            scoreFields: GP2_LOCI_PRIORITIZATION_SCORE_FIELDS,
            categoryOptions: GP2_LOCI_PRIORITIZATION_CATEGORY_OPTIONS,
            sortOptions: GP2_LOCI_PRIORITIZATION_SORT_OPTIONS,
            secondarySortOptions: GP2_LOCI_PRIORITIZATION_SECONDARY_SORT_OPTIONS,
            pinnedLocusIds: [],
            activeTab: "filters",
            moreFiltersOpen: false,
            dynamicEnabled: false,
            weights: gp2GenePrioritizationDefaultWeights(),
            categoryThresholds: gp2GenePrioritizationDefaultCategoryThresholds(),
            suppressNextThresholdReset: false,
        };
    },
    computed: {
        hasSearchRegion() {
            const region = this.searchRegion;
            return (
                Boolean(region) &&
                Number.isFinite(Number(region.start)) &&
                Number.isFinite(Number(region.end))
            );
        },
        scoredRows() {
            const rows = this.rows || [];
            if (!this.dynamicEnabled) {
                return rows;
            }
            return gp2GenePrioritizationApplyWeights(
                rows,
                this.weights,
                this.categoryThresholds
            );
        },
        fullModel() {
            return buildGp2LociPrioritizationModel(this.scoredRows, {
                baselineRows: this.dynamicEnabled ? this.rows : null,
            });
        },
        allLoci() {
            return this.fullModel.loci || [];
        },
        chromosomes() {
            return this.fullModel.chromosomes || [];
        },
        scoreFieldLabel() {
            const match = this.scoreFields.find(
                (field) => field.field === this.filters.scoreField
            );
            return match?.label || "Evidence score";
        },
        scoreTypeLabel() {
            const match = this.scoreTypeOptions.find(
                (option) => option.id === this.filters.scoreType
            );
            return match?.label || "Highest";
        },
        compareScoreTypeLabel() {
            const match = this.scoreTypeOptions.find(
                (option) => option.id === this.filters.compareScoreType
            );
            return match?.label || "Median";
        },
        sliderMax() {
            return gp2LociPrioritizationSliderMax(
                this.allLoci,
                this.filters.scoreType,
                this.filters.scoreField
            );
        },
        sliderMin() {
            return gp2LociPrioritizationSliderMin(
                this.allLoci,
                this.filters.scoreType,
                this.filters.scoreField
            );
        },
        sliderStep() {
            const span = Math.max(0, this.sliderMax - this.sliderMin);
            return span > 5 ? 0.05 : 0.01;
        },
        effectiveMinScore() {
            if (
                this.filters.minScore == null ||
                !Number.isFinite(Number(this.filters.minScore))
            ) {
                return this.sliderMax;
            }
            return Math.min(
                this.sliderMax,
                Math.max(this.sliderMin, Number(this.filters.minScore))
            );
        },
        filterPayload() {
            return {
                ...this.filters,
                minScore: this.effectiveMinScore,
            };
        },
        filteredLoci() {
            return filterGp2LociPrioritization(this.allLoci, this.filterPayload, {
                searchRegion: this.searchRegion,
                pinnedLocusIds: this.pinnedLocusIds,
            });
        },
        filteredModel() {
            // Resolve each hit back to the full locus entry so the matrix always
            // shows every gene in that locus (score filter is locus-aggregate only).
            const byId = new Map(
                (this.allLoci || []).map((locus) => [locus.locusId, locus])
            );
            const loci = (this.filteredLoci || [])
                .map((locus) => byId.get(locus.locusId) || locus)
                .filter((locus) => (locus.genes || []).length > 0);
            return {
                ...this.fullModel,
                loci,
            };
        },
        locusMetaFormatter() {
            return (locus) => {
                const primary = gp2LociPrioritizationAggregateValue(
                    locus,
                    this.filters.scoreType,
                    this.filters.scoreField
                );
                const compare = gp2LociPrioritizationAggregateValue(
                    locus,
                    this.filters.compareScoreType,
                    this.filters.scoreField
                );
                const parts = [];
                if (primary != null) {
                    parts.push(
                        `${this.scoreTypeLabel} ${this.formatScore(primary)}`
                    );
                }
                if (
                    this.filters.compareScoreType !== this.filters.scoreType &&
                    compare != null
                ) {
                    parts.push(
                        `${this.compareScoreTypeLabel} ${this.formatScore(compare)}`
                    );
                }
                if (locus.geneCount != null) {
                    parts.push(`${locus.geneCount} genes`);
                }
                if (
                    this.dynamicEnabled &&
                    locus.weightDelta != null &&
                    Number.isFinite(locus.weightDelta)
                ) {
                    const delta = locus.weightDelta;
                    parts.push(
                        `Δ ${delta >= 0 ? "+" : ""}${this.formatScore(delta)}`
                    );
                }
                return parts.join(" · ");
            };
        },
    },
    watch: {
        "filters.scoreField"() {
            this.resetThresholdToHighest();
        },
        scoredRows: {
            handler() {
                if (this.suppressNextThresholdReset) {
                    this.suppressNextThresholdReset = false;
                    this.clampThreshold();
                    return;
                }
                this.resetThresholdToHighest();
            },
            deep: true,
        },
        rows() {
            this.resetThresholdToHighest();
        },
    },
    mounted() {
        this.resetThresholdToHighest();
    },
    methods: {
        formatScore(value) {
            const number = Number(value);
            if (!Number.isFinite(number)) {
                return "—";
            }
            return (Math.round(number * 1000) / 1000).toString();
        },
        patchFilters(partial) {
            this.filters = {
                ...this.filters,
                ...(partial || {}),
            };
        },
        clampThreshold() {
            this.patchFilters({
                minScore: Math.min(
                    this.sliderMax,
                    Math.max(
                        this.sliderMin,
                        Number(this.filters.minScore ?? this.sliderMax)
                    )
                ),
            });
        },
        resetThresholdToHighest() {
            this.$nextTick(() => {
                this.patchFilters({ minScore: this.sliderMax });
            });
        },
        onScoreTypeChange(next) {
            if (!this.scoreTypeOptions.some((option) => option.id === next)) {
                return;
            }
            this.patchFilters({ scoreType: next });
            this.resetThresholdToHighest();
        },
        onCompareScoreTypeChange(next) {
            if (!this.scoreTypeOptions.some((option) => option.id === next)) {
                return;
            }
            // Keep results ordered by the selected compare aggregate.
            this.patchFilters({
                compareScoreType: next,
                sortPrimary: "compareAggregate",
            });
        },
        onMinScoreInput(event) {
            const next = Number(event?.target?.value);
            this.patchFilters({
                minScore: Number.isFinite(next) ? next : this.sliderMax,
            });
        },
        onTogglePin(locusId) {
            const id = String(locusId || "").trim();
            if (!id) {
                return;
            }
            if (this.pinnedLocusIds.includes(id)) {
                this.pinnedLocusIds = this.pinnedLocusIds.filter(
                    (entry) => entry !== id
                );
                if (!this.pinnedLocusIds.length && this.filters.pinnedOnly) {
                    this.patchFilters({ pinnedOnly: false });
                }
                return;
            }
            this.pinnedLocusIds = [...this.pinnedLocusIds, id];
        },
        clearPins() {
            this.pinnedLocusIds = [];
            if (this.filters.pinnedOnly) {
                this.patchFilters({ pinnedOnly: false });
            }
        },
        onDynamicEnabledUpdate(enabled) {
            this.suppressNextThresholdReset = false;
            this.dynamicEnabled = Boolean(enabled);
            if (!this.dynamicEnabled && this.filters.weightImprovedOnly) {
                this.patchFilters({ weightImprovedOnly: false });
            }
        },
        onWeightsUpdate(weights) {
            this.suppressNextThresholdReset = false;
            this.weights = weights || gp2GenePrioritizationDefaultWeights();
            this.categoryThresholds =
                gp2GenePrioritizationNormalizeCategoryThresholds(
                    this.categoryThresholds,
                    {
                        max: gp2GenePrioritizationMaxWeightedScore(this.weights),
                    }
                );
        },
        onCategoryThresholdsUpdate(thresholds) {
            this.suppressNextThresholdReset = true;
            this.categoryThresholds =
                gp2GenePrioritizationNormalizeCategoryThresholds(
                    thresholds || gp2GenePrioritizationDefaultCategoryThresholds()
                );
        },
    },
};
</script>

<style scoped>
.gp2-loci-prioritization {
    display: flex;
    flex-direction: column;
    gap: 12px;
    min-height: 0;
    height: 100%;
}

.gp2-loci-prioritization-controls {
    flex: 0 0 auto;
    display: flex;
    flex-direction: column;
    gap: 10px;
}

.gp2-loci-prioritization-results {
    flex: 1 1 auto;
    min-height: 260px;
    overflow: auto;
    display: flex;
    flex-direction: column;
    gap: 10px;
    border-top: 1px solid var(--cfde-border, #e6e1d6);
    padding-top: 10px;
}

.gp2-loci-prioritization-intro {
    margin: 0;
    font-size: 13px;
    line-height: 1.45;
    color: var(--cfde-muted, #6b6b6b);
}

.gp2-loci-prioritization-tabs {
    display: flex;
    gap: 4px;
    margin: 0;
    border-bottom: 1px solid var(--cfde-border, #e6e1d6);
}

.gp2-loci-prioritization-tab {
    padding: 6px 14px;
    border: none;
    border-bottom: 2px solid transparent;
    background: none;
    font-size: 13px;
    font-weight: 600;
    color: var(--cfde-muted, #6b6b6b);
    cursor: pointer;
}

.gp2-loci-prioritization-tab-active {
    color: var(--cfde-blue, #2c5c97);
    border-bottom-color: var(--cfde-blue, #2c5c97);
}

.gp2-loci-prioritization-tab-panel {
    display: flex;
    flex-direction: column;
    gap: 10px;
}

.gp2-loci-prioritization-more-toggle {
    align-self: flex-start;
    margin: 0;
    padding: 4px 0;
    border: 0;
    background: transparent;
    color: var(--cfde-blue, #2c5c97);
    font-size: 13px;
    font-weight: 700;
    cursor: pointer;
}

.gp2-loci-prioritization-more-toggle:hover {
    color: var(--cfde-ink, #1b365d);
}

.gp2-loci-prioritization-more {
    display: flex;
    flex-direction: column;
    gap: 10px;
}

.gp2-loci-prioritization-filters {
    display: flex;
    flex-direction: column;
    gap: 10px;
    padding: 12px 14px;
    border: 1px solid var(--cfde-border, #e6e1d6);
    border-radius: 8px;
    background: #fafafa;
}

.gp2-loci-prioritization-section-title {
    margin: 0;
    font-size: 12px;
    font-weight: 700;
    letter-spacing: 0.02em;
    text-transform: uppercase;
    color: var(--cfde-ink, #33363d);
}

.gp2-loci-prioritization-filter-grid {
    display: flex;
    flex-wrap: wrap;
    align-items: flex-end;
    gap: 12px 16px;
}

.gp2-loci-prioritization-field {
    display: flex;
    flex-direction: column;
    gap: 6px;
    margin: 0;
    min-width: 160px;
}

.gp2-loci-prioritization-field--slider {
    flex: 1 1 280px;
    min-width: 240px;
    max-width: 400px;
}

.gp2-loci-prioritization-field-label {
    display: flex;
    align-items: baseline;
    justify-content: space-between;
    gap: 10px;
    font-size: 12px;
    font-weight: 700;
    color: var(--cfde-ink, #33363d);
}

.gp2-loci-prioritization-field-value {
    font-weight: 600;
    color: var(--cfde-blue, #2c5c97);
}

.gp2-loci-prioritization-select,
.gp2-loci-prioritization-input {
    width: 100%;
    max-width: 220px;
    padding: 5px 8px;
    border: 1px solid var(--cfde-border, #e6e1d6);
    border-radius: 6px;
    background: #ffffff;
    color: var(--cfde-ink, #33363d);
    font-size: 13px;
}

.gp2-loci-prioritization-select {
    cursor: pointer;
}

.gp2-loci-prioritization-check {
    display: inline-flex;
    align-items: center;
    gap: 8px;
    margin: 0;
    min-height: 32px;
    font-size: 13px;
    color: var(--cfde-ink, #33363d);
    cursor: pointer;
}

.gp2-loci-prioritization-btn {
    margin: 0;
    padding: 6px 12px;
    border: 1px solid var(--cfde-border, #e6e1d6);
    border-radius: 6px;
    background: #ffffff;
    color: var(--cfde-blue, #2c5c97);
    font-size: 13px;
    font-weight: 600;
    cursor: pointer;
}

.gp2-loci-prioritization-btn:disabled {
    opacity: 0.45;
    cursor: default;
}

.gp2-loci-prioritization-btn:hover:not(:disabled) {
    color: #ffffff;
    background: var(--cfde-blue, #2c5c97);
    border-color: var(--cfde-blue, #2c5c97);
}

.gp2-loci-prioritization-slider-row {
    display: grid;
    grid-template-columns: auto 1fr auto;
    align-items: center;
    column-gap: 8px;
}

.gp2-loci-prioritization-slider {
    width: 100%;
    margin: 0;
    direction: rtl;
    cursor: pointer;
}

.gp2-loci-prioritization-slider-bound {
    font-size: 11px;
    color: var(--cfde-muted, #6b6b6b);
    white-space: nowrap;
}

.gp2-loci-prioritization-status {
    margin: 0;
    font-size: 13px;
    font-weight: 600;
    color: var(--cfde-ink, #33363d);
}

.gp2-loci-prioritization-empty {
    margin: 0;
    font-size: 13px;
    color: var(--cfde-muted, #6b6b6b);
}

.gp2-loci-prioritization-results >>> .gp2-gene-scores {
    flex: 1 1 auto;
    min-height: 0;
}
</style>
