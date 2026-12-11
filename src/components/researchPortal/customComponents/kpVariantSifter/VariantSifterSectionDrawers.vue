<template>
    <div
        v-if="openSection"
        class="vks-section-modal"
        role="dialog"
        aria-modal="true"
        :aria-labelledby="titleId"
        @click.self="$emit('close')"
    >
        <div class="vks-section-panel">
            <header class="vks-section-panel-head">
                <h2 :id="titleId">{{ openSection.label }}</h2>
                <button
                    type="button"
                    class="vks-section-panel-close"
                    :aria-label="'Close ' + openSection.label"
                    @click="$emit('close')"
                >
                    &times;
                </button>
            </header>
            <div class="vks-section-panel-body">
                <VariantSifterAssociationsDrawer
                    v-if="openSection.id === 'associations'"
                    :rows="associationsState.rows"
                    :filters-index="associationsState.filtersIndex"
                    :loading="associationsState.loading"
                    :hide-loading-status="regionLoadProgressActive"
                    :error="associationsState.error"
                    :index-name="associationsState.index"
                    :query-string="associationsState.query"
                    :search-session="searchSession"
                    :utils="utils"
                    :ld-loading="associationsState.ldLoading"
                    :ld-error="associationsState.ldError"
                    :ancestry-bubbles="ancestryBubbles"
                    :ancestry-bubble-groups="ancestryBubbleGroups"
                    :primary-ancestry="primaryAncestry"
                    :selected-ancestries="associationsState.selectedAncestries"
                    :selected-phenotypes="associationsState.selectedPhenotypes"
                    :ancestry-series-loading="associationsState.ancestrySeriesLoading"
                    :ancestry-availability-loading="
                        associationsState.ancestryAvailabilityLoading
                    "
                    :ancestry-availability-error="associationsState.ancestryAvailabilityError"
                    :project-id="projectId"
                    :plot-overlays-state="plotOverlaysState"
                    :plot-markers="plotMarkers"
                    :starred-variant-ids="starredVariantIds"
                    :credible-sets-state="credibleSetsState"
                    :global-enrichment-state="globalEnrichmentState"
                    :v2g-state="v2gState"
                    :s2g-state="s2gState"
                    :mapping-state="mappingState"
                    :workspace-mapping-filter="workspaceMappingFilter"
                    @update:filtersIndex="$emit('update:associationsFiltersIndex', $event)"
                    @toggle-ancestry="$emit('toggle-association-ancestry', $event)"
                    @toggle-star-variant="$emit('toggle-star-variant', $event)"
                    @set-reference-variant="$emit('set-reference-variant', $event)"
                    @update:mappingState="$emit('update:mappingState', $event)"
                />
                <VariantSifterCredibleSetsDrawer
                    v-else-if="openSection.id === 'credible-sets'"
                    :credible-sets-state="credibleSetsState"
                    :color-by-set-id="credibleSetPillColors"
                    :search-session="searchSession"
                    :utils="utils"
                    :starred-variant-ids="starredVariantIds"
                    @add-set="$emit('add-credible-set', $event)"
                    @remove-set="$emit('remove-credible-set', $event)"
                    @toggle-star-variant="$emit('toggle-star-variant', $event)"
                    @update:panelFilters="$emit('update:credibleSetsPanelFilters', $event)"
                />
                <VariantSifterGenesDrawer
                    v-else-if="openSection.id === 'genes'"
                    :genes-state="genesState"
                    @update:selectedTypes="$emit('update:genesSelectedTypes', $event)"
                />
                <VariantSifterGlobalEnrichmentDrawer
                    v-else-if="openSection.id === 'global-enrichment'"
                    :global-enrichment-state="globalEnrichmentState"
                    :search-session="searchSession"
                    :utils="utils"
                    :hide-loading-status="regionLoadProgressActive"
                    @update:enabledMutedAnnotations="
                        $emit('update:geEnabledMutedAnnotations', $event)
                    "
                    @update:enabledMutedAnnotationTissues="
                        $emit('update:geEnabledMutedAnnotationTissues', $event)
                    "
                    @update:disabledAnnotationTissues="
                        $emit('update:geDisabledAnnotationTissues', $event)
                    "
                    @update:selectedAnnotations="$emit('update:geSelectedAnnotations', $event)"
                    @update:tissueTrackSort="$emit('update:geTissueTrackSort', $event)"
                    @update:geTrackPValueMax="$emit('update:geTrackPValueMax', $event)"
                    @update:selectedMethods="$emit('update:geSelectedMethods', $event)"
                    @update:selectedSources="$emit('update:geSelectedSources', $event)"
                />
                <VariantSifterV2gDrawer
                    v-else-if="openSection.id === 'variant-to-gene-links'"
                    :v2g-state="v2gState"
                    :global-enrichment-state="globalEnrichmentState"
                    :search-session="searchSession"
                    :view-region="viewRegion"
                    :utils="utils"
                    @update:selectedTissues="$emit('update:v2gSelectedTissues', $event)"
                    @update:deselectedMethods="$emit('update:v2gDeselectedMethods', $event)"
                    @update:deselectedGenes="$emit('update:v2gDeselectedGenes', $event)"
                    @update:deselectedTissues="$emit('update:v2gDeselectedTissues', $event)"
                    @update:deselectedBiosamples="
                        $emit('update:v2gDeselectedBiosamples', $event)
                    "
                />
                <VariantSifterS2gDrawer
                    v-else-if="openSection.id === 'snp2gene-links'"
                    :s2g-state="s2gState"
                    :search-session="searchSession"
                    :view-region="viewRegion"
                    :utils="utils"
                    @load="$emit('load-s2g')"
                    @clear="$emit('clear-s2g')"
                    @update:deselectedGenes="$emit('update:s2gDeselectedGenes', $event)"
                />
                <template v-else>
                    <p class="vks-section-panel-note">{{ openSection.description }}</p>
                    <p class="vks-section-panel-note">
                        Search and filter UI for this section will appear here.
                    </p>
                </template>
            </div>
        </div>
    </div>
</template>

<script>
import { sectionById } from "./variantSifterSections.js";
import {
    availableAncestryBubbles,
    buildAncestryBubbleGroups,
    primaryAssociationAncestry,
} from "./variantSifterAssociationsApi.js";
import { VKS_PROJECT_DEFAULT_ID } from "./variantSifterProjects.js";
import VariantSifterAssociationsDrawer from "./VariantSifterAssociationsDrawer.vue";
import VariantSifterCredibleSetsDrawer from "./VariantSifterCredibleSetsDrawer.vue";
import VariantSifterGenesDrawer from "./VariantSifterGenesDrawer.vue";
import VariantSifterGlobalEnrichmentDrawer from "./VariantSifterGlobalEnrichmentDrawer.vue";
import VariantSifterV2gDrawer from "./VariantSifterV2gDrawer.vue";
import VariantSifterS2gDrawer from "./VariantSifterS2gDrawer.vue";

let sectionPanelTitleCounter = 0;

export default {
    name: "VariantSifterSectionDrawers",
    components: {
        VariantSifterAssociationsDrawer,
        VariantSifterCredibleSetsDrawer,
        VariantSifterGenesDrawer,
        VariantSifterGlobalEnrichmentDrawer,
        VariantSifterV2gDrawer,
        VariantSifterS2gDrawer,
    },
    props: {
        sections: {
            type: Array,
            default: () => [],
        },
        openDrawerId: {
            type: String,
            default: null,
        },
        searchSession: {
            type: Object,
            default: null,
        },
        projectId: {
            type: String,
            default: VKS_PROJECT_DEFAULT_ID,
        },
        associationsState: {
            type: Object,
            default: () => ({
                loading: false,
                ldLoading: false,
                error: null,
                ldError: null,
                rows: [],
                index: null,
                query: null,
                filtersIndex: null,
                ancestryAvailability: [],
                ancestryAvailabilityByPhenotype: {},
                ancestryAvailabilityLoading: false,
                ancestryAvailabilityLoadingByPhenotype: {},
                ancestryAvailabilityError: null,
                ancestryAvailabilityErrorByPhenotype: {},
                selectedAncestries: [],
                ancestrySeriesLoading: {},
                selectedPhenotypes: [],
            }),
        },
        plotOverlaysState: {
            type: Object,
            default: () => ({
                ready: false,
                loading: false,
                error: null,
                recombData: null,
                refVariant: null,
            }),
        },
        utils: {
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
        credibleSetsState: {
            type: Object,
            default: () => ({
                listLoading: false,
                listError: null,
                available: [],
                selectedIds: [],
                variantsBySet: {},
                variantsLoading: false,
                variantsError: null,
            }),
        },
        credibleSetPillColors: {
            type: Object,
            default: () => ({}),
        },
        genesState: {
            type: Object,
            default: () => ({
                ready: false,
                loading: false,
                error: null,
                data: null,
                selectedTypes: ["protein_coding"],
            }),
        },
        globalEnrichmentState: {
            type: Object,
            default: () => ({
                loading: false,
                error: null,
                geRows: [],
                annoRows: [],
                annoData: {},
                catalog: { annotations: [], tissues: [] },
                llmRelevance: {
                    loading: false,
                    error: null,
                    llmUsed: false,
                    relevantAnnotations: [],
                    relevantTissues: [],
                    rationaleById: {},
                },
                enabledMutedAnnotations: [],
                enabledMutedAnnotationTissues: {},
                disabledAnnotationTissues: {},
                tissueTrackSort: "alphabetical",
            }),
        },
        v2gState: {
            type: Object,
            default: () => ({
                tissueData: {},
                selectedTissues: [],
                loadingTissue: null,
                error: null,
                tissueErrors: {},
                deselectedMethods: [],
                deselectedGenes: [],
                deselectedTissues: [],
                deselectedBiosamples: [],
            }),
        },
        s2gState: {
            type: Object,
            default: () => ({
                tissueData: {},
                selectedTissues: [],
                loadingTissue: null,
                error: null,
                tissueErrors: {},
                deselectedMethods: [],
                deselectedGenes: [],
            }),
        },
        mappingState: {
            type: Object,
            default: () => ({
                selectedCategoryIds: [],
                mappingMode: "or",
            }),
        },
        workspaceMappingFilter: {
            type: Object,
            default: null,
        },
        viewRegion: {
            type: Object,
            default: null,
        },
        regionLoadProgressActive: {
            type: Boolean,
            default: false,
        },
    },
    data() {
        sectionPanelTitleCounter += 1;
        return {
            titleId: `vks-section-panel-title-${sectionPanelTitleCounter}`,
        };
    },
    computed: {
        starredVariantIds() {
            return (this.plotMarkers?.starredVariants || []).map(
                (entry) => entry.variantId
            );
        },
        openSection() {
            return sectionById(this.openDrawerId);
        },
        primaryAncestry() {
            return primaryAssociationAncestry(this.searchSession);
        },
        ancestryBubbles() {
            return availableAncestryBubbles(
                this.associationsState?.ancestryAvailability,
                this.primaryAncestry
            );
        },
        ancestryBubbleGroups() {
            return buildAncestryBubbleGroups({
                ancestryAvailabilityByPhenotype:
                    this.associationsState?.ancestryAvailabilityByPhenotype || {},
                primaryAncestry: this.primaryAncestry,
                primaryPhenotype: this.searchSession?.phenotype || null,
                selectedPhenotypes: this.associationsState?.selectedPhenotypes || [],
                selectedAncestries: this.associationsState?.selectedAncestries || [],
                ancestrySeriesLoading:
                    this.associationsState?.ancestrySeriesLoading || {},
                ancestryAvailabilityLoadingByPhenotype:
                    this.associationsState?.ancestryAvailabilityLoadingByPhenotype ||
                    {},
                ancestryAvailabilityErrorByPhenotype:
                    this.associationsState?.ancestryAvailabilityErrorByPhenotype ||
                    {},
            });
        },
    },
};
</script>

<style scoped>
.vks-section-modal {
    position: fixed;
    inset: 0;
    z-index: 1200;
    display: flex;
    align-items: center;
    justify-content: center;
    padding: 2.5vh 2.5vw;
    background: rgba(20, 22, 30, 0.28);
}

.vks-section-panel {
    width: 95%;
    height: 95%;
    max-width: none;
    max-height: none;
    display: flex;
    flex-direction: column;
    background: #ffffff;
    border-radius: 12px;
    box-shadow: 0 16px 48px rgba(20, 22, 30, 0.22);
    overflow: hidden;
}

.vks-section-panel-head {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 8px;
    flex-shrink: 0;
    padding: 12px 16px;
    border-bottom: 1px solid var(--cfde-border, #e6e1d6);
}

.vks-section-panel-head h2 {
    flex: 1;
    min-width: 0;
    margin: 0;
    font-size: 15px;
    font-weight: 700;
    color: var(--cfde-ink, #33363d);
}

.vks-section-panel-close {
    border: none;
    background: transparent;
    font-size: 22px;
    line-height: 1;
    color: var(--cfde-muted, #6b6b6b);
    cursor: pointer;
    padding: 0 4px;
}

.vks-section-panel-close:hover {
    color: var(--cfde-ink, #33363d);
}

.vks-section-panel-body {
    flex: 1;
    min-height: 0;
    overflow: auto;
    padding: 14px 16px 18px;
    display: flex;
    flex-direction: column;
}

.vks-section-panel-body > * {
    flex: 1 1 auto;
    min-height: 0;
}

.vks-section-panel-note {
    margin: 0 0 10px;
    font-size: 13px;
    line-height: 1.45;
    color: var(--cfde-muted, #6b6b6b);
}
</style>
