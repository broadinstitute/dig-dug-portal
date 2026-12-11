<template>
    <div ref="root" class="vks-sections-menu">
        <button
            type="button"
            class="vks-control-btn vks-control-btn--sections"
            :class="{ 'is-active': panelOpen || Boolean(openDrawerId) }"
            title="Sections"
            aria-label="Sections"
            :aria-expanded="panelOpen ? 'true' : 'false'"
            :aria-controls="panelId"
            @click="togglePanel"
        >
            <span class="vks-control-ai-label" aria-hidden="true">Sections</span>
        </button>
        <div
            v-if="panelOpen"
            :id="panelId"
            class="vks-sections-menu-panel"
            role="menu"
            aria-label="Active sections"
        >
            <p v-if="!sections.length" class="vks-sections-menu-empty">
                No sections are visible. Enable sections in Settings.
            </p>
            <ul v-else class="vks-sections-menu-list">
                <li v-for="section in sections" :key="section.id">
                    <button
                        type="button"
                        class="vks-sections-menu-item"
                        :class="{ 'is-active': section.id === openDrawerId }"
                        role="menuitem"
                        :aria-current="section.id === openDrawerId ? 'true' : undefined"
                        @click="onSelectSection(section.id)"
                    >
                        {{ section.label }}
                    </button>
                </li>
            </ul>
        </div>
    </div>
</template>

<script>
let sectionsMenuCounter = 0;

export default {
    name: "VariantSifterSectionsMenu",
    props: {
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
        sectionsMenuCounter += 1;
        return {
            panelId: `vks-sections-menu-panel-${sectionsMenuCounter}`,
            panelOpen: false,
        };
    },
    mounted() {
        document.addEventListener("mousedown", this.onDocumentMouseDown, true);
        document.addEventListener("keydown", this.onDocumentKeyDown, true);
    },
    beforeDestroy() {
        document.removeEventListener("mousedown", this.onDocumentMouseDown, true);
        document.removeEventListener("keydown", this.onDocumentKeyDown, true);
    },
    methods: {
        togglePanel() {
            this.panelOpen = !this.panelOpen;
        },
        closePanel() {
            this.panelOpen = false;
        },
        onSelectSection(sectionId) {
            if (!sectionId) {
                return;
            }
            this.$emit("open-section", sectionId);
            this.closePanel();
        },
        onDocumentMouseDown(event) {
            if (!this.panelOpen) {
                return;
            }
            const root = this.$refs.root;
            if (root && event.target && root.contains(event.target)) {
                return;
            }
            this.closePanel();
        },
        onDocumentKeyDown(event) {
            if (event.key === "Escape" && this.panelOpen) {
                this.closePanel();
            }
        },
    },
};
</script>

<style scoped>
.vks-sections-menu {
    position: relative;
    display: inline-flex;
    align-items: center;
}

/* Mirror ViewportControls `.vks-control-btn` — scoped parent styles do not
   apply to this child component root. */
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
    appearance: none;
    -webkit-appearance: none;
}

.vks-control-btn--sections {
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

.vks-control-btn:hover,
.vks-control-btn.is-active {
    color: #ffffff;
    background: var(--cfde-blue, #2c5c97);
    border-color: var(--cfde-blue, #2c5c97);
}

.vks-control-btn:focus-visible {
    outline: 2px solid var(--cfde-orange, #e07b39);
    outline-offset: 2px;
}

.vks-sections-menu-panel {
    position: absolute;
    top: calc(100% + 6px);
    right: 0;
    z-index: 40;
    min-width: 180px;
    max-width: min(280px, 70vw);
    padding: 6px;
    border: 1px solid var(--cfde-border, #e6e1d6);
    border-radius: 8px;
    background: #ffffff;
    box-shadow: 0 8px 24px rgba(20, 22, 30, 0.16);
}

.vks-sections-menu-empty {
    margin: 0;
    padding: 8px 10px;
    font-size: 12px;
    line-height: 1.4;
    color: var(--cfde-muted, #6b6b6b);
}

.vks-sections-menu-list {
    list-style: none;
    margin: 0;
    padding: 0;
}

.vks-sections-menu-item {
    display: block;
    width: 100%;
    margin: 0;
    padding: 8px 10px;
    border: none;
    border-radius: 6px;
    background: transparent;
    color: var(--cfde-ink, #33363d);
    font-size: 13px;
    font-weight: 600;
    line-height: 1.3;
    text-align: left;
    cursor: pointer;
}

.vks-sections-menu-item:hover {
    background: rgba(44, 92, 151, 0.08);
    color: var(--cfde-blue, #2c5c97);
}

.vks-sections-menu-item.is-active {
    background: rgba(44, 92, 151, 0.12);
    color: var(--cfde-blue, #2c5c97);
}

.vks-sections-menu-item:focus-visible {
    outline: 2px solid var(--cfde-orange, #e07b39);
    outline-offset: -2px;
}
</style>
