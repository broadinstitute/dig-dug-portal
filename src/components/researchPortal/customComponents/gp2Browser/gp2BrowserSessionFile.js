/**
 * GP2 Browser session file helpers (File System Access API when available).
 * Shared Variant Sifter session I/O stays untouched — see gp2Browser/AGENTS.md.
 */
import { readSessionFile } from "../kpVariantSifter/variantSifterSession.js";

export function canUseSessionFilePicker() {
    return (
        typeof window !== "undefined" &&
        typeof window.showOpenFilePicker === "function" &&
        typeof window.showSaveFilePicker === "function"
    );
}

export function basenameSessionFileName(name) {
    const raw = String(name || "").trim();
    if (!raw) {
        return "";
    }
    const parts = raw.split(/[/\\]/);
    return parts[parts.length - 1] || raw;
}

/**
 * Open a session JSON via FSA (readwrite when possible) so later Save updates
 * can overwrite the same file. Falls back to null when unsupported/cancelled.
 */
export async function openGp2SessionFileViaPicker() {
    if (!canUseSessionFilePicker()) {
        return null;
    }
    try {
        const [handle] = await window.showOpenFilePicker({
            multiple: false,
            excludeAcceptAllOption: false,
            types: [
                {
                    description: "GP2 Browser session",
                    accept: { "application/json": [".json"] },
                },
            ],
        });
        if (!handle) {
            return null;
        }
        // Prefer readwrite so Save updates can overwrite without another dialog.
        if (handle.queryPermission && handle.requestPermission) {
            let permission = await handle.queryPermission({ mode: "readwrite" });
            if (permission !== "granted") {
                permission = await handle.requestPermission({ mode: "readwrite" });
            }
            if (permission !== "granted") {
                // Still allow import read-only; Save updates will re-prompt.
                const file = await handle.getFile();
                const payload = await readSessionFile(file);
                return {
                    payload,
                    fileName: basenameSessionFileName(handle.name || file.name),
                    fileHandle: null,
                    readOnlyHandle: handle,
                };
            }
        }
        const file = await handle.getFile();
        const payload = await readSessionFile(file);
        return {
            payload,
            fileName: basenameSessionFileName(handle.name || file.name),
            fileHandle: handle,
            readOnlyHandle: null,
        };
    } catch (error) {
        if (error?.name === "AbortError") {
            return { cancelled: true };
        }
        throw error;
    }
}

export async function writeGp2SessionToFileHandle(fileHandle, payload) {
    if (!fileHandle || typeof fileHandle.createWritable !== "function") {
        throw new Error("No writable session file handle.");
    }
    const json = JSON.stringify(payload, null, 2);
    const blob = new Blob([json], { type: "application/json" });
    const writable = await fileHandle.createWritable();
    await writable.write(blob);
    await writable.close();
    return {
        ok: true,
        filename: basenameSessionFileName(fileHandle.name),
        usedFileHandle: true,
    };
}

/**
 * Save updates: overwrite handle when possible, else save-picker with the
 * imported name, else download. Skips the Export Session modal.
 */
export async function saveGp2SessionUpdates({
    payload,
    fileHandle = null,
    fileName = "",
    saveJsonBundle,
} = {}) {
    if (fileHandle) {
        try {
            if (fileHandle.queryPermission && fileHandle.requestPermission) {
                let permission = await fileHandle.queryPermission({
                    mode: "readwrite",
                });
                if (permission !== "granted") {
                    permission = await fileHandle.requestPermission({
                        mode: "readwrite",
                    });
                }
                if (permission === "granted") {
                    return writeGp2SessionToFileHandle(fileHandle, payload);
                }
            } else {
                return writeGp2SessionToFileHandle(fileHandle, payload);
            }
        } catch (error) {
            if (error?.name === "AbortError") {
                return { ok: false, reason: "cancelled" };
            }
            // Fall through to picker/download.
        }
    }

    const suggested =
        basenameSessionFileName(fileName) || "gp2-browser-session.json";
    return saveJsonBundle(suggested, payload);
}
