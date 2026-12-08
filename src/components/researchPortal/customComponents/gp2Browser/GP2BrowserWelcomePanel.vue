<template>
    <div class="vks-welcome" role="region" aria-label="Start a new search">
        <div class="vks-welcome-card">
            <section
                v-if="showUserGuide"
                class="vks-welcome-guide"
                aria-label="First-visit user guide"
            >
                <p class="vks-welcome-guide-title">New here? Start with a quick tour</p>
                <button
                    type="button"
                    class="vks-welcome-guide-getting-around"
                    @click="onOpenGettingAround"
                >
                    Open Getting Around
                </button>
            </section>

            <form class="vks-welcome-form" @submit.prevent="onSubmit">
                <h3 class="vks-welcome-form-title">Start a new search</h3>

                <div class="vks-welcome-fields">
                    <div
                        v-if="tokenSearchMode"
                        class="vks-welcome-field vks-welcome-field--wide"
                    >
                        <label class="vks-welcome-label" :for="tokenInputId">
                            Token
                        </label>
                        <div class="vks-welcome-token-row">
                            <input
                                :id="tokenInputId"
                                v-model="accessToken"
                                type="text"
                                class="vks-welcome-input"
                                autocomplete="off"
                                spellcheck="false"
                                placeholder="Paste access token"
                                @input="onTokenInput"
                            />
                            <button
                                type="button"
                                class="vks-welcome-token-fetch"
                                :disabled="metadataFetching || !accessToken.trim()"
                                @click="onFetchTokenMetadata"
                            >
                                {{ metadataFetching ? "Fetching…" : "Fetch metadata" }}
                            </button>
                        </div>
                        <p class="vks-welcome-hint">
                            GWAS-CE associations load with this token. Use
                            <strong>Fetch metadata</strong> to fill phenotype and
                            ancestry when the token provides them; otherwise set those
                            fields manually for KP companion layers.
                        </p>
                    </div>

                    <div class="vks-welcome-field">
                        <label class="vks-welcome-label" :for="phenotypeInputId">
                            Phenotype
                        </label>
                        <select
                            :id="phenotypeInputId"
                            v-model="selectedPhenotypeName"
                            class="vks-welcome-select"
                            @change="onPhenotypeSelectChange"
                        >
                            <option
                                v-for="phenotype in phenotypeOptions"
                                :key="phenotype.name"
                                :value="phenotype.name"
                            >
                                {{ phenotypeSuggestionLabel(phenotype) }}
                            </option>
                        </select>
                    </div>

                    <div v-if="!hideAncestry" class="vks-welcome-field">
                        <label class="vks-welcome-label" :for="ancestrySelectId">
                            Ancestry
                        </label>
                        <select
                            :id="ancestrySelectId"
                            v-model="selectedAncestry"
                            class="vks-welcome-select"
                        >
                            <option
                                v-for="ancestry in ancestryOptions"
                                :key="ancestry"
                                :value="ancestry"
                                :disabled="ancestry !== 'Mixed'"
                            >
                                {{ ancestryLabel(ancestry) }}
                            </option>
                        </select>
                    </div>

                    <div class="vks-welcome-field vks-welcome-field--wide vks-welcome-locus-row">
                        <div class="vks-welcome-locus-main">
                            <label class="vks-welcome-label" :for="locusInputId">
                                Gene or variant
                            </label>
                            <div class="vks-welcome-typeahead">
                                <input
                                    :id="locusInputId"
                                    v-model="geneOrVariantQuery"
                                    type="text"
                                    class="vks-welcome-input"
                                    autocomplete="off"
                                    placeholder="e.g. SNCA, rs356182, chr4:89704960, chr4:89650000-89850000"
                                    @focus="onGeneOrVariantFocus"
                                    @input="onGeneOrVariantInput"
                                />
                                <div
                                    v-if="geneListOpen && geneSuggestions.length"
                                    class="vks-welcome-suggestions"
                                    role="listbox"
                                    aria-label="Gene suggestions"
                                >
                                    <button
                                        v-for="gene in geneSuggestions"
                                        :key="gene"
                                        type="button"
                                        class="vks-welcome-suggestion vks-welcome-suggestion--gene"
                                        role="option"
                                        @mousedown.prevent="selectGene(gene)"
                                    >
                                        <span class="vks-welcome-suggestion-label">
                                            {{ gene }}
                                        </span>
                                    </button>
                                </div>
                            </div>
                        </div>
                        <div class="vks-welcome-locus-expand">
                            <label class="vks-welcome-label" :for="expandSelectId">
                                Region expand
                            </label>
                            <select
                                :id="expandSelectId"
                                v-model="regionExpandBp"
                                class="vks-welcome-select"
                            >
                                <option
                                    v-for="option in regionExpandOptions"
                                    :key="String(option.value)"
                                    :value="option.value"
                                >
                                    {{ option.label }}
                                </option>
                            </select>
                        </div>
                        <p class="vks-welcome-hint vks-welcome-locus-hint">
                            Genes, variants, and locations are converted to a genomic
                            region for the locus view. Enter a location as
                            <strong>chr:position</strong> (e.g. chr4:89704960), or a
                            region as <strong>chr:start-end</strong>.
                        </p>
                    </div>
                </div>

                <p v-if="resolvedRegionLabel" class="vks-welcome-region-preview">
                    Region preview:
                    <strong>{{ resolvedRegionLabel }}</strong>
                </p>

                <p v-if="errorMessage" class="vks-welcome-error" role="alert">
                    {{ errorMessage }}
                </p>

                <footer class="vks-welcome-footer">
                    <button
                        type="button"
                        class="vks-welcome-import"
                        @click="$emit('import-session')"
                    >
                        Import session
                    </button>
                    <button
                        type="submit"
                        class="vks-welcome-submit"
                        :disabled="submitting"
                    >
                        {{ submitting ? "Resolving locus…" : "Start exploring" }}
                    </button>
                </footer>
            </form>

            <section class="vks-welcome-features" aria-label="Browser features">
                <button
                    v-for="card in featureCards"
                    :key="card.id"
                    type="button"
                    class="vks-welcome-feature-card"
                    :class="{ 'is-coming-soon': card.comingSoon }"
                    :disabled="Boolean(card.comingSoon)"
                    :aria-disabled="card.comingSoon ? 'true' : 'false'"
                    :title="card.comingSoon ? 'Coming soon' : card.title"
                    @click="onFeatureCardClick(card)"
                >
                    <span
                        v-if="card.comingSoon"
                        class="vks-welcome-feature-ribbon"
                        aria-hidden="true"
                    >
                        Coming soon
                    </span>
                    <img
                        class="vks-welcome-feature-icon"
                        :src="card.icon"
                        :alt="''"
                        aria-hidden="true"
                    />
                    <span class="vks-welcome-feature-title">{{ card.title }}</span>
                    <span class="vks-welcome-feature-desc">{{ card.description }}</span>
                </button>
            </section>
        </div>
    </div>
</template>

<script>
import {
    REGION_EXPAND_OPTIONS,
    ancestryLabel,
    filterPhenotypes,
    formatRegion,
    isGeneLookupQuery,
    lookupGeneMatches,
} from "../kpVariantSifter/variantSifterSearchUtils.js";
import { GP2_BROWSER_PHENOTYPES } from "./gp2BrowserSections.js";
import { resolveGp2GeneOrVariantToRegion } from "./gp2BrowserGenesAndRecomb.js";
import {
    normalizeGwasCeToken,
    projectAncestryOptions,
    projectHidesAncestry,
    projectUsesTokenSearch,
    VKS_PROJECT_DEFAULT_ID,
} from "../kpVariantSifter/variantSifterProjects.js";
import {
    applyGwasCeMetadataToSearchFields,
    fetchGwasCeTokenMetadata,
} from "../kpVariantSifter/variantSifterGwasCeMetadataApi.js";
import {
    hasSeenGp2WelcomeGuide,
    markGp2WelcomeGuideSeen,
} from "./gp2BrowserVideoTutorials.js";

let welcomeFieldCounter = 0;
const GENE_LOOKUP_DEBOUNCE_MS = 200;

export default {
    name: "GP2BrowserWelcomePanel",
    props: {
        phenotypes: {
            type: Array,
            default: () => [],
        },
        utils: {
            type: Object,
            default: null,
        },
        initialValues: {
            type: Object,
            default: null,
        },
        projectId: {
            type: String,
            default: VKS_PROJECT_DEFAULT_ID,
        },
        bioIndexHost: {
            type: String,
            default: "",
        },
        welcomeTitle: {
            type: String,
            default: "Welcome to GP2 Browser",
        },
    },
    data() {
        welcomeFieldCounter += 1;
        const suffix = welcomeFieldCounter;
        return {
            phenotypeInputId: `vks-welcome-phenotype-${suffix}`,
            tokenInputId: `vks-welcome-token-${suffix}`,
            ancestrySelectId: `vks-welcome-ancestry-${suffix}`,
            locusInputId: `vks-welcome-locus-${suffix}`,
            expandSelectId: `vks-welcome-expand-${suffix}`,
            phenotypeQuery: GP2_BROWSER_PHENOTYPES[0]?.name || "Parkinsons",
            selectedPhenotypeName: GP2_BROWSER_PHENOTYPES[0]?.name || "Parkinsons",
            accessToken: "",
            selectedPhenotype: GP2_BROWSER_PHENOTYPES[0] || {
                name: "Parkinsons",
                description: "Parkinsons",
            },
            selectedAncestry: "Mixed",
            geneOrVariantQuery: "",
            regionExpandBp: null,
            phenotypeListOpen: false,
            geneListOpen: false,
            geneSuggestions: [],
            geneSuggestionSuppressed: false,
            geneLookupToken: 0,
            geneLookupTimer: null,
            errorMessage: "",
            submitting: false,
            metadataFetching: false,
            resolvedRegionLabel: "",
            regionExpandOptions: REGION_EXPAND_OPTIONS,
            featureCards: [
                {
                    id: "genePrioritization",
                    title: "Prioritize genes",
                    description:
                        "Rank genes at a locus with evidence scores, filters, and optional weighted scoring.",
                    icon: "/images/gp2_browser/gene_prioritize.svg",
                },
                {
                    id: "lociPrioritization",
                    title: "Prioritize loci",
                    description:
                        "Rank loci by aggregate evidence scores, composition rules, and custom weights.",
                    icon: "/images/gp2_browser/loci_prioritize.svg",
                },
                {
                    id: "associatedPhenotypes",
                    title: "Associated phenotypes",
                    description:
                        "Browse phenotypes linked to your locus and open related association evidence.",
                    icon: "/images/gp2_browser/asso_phenotypes.svg",
                    comingSoon: true,
                },
            ],
            showUserGuide: !hasSeenGp2WelcomeGuide(),
        };
    },
    computed: {
        tokenSearchMode() {
            return projectUsesTokenSearch(this.projectId);
        },
        hideAncestry() {
            return projectHidesAncestry(this.projectId);
        },
        phenotypeOptions() {
            if (Array.isArray(this.phenotypes) && this.phenotypes.length) {
                return this.phenotypes;
            }
            return GP2_BROWSER_PHENOTYPES;
        },
        phenotypeSuggestions() {
            return filterPhenotypes(this.phenotypeOptions, this.phenotypeQuery);
        },
        ancestryOptions() {
            return projectAncestryOptions(this.projectId);
        },
    },
    watch: {
        initialValues: {
            immediate: true,
            handler(values) {
                if (!values) {
                    this.resetFormFields();
                    return;
                }
                this.applyInitialValues(values);
            },
        },
        projectId() {
            this.selectedAncestry = "Mixed";
            if (!this.tokenSearchMode) {
                this.accessToken = "";
            }
            if (
                this.selectedPhenotypeName &&
                !this.phenotypeOptions.some(
                    (entry) => entry.name === this.selectedPhenotypeName
                )
            ) {
                const defaultPhenotype = this.phenotypeOptions[0] || null;
                this.selectedPhenotypeName = defaultPhenotype?.name || "";
                this.selectedPhenotype = defaultPhenotype;
                this.phenotypeQuery = defaultPhenotype?.name || "";
            }
            if (
                !this.hideAncestry &&
                this.ancestryOptions.length &&
                !this.ancestryOptions.includes(this.selectedAncestry)
            ) {
                this.selectedAncestry = this.ancestryOptions[0] || "Mixed";
            }
        },
        phenotypes() {
            if (
                !this.selectedPhenotypeName ||
                !this.phenotypeOptions.some(
                    (entry) => entry.name === this.selectedPhenotypeName
                )
            ) {
                const defaultPhenotype = this.phenotypeOptions[0] || null;
                this.selectedPhenotypeName = defaultPhenotype?.name || "";
                this.selectedPhenotype = defaultPhenotype;
                this.phenotypeQuery = defaultPhenotype?.name || "";
            }
        },
        geneOrVariantQuery() {
            this.resolvedRegionLabel = "";
            this.errorMessage = "";
            this.scheduleGeneLookup();
        },
    },
    mounted() {
        document.addEventListener("click", this.onDocumentClick);
    },
    beforeDestroy() {
        document.removeEventListener("click", this.onDocumentClick);
        if (this.geneLookupTimer) {
            clearTimeout(this.geneLookupTimer);
        }
    },
    methods: {
        ancestryLabel,
        resetFormFields() {
            const defaultPhenotype = this.phenotypeOptions[0] || {
                name: "Parkinsons",
                description: "Parkinsons",
            };
            this.selectedPhenotypeName = defaultPhenotype.name;
            this.selectedPhenotype = defaultPhenotype;
            this.phenotypeQuery = this.phenotypeSuggestionLabel(defaultPhenotype);
            this.accessToken = "";
            this.selectedAncestry = "Mixed";
            this.geneOrVariantQuery = "";
            this.regionExpandBp = null;
            this.phenotypeListOpen = false;
            this.geneListOpen = false;
            this.geneSuggestions = [];
            this.geneSuggestionSuppressed = false;
            this.errorMessage = "";
            this.metadataFetching = false;
            this.resolvedRegionLabel = "";
        },
        applyInitialValues(values) {
            if (values.gwasCeToken || values.accessToken) {
                this.accessToken = String(
                    values.gwasCeToken || values.accessToken || ""
                );
            }
            if (values.phenotype) {
                const match = this.phenotypeOptions.find(
                    (phenotype) => phenotype.name === values.phenotype
                );
                if (match) {
                    this.selectPhenotype(match);
                }
            }
            if (
                !this.hideAncestry &&
                values.ancestry != null &&
                values.ancestry !== ""
            ) {
                this.selectedAncestry = values.ancestry;
            } else if (this.hideAncestry) {
                this.selectedAncestry = "Mixed";
            }
            if (values.geneOrVariantQuery) {
                this.geneOrVariantQuery = values.geneOrVariantQuery;
            }
            if (values.regionExpandBp != null) {
                this.regionExpandBp = values.regionExpandBp;
            }
            if (values.errorMessage) {
                this.errorMessage = values.errorMessage;
            }
        },
        onDocumentClick(event) {
            if (!this.$el.contains(event.target)) {
                this.phenotypeListOpen = false;
                this.geneListOpen = false;
            }
        },
        onGeneOrVariantFocus() {
            if (
                isGeneLookupQuery(this.geneOrVariantQuery) &&
                !this.geneSuggestionSuppressed
            ) {
                this.geneListOpen = true;
                this.scheduleGeneLookup();
            }
        },
        onGeneOrVariantInput() {
            this.geneSuggestionSuppressed = false;
            this.geneListOpen =
                isGeneLookupQuery(this.geneOrVariantQuery) &&
                !this.geneSuggestionSuppressed;
            this.scheduleGeneLookup();
        },
        scheduleGeneLookup() {
            if (this.geneLookupTimer) {
                clearTimeout(this.geneLookupTimer);
            }

            if (
                !isGeneLookupQuery(this.geneOrVariantQuery) ||
                this.geneSuggestionSuppressed
            ) {
                this.geneSuggestions = [];
                this.geneListOpen = false;
                return;
            }

            this.geneLookupTimer = setTimeout(() => {
                this.fetchGeneSuggestions();
            }, GENE_LOOKUP_DEBOUNCE_MS);
        },
        async fetchGeneSuggestions() {
            const query = this.geneOrVariantQuery.trim();
            if (!isGeneLookupQuery(query) || this.geneSuggestionSuppressed) {
                this.geneSuggestions = [];
                return;
            }

            const token = ++this.geneLookupToken;
            const matches = await lookupGeneMatches(
                query,
                10,
                this.bioIndexHost || null
            );
            if (token !== this.geneLookupToken) {
                return;
            }

            this.geneSuggestions = matches;
            this.geneListOpen = matches.length > 0 && !this.geneSuggestionSuppressed;
        },
        selectGene(gene) {
            if (this.geneLookupTimer) {
                clearTimeout(this.geneLookupTimer);
                this.geneLookupTimer = null;
            }
            this.geneSuggestionSuppressed = true;
            this.geneOrVariantQuery = gene;
            this.geneSuggestions = [];
            this.geneListOpen = false;
            this.errorMessage = "";
        },
        onPhenotypeSelectChange() {
            const match = this.phenotypeOptions.find(
                (entry) => entry.name === this.selectedPhenotypeName
            );
            this.selectedPhenotype = match || null;
            this.phenotypeQuery = match ? this.phenotypeSuggestionLabel(match) : "";
            this.errorMessage = "";
        },
        onPhenotypeInput() {
            this.phenotypeListOpen = true;
            this.selectedPhenotype = null;
            this.errorMessage = "";
        },
        selectPhenotype(phenotype) {
            this.selectedPhenotype = phenotype;
            this.selectedPhenotypeName = phenotype?.name || "";
            this.phenotypeQuery = this.phenotypeSuggestionLabel(phenotype);
            this.phenotypeListOpen = false;
            this.errorMessage = "";
        },
        onTokenInput() {
            this.errorMessage = "";
        },
        async onFetchTokenMetadata() {
            const token = normalizeGwasCeToken(this.accessToken);
            if (!token) {
                this.errorMessage = "Enter an access token before fetching metadata.";
                return;
            }

            this.metadataFetching = true;
            this.errorMessage = "";
            try {
                const metadata = await fetchGwasCeTokenMetadata(token);
                const applied = applyGwasCeMetadataToSearchFields(metadata, {
                    phenotypes: this.phenotypes,
                    ancestryOptions: this.ancestryOptions,
                });

                if (applied.phenotypeMatched) {
                    this.selectPhenotype(applied.phenotype);
                } else {
                    this.selectedPhenotype = null;
                    this.phenotypeQuery = metadata.phenotype || "";
                    this.phenotypeListOpen = false;
                }

                if (!this.hideAncestry) {
                    if (applied.ancestryMatched) {
                        this.selectedAncestry = applied.ancestry;
                    }
                } else {
                    this.selectedAncestry = "Mixed";
                }

                if (applied.mismatchMessage) {
                    this.errorMessage = applied.mismatchMessage;
                    window.alert(applied.mismatchMessage);
                }
            } catch (error) {
                const message =
                    error?.message || "Could not fetch token metadata.";
                this.errorMessage = message;
                window.alert(message);
            } finally {
                this.metadataFetching = false;
            }
        },
        phenotypeSuggestionLabel(phenotype) {
            const description = String(phenotype?.description || "").trim();
            if (description) {
                return description;
            }
            return String(phenotype?.name || "").trim();
        },
        phenotypeSuggestionMeta(phenotype) {
            const label = this.phenotypeSuggestionLabel(phenotype);
            const name = String(phenotype?.name || "").trim();
            const description = String(phenotype?.description || "").trim();
            const group = String(
                phenotype?.group || phenotype?.category || ""
            ).trim();
            if (group && group !== label) {
                return group;
            }
            if (description && name && name !== label) {
                return name;
            }
            return "";
        },
        onFeatureCardClick(card) {
            if (!card?.id || card.comingSoon) {
                return;
            }
            this.$emit("open-feature", { action: card.id });
        },
        onOpenGettingAround() {
            markGp2WelcomeGuideSeen();
            this.showUserGuide = false;
            this.$emit("open-getting-around");
        },
        async onSubmit() {
            this.errorMessage = "";
            this.resolvedRegionLabel = "";

            const gwasCeToken = this.tokenSearchMode
                ? normalizeGwasCeToken(this.accessToken)
                : "";
            if (this.tokenSearchMode && !gwasCeToken) {
                this.errorMessage = "Enter an access token to continue.";
                return;
            }

            const phenotype =
                this.phenotypeOptions.find(
                    (entry) => entry.name === this.selectedPhenotypeName
                ) ||
                this.selectedPhenotype ||
                this.phenotypeOptions.find(
                    (entry) =>
                        entry.name === this.phenotypeQuery ||
                        entry.description === this.phenotypeQuery
                );
            if (!phenotype) {
                this.errorMessage = "Select a phenotype to continue.";
                return;
            }

            if (!this.geneOrVariantQuery.trim()) {
                this.errorMessage =
                    "Enter a gene, variant, location (chr:position), or region (chr:start-end).";
                return;
            }

            if (!this.utils?.regionUtils) {
                this.errorMessage = "Search utilities are not available.";
                return;
            }

            this.submitting = true;
            try {
                let region = await resolveGp2GeneOrVariantToRegion(
                    this.geneOrVariantQuery,
                    this.utils.regionUtils,
                    this.regionExpandBp,
                    this.bioIndexHost || null
                );

                if (!region) {
                    this.errorMessage =
                        "Could not resolve that gene, variant, location, or region. Check the format and try again.";
                    return;
                }

                // GP2 has no active-region width cap (Variant Sifter's 500 kb
                // trim does not apply here).
                this.resolvedRegionLabel = formatRegion(region);
                this.$emit("start-search", {
                    phenotype,
                    ancestry: this.hideAncestry
                        ? "Mixed"
                        : this.selectedAncestry || null,
                    region,
                    regionLabel: this.resolvedRegionLabel,
                    geneOrVariantQuery: this.geneOrVariantQuery.trim(),
                    regionExpandBp: this.regionExpandBp,
                    gwasCeToken: gwasCeToken || null,
                    regionTrimmed: false,
                    regionBeforeTrim: null,
                });
            } finally {
                this.submitting = false;
            }
        },
    },
};
</script>

<style scoped>
.vks-welcome {
    position: absolute;
    inset: 0;
    z-index: 5;
    display: flex;
    align-items: flex-start;
    justify-content: center;
    padding: 28px 52px 28px 20px;
    overflow-y: auto;
    pointer-events: none;
}

.vks-welcome-card {
    pointer-events: auto;
    width: min(860px, 100%);
    background: #ffffff;
    border: 1px solid var(--cfde-border, #e6e1d6);
    border-radius: 12px;
    box-shadow: 0 12px 36px rgba(20, 22, 30, 0.1);
    overflow: hidden;
}

.vks-welcome-guide {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 10px 12px;
    padding: 12px 24px;
    border-bottom: 1px solid var(--cfde-border, #e6e1d6);
    background: #52bd88;
    border-radius: 12px 12px 0 0;
}

.vks-welcome-guide-title {
    flex: 1 1 auto;
    margin: 0;
    min-width: 0;
    font-size: 14px;
    font-weight: 700;
    color: #ffffff;
}

.vks-welcome-guide-getting-around {
    flex-shrink: 0;
    margin: 0;
    padding: 6px 12px;
    border: 1px solid #ffffff;
    border-radius: 6px;
    background: #ffffff;
    color: #207163;
    font-size: 12px;
    font-weight: 700;
    line-height: 1.3;
    cursor: pointer;
}

.vks-welcome-guide-getting-around:hover {
    color: #ffffff;
    background: #207163;
    border-color: #207163;
}

.vks-welcome-form {
    padding: 22px 24px 8px;
}

.vks-welcome-form-title {
    margin: 0 0 14px;
    font-size: 15px;
    font-weight: 700;
    color: var(--cfde-ink, #33363d);
}

.vks-welcome-fields {
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: 14px 16px;
}

.vks-welcome-field--wide {
    grid-column: 1 / -1;
}

.vks-welcome-locus-row {
    display: grid;
    grid-template-columns: minmax(0, 1fr) minmax(180px, 220px);
    gap: 8px 16px;
    align-items: start;
}

.vks-welcome-locus-hint {
    grid-column: 1 / -1;
}

.vks-welcome-label {
    display: block;
    margin-bottom: 6px;
    font-size: 13px;
    font-weight: 600;
    color: var(--cfde-ink, #33363d);
}

.vks-welcome-input,
.vks-welcome-select {
    box-sizing: border-box;
    width: 100%;
    min-height: 36px;
    padding: 7px 10px;
    border: 1px solid var(--cfde-border, #e6e1d6);
    border-radius: 8px;
    background: #ffffff;
    font-size: 14px;
    color: var(--cfde-ink, #33363d);
}

.vks-welcome-input:focus,
.vks-welcome-select:focus {
    outline: 2px solid rgba(44, 92, 151, 0.25);
    border-color: var(--cfde-blue, #2c5c97);
}

.vks-welcome-token-row {
    display: flex;
    gap: 8px;
    align-items: stretch;
}

.vks-welcome-token-row .vks-welcome-input {
    flex: 1 1 auto;
    min-width: 0;
}

.vks-welcome-token-fetch {
    flex: 0 0 auto;
    padding: 0 14px;
    border: 1px solid var(--cfde-blue, #2c5c97);
    border-radius: 8px;
    background: #ffffff;
    color: var(--cfde-blue, #2c5c97);
    font-size: 13px;
    font-weight: 700;
    white-space: nowrap;
    cursor: pointer;
}

.vks-welcome-token-fetch:hover:not(:disabled) {
    background: rgba(44, 92, 151, 0.06);
}

.vks-welcome-token-fetch:disabled {
    opacity: 0.55;
    cursor: not-allowed;
}

.vks-welcome-hint {
    margin: 6px 0 0;
    font-size: 13px;
    line-height: 1.45;
    color: var(--cfde-muted, #6b6b6b);
}

.vks-welcome-typeahead {
    position: relative;
}

.vks-welcome-suggestions {
    position: absolute;
    top: calc(100% + 4px);
    left: 0;
    right: 0;
    z-index: 8;
    max-height: 220px;
    overflow-y: auto;
    border: 1px solid var(--cfde-border, #e6e1d6);
    border-radius: 8px;
    background: #ffffff;
    box-shadow: 0 10px 24px rgba(20, 22, 30, 0.12);
}

.vks-welcome-suggestion {
    display: flex;
    flex-direction: column;
    align-items: flex-start;
    gap: 2px;
    width: 100%;
    padding: 8px 10px;
    border: none;
    border-bottom: 1px solid var(--cfde-border, #e6e1d6);
    background: #ffffff;
    text-align: left;
    cursor: pointer;
}

.vks-welcome-suggestion:last-child {
    border-bottom: none;
}

.vks-welcome-suggestion:hover {
    background: var(--cfde-orange-soft, #fbeee3);
}

.vks-welcome-suggestion-label {
    font-size: 13px;
    font-weight: 600;
    color: var(--cfde-ink, #33363d);
}

.vks-welcome-suggestion-meta {
    font-size: 13px;
    color: var(--cfde-muted, #6b6b6b);
}

.vks-welcome-region-preview {
    margin: 14px 0 0;
    font-size: 13px;
    color: var(--cfde-muted, #6b6b6b);
}

.vks-welcome-region-preview strong {
    color: var(--cfde-ink, #33363d);
}

.vks-welcome-error {
    margin: 12px 0 0;
    font-size: 13px;
    color: #b42318;
}

.vks-welcome-footer {
    display: flex;
    justify-content: center;
    align-items: center;
    gap: 12px;
    margin-top: 18px;
    margin-bottom: 8px;
}

.vks-welcome-features {
    display: grid;
    grid-template-columns: repeat(3, minmax(0, 1fr));
    gap: 14px;
    padding: 8px 24px 24px;
}

.vks-welcome-feature-card {
    position: relative;
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: 10px;
    width: 100%;
    margin: 0;
    padding: 22px 16px 18px;
    border: none;
    border-radius: 12px;
    background: #ffffff;
    box-shadow: 0 4px 14px rgba(20, 22, 30, 0.1);
    text-align: center;
    cursor: pointer;
    overflow: hidden;
    transition: transform 0.15s ease, box-shadow 0.15s ease;
}

.vks-welcome-feature-card:hover:not(:disabled) {
    transform: translateY(-2px);
    box-shadow: 0 8px 20px rgba(20, 22, 30, 0.14);
}

.vks-welcome-feature-card.is-coming-soon,
.vks-welcome-feature-card:disabled {
    cursor: default;
}

.vks-welcome-feature-ribbon {
    position: absolute;
    top: 17px;
    right: -25px;
    z-index: 1;
    width: 118px;
    padding: 4px 0;
    background: linear-gradient(90deg, #207163 0%, #52bd88 100%);
    color: #ffffff;
    font-size: 8px;
    font-weight: 700;
    letter-spacing: 0.03em;
    line-height: 1.2;
    text-transform: uppercase;
    text-align: center;
    transform: rotate(35deg);
    box-shadow: 0 2px 6px rgba(20, 22, 30, 0.18);
    pointer-events: none;
}

.vks-welcome-feature-icon {
    width: 56px;
    height: 56px;
    border-radius: 12px;
    object-fit: cover;
    flex-shrink: 0;
    display: block;
}

.vks-welcome-feature-title {
    font-size: 15px;
    font-weight: 700;
    line-height: 1.3;
    color: #3a3a7a;
}

.vks-welcome-feature-desc {
    font-size: 13px;
    line-height: 1.45;
    color: var(--cfde-muted, #6b6b6b);
}

.vks-welcome-import,
.vks-welcome-submit {
    border-radius: 8px;
    padding: 10px 18px;
    font-size: 14px;
    font-weight: 600;
    cursor: pointer;
}

.vks-welcome-import {
    border: 1px solid var(--cfde-blue, #2c5c97);
    background: #ffffff;
    color: var(--cfde-blue, #2c5c97);
}

.vks-welcome-import:hover {
    background: var(--cfde-orange-soft, #fbeee3);
}

.vks-welcome-submit {
    border: none;
    background: var(--cfde-blue, #2c5c97);
    color: #ffffff;
}

.vks-welcome-submit:hover:not(:disabled) {
    background: #234a7d;
}

.vks-welcome-submit:disabled {
    opacity: 0.7;
    cursor: wait;
}

@media (max-width: 720px) {
    .vks-welcome {
        padding-right: 20px;
    }

    .vks-welcome-fields {
        grid-template-columns: 1fr;
    }

    .vks-welcome-locus-row {
        grid-template-columns: 1fr;
    }

    .vks-welcome-features {
        grid-template-columns: 1fr;
    }
}
</style>
