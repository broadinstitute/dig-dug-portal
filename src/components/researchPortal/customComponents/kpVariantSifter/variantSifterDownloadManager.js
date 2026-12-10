/**
 * Variant Sifter Download Manager — section allowlist, row serialization,
 * visualizer capture, and zip packaging.
 */
import JSZip from "jszip";
import { VARIANT_SIFTER_SECTIONS } from "./variantSifterSections.js";
import { hasV2gTrackData } from "./variantSifterV2gData.js";
import { hasS2gTrackData } from "./variantSifterS2gData.js";
import { exportVksSectionSvgWithCaption } from "./variantSifterSectionSvgExport.js";
import { svgStringToPngOrJpgBlob } from "./variantSifterSvg.js";

/** Sections supported for download (workspace registry ids). */
export const VKS_DOWNLOAD_SECTION_IDS = [
    "associations",
    "credible-sets",
    "global-enrichment",
    "variant-to-gene-links",
    "snp2gene-links",
    "genes",
];

export const VKS_DOWNLOAD_DATA_FORMATS = ["csv", "tsv", "json"];
export const VKS_DOWNLOAD_VIZ_FORMATS = ["svg", "jpg", "png"];
export const VKS_DOWNLOAD_INCLUDE_OPTIONS = [
    { id: "genes", label: "Genes track" },
    { id: "legend", label: "Legends" },
];
export const VKS_DOWNLOAD_FIGURE_FONT_SIZES = [
    { id: "small", label: "Small", multiplier: 0.75 },
    { id: "medium", label: "Medium", multiplier: 1 },
    { id: "large", label: "Large", multiplier: 1.35 },
];
export const VKS_DOWNLOAD_FIGURE_ALIGNS = [
    { id: "left", label: "Left" },
    { id: "center", label: "Center" },
    { id: "right", label: "Right" },
];

const DOWNLOAD_SECTION_SET = new Set(VKS_DOWNLOAD_SECTION_IDS);

function hasAssociationDownloadData(snapshot = {}) {
    if (Array.isArray(snapshot.associationRows) && snapshot.associationRows.length) {
        return true;
    }
    return Array.isArray(snapshot.associationsState?.rows)
        ? snapshot.associationsState.rows.length > 0
        : false;
}

function hasCredibleSetsDownloadData(snapshot = {}) {
    return (snapshot.credibleSetsState?.selectedIds || []).length > 0;
}

function hasGlobalEnrichmentDownloadData(snapshot = {}) {
    const annoData = snapshot.globalEnrichmentState?.annoData;
    if (!annoData || typeof annoData !== "object") {
        return false;
    }
    const annotations = Object.keys(annoData);
    if (!annotations.length) {
        return false;
    }
    return annotations.some(
        (annotation) => Object.keys(annoData[annotation] || {}).length > 0
    );
}

function hasGenesDownloadData(snapshot = {}) {
    return Array.isArray(snapshot.genesState?.data) && snapshot.genesState.data.length > 0;
}

/**
 * Match workspace plot visibility: checked/visible AND has loaded section data.
 */
export function sectionHasDownloadableWorkspaceData(sectionId, snapshot = {}) {
    switch (sectionId) {
        case "associations":
            return hasAssociationDownloadData(snapshot);
        case "credible-sets":
            return hasCredibleSetsDownloadData(snapshot);
        case "global-enrichment":
            return hasGlobalEnrichmentDownloadData(snapshot);
        case "variant-to-gene-links":
            return hasV2gTrackData(snapshot.v2gState);
        case "snp2gene-links":
            return hasS2gTrackData(snapshot.s2gState);
        case "genes":
            return hasGenesDownloadData(snapshot);
        default:
            return false;
    }
}

export function listVksDownloadSections(
    visibleSectionIds = [],
    sections = VARIANT_SIFTER_SECTIONS,
    snapshot = {}
) {
    const visible = new Set(
        Array.isArray(visibleSectionIds) ? visibleSectionIds : []
    );
    return (sections || []).filter(
        (section) =>
            DOWNLOAD_SECTION_SET.has(section.id) &&
            visible.has(section.id) &&
            sectionHasDownloadableWorkspaceData(section.id, snapshot)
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

function collectCredibleSetRows(credibleSetsState) {
    const available = Array.isArray(credibleSetsState?.available)
        ? credibleSetsState.available
        : [];
    const selected = new Set(credibleSetsState?.selectedIds || []);
    if (!selected.size) {
        return available.map((entry) => flattenRow(entry));
    }
    return available
        .filter((entry) => {
            const key =
                entry?.selectionKey ||
                entry?.credibleSetId ||
                entry?.id ||
                entry?.setId;
            return key != null && selected.has(key);
        })
        .map((entry) => flattenRow(entry));
}

function collectGlobalEnrichmentRows(globalEnrichmentState, annotationIds = null) {
    const rows = Array.isArray(globalEnrichmentState?.geRows)
        ? globalEnrichmentState.geRows
        : [];
    if (!Array.isArray(annotationIds) || !annotationIds.length) {
        return rows;
    }
    const allowed = new Set(annotationIds);
    return rows.filter((row) => allowed.has(row?.annotation));
}

export function listGeDownloadAnnotations(globalEnrichmentState = {}) {
    const catalog = globalEnrichmentState?.catalog?.annotations;
    if (Array.isArray(catalog) && catalog.length) {
        return catalog.map(String);
    }
    const fromAnnoData = Object.keys(globalEnrichmentState?.annoData || {});
    if (fromAnnoData.length) {
        return fromAnnoData;
    }
    const fromRows = new Set();
    (globalEnrichmentState?.geRows || []).forEach((row) => {
        if (row?.annotation) {
            fromRows.add(String(row.annotation));
        }
    });
    return [...fromRows];
}

/**
 * Resolve tabular rows for a downloadable section from live VS state.
 */
export function resolveVksDownloadSectionRows(sectionId, snapshot = {}) {
    switch (sectionId) {
        case "associations":
            return Array.isArray(snapshot.associationRows)
                ? snapshot.associationRows
                : Array.isArray(snapshot.associationsState?.rows)
                  ? snapshot.associationsState.rows
                  : [];
        case "credible-sets":
            return collectCredibleSetRows(snapshot.credibleSetsState);
        case "global-enrichment":
            return collectGlobalEnrichmentRows(
                snapshot.globalEnrichmentState,
                snapshot.geDownloadAnnotationIds
            );
        case "genes":
            return Array.isArray(snapshot.genesState?.data)
                ? snapshot.genesState.data
                : [];
        case "variant-to-gene-links":
            return collectV2gLinkRows(snapshot.v2gState);
        case "snp2gene-links":
            return collectV2gLinkRows(snapshot.s2gState);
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
    return `variant-sifter-download-${stamp}.zip`;
}

/**
 * Build native SVG for a visualizer section (vector paths/circles/text).
 */
export function exportVksVisualizerSectionSvg(
    sectionId,
    snapshot = {},
    {
        includeGenes = false,
        includeLegend = false,
        figure = {},
        fontSizeId = "medium",
        align = "left",
    } = {}
) {
    return exportVksSectionSvgWithCaption(
        sectionId,
        snapshot,
        { includeGenes, includeLegend },
        figure,
        { fontSizeId, align }
    );
}

/**
 * Build and download a zip of selected data + visualizer exports.
 */
export async function downloadVariantSifterBundle({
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
        const rows = resolveVksDownloadSectionRows(sectionId, snapshot);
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
        const exported = exportVksVisualizerSectionSvg(sectionId, snapshot, {
            includeGenes,
            includeLegend,
            figure,
            fontSizeId: captionOptions.fontSizeId,
            align: captionOptions.align,
        });
        const files = Array.isArray(exported?.files)
            ? exported.files.filter((file) => file?.svg)
            : exported?.svg
              ? [
                    {
                        fileStem: sectionId,
                        ...exported,
                    },
                ]
              : [];
        if (!files.length) {
            vizFolder.file(
                `${sectionId}.empty.txt`,
                `No plot data available to export for ${sectionId}. Load the section in the workspace and try again.\n`
            );
            continue;
        }
        for (const file of files) {
            const stem = file.fileStem || sectionId;
            for (const format of visualizerFormats) {
                if (format === "svg") {
                    vizFolder.file(`${stem}.svg`, file.svg);
                    continue;
                }
                try {
                    const blob = await svgStringToPngOrJpgBlob(
                        file.svg,
                        format === "jpg" ? "jpg" : "png"
                    );
                    vizFolder.file(
                        `${stem}.${format === "jpg" ? "jpg" : "png"}`,
                        blob
                    );
                } catch (error) {
                    vizFolder.file(
                        `${stem}.${format === "jpg" ? "jpg" : "png"}.error.txt`,
                        `Could not rasterize ${stem} to ${format}: ${
                            error?.message || "unknown error"
                        }\nThe SVG export (if selected) still contains the vector figure.\n`
                    );
                }
            }
        }
    }

    const blob = await zip.generateAsync({ type: "blob" });
    const filename = buildDownloadFilename();
    triggerBlobDownload(blob, filename);
    return { ok: true, filename };
}
