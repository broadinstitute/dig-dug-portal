/**
 * Shared video-tutorial placeholders for Getting Around and the welcome guide.
 * Replace with real URLs when clips are ready.
 */
export const GP2_VIDEO_TUTORIALS = [
    { id: "search", title: "Start a search" },
    { id: "filters", title: "Filters & sections" },
    { id: "session", title: "Save / import session" },
    { id: "actions", title: "Actions & AI" },
    { id: "zoom", title: "Zoom" },
    { id: "prioritize", title: "Prioritize genes or loci" },
];

export const GP2_WELCOME_GUIDE_SEEN_KEY = "gp2-browser-welcome-guide-seen";

export function hasSeenGp2WelcomeGuide() {
    try {
        return window.localStorage.getItem(GP2_WELCOME_GUIDE_SEEN_KEY) === "1";
    } catch (error) {
        return false;
    }
}

export function markGp2WelcomeGuideSeen() {
    try {
        window.localStorage.setItem(GP2_WELCOME_GUIDE_SEEN_KEY, "1");
    } catch (error) {
        // Ignore quota / private-mode failures; guide may reappear next visit.
    }
}
