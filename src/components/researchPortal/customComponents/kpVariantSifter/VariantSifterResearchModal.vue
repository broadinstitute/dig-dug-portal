<template>
    <div
        v-if="open"
        class="vks-research-modal"
        role="dialog"
        aria-modal="true"
        :aria-labelledby="titleId"
        @click.self="$emit('close')"
    >
        <div class="vks-research-panel">
            <header class="vks-research-head">
                <h2 :id="titleId">{{ title }}</h2>
                <div v-if="panelId === 'literatureEvidence'" class="vks-research-head-actions">
                    <button
                        type="button"
                        class="vks-research-head-action"
                        :disabled="literatureBusy"
                        title="Re-run PubMed search, evidences, and knowledge graph"
                        @click="$emit('find-literature-evidence')"
                    >
                        Find evidences
                    </button>
                </div>
                <button
                    type="button"
                    class="vks-research-close"
                    :aria-label="`Close ${title}`"
                    @click="$emit('close')"
                >
                    &times;
                </button>
            </header>
            <div class="vks-research-body">
                <template v-if="panelId === 'literatureEvidence'">
                    <div
                        v-if="literatureEvidenceState.loading"
                        class="vks-research-status"
                        role="status"
                        aria-live="polite"
                    >
                        {{ literatureEvidenceState.progressLabel || "Searching PubMed…" }}
                    </div>
                    <div
                        v-else-if="literatureEvidenceState.error"
                        class="vks-research-status vks-research-status-error"
                        role="alert"
                    >
                        {{ literatureEvidenceState.error }}
                    </div>
                    <GP2BrowserLiteratureEvidencePanel
                        v-else
                        :genes-searched="literatureEvidenceState.genesSearched"
                        :variants-searched="literatureEvidenceState.variantsSearched"
                        :highlight-terms="literatureEvidenceState.highlightTerms"
                        :pubmed-hits="literatureEvidenceState.pubmedHits"
                        :ai-support="literatureEvidenceState.aiSupport !== false"
                        :gene-reasons="literatureEvidenceState.geneReasons"
                        :digest-findings="literatureEvidenceState.digestFindings"
                        :ai-summary="aiSummaryMessage"
                        :used-locus-digest="literatureEvidenceState.usedLocusDigest"
                        :phenotype="literatureEvidenceState.phenotype"
                        :query="literatureEvidenceState.query"
                        :region-label="regionLabel"
                        :papers="literatureEvidenceState.papers"
                        :synthesizing="literatureEvidenceState.synthesizing"
                        :synthesis-error="literatureEvidenceState.synthesisError"
                        :progress-label="literatureEvidenceState.progressLabel"
                        :claims="literatureEvidenceState.claims"
                        :excerpts="literatureEvidenceState.excerpts"
                        :gaps="literatureEvidenceState.gaps"
                        :kg="literatureEvidenceState.kg"
                        :kg-loading="literatureEvidenceState.kgLoading"
                        :kg-error="literatureEvidenceState.kgError"
                    />
                </template>
            </div>
        </div>
    </div>
</template>

<script>
import GP2BrowserLiteratureEvidencePanel from "../gp2Browser/GP2BrowserLiteratureEvidencePanel.vue";

const PANEL_TITLES = {
    literatureEvidence: "Literature evidence",
};

let titleCounter = 0;

export default {
    name: "VariantSifterResearchModal",
    components: {
        GP2BrowserLiteratureEvidencePanel,
    },
    props: {
        panelId: {
            type: String,
            default: null,
        },
        literatureEvidenceState: {
            type: Object,
            default: () => ({}),
        },
        aiSummaryMessage: {
            type: String,
            default: null,
        },
        regionLabel: {
            type: String,
            default: null,
        },
    },
    data() {
        titleCounter += 1;
        return {
            titleId: `vks-research-title-${titleCounter}`,
        };
    },
    computed: {
        open() {
            return Boolean(this.panelId);
        },
        title() {
            return PANEL_TITLES[this.panelId] || "Research";
        },
        literatureBusy() {
            const state = this.literatureEvidenceState || {};
            return Boolean(
                state.loading || state.synthesizing || state.kgLoading
            );
        },
    },
    mounted() {
        document.addEventListener("keydown", this.onDocumentKeyDown, true);
    },
    beforeDestroy() {
        document.removeEventListener("keydown", this.onDocumentKeyDown, true);
    },
    methods: {
        onDocumentKeyDown(event) {
            if (event.key === "Escape" && this.open) {
                this.$emit("close");
            }
        },
    },
};
</script>

<style scoped>
.vks-research-modal {
    position: fixed;
    inset: 0;
    z-index: 1200;
    display: flex;
    align-items: center;
    justify-content: center;
    padding: 2.5vh 2.5vw;
    background: rgba(20, 22, 30, 0.28);
}

.vks-research-panel {
    width: 95%;
    height: 95%;
    display: flex;
    flex-direction: column;
    background: #ffffff;
    border-radius: 12px;
    box-shadow: 0 16px 48px rgba(20, 22, 30, 0.22);
    overflow: hidden;
}

.vks-research-head {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 8px;
    flex-shrink: 0;
    padding: 12px 16px;
    border-bottom: 1px solid var(--cfde-border, #e6e1d6);
}

.vks-research-head h2 {
    flex: 1;
    min-width: 0;
    margin: 0;
    font-size: 15px;
    font-weight: 700;
    color: var(--cfde-ink, #33363d);
}

.vks-research-head-actions {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    justify-content: flex-end;
    gap: 8px;
    flex-shrink: 0;
}

.vks-research-head-action {
    flex-shrink: 0;
    padding: 6px 12px;
    border: 1px solid var(--cfde-border, #e6e1d6);
    border-radius: 6px;
    background: #fff;
    font-size: 13px;
    font-weight: 600;
    color: var(--cfde-blue, #2c5c97);
    cursor: pointer;
}

.vks-research-head-action:disabled {
    opacity: 0.55;
    cursor: default;
}

.vks-research-close {
    border: none;
    background: transparent;
    font-size: 22px;
    line-height: 1;
    color: var(--cfde-muted, #6b6b6b);
    cursor: pointer;
    padding: 0 4px;
}

.vks-research-body {
    flex: 1;
    min-height: 0;
    overflow: auto;
    padding: 14px 16px 18px;
}

.vks-research-status {
    margin: 0 0 12px;
    padding: 10px 14px;
    border: 1px solid rgba(44, 92, 151, 0.28);
    border-left: 4px solid var(--cfde-blue, #2c5c97);
    border-radius: 8px;
    background: #eef4fb;
    font-size: 13px;
    font-weight: 600;
    line-height: 1.45;
    color: var(--cfde-ink, #33363d);
}

.vks-research-status-error {
    border-color: rgba(238, 49, 36, 0.35);
    border-left-color: #ee3124;
    background: #fdeeee;
    color: #9f1c14;
}
</style>
