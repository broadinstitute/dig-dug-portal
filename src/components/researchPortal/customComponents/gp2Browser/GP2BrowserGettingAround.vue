<template>
    <section
        v-if="open"
        class="gp2-getting-around"
        aria-label="Getting Around"
    >
        <div class="gp2-getting-around-header">
            <h2 class="gp2-getting-around-title">Getting Around</h2>
            <div class="gp2-getting-around-header-actions">
                <button
                    type="button"
                    class="gp2-getting-around-learn"
                    @click="$emit('open-learn')"
                >
                    Open Learn browser
                </button>
                <button
                    type="button"
                    class="gp2-getting-around-close"
                    aria-label="Close Getting Around guide"
                    title="Close"
                    @click="$emit('close')"
                >
                    ×
                </button>
            </div>
        </div>

        <div class="gp2-getting-around-body">
            <div class="gp2-getting-around-columns">
                <div class="gp2-getting-around-col gp2-getting-around-col--text">
                    <div class="gp2-getting-around-stack">
                        <div class="gp2-getting-around-item">
                            <h3 class="gp2-getting-around-label">Session</h3>
                            <ul class="gp2-getting-around-list">
                                <li>
                                    <strong>New session</strong> — clear the workspace and
                                    return to the start screen.
                                </li>
                                <li>
                                    <strong>Import session</strong> — restore a saved
                                    workspace from a session JSON file.
                                </li>
                                <li>
                                    <strong>Save updates</strong> — overwrite the linked
                                    session file after filters or other workspace changes.
                                </li>
                                <li>
                                    <strong>Export session</strong> — download a new session
                                    JSON (also links future Save updates).
                                </li>
                                <li>
                                    <strong>Export HTML report</strong> — download a readable
                                    snapshot of the current workspace.
                                </li>
                                <li>
                                    <strong>Recent searches</strong> — re-run a recent
                                    phenotype / region search from the Session menu.
                                </li>
                            </ul>
                        </div>

                        <div class="gp2-getting-around-item">
                            <h3 class="gp2-getting-around-label">Tools</h3>
                            <ul class="gp2-getting-around-list">
                                <li>
                                    Research helpers such as
                                    <strong>Prioritize genes</strong>,
                                    <strong>Prioritize loci</strong>,
                                    <strong>Associated phenotypes</strong>, and
                                    <strong>Literature evidence</strong>.
                                </li>
                                <li>
                                    When AI support is on, Tools can also start an
                                    <strong>AI summary</strong> for the active locus.
                                </li>
                            </ul>
                        </div>

                        <div class="gp2-getting-around-item">
                            <h3 class="gp2-getting-around-label">Help</h3>
                            <ul class="gp2-getting-around-list">
                                <li>
                                    <strong>Getting Around</strong> — this quick header tour.
                                </li>
                                <li>
                                    <strong>Learn browser</strong> — detailed Browser and Data
                                    documentation (scaffold for now).
                                </li>
                            </ul>
                        </div>

                        <div class="gp2-getting-around-item">
                            <h3 class="gp2-getting-around-label">Search parameters</h3>
                            <ul class="gp2-getting-around-list">
                                <li>
                                    Header bubbles show the active
                                    <strong>phenotype</strong>,
                                    <strong>ancestry</strong>, and
                                    <strong>region</strong>.
                                </li>
                                <li>
                                    Click a bubble to change that parameter without leaving
                                    the workspace. A linked session filename appears as a
                                    green bubble when a session file is in use.
                                </li>
                            </ul>
                        </div>

                        <div class="gp2-getting-around-item">
                            <h3 class="gp2-getting-around-label">
                                <span
                                    class="gp2-getting-around-icon"
                                    aria-hidden="true"
                                    title="Zoom"
                                >
                                    <b-icon icon="zoom-in" />
                                </span>
                                Zoom
                            </h3>
                            <ul class="gp2-getting-around-list">
                                <li>
                                    Expand or focus the plotted interval relative to the
                                    search region.
                                </li>
                                <li>
                                    The Associations viewing handle tracks the active window;
                                    gene jump and zoom-out return to the full search region.
                                </li>
                            </ul>
                        </div>

                        <div class="gp2-getting-around-item">
                            <h3 class="gp2-getting-around-label">
                                <span
                                    class="gp2-getting-around-icon"
                                    aria-hidden="true"
                                    title="Data table"
                                >
                                    <b-icon icon="table" />
                                </span>
                                Data table
                            </h3>
                            <ul class="gp2-getting-around-list">
                                <li>
                                    Opens the variant data table for the current workspace
                                    (associations and related rows).
                                </li>
                            </ul>
                        </div>

                        <div class="gp2-getting-around-item">
                            <h3 class="gp2-getting-around-label">
                                <span
                                    class="gp2-getting-around-icon"
                                    aria-hidden="true"
                                    title="Download manager"
                                >
                                    <b-icon icon="download" />
                                </span>
                                Download
                            </h3>
                            <ul class="gp2-getting-around-list">
                                <li>
                                    Opens Download manager to export selected section
                                    data (CSV / TSV / JSON) and visualizers (PNG / JPG /
                                    SVG) as a zip package.
                                </li>
                            </ul>
                        </div>

                        <div class="gp2-getting-around-item">
                            <h3 class="gp2-getting-around-label">Actions</h3>
                            <ul class="gp2-getting-around-list">
                                <li>
                                    Opens guided Actions for filtering and analysis on the
                                    active locus.
                                </li>
                                <li>
                                    Successful AI / Literature runs appear under
                                    <strong>Results</strong> and can be reopened from Actions.
                                </li>
                            </ul>
                        </div>

                        <div class="gp2-getting-around-item">
                            <h3 class="gp2-getting-around-label">Sections</h3>
                            <ul class="gp2-getting-around-list">
                                <li>
                                    Show or open analysis panels:
                                    <strong>Associations</strong>,
                                    <strong>QTL evidences</strong>,
                                    <strong>Genes</strong>,
                                    <strong>Gene scores</strong>,
                                    <strong>Credible sets</strong>, and enrichment / mapping
                                    tools.
                                </li>
                                <li>
                                    Use each panel for filters and plot options; the canvas
                                    shows the resulting tracks.
                                </li>
                            </ul>
                        </div>

                        <div class="gp2-getting-around-item">
                            <h3 class="gp2-getting-around-label">
                                <span
                                    class="gp2-getting-around-icon"
                                    aria-hidden="true"
                                    title="Settings"
                                >
                                    <b-icon icon="gear-fill" />
                                </span>
                                Setting
                            </h3>
                            <ul class="gp2-getting-around-list">
                                <li>
                                    Section visibility, AI support, QTL defaults, BioIndex
                                    host, and related workspace preferences.
                                </li>
                            </ul>
                        </div>
                    </div>
                </div>

                <aside class="gp2-getting-around-col gp2-getting-around-col--videos">
                    <h3 class="gp2-getting-around-label">Video tutorials</h3>
                    <p class="gp2-getting-around-text gp2-getting-around-videos-hint">
                        Short walkthroughs for the main workflows — coming soon.
                    </p>
                    <div class="gp2-getting-around-video-grid" role="list">
                        <div
                            v-for="item in videoPlaceholders"
                            :key="item.id"
                            class="gp2-getting-around-video-card"
                            role="listitem"
                        >
                            <div
                                class="gp2-getting-around-video-thumb"
                                aria-hidden="true"
                            >
                                <span class="gp2-getting-around-video-play">▶</span>
                            </div>
                            <div class="gp2-getting-around-video-meta">
                                <span class="gp2-getting-around-video-title">{{
                                    item.title
                                }}</span>
                                <span class="gp2-getting-around-video-badge"
                                    >Coming soon</span
                                >
                            </div>
                        </div>
                    </div>
                </aside>
            </div>
        </div>
    </section>
</template>

<script>
import { GP2_VIDEO_TUTORIALS } from "./gp2BrowserVideoTutorials.js";

export default {
    name: "GP2BrowserGettingAround",
    props: {
        open: {
            type: Boolean,
            default: false,
        },
    },
    data() {
        return {
            videoPlaceholders: GP2_VIDEO_TUTORIALS,
        };
    },
};
</script>

<style scoped>
.gp2-getting-around {
    display: flex;
    flex-direction: column;
    max-height: min(52vh, 560px);
    padding: 10px 18px 0;
    border-bottom: 1px solid var(--cfde-border, #e6e1d6);
    background: #faf9f7;
}

.gp2-getting-around-header {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 12px;
    flex-shrink: 0;
    padding-bottom: 8px;
}

.gp2-getting-around-title {
    margin: 0;
    font-size: 13px;
    font-weight: 700;
    letter-spacing: 0.04em;
    text-transform: uppercase;
    color: var(--cfde-muted, #6b6b6b);
}

.gp2-getting-around-header-actions {
    display: flex;
    align-items: center;
    gap: 8px;
}

.gp2-getting-around-learn {
    margin: 0;
    padding: 4px 10px;
    border: 1px solid var(--cfde-border, #e6e1d6);
    border-radius: 6px;
    background: #ffffff;
    color: var(--cfde-blue, #2c5c97);
    font-size: 12px;
    font-weight: 700;
    line-height: 1.3;
    cursor: pointer;
}

.gp2-getting-around-learn:hover {
    color: #ffffff;
    background: var(--cfde-blue, #2c5c97);
    border-color: var(--cfde-blue, #2c5c97);
}

.gp2-getting-around-close {
    flex-shrink: 0;
    width: 28px;
    height: 28px;
    margin: 0;
    padding: 0;
    border: 1px solid transparent;
    border-radius: 6px;
    background: transparent;
    color: var(--cfde-muted, #6b6b6b);
    font-size: 22px;
    line-height: 1;
    cursor: pointer;
}

.gp2-getting-around-close:hover {
    color: var(--cfde-ink, #33363d);
    border-color: var(--cfde-border, #e6e1d6);
    background: #ffffff;
}

.gp2-getting-around-body {
    flex: 1 1 auto;
    min-height: 0;
    overflow-y: auto;
    padding-bottom: 14px;
}

.gp2-getting-around-columns {
    display: grid;
    grid-template-columns: minmax(0, 1.4fr) minmax(220px, 0.75fr);
    gap: 20px 28px;
    align-items: start;
}

.gp2-getting-around-col--videos {
    position: sticky;
    top: 0;
}

.gp2-getting-around-stack {
    display: flex;
    flex-direction: column;
    gap: 14px;
}

.gp2-getting-around-label {
    display: flex;
    align-items: center;
    gap: 8px;
    margin: 0 0 4px;
    font-size: 13px;
    font-weight: 700;
    color: var(--cfde-blue, #2c5c97);
}

.gp2-getting-around-icon {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    width: 22px;
    height: 22px;
    border: 1px solid var(--cfde-border, #e6e1d6);
    border-radius: 6px;
    background: #ffffff;
    color: var(--cfde-blue, #2c5c97);
    font-size: 12px;
    line-height: 1;
}

.gp2-getting-around-list {
    margin: 0;
    padding-left: 1.1rem;
    font-size: 13px;
    line-height: 1.45;
    color: #4a4a4a;
}

.gp2-getting-around-list li + li {
    margin-top: 4px;
}

.gp2-getting-around-text {
    margin: 0;
    font-size: 13px;
    line-height: 1.45;
    color: #4a4a4a;
}

.gp2-getting-around-list strong,
.gp2-getting-around-text strong {
    font-weight: 600;
    color: #2f2f2f;
}

.gp2-getting-around-videos-hint {
    margin-bottom: 10px;
}

.gp2-getting-around-video-grid {
    display: grid;
    grid-template-columns: 1fr;
    gap: 10px;
}

.gp2-getting-around-video-card {
    display: flex;
    flex-direction: column;
    gap: 6px;
    min-width: 0;
    padding: 0;
    border: 1px solid var(--cfde-border, #e6e1d6);
    border-radius: 8px;
    background: #ffffff;
    overflow: hidden;
}

.gp2-getting-around-video-thumb {
    display: flex;
    align-items: center;
    justify-content: center;
    height: 64px;
    background: linear-gradient(135deg, #e8eef5 0%, #f3f1ec 100%);
    color: var(--cfde-blue, #2c5c97);
}

.gp2-getting-around-video-play {
    display: flex;
    align-items: center;
    justify-content: center;
    width: 28px;
    height: 28px;
    border-radius: 50%;
    background: rgba(44, 92, 151, 0.12);
    font-size: 11px;
    line-height: 1;
    padding-left: 2px;
}

.gp2-getting-around-video-meta {
    display: flex;
    flex-direction: column;
    gap: 2px;
    padding: 0 8px 8px;
}

.gp2-getting-around-video-title {
    font-size: 12px;
    font-weight: 700;
    color: var(--cfde-ink, #33363d);
    line-height: 1.3;
}

.gp2-getting-around-video-badge {
    font-size: 11px;
    font-weight: 600;
    color: var(--cfde-muted, #6b6b6b);
}

@media (max-width: 900px) {
    .gp2-getting-around-columns {
        grid-template-columns: 1fr;
        gap: 16px;
    }

    .gp2-getting-around-col--videos {
        position: static;
        padding-top: 12px;
        border-top: 1px solid var(--cfde-border, #e6e1d6);
    }

    .gp2-getting-around-video-grid {
        grid-template-columns: repeat(2, minmax(0, 1fr));
    }
}
</style>
