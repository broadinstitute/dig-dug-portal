/**
 * Stored reopenable Action Results (AI summary / Literature evidence successes).
 * Failed and cancelled runs are never recorded.
 */
import {
    GP2_AI_SUMMARY_ACTION_ID,
    GP2_LITERATURE_EVIDENCE_ACTION_ID,
} from "./gp2BrowserAssistantActionCatalog.js";

export const GP2_ACTION_RESULT_KIND_AI_SUMMARY = "ai-summary";
export const GP2_ACTION_RESULT_KIND_LITERATURE_EVIDENCE = "literature-evidence";

const PREVIEW_MAX_LEN = 160;

export function truncateGp2ActionResultPreview(text, maxLen = PREVIEW_MAX_LEN) {
    const normalized = String(text || "")
        .replace(/\s+/g, " ")
        .trim();
    if (!normalized) {
        return "";
    }
    if (normalized.length <= maxLen) {
        return normalized;
    }
    return `${normalized.slice(0, Math.max(1, maxLen - 1)).trimEnd()}…`;
}

export function createGp2ActionResult({
    actionId,
    kind,
    label,
    preview = null,
    timestamp = Date.now(),
    threadEntryId = null,
    matchText = null,
} = {}) {
    const resolvedKind =
        kind === GP2_ACTION_RESULT_KIND_LITERATURE_EVIDENCE
            ? GP2_ACTION_RESULT_KIND_LITERATURE_EVIDENCE
            : GP2_ACTION_RESULT_KIND_AI_SUMMARY;
    const resolvedActionId =
        actionId ||
        (resolvedKind === GP2_ACTION_RESULT_KIND_LITERATURE_EVIDENCE
            ? GP2_LITERATURE_EVIDENCE_ACTION_ID
            : GP2_AI_SUMMARY_ACTION_ID);
    const resolvedLabel =
        String(label || "").trim() ||
        (resolvedKind === GP2_ACTION_RESULT_KIND_LITERATURE_EVIDENCE
            ? "Generate literature evidence"
            : "Generate AI summary");
    const ts = Number(timestamp);
    const resolvedTs = Number.isFinite(ts) && ts > 0 ? ts : Date.now();
    const resolvedMatch = String(matchText || preview || "").trim() || null;
    return {
        id: `result-${resolvedKind}-${resolvedTs}-${Math.random()
            .toString(36)
            .slice(2, 8)}`,
        actionId: resolvedActionId,
        kind: resolvedKind,
        label: resolvedLabel,
        preview: preview ? truncateGp2ActionResultPreview(preview) : null,
        timestamp: resolvedTs,
        /** Request-tab thread entry id to scroll to (AI summary, etc.). */
        threadEntryId: threadEntryId ? String(threadEntryId) : null,
        /** Full text used to locate the Request-tab message when id is missing. */
        matchText: resolvedMatch,
    };
}

export function createGp2AiSummaryActionResult(
    summaryMessage,
    { timestamp = Date.now(), threadEntryId = null } = {}
) {
    return createGp2ActionResult({
        actionId: GP2_AI_SUMMARY_ACTION_ID,
        kind: GP2_ACTION_RESULT_KIND_AI_SUMMARY,
        label: "Generate AI summary",
        preview: summaryMessage,
        timestamp,
        threadEntryId,
        matchText: summaryMessage,
    });
}

export function createGp2LiteratureEvidenceActionResult({
    paperCount = null,
    pubmedHitTotal = null,
    timestamp = Date.now(),
} = {}) {
    const papers = Number(paperCount);
    const hits = Number(pubmedHitTotal);
    let preview = "Literature evidence ready";
    if (Number.isFinite(papers) && papers >= 0) {
        preview = `Found ${papers.toLocaleString()} PubMed paper${papers === 1 ? "" : "s"}`;
        if (Number.isFinite(hits) && hits >= 0) {
            preview += ` (${hits.toLocaleString()} hit${hits === 1 ? "" : "s"} total)`;
        }
    }
    return createGp2ActionResult({
        actionId: GP2_LITERATURE_EVIDENCE_ACTION_ID,
        kind: GP2_ACTION_RESULT_KIND_LITERATURE_EVIDENCE,
        label: "Generate literature evidence",
        preview,
        timestamp,
    });
}

export function normalizeGp2ActionResults(entries) {
    if (!Array.isArray(entries)) {
        return [];
    }
    return entries
        .map((entry) => {
            if (!entry || typeof entry !== "object") {
                return null;
            }
            const kind =
                entry.kind === GP2_ACTION_RESULT_KIND_LITERATURE_EVIDENCE
                    ? GP2_ACTION_RESULT_KIND_LITERATURE_EVIDENCE
                    : entry.kind === GP2_ACTION_RESULT_KIND_AI_SUMMARY
                      ? GP2_ACTION_RESULT_KIND_AI_SUMMARY
                      : null;
            if (!kind) {
                return null;
            }
            const timestamp = Number(entry.timestamp);
            return createGp2ActionResult({
                actionId: entry.actionId,
                kind,
                label: entry.label,
                preview: entry.preview,
                timestamp: Number.isFinite(timestamp) ? timestamp : Date.now(),
                threadEntryId: entry.threadEntryId,
                matchText: entry.matchText || entry.preview,
            });
        })
        .filter(Boolean);
}

/** Find the Request-tab thread entry that corresponds to a stored Action Result. */
export function findThreadEntryForGp2ActionResult(threadEntries, actionResult) {
    const entries = Array.isArray(threadEntries) ? threadEntries : [];
    if (!actionResult || !entries.length) {
        return null;
    }
    const byId = actionResult.threadEntryId
        ? entries.find((entry) => entry?.id === actionResult.threadEntryId)
        : null;
    if (byId) {
        return byId;
    }
    const matchText = String(actionResult.matchText || "").trim();
    if (matchText) {
        const exact = entries.find((entry) => String(entry?.text || "").trim() === matchText);
        if (exact) {
            return exact;
        }
    }
    const preview = String(actionResult.preview || "")
        .replace(/…$/u, "")
        .trim();
    if (preview) {
        return (
            [...entries]
                .reverse()
                .find((entry) => String(entry?.text || "").startsWith(preview)) || null
        );
    }
    return null;
}

/**
 * Rebuild Results list from restored AI summary / LE artifacts when an older
 * session export has no `actionResults` field.
 */
export function rebuildGp2ActionResultsFromArtifacts({
    aiSummaryMessage = null,
    literatureEvidenceState = null,
} = {}) {
    const results = [];
    if (typeof aiSummaryMessage === "string" && aiSummaryMessage.trim()) {
        results.push(createGp2AiSummaryActionResult(aiSummaryMessage));
    }
    if (literatureEvidenceState?.loaded) {
        results.push(
            createGp2LiteratureEvidenceActionResult({
                paperCount: Array.isArray(literatureEvidenceState.papers)
                    ? literatureEvidenceState.papers.length
                    : null,
                pubmedHitTotal: literatureEvidenceState.pubmedHits?.total,
            })
        );
    }
    return results;
}

export function formatGp2ActionResultTimestamp(timestamp) {
    const ts = Number(timestamp);
    if (!Number.isFinite(ts) || ts <= 0) {
        return "";
    }
    try {
        return new Intl.DateTimeFormat(undefined, {
            dateStyle: "medium",
            timeStyle: "short",
        }).format(new Date(ts));
    } catch (_error) {
        return new Date(ts).toLocaleString();
    }
}
