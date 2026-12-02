<template>
    <div
        v-if="open"
        class="gp2-pubmed-hits-backdrop"
        role="presentation"
        @click="onBackdropClick"
    >
        <div
            class="gp2-pubmed-hits-modal"
            role="dialog"
            aria-modal="true"
            aria-labelledby="gp2-pubmed-hits-title"
            @click.stop
        >
            <header class="gp2-pubmed-hits-head">
                <div class="gp2-pubmed-hits-head-text">
                    <h2 id="gp2-pubmed-hits-title">
                        PubMed hits · {{ gene || "Gene" }}
                    </h2>
                    <p v-if="subtitle" class="gp2-pubmed-hits-sub">{{ subtitle }}</p>
                </div>
                <div class="gp2-pubmed-hits-head-actions">
                    <button
                        v-if="canLoadMore"
                        type="button"
                        class="gp2-pubmed-hits-action"
                        :disabled="loadingMore || loading"
                        @click="loadMore"
                    >
                        {{ loadingMore ? "Loading…" : "Show next 15" }}
                    </button>
                    <button
                        type="button"
                        class="gp2-pubmed-hits-close"
                        aria-label="Close PubMed hits"
                        @click="$emit('close')"
                    >
                        &times;
                    </button>
                </div>
            </header>

            <div class="gp2-pubmed-hits-body">
                <div v-if="loading" class="gp2-pubmed-hits-status">
                    Loading PubMed papers…
                </div>
                <div
                    v-else-if="error"
                    class="gp2-pubmed-hits-status gp2-pubmed-hits-status--error"
                    role="alert"
                >
                    {{ error }}
                </div>
                <template v-else>
                    <p class="gp2-pubmed-hits-meta">
                        <template v-if="totalCount != null">
                            {{ totalCount.toLocaleString() }} hit{{
                                totalCount === 1 ? "" : "s"
                            }}
                            <span v-if="papers.length">
                                · showing {{ papers.length.toLocaleString() }}
                            </span>
                        </template>
                        <template v-else>
                            {{ papers.length.toLocaleString() }} paper{{
                                papers.length === 1 ? "" : "s"
                            }}
                        </template>
                        <template v-if="query">
                            — phenotype and gene matched in Title/Abstract
                        </template>
                    </p>

                    <ol v-if="papers.length" class="gp2-pubmed-hits-list">
                        <li
                            v-for="paper in papers"
                            :key="`pubmed-hit-${paper.pmid}`"
                            class="gp2-pubmed-hits-item"
                        >
                            <a
                                class="gp2-pubmed-hits-title"
                                :href="`https://pubmed.ncbi.nlm.nih.gov/${paper.pmid}/`"
                                target="_blank"
                                rel="noopener noreferrer"
                            >
                                {{ paper.title || `PMID ${paper.pmid}` }}
                            </a>
                            <div class="gp2-pubmed-hits-item-meta">
                                PMID: {{ paper.pmid
                                }}<span v-if="paperMeta(paper)">
                                    · {{ paperMeta(paper) }}</span
                                ><span v-if="(paper.authors || []).length"
                                    ><br
                                /></span>
                                {{ (paper.authors || []).join(", ") }}
                            </div>
                            <div
                                v-if="paper.abstract"
                                class="gp2-pubmed-hits-abstract"
                                v-html="highlightedAbstract(paper.abstract)"
                            ></div>
                            <p v-else class="gp2-pubmed-hits-empty">
                                No abstract available.
                            </p>
                        </li>
                    </ol>
                    <div v-else class="gp2-pubmed-hits-empty-block">
                        <p class="gp2-pubmed-hits-empty">
                            No PubMed papers matched this gene and phenotype
                            alone.
                        </p>
                        <p class="gp2-pubmed-hits-suggest">
                            Try
                            <strong>Literature evidence</strong>
                            for a broader locus search across Gene scores genes
                            and the lead variant.
                        </p>
                        <button
                            type="button"
                            class="gp2-pubmed-hits-action gp2-pubmed-hits-action--primary"
                            @click="$emit('run-literature-evidence')"
                        >
                            Run Literature evidence
                        </button>
                    </div>
                    <p
                        v-if="loadingMore"
                        class="gp2-pubmed-hits-status gp2-pubmed-hits-status--inline"
                    >
                        Loading more papers…
                    </p>
                    <p
                        v-else-if="loadMoreError"
                        class="gp2-pubmed-hits-status gp2-pubmed-hits-status--error gp2-pubmed-hits-status--inline"
                        role="alert"
                    >
                        {{ loadMoreError }}
                    </p>
                </template>
            </div>
        </div>
    </div>
</template>

<script>
import {
    GP2_LITERATURE_INITIAL_LIMIT,
    GP2_LITERATURE_RESULT_LIMIT,
    buildGp2LiteratureHighlightTerms,
    buildGp2PubmedQueryTerm,
    fetchGp2LiteraturePapersPage,
    formatAbstractWithHighlightedTerms,
} from "./gp2BrowserLiteratureEvidence.js";

export default {
    name: "GP2BrowserGenePubmedHitsModal",
    props: {
        open: {
            type: Boolean,
            default: false,
        },
        gene: {
            type: String,
            default: "",
        },
        phenotype: {
            type: [String, Object],
            default: null,
        },
        /** Optional pre-known hit count from the Gene scores cell. */
        hitCount: {
            type: Number,
            default: null,
        },
    },
    data() {
        return {
            loading: false,
            loadingMore: false,
            error: null,
            loadMoreError: null,
            papers: [],
            totalCount: null,
            query: null,
            requestToken: 0,
        };
    },
    computed: {
        phenotypeName() {
            if (this.phenotype && typeof this.phenotype === "object") {
                return String(this.phenotype.name || "").trim();
            }
            return String(this.phenotype || "").trim();
        },
        geneName() {
            return String(this.gene || "").trim();
        },
        subtitle() {
            if (!this.phenotypeName || !this.geneName) {
                return "";
            }
            return `${this.phenotypeName} ∩ ${this.geneName}`;
        },
        highlightTerms() {
            return buildGp2LiteratureHighlightTerms({
                genes: this.geneName ? [this.geneName] : [],
                phenotype: this.phenotypeName,
            });
        },
        canLoadMore() {
            if (this.loading || !this.papers.length) {
                return false;
            }
            if (this.totalCount == null) {
                return false;
            }
            return this.papers.length < this.totalCount;
        },
    },
    watch: {
        open(isOpen) {
            if (isOpen) {
                this.fetchFirstPage();
            } else {
                this.resetState();
            }
        },
        gene() {
            if (this.open) {
                this.fetchFirstPage();
            }
        },
        phenotypeName() {
            if (this.open) {
                this.fetchFirstPage();
            }
        },
    },
    mounted() {
        document.addEventListener("keydown", this.onKeyDown);
        if (this.open) {
            this.fetchFirstPage();
        }
    },
    beforeDestroy() {
        document.removeEventListener("keydown", this.onKeyDown);
        this.requestToken += 1;
    },
    methods: {
        resetState() {
            this.requestToken += 1;
            this.loading = false;
            this.loadingMore = false;
            this.error = null;
            this.loadMoreError = null;
            this.papers = [];
            this.totalCount =
                Number.isFinite(Number(this.hitCount)) && Number(this.hitCount) >= 0
                    ? Number(this.hitCount)
                    : null;
            this.query = null;
        },
        paperMeta(paper) {
            return [paper?.journal, paper?.pubdate].filter(Boolean).join(" · ");
        },
        highlightedAbstract(abstract) {
            return formatAbstractWithHighlightedTerms(abstract, this.highlightTerms)
                .html;
        },
        onBackdropClick() {
            this.$emit("close");
        },
        onKeyDown(event) {
            if (!this.open) {
                return;
            }
            if (event.key === "Escape") {
                this.$emit("close");
            }
        },
        async fetchFirstPage() {
            const gene = this.geneName;
            const phenotype = this.phenotypeName;
            const token = ++this.requestToken;
            this.loading = true;
            this.loadingMore = false;
            this.error = null;
            this.loadMoreError = null;
            this.papers = [];
            this.totalCount =
                Number.isFinite(Number(this.hitCount)) && Number(this.hitCount) >= 0
                    ? Number(this.hitCount)
                    : null;
            this.query = null;

            if (!gene || !phenotype) {
                this.loading = false;
                this.error = "Need a gene and phenotype to search PubMed.";
                return;
            }

            const term = buildGp2PubmedQueryTerm({
                phenotype,
                genes: [gene],
                variants: [],
            });
            if (!term) {
                this.loading = false;
                this.error = "Could not build a PubMed query for this gene.";
                return;
            }
            this.query = term;

            const result = await fetchGp2LiteraturePapersPage(term, {
                retstart: 0,
                limit: GP2_LITERATURE_INITIAL_LIMIT,
            });
            if (token !== this.requestToken) {
                return;
            }
            this.loading = false;
            if (!result?.ok) {
                this.error =
                    result?.error?.message || "PubMed papers could not be loaded.";
                return;
            }
            this.papers = Array.isArray(result.papers) ? result.papers : [];
            if (Number.isFinite(Number(result.totalCount))) {
                this.totalCount = Number(result.totalCount);
            }
        },
        async loadMore() {
            if (!this.canLoadMore || this.loadingMore || !this.query) {
                return;
            }
            const token = this.requestToken;
            this.loadingMore = true;
            this.loadMoreError = null;
            const result = await fetchGp2LiteraturePapersPage(this.query, {
                retstart: this.papers.length,
                limit: GP2_LITERATURE_RESULT_LIMIT,
            });
            if (token !== this.requestToken) {
                return;
            }
            this.loadingMore = false;
            if (!result?.ok) {
                this.loadMoreError =
                    result?.error?.message || "Could not load more papers.";
                return;
            }
            const next = Array.isArray(result.papers) ? result.papers : [];
            if (!next.length) {
                this.totalCount = this.papers.length;
                return;
            }
            const seen = new Set(this.papers.map((paper) => String(paper.pmid)));
            const appended = next.filter((paper) => !seen.has(String(paper.pmid)));
            this.papers = [...this.papers, ...appended];
            if (Number.isFinite(Number(result.totalCount))) {
                this.totalCount = Number(result.totalCount);
            }
        },
    },
};
</script>

<style scoped>
.gp2-pubmed-hits-backdrop {
    position: fixed;
    inset: 0;
    z-index: 1400;
    display: flex;
    align-items: center;
    justify-content: center;
    padding: 24px;
    background: rgba(24, 26, 32, 0.45);
}

.gp2-pubmed-hits-modal {
    width: min(760px, 100%);
    max-height: min(86vh, 820px);
    display: flex;
    flex-direction: column;
    border-radius: 12px;
    background: #ffffff;
    box-shadow: 0 16px 48px rgba(20, 22, 30, 0.18);
    overflow: hidden;
}

.gp2-pubmed-hits-head {
    display: flex;
    align-items: flex-start;
    justify-content: space-between;
    gap: 12px;
    flex-shrink: 0;
    padding: 16px 18px 12px;
    border-bottom: 1px solid var(--cfde-border, #e6e1d6);
}

.gp2-pubmed-hits-head-text {
    min-width: 0;
    flex: 1;
}

.gp2-pubmed-hits-head h2 {
    margin: 0;
    font-size: 1.05rem;
    font-weight: 700;
    color: var(--cfde-ink, #33363d);
}

.gp2-pubmed-hits-sub {
    margin: 4px 0 0;
    font-size: 0.8rem;
    color: var(--cfde-muted, #6b6b6b);
}

.gp2-pubmed-hits-head-actions {
    display: flex;
    align-items: center;
    gap: 8px;
    flex-shrink: 0;
}

.gp2-pubmed-hits-action {
    padding: 6px 12px;
    border: 1px solid var(--cfde-border, #e6e1d6);
    border-radius: 6px;
    background: #fff;
    font-size: 13px;
    font-weight: 600;
    color: var(--cfde-blue, #2c5c97);
    cursor: pointer;
}

.gp2-pubmed-hits-action:disabled {
    opacity: 0.55;
    cursor: default;
}

.gp2-pubmed-hits-action--primary {
    border-color: var(--cfde-blue, #2c5c97);
    background: var(--cfde-blue, #2c5c97);
    color: #fff;
}

.gp2-pubmed-hits-action--primary:hover {
    filter: brightness(0.96);
}

.gp2-pubmed-hits-close {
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

.gp2-pubmed-hits-close:hover {
    background: #f3f1ec;
    color: #1b2430;
}

.gp2-pubmed-hits-body {
    flex: 1;
    overflow: auto;
    padding: 14px 18px 20px;
}

.gp2-pubmed-hits-meta {
    margin: 0 0 12px;
    font-size: 0.82rem;
    color: var(--cfde-muted, #6b6b6b);
}

.gp2-pubmed-hits-status {
    margin: 0;
    padding: 10px 14px;
    border: 1px solid rgba(44, 92, 151, 0.28);
    border-left: 4px solid var(--cfde-blue, #2c5c97);
    border-radius: 8px;
    background: #eef4fb;
    font-size: 13px;
    font-weight: 600;
    color: var(--cfde-ink, #33363d);
}

.gp2-pubmed-hits-status--error {
    border-color: rgba(238, 49, 36, 0.35);
    border-left-color: #ee3124;
    background: #fdeeee;
    color: #9f1c14;
}

.gp2-pubmed-hits-status--inline {
    margin-top: 12px;
}

.gp2-pubmed-hits-list {
    margin: 0;
    padding: 0;
    list-style: none;
    display: flex;
    flex-direction: column;
    gap: 16px;
}

.gp2-pubmed-hits-item {
    padding-bottom: 14px;
    border-bottom: 1px solid #eef1f4;
}

.gp2-pubmed-hits-item:last-child {
    border-bottom: none;
    padding-bottom: 0;
}

.gp2-pubmed-hits-title {
    display: inline-block;
    font-size: 0.92rem;
    font-weight: 700;
    line-height: 1.35;
    color: var(--cfde-blue, #2c5c97);
    text-decoration: none;
}

.gp2-pubmed-hits-title:hover {
    text-decoration: underline;
}

.gp2-pubmed-hits-item-meta {
    margin: 4px 0 8px;
    font-size: 0.78rem;
    line-height: 1.4;
    color: var(--cfde-muted, #6b6b6b);
}

.gp2-pubmed-hits-abstract {
    font-size: 0.84rem;
    line-height: 1.5;
    color: var(--cfde-ink, #33363d);
}

.gp2-pubmed-hits-abstract >>> .gp2-lit-abstract-mark {
    padding: 0 2px;
    border-radius: 3px;
    background: #ffe8a3;
    color: inherit;
}

.gp2-pubmed-hits-empty-block {
    display: flex;
    flex-direction: column;
    align-items: flex-start;
    gap: 10px;
}

.gp2-pubmed-hits-empty {
    margin: 0;
    font-size: 0.84rem;
    color: var(--cfde-muted, #6b6b6b);
}

.gp2-pubmed-hits-suggest {
    margin: 0;
    max-width: 36rem;
    font-size: 0.84rem;
    line-height: 1.45;
    color: var(--cfde-ink, #33363d);
}
</style>
