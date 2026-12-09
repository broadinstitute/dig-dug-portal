/**
 * GP2 Browser Download Manager — section allowlist, row serialization,
 * visualizer capture, and zip packaging.
 */
import JSZip from "jszip";
import html2canvas from "html2canvas";
import { GP2_BROWSER_SECTIONS } from "./gp2BrowserSections.js";

/** Sections supported in this release (exclude credible-sets / global-enrichment). */
export const GP2_DOWNLOAD_SECTION_IDS = [
    "gene-scores",
    "associations",
    "qtl-evidences",
    "gwas-vs-qtl",
    "variant-to-gene-links",
    "snp2gene-links",
    "genes",
];

export const GP2_DOWNLOAD_DATA_FORMATS = ["csv", "tsv", "json"];
export const GP2_DOWNLOAD_VIZ_FORMATS = ["svg", "jpg", "png"];
export const GP2_DOWNLOAD_INCLUDE_OPTIONS = [
    { id: "genes", label: "Genes track" },
    { id: "legend", label: "Legends" },
];
export const GP2_DOWNLOAD_FIGURE_FONT_SIZES = [
    { id: "small", label: "Small", multiplier: 0.75 },
    { id: "medium", label: "Medium", multiplier: 1 },
    { id: "large", label: "Large", multiplier: 1.35 },
];
export const GP2_DOWNLOAD_FIGURE_ALIGNS = [
    { id: "left", label: "Left" },
    { id: "center", label: "Center" },
    { id: "right", label: "Right" },
];

const DOWNLOAD_SECTION_SET = new Set(GP2_DOWNLOAD_SECTION_IDS);

export function listGp2DownloadSections(visibleSectionIds = [], sections = GP2_BROWSER_SECTIONS) {
    const visible = new Set(
        Array.isArray(visibleSectionIds) ? visibleSectionIds : []
    );
    return (sections || []).filter(
        (section) =>
            DOWNLOAD_SECTION_SET.has(section.id) && visible.has(section.id)
    );
}

function escapeCell(value, delimiter) {
    if (value == null) {
        return "";
    }
    const text = String(value);
    if (
        text.includes(delimiter) ||
        text.includes('"') ||
        text.includes("\n") ||
        text.includes("\r")
    ) {
        return `"${text.replace(/"/g, '""')}"`;
    }
    return text;
}

function flattenRow(row, prefix = "") {
    const out = {};
    if (!row || typeof row !== "object" || Array.isArray(row)) {
        out[prefix || "value"] = row;
        return out;
    }
    Object.keys(row).forEach((key) => {
        const nextKey = prefix ? `${prefix}.${key}` : key;
        const value = row[key];
        if (value == null || typeof value !== "object" || Array.isArray(value)) {
            out[nextKey] = Array.isArray(value) ? JSON.stringify(value) : value;
            return;
        }
        Object.assign(out, flattenRow(value, nextKey));
    });
    return out;
}

export function rowsToDelimited(rows, delimiter = ",") {
    const list = Array.isArray(rows) ? rows : [];
    if (!list.length) {
        return "";
    }
    const flat = list.map((row) => flattenRow(row));
    const headers = [];
    const seen = new Set();
    flat.forEach((row) => {
        Object.keys(row).forEach((key) => {
            if (!seen.has(key)) {
                seen.add(key);
                headers.push(key);
            }
        });
    });
    const lines = [
        headers.map((h) => escapeCell(h, delimiter)).join(delimiter),
        ...flat.map((row) =>
            headers.map((h) => escapeCell(row[h], delimiter)).join(delimiter)
        ),
    ];
    return `${lines.join("\n")}\n`;
}

function collectV2gLinkRows(v2gState) {
    const tissueData = v2gState?.tissueData || {};
    const selected = new Set(v2gState?.selectedTissues || Object.keys(tissueData));
    const rows = [];
    Object.keys(tissueData).forEach((tissue) => {
        if (selected.size && !selected.has(tissue)) {
            return;
        }
        const entry = tissueData[tissue];
        const links = Array.isArray(entry)
            ? entry
            : Array.isArray(entry?.links)
              ? entry.links
              : Array.isArray(entry?.rows)
                ? entry.rows
                : [];
        links.forEach((link) => {
            rows.push({ tissue, ...flattenRow(link) });
        });
    });
    return rows;
}

function buildGwasVsQtlRows(associationsState, qtlState) {
    const assoc = Array.isArray(associationsState?.rows)
        ? associationsState.rows
        : [];
    const qtl = Array.isArray(qtlState?.downsampledRows)
        ? qtlState.downsampledRows
        : Array.isArray(qtlState?.rawRows)
          ? qtlState.rawRows
          : [];
    const qtlByVariant = new Map();
    qtl.forEach((row) => {
        const id = String(row?.varId || row?.variant || "").trim();
        if (!id) {
            return;
        }
        if (!qtlByVariant.has(id)) {
            qtlByVariant.set(id, []);
        }
        qtlByVariant.get(id).push(row);
    });
    const out = [];
    assoc.forEach((row) => {
        const id = String(row?.varId || row?.variant || "").trim();
        const matches = id ? qtlByVariant.get(id) || [] : [];
        if (!matches.length) {
            out.push({
                varId: id,
                gwas_pValue: row?.pValue,
                gwas_beta: row?.beta,
                qtl_pValue: null,
                qtl_beta: null,
                qtl_gene: null,
                qtl_type: null,
                qtl_tissue: null,
            });
            return;
        }
        matches.forEach((q) => {
            out.push({
                varId: id,
                gwas_pValue: row?.pValue,
                gwas_beta: row?.beta,
                qtl_pValue: q?.pValue,
                qtl_beta: q?.beta,
                qtl_gene: q?.gene || q?.geneSymbol || null,
                qtl_type: q?.type || q?.qtlType || null,
                qtl_tissue: q?.tissue || null,
            });
        });
    });
    return out;
}

/**
 * Resolve tabular rows for a downloadable section from live GP2 state.
 */
export function resolveGp2DownloadSectionRows(sectionId, snapshot = {}) {
    switch (sectionId) {
        case "associations":
            return Array.isArray(snapshot.associationRows)
                ? snapshot.associationRows
                : Array.isArray(snapshot.associationsState?.rows)
                  ? snapshot.associationsState.rows
                  : [];
        case "qtl-evidences":
            return Array.isArray(snapshot.qtlState?.downsampledRows)
                ? snapshot.qtlState.downsampledRows
                : Array.isArray(snapshot.qtlState?.rawRows)
                  ? snapshot.qtlState.rawRows
                  : [];
        case "genes":
            return Array.isArray(snapshot.genesState?.data)
                ? snapshot.genesState.data
                : [];
        case "gene-scores":
            return Array.isArray(snapshot.geneScoresState?.rows)
                ? snapshot.geneScoresState.rows
                : [];
        case "variant-to-gene-links":
            return collectV2gLinkRows(snapshot.v2gState);
        case "snp2gene-links":
            return collectV2gLinkRows(snapshot.s2gState);
        case "gwas-vs-qtl":
            return buildGwasVsQtlRows(
                snapshot.associationsState,
                snapshot.qtlState
            );
        default:
            return [];
    }
}

function triggerBlobDownload(blob, filename) {
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.download = filename;
    anchor.rel = "noopener";
    document.body.appendChild(anchor);
    anchor.click();
    anchor.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function buildDownloadFilename() {
    const stamp = new Date()
        .toISOString()
        .replace(/[:.]/g, "-")
        .replace("T", "_")
        .slice(0, 19);
    return `gp2-browser-download-${stamp}.zip`;
}

async function canvasToBlob(canvas, format) {
    const type = format === "jpg" ? "image/jpeg" : "image/png";
    const quality = format === "jpg" ? 0.92 : undefined;
    return new Promise((resolve, reject) => {
        canvas.toBlob(
            (blob) => {
                if (!blob) {
                    reject(new Error("Could not encode image."));
                    return;
                }
                resolve(blob);
            },
            type,
            quality
        );
    });
}

function figureFontMultiplier(fontSizeId) {
    const match = GP2_DOWNLOAD_FIGURE_FONT_SIZES.find(
        (entry) => entry.id === fontSizeId
    );
    return match?.multiplier || 1;
}

/**
 * Caption metrics scaled to the captured bitmap width so title/description
 * match hi-res html2canvas output (not 1× CSS px on a 2–4× canvas).
 */
function captionLayoutForWidth(canvasWidth, fontSizeId = "medium") {
    const width = Math.max(1, Number(canvasWidth) || 1);
    // ~900px is a typical on-screen plot width; scale fonts with the bitmap.
    const scale = Math.max(1, width / 900) * figureFontMultiplier(fontSizeId);
    const titleSize = Math.max(14, Math.round(16 * scale));
    const bodySize = Math.max(12, Math.round(14 * scale));
    const pad = Math.max(16, Math.round(14 * Math.max(1, width / 900)));
    const lineHeight = Math.round(titleSize * 1.4);
    return { titleSize, bodySize, pad, lineHeight, scale, width };
}

function captionTextX(align, pad, width, textWidth) {
    if (align === "center") {
        return Math.max(pad, (width - textWidth) / 2);
    }
    if (align === "right") {
        return Math.max(pad, width - pad - textWidth);
    }
    return pad;
}

function wrapPngAsSvg(
    pngDataUrl,
    width,
    height,
    figure = {},
    { fontSizeId = "medium", align = "left" } = {}
) {
    const title = String(figure.name || "").trim();
    const description = String(figure.description || "").trim();
    const captionLines = [title, description].filter(Boolean);
    if (!captionLines.length) {
        return `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}">
  <image x="0" y="0" width="${width}" height="${height}" xlink:href="${pngDataUrl}" />
</svg>
`;
    }
    const { titleSize, bodySize, pad, lineHeight } = captionLayoutForWidth(
        width,
        fontSizeId
    );
    const captionHeight = pad * 2 + captionLines.length * lineHeight;
    const totalHeight = height + captionHeight;
    const anchor =
        align === "center" ? "middle" : align === "right" ? "end" : "start";
    const x =
        align === "center" ? width / 2 : align === "right" ? width - pad : pad;
    const textNodes = captionLines
        .map((line, index) => {
            const y = height + pad + index * lineHeight + titleSize;
            const isTitle = index === 0 && title;
            const size = isTitle ? titleSize : bodySize;
            const weight = isTitle ? "700" : "400";
            return `<text x="${x}" y="${y}" text-anchor="${anchor}" font-family="Helvetica, Arial, sans-serif" font-size="${size}" font-weight="${weight}" fill="#33363d">${escapeXml(
                line
            )}</text>`;
        })
        .join("");
    return `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" width="${width}" height="${totalHeight}" viewBox="0 0 ${width} ${totalHeight}">
  <image x="0" y="0" width="${width}" height="${height}" xlink:href="${pngDataUrl}" />
  ${textNodes}
</svg>
`;
}

function escapeXml(value) {
    return String(value)
        .replace(/&/g, "&amp;")
        .replace(/</g, "&lt;")
        .replace(/>/g, "&gt;")
        .replace(/"/g, "&quot;")
        .replace(/'/g, "&apos;");
}

function annotateCanvas(
    sourceCanvas,
    figure = {},
    { fontSizeId = "medium", align = "left" } = {}
) {
    const title = String(figure.name || "").trim();
    const description = String(figure.description || "").trim();
    if (!title && !description) {
        return sourceCanvas;
    }
    const lines = [title, description].filter(Boolean);
    const { titleSize, bodySize, pad, lineHeight } = captionLayoutForWidth(
        sourceCanvas.width,
        fontSizeId
    );
    const captionHeight = pad * 2 + lines.length * lineHeight;
    const out = document.createElement("canvas");
    out.width = sourceCanvas.width;
    out.height = sourceCanvas.height + captionHeight;
    const ctx = out.getContext("2d");
    ctx.fillStyle = "#ffffff";
    ctx.fillRect(0, 0, out.width, out.height);
    ctx.drawImage(sourceCanvas, 0, 0);
    ctx.fillStyle = "#33363d";
    ctx.textBaseline = "top";
    lines.forEach((line, index) => {
        const isTitle = index === 0 && title;
        const size = isTitle ? titleSize : bodySize;
        ctx.font = `${isTitle ? 700 : 400} ${size}px Helvetica, Arial, sans-serif`;
        const textWidth = ctx.measureText(line).width;
        const x = captionTextX(align, pad, out.width, textWidth);
        ctx.fillText(line, x, sourceCanvas.height + pad + index * lineHeight);
    });
    return out;
}

async function stitchCanvasesVertically(canvases) {
    const list = (canvases || []).filter(Boolean);
    if (!list.length) {
        return null;
    }
    if (list.length === 1) {
        return list[0];
    }
    const width = Math.max(...list.map((c) => c.width || 0));
    const height = list.reduce((sum, c) => sum + (c.height || 0), 0);
    const out = document.createElement("canvas");
    out.width = width;
    out.height = height;
    const ctx = out.getContext("2d");
    ctx.fillStyle = "#ffffff";
    ctx.fillRect(0, 0, width, height);
    let y = 0;
    list.forEach((canvas) => {
        ctx.drawImage(canvas, 0, y);
        y += canvas.height || 0;
    });
    return out;
}

async function captureElement(el) {
    if (!el) {
        return null;
    }
    return html2canvas(el, {
        backgroundColor: "#ffffff",
        scale: Math.min(2, window.devicePixelRatio || 1),
        useCORS: true,
        logging: false,
        // Ignore the download modal overlay if it sits above the canvas.
        ignoreElements: (node) =>
            Boolean(
                node?.classList?.contains("gp2-download-backdrop") ||
                    node?.closest?.(".gp2-download-backdrop")
            ),
    });
}

/**
 * Genes dock is often `position: fixed` while pinned. html2canvas then
 * captures empty spacer space instead of the track — temporarily unpin.
 */
function withUnpinnedGenesDock(run) {
    const dock = document.querySelector(
        '[data-gp2-download-include="genes"].vks-genes-track-dock, [data-gp2-download-include="genes"]'
    );
    if (!dock) {
        return run(null);
    }
    const wasPinned = dock.classList.contains("is-pinned");
    const previousStyle = dock.getAttribute("style");
    const spacer = dock.parentElement?.querySelector?.(
        ".vks-genes-track-spacer"
    );
    const previousSpacerDisplay = spacer ? spacer.style.display : null;
    if (wasPinned) {
        dock.classList.remove("is-pinned");
        dock.removeAttribute("style");
        if (spacer) {
            spacer.style.display = "none";
        }
    }
    return Promise.resolve()
        .then(() =>
            new Promise((resolve) => {
                requestAnimationFrame(() => resolve());
            })
        )
        .then(() => run(dock))
        .finally(() => {
            if (!wasPinned) {
                return;
            }
            dock.classList.add("is-pinned");
            if (previousStyle != null) {
                dock.setAttribute("style", previousStyle);
            } else {
                dock.removeAttribute("style");
            }
            if (spacer) {
                spacer.style.display = previousSpacerDisplay || "";
            }
        });
}

async function captureGenesTrackElement() {
    return withUnpinnedGenesDock(async (dock) => {
        if (!dock) {
            return null;
        }
        return captureElement(dock);
    });
}

/**
 * Capture one visualizer section, optionally stitching genes track and
 * stripping legends when not included.
 */
export async function captureGp2VisualizerSection(
    sectionId,
    { includeGenes = false, includeLegend = false } = {}
) {
    const roots = Array.from(
        document.querySelectorAll(`[data-gp2-download-section="${sectionId}"]`)
    );
    // Genes section uses the slot wrapper; other sections stitch genes via
    // includeGenes against the dock node.
    const sectionRoots =
        sectionId === "genes"
            ? roots
            : roots.filter(
                  (el) => el.getAttribute("data-gp2-download-include") !== "genes"
              );
    if (!sectionRoots.length && !(includeGenes && sectionId !== "genes")) {
        return null;
    }

    const hideLegendClass = "gp2-download-hide-legends";
    const hideGenesClass = "gp2-download-hide-genes";
    if (!includeLegend) {
        document.documentElement.classList.add(hideLegendClass);
    }

    try {
        const parts = [];
        if (sectionId === "genes") {
            const genesCanvas = await captureGenesTrackElement();
            if (genesCanvas) {
                parts.push(genesCanvas);
            }
        } else {
            // Keep the fixed genes dock out of section paints, then stitch a
            // clean unpinned genes capture when Include → Genes track is on.
            document.documentElement.classList.add(hideGenesClass);
            try {
                for (const root of sectionRoots) {
                    const sectionCanvas = await captureElement(root);
                    if (sectionCanvas) {
                        parts.push(sectionCanvas);
                    }
                }
            } finally {
                document.documentElement.classList.remove(hideGenesClass);
            }
            if (includeGenes) {
                const genesCanvas = await captureGenesTrackElement();
                if (genesCanvas) {
                    parts.push(genesCanvas);
                }
            }
        }
        return stitchCanvasesVertically(parts);
    } finally {
        document.documentElement.classList.remove(hideLegendClass);
        document.documentElement.classList.remove(hideGenesClass);
    }
}

/**
 * Build and download a zip of selected data + visualizer exports.
 */
export async function downloadGp2BrowserBundle({
    dataSectionIds = [],
    dataFormats = ["csv"],
    visualizerSectionIds = [],
    visualizerFormats = ["png"],
    includeGenes = false,
    includeLegend = false,
    includeFigureDescription = false,
    figureFontSize = "medium",
    figureAlign = "left",
    figuresBySection = {},
    snapshot = {},
} = {}) {
    const zip = new JSZip();
    const dataFolder = zip.folder("data");
    const vizFolder = zip.folder("visualizers");
    const captionOptions = {
        fontSizeId: figureFontSize,
        align: figureAlign,
    };

    for (const sectionId of dataSectionIds) {
        const rows = resolveGp2DownloadSectionRows(sectionId, snapshot);
        if (!rows.length) {
            dataFolder.file(
                `${sectionId}.empty.txt`,
                `No rows available for ${sectionId} at download time.\n`
            );
            continue;
        }
        for (const format of dataFormats) {
            if (format === "json") {
                dataFolder.file(
                    `${sectionId}.json`,
                    `${JSON.stringify(rows, null, 2)}\n`
                );
            } else if (format === "tsv") {
                dataFolder.file(`${sectionId}.tsv`, rowsToDelimited(rows, "\t"));
            } else if (format === "csv") {
                dataFolder.file(`${sectionId}.csv`, rowsToDelimited(rows, ","));
            }
        }
    }

    for (const sectionId of visualizerSectionIds) {
        const figure = includeFigureDescription
            ? figuresBySection[sectionId] || {}
            : {};
        const rawCanvas = await captureGp2VisualizerSection(sectionId, {
            includeGenes,
            includeLegend,
        });
        if (!rawCanvas) {
            vizFolder.file(
                `${sectionId}.empty.txt`,
                `Visualizer for ${sectionId} was not on screen. Open the workspace plot and try again.\n`
            );
            continue;
        }
        for (const format of visualizerFormats) {
            if (format === "svg") {
                const pngDataUrl = rawCanvas.toDataURL("image/png");
                const svg = wrapPngAsSvg(
                    pngDataUrl,
                    rawCanvas.width,
                    rawCanvas.height,
                    figure,
                    captionOptions
                );
                vizFolder.file(`${sectionId}.svg`, svg);
                continue;
            }
            const annotated = annotateCanvas(rawCanvas, figure, captionOptions);
            const blob = await canvasToBlob(annotated, format);
            vizFolder.file(`${sectionId}.${format === "jpg" ? "jpg" : "png"}`, blob);
        }
    }

    const blob = await zip.generateAsync({ type: "blob" });
    const filename = buildDownloadFilename();
    triggerBlobDownload(blob, filename);
    return { ok: true, filename };
}
