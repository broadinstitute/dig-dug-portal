<template>
    <div
        v-if="open"
        class="gp2-learn-backdrop"
        role="presentation"
        @click="onBackdropClick"
    >
        <div
            class="gp2-learn-modal"
            role="dialog"
            aria-modal="true"
            aria-labelledby="gp2-learn-title"
            @click.stop
        >
            <header class="gp2-learn-head">
                <h2 id="gp2-learn-title">Learn browser</h2>
                <button
                    type="button"
                    class="gp2-learn-close"
                    aria-label="Close Learn browser"
                    @click="$emit('close')"
                >
                    &times;
                </button>
            </header>

            <div class="vks-ui-tabs" role="tablist" aria-label="Learn browser panels">
                <button
                    v-for="tab in tabs"
                    :id="`gp2-learn-tab-${tab.id}`"
                    :key="tab.id"
                    type="button"
                    role="tab"
                    class="vks-ui-tab"
                    :class="{ 'is-active': activeTab === tab.id }"
                    :aria-selected="activeTab === tab.id ? 'true' : 'false'"
                    :aria-controls="`gp2-learn-panel-${tab.id}`"
                    @click="activeTab = tab.id"
                >
                    {{ tab.label }}
                </button>
            </div>

            <div class="gp2-learn-body">
                <div
                    v-show="activeTab === 'browser'"
                    id="gp2-learn-panel-browser"
                    class="gp2-learn-panel"
                    role="tabpanel"
                    aria-labelledby="gp2-learn-tab-browser"
                >
                    <p class="gp2-learn-intro">
                        UI and workflow documentation for GP2 Browser. Topics below are
                        scaffolds — full copy will arrive as features stabilize.
                    </p>
                    <article
                        v-for="doc in browserDocs"
                        :key="doc.id"
                        class="gp2-learn-doc"
                    >
                        <h3 class="gp2-learn-doc-title">{{ doc.title }}</h3>
                        <p class="gp2-learn-doc-blurb">{{ doc.blurb }}</p>
                    </article>
                </div>

                <div
                    v-show="activeTab === 'data'"
                    id="gp2-learn-panel-data"
                    class="gp2-learn-panel"
                    role="tabpanel"
                    aria-labelledby="gp2-learn-tab-data"
                >
                    <p class="gp2-learn-intro">
                        Documentation for datasets and indices available in the browser.
                        Early scaffold only — more sources will be added as coverage
                        grows.
                    </p>
                    <article
                        v-for="doc in dataDocs"
                        :key="doc.id"
                        class="gp2-learn-doc"
                    >
                        <h3 class="gp2-learn-doc-title">{{ doc.title }}</h3>
                        <p class="gp2-learn-doc-blurb">{{ doc.blurb }}</p>
                    </article>
                </div>
            </div>
        </div>
    </div>
</template>

<script>
import {
    GP2_LEARN_BROWSER_DOCS,
    GP2_LEARN_DATA_DOCS,
} from "./gp2BrowserLearnDocs.js";

export default {
    name: "GP2BrowserLearnPanel",
    props: {
        open: {
            type: Boolean,
            default: false,
        },
    },
    data() {
        return {
            activeTab: "browser",
            tabs: [
                { id: "browser", label: "Browser" },
                { id: "data", label: "Data" },
            ],
            browserDocs: GP2_LEARN_BROWSER_DOCS,
            dataDocs: GP2_LEARN_DATA_DOCS,
        };
    },
    watch: {
        open(isOpen) {
            if (isOpen) {
                this.activeTab = "browser";
            }
        },
    },
    methods: {
        onBackdropClick() {
            this.$emit("close");
        },
    },
};
</script>

<style scoped>
.gp2-learn-backdrop {
    position: fixed;
    inset: 0;
    z-index: 1300;
    display: flex;
    align-items: center;
    justify-content: center;
    padding: 24px;
    background: rgba(24, 26, 32, 0.45);
}

.gp2-learn-modal {
    width: min(720px, 100%);
    max-height: min(84vh, 760px);
    display: flex;
    flex-direction: column;
    border-radius: 12px;
    background: #ffffff;
    box-shadow: 0 16px 48px rgba(20, 22, 30, 0.18);
    overflow: hidden;
}

.gp2-learn-head {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 12px;
    padding: 18px 22px 0;
}

.gp2-learn-head h2 {
    margin: 0;
    font-size: 1.15rem;
    font-weight: 700;
    color: var(--cfde-ink, #33363d);
}

.gp2-learn-close {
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

.gp2-learn-close:hover {
    background: #f3f1ec;
    color: #1b2430;
}

.gp2-learn-modal > .vks-ui-tabs {
    margin: 12px 22px 0;
}

.gp2-learn-body {
    flex: 1;
    overflow: auto;
    padding: 16px 22px 22px;
}

.gp2-learn-intro {
    margin: 0 0 14px;
    font-size: 13px;
    line-height: 1.45;
    color: var(--cfde-muted, #6b6b6b);
}

.gp2-learn-doc {
    padding: 12px 0;
    border-top: 1px solid var(--cfde-border, #e6e1d6);
}

.gp2-learn-doc:first-of-type {
    border-top: none;
    padding-top: 0;
}

.gp2-learn-doc-title {
    margin: 0 0 4px;
    font-size: 14px;
    font-weight: 700;
    color: var(--cfde-blue, #2c5c97);
}

.gp2-learn-doc-blurb {
    margin: 0;
    font-size: 13px;
    line-height: 1.45;
    color: #4a4a4a;
}
</style>
