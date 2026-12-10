/**
 * Orchestrate native SVG export for Variant Sifter Download Manager sections.
 */

import { associationRowsToPlotData } from "./variantSifterAssociationsPlotData.js";
import { VARIANT_SIFTER_PLOT_MARGIN } from "./variantSifterAssociationsPlotConfig.js";
import { exportAssociationRegionPlotSvg } from "./variantSifterAssociationRegionPlotSvg.js";
import { exportCredibleSetsTrackSvg } from "./variantSifterCredibleSetsSvg.js";
import { exportGenesTrackSvg } from "./variantSifterGenesTrackSvg.js";
import { exportGlobalEnrichmentSectionParts } from "./variantSifterGlobalEnrichmentSvg.js";
import {
    exportAssociationLegendSvg,
    exportSimpleSwatchLegendSvg,
} from "./variantSifterLegendSvg.js";
import {
    appendSvgCaption,
    stackSvgDocuments,
} from "./variantSifterSvg.js";
import { exportV2gTracksSvg } from "./variantSifterV2gSvg.js";
import {
    computeRecombSignalIntervals,
    normalizePlotMargin,
} from "./variantSifterPlotShared.js";
import {
    computeViewRegion,
    filterGenesInRegion,
} from "./variantSifterRegionPan.js";
import { buildGeneTypeColorMap } from "./variantSifterGenesColors.js";
import {
    buildGeneTypeOptions,
    filterGenesByTypes,
} from "./variantSifterGenesFilter.js";
import { VKS_V2G_METHOD_COLORS } from "./variantSifterV2gData.js";

export const VKS_SVG_EXPORT_CANVAS_WIDTH = 1800;

function resolveVisibleRegion(snapshot = {}) {
    if (snapshot.visibleRegion) {
        return snapshot.visibleRegion;
    }
    const searchRegion = snapshot.searchSession?.region || snapshot.region;
    if (!searchRegion) {
        return null;
    }
    return (
        computeViewRegion(
            searchRegion,
            snapshot.regionShiftBp || 0,
            snapshot.regionZoom || 0,
            snapshot.regionViewArea || 0,
            snapshot.regionZoomOut || 0
        ) || searchRegion
    );
}

function resolveAssociationPlotRows(snapshot = {}) {
    if (Array.isArray(snapshot.associationPlotRows) && snapshot.associationPlotRows.length) {
        return snapshot.associationPlotRows;
    }
    const rows = Array.isArray(snapshot.associationRows)
        ? snapshot.associationRows
        : Array.isArray(snapshot.associationsState?.rows)
          ? snapshot.associationsState.rows
          : [];
    return associationRowsToPlotData(rows);
}

function resolveActiveRefVariant(snapshot = {}) {
    return (
        snapshot.plotOverlaysState?.refVariant ||
        snapshot.activeRefVariant ||
        null
    );
}

function resolveGenesForExport(snapshot = {}, visibleRegion) {
    const genesState = snapshot.genesState || {};
    const genes = Array.isArray(genesState.data) ? genesState.data : [];
    const filtered = filterGenesByTypes(genes, genesState.selectedTypes);
    if (!visibleRegion) {
        return filtered;
    }
    return filterGenesInRegion(filtered, visibleRegion) || filtered;
}

function buildIncludeParts({
    sectionPart,
    includeLegend,
    includeGenes,
    legendPart,
    genesPart,
}) {
    const parts = [];
    if (includeLegend && legendPart) {
        parts.push(legendPart);
    }
    if (sectionPart) {
        parts.push(sectionPart);
    }
    if (includeGenes && genesPart) {
        parts.push(genesPart);
    }
    return stackSvgDocuments(parts, { gap: 8 });
}

function exportGenesPart(snapshot, visibleRegion, canvasWidth) {
    const genes = resolveGenesForExport(snapshot, visibleRegion);
    const colorByGeneType = buildGeneTypeColorMap(
        buildGeneTypeOptions(Array.isArray(snapshot.genesState?.data)
            ? snapshot.genesState.data
            : [])
    );
    return exportGenesTrackSvg({
        genes,
        visibleRegion,
        margin: snapshot.plotMargin || VARIANT_SIFTER_PLOT_MARGIN,
        canvasWidth,
        colorByGeneType,
    });
}

function exportAssociationsSection(snapshot, includeLegend, includeGenes) {
    const visibleRegion = resolveVisibleRegion(snapshot);
    const plotRows = resolveAssociationPlotRows(snapshot);
    const canvasWidth = snapshot.canvasWidth || VKS_SVG_EXPORT_CANVAS_WIDTH;
    const margin = normalizePlotMargin(
        snapshot.plotMargin || VARIANT_SIFTER_PLOT_MARGIN
    );
    const recombData = snapshot.plotOverlaysState?.recombData || null;
    const recombPeakIntervals =
        snapshot.recombPeakIntervals ||
        computeRecombSignalIntervals(recombData, visibleRegion);

    const plotPart = exportAssociationRegionPlotSvg({
        plotRows,
        visibleRegion,
        region: visibleRegion,
        margin,
        canvasWidth,
        recombData,
        recombPeakIntervals,
        ldScoreMap: snapshot.ldScoreMap || new Map(),
        activeRefVariant: resolveActiveRefVariant(snapshot),
        starredVariants: snapshot.plotMarkersState?.starredVariants || [],
        positionMarkers: snapshot.plotMarkersState?.positionMarkers || [],
        geneRegionMarkers: snapshot.plotMarkersState?.geneRegionMarkers || [],
        utils: snapshot.utils,
    });

    const legendPart = includeLegend
        ? exportAssociationLegendSvg({ width: canvasWidth })
        : null;
    const genesPart =
        includeGenes && visibleRegion
            ? exportGenesPart(snapshot, visibleRegion, canvasWidth)
            : null;

    return buildIncludeParts({
        sectionPart: plotPart,
        includeLegend,
        includeGenes,
        legendPart,
        genesPart,
    });
}

function resolveCredibleSelectedSets(snapshot = {}) {
    if (Array.isArray(snapshot.credibleSelectedSets) && snapshot.credibleSelectedSets.length) {
        return snapshot.credibleSelectedSets;
    }
    const state = snapshot.credibleSetsState || {};
    const available = Array.isArray(state.available) ? state.available : [];
    const selected = new Set(state.selectedIds || []);
    const selectedSets = available
        .filter((entry) => {
            const key =
                entry?.selectionKey ||
                entry?.credibleSetId ||
                entry?.id ||
                entry?.setId;
            return key != null && selected.has(key);
        })
        .map((entry) => ({
            selectionKey:
                entry.selectionKey ||
                entry.credibleSetId ||
                entry.id ||
                entry.setId,
            credibleSetId: entry.credibleSetId || entry.id || entry.setId,
            label: entry.label || entry.name || entry.credibleSetId,
            variants: entry.variants || entry.rows || [],
            formattedVariants: entry.formattedVariants || null,
        }));
    return selectedSets;
}

function exportCredibleSetsSection(snapshot, includeLegend, includeGenes) {
    const visibleRegion = resolveVisibleRegion(snapshot);
    const canvasWidth = snapshot.canvasWidth || VKS_SVG_EXPORT_CANVAS_WIDTH;
    const selectedSets = resolveCredibleSelectedSets(snapshot);
    const recombData = snapshot.plotOverlaysState?.recombData || null;
    const plotPart = exportCredibleSetsTrackSvg({
        viewRegion: visibleRegion,
        selectedSets,
        colorBySetId: snapshot.credibleSetsState?.colorBySetId || {},
        margin: snapshot.plotMargin || VARIANT_SIFTER_PLOT_MARGIN,
        canvasWidth,
        recombPeakIntervals:
            snapshot.recombPeakIntervals ||
            computeRecombSignalIntervals(recombData, visibleRegion),
        phenotypeLabel: snapshot.searchSession?.phenotype || "",
        starredVariants: snapshot.plotMarkersState?.starredVariants || [],
        plotMarkers: snapshot.plotMarkersState,
        utils: snapshot.utils,
    });
    const genesPart =
        includeGenes && visibleRegion
            ? exportGenesPart(snapshot, visibleRegion, canvasWidth)
            : null;
    return buildIncludeParts({
        sectionPart: plotPart,
        includeLegend: false,
        includeGenes,
        legendPart: null,
        genesPart,
    });
}

function resolveGePlotPhenotype(snapshot = {}) {
    const sessionPhenotype = snapshot.searchSession?.phenotype;
    if (typeof sessionPhenotype === "string" && sessionPhenotype.trim()) {
        return sessionPhenotype.trim();
    }
    if (sessionPhenotype?.name) {
        return String(sessionPhenotype.name).trim();
    }
    const geRows = snapshot.globalEnrichmentState?.geRows || [];
    const fromRows = geRows.find((row) => row?.phenotype)?.phenotype;
    return fromRows ? String(fromRows).trim() : "";
}

function sanitizeExportFileToken(value) {
    const token = String(value || "")
        .trim()
        .replace(/[^a-zA-Z0-9._-]+/g, "-")
        .replace(/^-+|-+$/g, "");
    return token || "part";
}

function exportGlobalEnrichmentSection(snapshot, includeLegend, includeGenes) {
    const visibleRegion = resolveVisibleRegion(snapshot);
    const canvasWidth = snapshot.canvasWidth || VKS_SVG_EXPORT_CANVAS_WIDTH;
    // Viz-tab annotation picks win so off-workspace tracks can export.
    // Fall back to workspace selection, then data-tab picks, then all.
    const vizPicks = snapshot.geVizAnnotationIds;
    const workspaceSelected =
        snapshot.globalEnrichmentState?.selectedAnnotations || [];
    const annotationIds =
        Array.isArray(vizPicks) && vizPicks.length
            ? vizPicks
            : workspaceSelected.length
              ? workspaceSelected
              : snapshot.geDownloadAnnotationIds || null;
    const geOptions = {
        globalEnrichmentState: snapshot.globalEnrichmentState,
        annotationIds,
        visibleRegion,
        margin: snapshot.plotMargin || VARIANT_SIFTER_PLOT_MARGIN,
        canvasWidth,
        phenotype: resolveGePlotPhenotype(snapshot),
        ancestry: snapshot.searchSession?.ancestry || "Mixed",
        plotMarkers: snapshot.plotMarkersState,
        recombPeakIntervals:
            snapshot.recombPeakIntervals ||
            computeRecombSignalIntervals(
                snapshot.plotOverlaysState?.recombData,
                visibleRegion
            ),
        utils: snapshot.utils,
        title: "Global enrichment",
    };
    const parts = exportGlobalEnrichmentSectionParts(geOptions);
    if (!parts.length) {
        return null;
    }

    const genesPart =
        includeGenes && visibleRegion
            ? exportGenesPart(snapshot, visibleRegion, canvasWidth)
            : null;
    // Scatter is phenotype-space (−log10 p vs fold), not genomic — never
    // stitch genes under it. Region annotation tracks share the locus x-axis,
    // so genes attach there when the option is checked.
    const files = parts.map((part) => {
        const isScatter = part.id === "scatter";
        const composed = isScatter
            ? part
            : buildIncludeParts({
                  sectionPart: part,
                  includeLegend: false,
                  includeGenes,
                  legendPart: null,
                  genesPart,
              });
        return {
            id: part.id,
            label: part.label || part.id,
            fileStem:
                part.id === "scatter"
                    ? "global-enrichment"
                    : `global-enrichment__${sanitizeExportFileToken(part.id)}`,
            ...composed,
        };
    });

    return { files };
}

function exportV2gOrS2gSection(snapshot, stateKey, includeGenes) {
    const visibleRegion = resolveVisibleRegion(snapshot);
    const canvasWidth = snapshot.canvasWidth || VKS_SVG_EXPORT_CANVAS_WIDTH;
    const sectionPart = exportV2gTracksSvg({
        v2gState: snapshot[stateKey],
        visibleRegion,
        margin: snapshot.plotMargin || VARIANT_SIFTER_PLOT_MARGIN,
        canvasWidth,
        methodColors: VKS_V2G_METHOD_COLORS,
    });
    const genesPart =
        includeGenes && visibleRegion
            ? exportGenesPart(snapshot, visibleRegion, canvasWidth)
            : null;
    return buildIncludeParts({
        sectionPart,
        includeLegend: false,
        includeGenes,
        legendPart: null,
        genesPart,
    });
}

function exportGenesSection(snapshot) {
    const visibleRegion = resolveVisibleRegion(snapshot);
    const canvasWidth = snapshot.canvasWidth || VKS_SVG_EXPORT_CANVAS_WIDTH;
    return exportGenesPart(snapshot, visibleRegion, canvasWidth);
}

/**
 * Build a native SVG document for one Download Manager visualizer section.
 * @returns {{ svg: string, width: number, height: number } | { files: Array } | null}
 */
export function exportVksSectionSvg(
    sectionId,
    snapshot = {},
    { includeGenes = false, includeLegend = false } = {}
) {
    switch (sectionId) {
        case "associations":
            return exportAssociationsSection(
                snapshot,
                includeLegend,
                includeGenes
            );
        case "credible-sets":
            return exportCredibleSetsSection(
                snapshot,
                includeLegend,
                includeGenes
            );
        case "global-enrichment":
            return exportGlobalEnrichmentSection(
                snapshot,
                includeLegend,
                includeGenes
            );
        case "variant-to-gene-links":
            return exportV2gOrS2gSection(
                snapshot,
                "v2gState",
                includeGenes
            );
        case "snp2gene-links":
            return exportV2gOrS2gSection(
                snapshot,
                "s2gState",
                includeGenes
            );
        case "genes":
            return exportGenesSection(snapshot);
        default:
            return null;
    }
}

function normalizeExportFiles(exported, sectionId) {
    if (!exported) {
        return [];
    }
    if (Array.isArray(exported.files)) {
        return exported.files.filter((file) => file?.svg);
    }
    if (exported.svg) {
        return [
            {
                id: sectionId,
                label: sectionId,
                fileStem: sectionId,
                ...exported,
            },
        ];
    }
    return [];
}

export function exportVksSectionSvgWithCaption(
    sectionId,
    snapshot,
    options = {},
    figure = {},
    captionOptions = {}
) {
    const exported = exportVksSectionSvg(sectionId, snapshot, options);
    const files = normalizeExportFiles(exported, sectionId);
    if (!files.length) {
        return null;
    }
    const captioned = files.map((file) => {
        const withCaption = appendSvgCaption(file, figure, captionOptions);
        return {
            ...file,
            ...withCaption,
            fileStem: file.fileStem || sectionId,
        };
    });
    if (captioned.length === 1 && !exported?.files) {
        return captioned[0];
    }
    return { files: captioned };
}

export { exportSimpleSwatchLegendSvg };
