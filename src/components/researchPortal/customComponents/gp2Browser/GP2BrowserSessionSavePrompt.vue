<template>
    <div
        v-if="open"
        class="gp2-session-save-prompt"
        :style="promptStyle"
        role="status"
        aria-live="polite"
    >
        <p class="gp2-session-save-prompt-text">{{ message }}</p>
        <div class="gp2-session-save-prompt-actions">
            <button
                v-if="showSaveUpdates"
                type="button"
                class="gp2-session-save-prompt-btn gp2-session-save-prompt-btn--primary"
                :disabled="busy"
                @click="$emit('save-updates')"
            >
                Save updates
            </button>
            <button
                v-if="showExport"
                type="button"
                class="gp2-session-save-prompt-btn"
                :class="
                    showSaveUpdates
                        ? 'gp2-session-save-prompt-btn--secondary'
                        : 'gp2-session-save-prompt-btn--primary'
                "
                :disabled="busy"
                @click="$emit('export-session')"
            >
                {{ exportLabel }}
            </button>
            <button
                v-if="showContinueWithoutSaving"
                type="button"
                class="gp2-session-save-prompt-btn gp2-session-save-prompt-btn--secondary"
                :disabled="busy"
                @click="$emit('continue-without-saving')"
            >
                Continue without saving
            </button>
            <button
                type="button"
                class="gp2-session-save-prompt-dismiss"
                :disabled="busy"
                aria-label="Dismiss"
                @click="$emit('dismiss')"
            >
                &times;
            </button>
        </div>
    </div>
</template>

<script>
export default {
    name: "GP2BrowserSessionSavePrompt",
    props: {
        open: {
            type: Boolean,
            default: false,
        },
        /**
         * `unsaved` — never linked to a session file
         * `minor` — linked file; routine updates
         * `search` — linked file; phenotype/region change
         */
        kind: {
            type: String,
            default: "unsaved",
        },
        fileName: {
            type: String,
            default: "",
        },
        /**
         * When set, prompt is a leave-guard before replacing the workspace.
         * `newSession` | `importSession`
         */
        leaveAction: {
            type: String,
            default: "",
        },
        topPx: {
            type: Number,
            default: 53,
        },
        busy: {
            type: Boolean,
            default: false,
        },
    },
    computed: {
        promptStyle() {
            const top = Math.max(0, Math.round(Number(this.topPx) || 0));
            return { top: `${top + 10}px` };
        },
        isLeavePrompt() {
            return (
                this.leaveAction === "newSession" ||
                this.leaveAction === "importSession"
            );
        },
        showSaveUpdates() {
            return this.kind === "minor" || this.kind === "search";
        },
        showExport() {
            if (this.isLeavePrompt) {
                return true;
            }
            return this.kind === "unsaved" || this.kind === "search";
        },
        showContinueWithoutSaving() {
            return this.isLeavePrompt;
        },
        exportLabel() {
            if (this.kind === "search" && !this.isLeavePrompt) {
                return "Export as new session";
            }
            return "Export session";
        },
        message() {
            if (this.leaveAction === "newSession") {
                if (this.showSaveUpdates && this.fileName) {
                    return `Starting a new session clears the workspace. Save updates to “${this.fileName}” first?`;
                }
                return "Starting a new session clears the workspace. Export a session first to keep your work?";
            }
            if (this.leaveAction === "importSession") {
                if (this.showSaveUpdates && this.fileName) {
                    return `Importing a session replaces the workspace. Save updates to “${this.fileName}” first?`;
                }
                return "Importing a session replaces the workspace. Export a session first to keep your work?";
            }
            if (this.kind === "search") {
                return this.fileName
                    ? `Search parameters changed. Save updates to “${this.fileName}”, or export as a new session.`
                    : "Search parameters changed. Save updates, or export as a new session.";
            }
            if (this.kind === "minor") {
                return this.fileName
                    ? `Workspace updated. Save updates to “${this.fileName}” to keep your work.`
                    : "Workspace updated. Save updates to keep your work.";
            }
            return "Export a session to preserve what you’ve searched and worked on.";
        },
    },
};
</script>

<style scoped>
.gp2-session-save-prompt {
    position: fixed;
    left: 12px;
    z-index: 1100;
    display: flex;
    flex-wrap: wrap;
    align-items: flex-start;
    gap: 10px 12px;
    max-width: min(480px, calc(100vw - 24px));
    padding: 10px 12px;
    border: 1px solid var(--cfde-border, #e6e1d6);
    border-radius: 10px;
    background: #ffffff;
    box-shadow: 0 8px 24px rgba(20, 22, 30, 0.16);
}

.gp2-session-save-prompt-text {
    flex: 1 1 220px;
    margin: 0;
    font-size: 13px;
    font-weight: 600;
    line-height: 1.4;
    color: var(--cfde-ink, #33363d);
}

.gp2-session-save-prompt-actions {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 8px;
}

.gp2-session-save-prompt-btn {
    margin: 0;
    padding: 5px 10px;
    border: 1px solid var(--cfde-border, #e6e1d6);
    border-radius: 6px;
    background: #ffffff;
    color: var(--cfde-blue, #2c5c97);
    font-size: 12px;
    font-weight: 700;
    line-height: 1.3;
    cursor: pointer;
}

.gp2-session-save-prompt-btn--primary {
    color: #ffffff;
    background: var(--cfde-blue, #2c5c97);
    border-color: var(--cfde-blue, #2c5c97);
}

.gp2-session-save-prompt-btn--secondary:hover:not(:disabled) {
    color: #ffffff;
    background: var(--cfde-blue, #2c5c97);
    border-color: var(--cfde-blue, #2c5c97);
}

.gp2-session-save-prompt-btn:disabled {
    opacity: 0.55;
    cursor: default;
}

.gp2-session-save-prompt-dismiss {
    margin: 0;
    padding: 0 4px;
    border: none;
    background: transparent;
    color: var(--cfde-muted, #6b6b6b);
    font-size: 20px;
    line-height: 1;
    cursor: pointer;
}

.gp2-session-save-prompt-dismiss:hover:not(:disabled) {
    color: var(--cfde-ink, #33363d);
}
</style>
