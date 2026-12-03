<template>
    <div
        v-if="openSection"
        class="gp2-section-modal"
        role="dialog"
        aria-modal="true"
        :aria-labelledby="titleId"
        @click.self="$emit('close')"
    >
        <div class="gp2-section-panel">
            <header class="gp2-section-panel-head">
                <h2 :id="titleId">{{ openSection.label }}</h2>
                <button
                    type="button"
                    class="gp2-section-panel-close"
                    :aria-label="'Close ' + openSection.label"
                    @click="$emit('close')"
                >
                    &times;
                </button>
            </header>
            <div class="gp2-section-panel-body">
                <GP2BrowserGeneScoresDrawer
                    v-if="openSection.id === 'gene-scores'"
                    :gene-scores-state="geneScoresState"
                    @update:visibleFields="$emit('update:geneScoresVisibleFields', $event)"
                />
                <VariantSifterAssociationsDrawer
                    v-else-if="openSection.id === 'associations'"
                    :rows="associationsDrawerRows"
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
                <GP2BrowserQtlDrawer
                    v-else-if="openSection.id === 'qtl-evidences'"
                    :qtl-state="qtlState"
                    :plot-markers="plotMarkers"
                    :utils="utils"
                    @update:selectedTypes="$emit('update:qtlSelectedTypes', $event)"
                    @update:selectedTissues="$emit('update:qtlSelectedTissues', $event)"
                    @update:selectedGenes="$emit('update:qtlSelectedGenes', $event)"
                    @update:pValueMax="$emit('update:qtlPValueMax', $event)"
                    @toggle-star-variant="$emit('toggle-qtl-star-variant', $event)"
                />
                <GP2BrowserGwasVsQtlDrawer
                    v-else-if="openSection.id === 'gwas-vs-qtl'"
                    :associations-state="associationsState"
                    :qtl-state="qtlState"
                    :plot-markers="plotMarkers"
                    :utils="utils"
                    @toggle-star-variant="$emit('toggle-star-variant', $event)"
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
                <GP2BrowserGenesDrawer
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
                    <p class="gp2-section-panel-note">{{ openSection.description }}</p>
                    <p class="gp2-section-panel-note">
                        Search and filter UI for this section will appear here.
                    </p>
                </template>
            </div>
        </div>
    </div>
</template>

<script>
import { gp2SectionById } from "./gp2BrowserSections.js";
import {
    availableAncestryBubbles,
    buildAncestryBubbleGroups,
    primaryAssociationAncestry,
} from "../kpVariantSifter/variantSifterAssociationsApi.js";
import { VKS_PROJECT_DEFAULT_ID } from "../kpVariantSifter/variantSifterProjects.js";
import {
    addMissingStarredAssociationRows,
    stripZoomRefetchedRows,
} from "./gp2BrowserAssociationsDownsample.js";
import VariantSifterAssociationsDrawer from "../kpVariantSifter/VariantSifterAssociationsDrawer.vue";
import VariantSifterCredibleSetsDrawer from "../kpVariantSifter/VariantSifterCredibleSetsDrawer.vue";
import GP2BrowserGenesDrawer from "./GP2BrowserGenesDrawer.vue";
import GP2BrowserQtlDrawer from "./GP2BrowserQtlDrawer.vue";
import GP2BrowserGwasVsQtlDrawer from "./GP2BrowserGwasVsQtlDrawer.vue";
import GP2BrowserGeneScoresDrawer from "./GP2BrowserGeneScoresDrawer.vue";
import VariantSifterGlobalEnrichmentDrawer from "../kpVariantSifter/VariantSifterGlobalEnrichmentDrawer.vue";
import VariantSifterV2gDrawer from "../kpVariantSifter/VariantSifterV2gDrawer.vue";
import VariantSifterS2gDrawer from "../kpVariantSifter/VariantSifterS2gDrawer.vue";

let sectionPanelTitleCounter = 0;

export default {
    name: "GP2BrowserSectionDrawers",
    components: {
        VariantSifterAssociationsDrawer,
        VariantSifterCredibleSetsDrawer,
        GP2BrowserGenesDrawer,
        GP2BrowserQtlDrawer,
        GP2BrowserGwasVsQtlDrawer,
        GP2BrowserGeneScoresDrawer,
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
                pValueMax: "",
                loadedRegionKey: null,
            }),
        },
        geneScoresState: {
            type: Object,
            default: () => ({
                loading: false,
                error: null,
                rows: [],
                loadedKey: null,
                visibleFields: [],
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
            titleId: `gp2-section-panel-title-${sectionPanelTitleCounter}`,
        };
    },
    computed: {
        starredVariantIds() {
            return (this.plotMarkers?.starredVariants || []).map(
                (entry) => entry.variantId
            );
        },
        /**
         * Associations drawer table: the stable, downsampled searching-region
         * baseline (not whatever raw rows a 100%-zoom refetch temporarily
         * added), plus any starred variant that would otherwise be missing.
         */
        associationsDrawerRows() {
            const baseline = stripZoomRefetchedRows(this.associationsState?.rows || []);
            return addMissingStarredAssociationRows(
                baseline,
                this.plotMarkers?.starredVariants
            );
        },
        openSection() {
            return gp2SectionById(this.openDrawerId, this.sections);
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
.gp2-section-modal {
    position: fixed;
    inset: 0;
    z-index: 1200;
    display: flex;
    align-items: center;
    justify-content: center;
    padding: 2.5vh 2.5vw;
    background: rgba(20, 22, 30, 0.28);
}

.gp2-section-panel {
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

.gp2-section-panel-head {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 8px;
    flex-shrink: 0;
    padding: 12px 16px;
    border-bottom: 1px solid var(--cfde-border, #e6e1d6);
}

.gp2-section-panel-head h2 {
    flex: 1;
    min-width: 0;
    margin: 0;
    font-size: 15px;
    font-weight: 700;
    color: var(--cfde-ink, #33363d);
}

.gp2-section-panel-close {
    border: none;
    background: transparent;
    font-size: 22px;
    line-height: 1;
    color: var(--cfde-muted, #6b6b6b);
    cursor: pointer;
    padding: 0 4px;
}

.gp2-section-panel-close:hover {
    color: var(--cfde-ink, #33363d);
}

.gp2-section-panel-body {
    flex: 1;
    min-height: 0;
    overflow: auto;
    padding: 14px 16px 18px;
    display: flex;
    flex-direction: column;
}

.gp2-section-panel-body > * {
    flex: 1 1 auto;
    min-height: 0;
}

.gp2-section-panel-note {
    margin: 0 0 10px;
    font-size: 13px;
    line-height: 1.45;
    color: var(--cfde-muted, #6b6b6b);
}
</style>
