/**
 * Native SVG exporters for global enrichment scatter + annotation tissue tracks.
 */

import {
    annotationColorForKey,
    buildGePlotModel,
    buildGeTissueStatsForAnnotation,
    formatGeFoldLabel,
    isGePointEmphasized,
    normalizeGeFilterStringList,
    normalizeGeTrackPValueMax,
    regionPassesGeMethodSourceFilter,
    resolveGeTissuesForDisplay,
    solidAnnotationColor,
    topGeLabelThresholds,
    GE_TRACK_P_VALUE_MAX,
    VKS_ANNO_BIOSAMPLE_TITLE_GAP,
    VKS_ANNO_BIOSAMPLE_TITLE_H,
    VKS_ANNO_TRACK_FOLD_GAP,
    VKS_ANNO_TRACK_PER_TISSUE,
    VKS_ANNO_TRACK_STATS_HEADER,
    VKS_ANNO_TRACK_X_AXIS_GAP,
    VKS_GE_TRACK_REGION_COLOR,
} from "./variantSifterGlobalEnrichmentData.js";
import { normalizePlotMargin } from "./variantSifterPlotShared.js";
import { svgPlotMarkerLines } from "./variantSifterAssociationRegionPlotSvg.js";
import { svgTrackHighlightBands } from "./variantSifterPlotSvg.js";
import {
    createSvgDocument,
    serializeSvg,
    stackSvgDocuments,
    svgCircle,
    svgLine,
    svgRect,
    svgText,
} from "./variantSifterSvg.js";
import { VARIANT_SIFTER_PLOT_COLORS } from "./variantSifterAssociationsPlotConfig.js";

const GE_PLOT_MARGIN = {
    left: 150,
    right: 40,
    top: 48,
    bottom: 120,
    bump: 11,
};

function formatAxisTick(value, decimalPlaces, utils) {
    if (utils?.Formatters?.decimalFormatter) {
        return utils.Formatters.decimalFormatter(value, decimalPlaces);
    }
    return String(Math.round(value * 100) / 100);
}

function svgGeAxis(options) {
    const {
        plotLeft,
        plotTop,
        plotWidth,
        plotHeight,
        xMin,
        xMax,
        yMin,
        yMax,
        utils,
    } = options;
    const bump = GE_PLOT_MARGIN.bump;
    const parts = [];
    const yAxisX = Math.round(plotLeft - bump);
    parts.push(
        svgLine({
            x1: yAxisX,
            y1: plotTop,
            x2: yAxisX,
            y2: plotTop + plotHeight + bump,
            stroke: "#000",
            "stroke-width": 1,
        })
    );
    const yStep = (yMax - yMin) / 5;
    const yTickDistance = plotHeight / 5;
    const yGap = yMax - yMin;
    const yDecimal = yGap <= 1 ? 2 : yGap <= 50 ? 1 : 0;
    for (let i = 0; i < 6; i += 1) {
        const tickY = plotTop + i * yTickDistance;
        parts.push(
            svgLine({
                x1: plotLeft - bump * 2,
                y1: tickY,
                x2: plotLeft - bump,
                y2: tickY,
                stroke: "#000",
                "stroke-width": 1,
            }),
            svgText(
                {
                    x: plotLeft - bump * 3,
                    y: plotTop + plotHeight + bump - i * yTickDistance,
                    "text-anchor": "end",
                    "dominant-baseline": "middle",
                    "font-family": "Arial, sans-serif",
                    "font-size": 24,
                    fill: "#000",
                },
                formatAxisTick(yMin + i * yStep, yDecimal, utils)
            )
        );
    }
    const yLabelX = plotLeft - bump * 8;
    const yLabelY = plotTop + plotHeight / 2;
    parts.push(
        svgText(
            {
                x: yLabelX,
                y: yLabelY,
                transform: `rotate(-90 ${yLabelX} ${yLabelY})`,
                "text-anchor": "middle",
                "font-family": "Arial, sans-serif",
                "font-size": 24,
                fill: "#000",
            },
            "Fold(SNPs/expectedSNPs)"
        )
    );
    parts.push(
        svgLine({
            x1: plotLeft - bump,
            y1: plotTop + plotHeight + bump,
            x2: plotLeft + plotWidth,
            y2: plotTop + plotHeight + bump,
            stroke: "#000",
            "stroke-width": 1,
        })
    );
    const xStep = (xMax - xMin) / 5;
    const xTickDistance = plotWidth / 5;
    const xGap = xMax - xMin;
    const xDecimal = xGap <= 1 ? 2 : xGap <= 50 ? 1 : 0;
    for (let i = 0; i < 6; i += 1) {
        const tickX = plotLeft + i * xTickDistance;
        parts.push(
            svgLine({
                x1: tickX,
                y1: plotTop + plotHeight + bump,
                x2: tickX,
                y2: plotTop + plotHeight + bump * 2,
                stroke: "#000",
                "stroke-width": 1,
            }),
            svgText(
                {
                    x: tickX,
                    y: plotTop + plotHeight + bump * 4,
                    "text-anchor": "middle",
                    "font-family": "Arial, sans-serif",
                    "font-size": 24,
                    fill: "#000",
                },
                formatAxisTick(xMin + i * xStep, xDecimal, utils)
            )
        );
    }
    parts.push(
        svgText(
            {
                x: plotLeft + plotWidth / 2,
                y: plotTop + plotHeight + bump * 6 + 24,
                "text-anchor": "middle",
                "font-family": "Arial, sans-serif",
                "font-size": 24,
                fill: "#000",
            },
            "-Log10(p-value)"
        )
    );
    return parts.join("");
}

function resolvePhenotypeName(phenotype, geRows = []) {
    if (typeof phenotype === "string" && phenotype.trim()) {
        return phenotype.trim();
    }
    if (phenotype?.name) {
        return String(phenotype.name).trim();
    }
    const fromRows = (geRows || []).find((row) => row?.phenotype)?.phenotype;
    return fromRows ? String(fromRows).trim() : "";
}

export function exportGlobalEnrichmentScatterSvg(options = {}) {
    const geState = options.globalEnrichmentState || {};
    const annotationIds = options.annotationIds;
    const geRows = geState.geRows || [];
    const phenotype = resolvePhenotypeName(options.phenotype, geRows);
    const plotModel =
        options.plotModel ||
        (phenotype
            ? buildGePlotModel({
                  geRows,
                  annoData: geState.annoData || {},
                  phenotype,
                  ancestry: options.ancestry || "Mixed",
              })
            : { points: [], annotations: [] });
    const canvasWidth = Math.max(1, Number(options.canvasWidth) || 1800);
    const canvasHeight = Math.max(1, Number(options.canvasHeight) || 720);
    const colors = options.colors || VARIANT_SIFTER_PLOT_COLORS;
    const doc = createSvgDocument({
        width: canvasWidth,
        height: canvasHeight,
        background: "#ffffff",
    });

    const selectedSet =
        Array.isArray(annotationIds) && annotationIds.length
            ? new Set(annotationIds)
            : Array.isArray(geState.selectedAnnotations) &&
                geState.selectedAnnotations.length
              ? new Set(geState.selectedAnnotations)
              : null;

    if (!plotModel?.points?.length) {
        doc.append(
            svgText(
                {
                    x: canvasWidth / 2,
                    y: canvasHeight / 2,
                    "text-anchor": "middle",
                    "font-family": "Arial, sans-serif",
                    "font-size": 24,
                    fill: "#666",
                },
                "No enrichment points for this locus."
            )
        );
        return {
            svg: serializeSvg(doc),
            width: canvasWidth,
            height: canvasHeight,
        };
    }

    const visiblePoints = (plotModel.points || []).filter((point) => {
        if (selectedSet && !selectedSet.has(point.annotation)) {
            return false;
        }
        return isGePointEmphasized(point, {
            llmRelevance: geState.llmRelevance,
            enabledMutedAnnotations: geState.enabledMutedAnnotations || [],
            enabledMutedAnnotationTissues:
                geState.enabledMutedAnnotationTissues || {},
            disabledAnnotationTissues: geState.disabledAnnotationTissues || {},
            enabledMutedTissues: geState.enabledMutedTissues || [],
        });
    });

    if (options.title) {
        doc.append(
            svgText(
                {
                    x: 12,
                    y: 32,
                    "text-anchor": "start",
                    "font-family": "Arial, sans-serif",
                    "font-size": 28,
                    fill: "#000",
                },
                options.title
            )
        );
    }

    if (!visiblePoints.length) {
        doc.append(
            svgText(
                {
                    x: canvasWidth / 2,
                    y: canvasHeight / 2,
                    "text-anchor": "middle",
                    "font-family": "Arial, sans-serif",
                    "font-size": 24,
                    fill: "#666",
                },
                "No relevant enrichment points for the selected annotations."
            )
        );
        return {
            svg: serializeSvg(doc),
            width: canvasWidth,
            height: canvasHeight,
        };
    }

    let xMin = null;
    let xMax = null;
    let yMin = null;
    let yMax = null;
    visiblePoints.forEach((point) => {
        xMin = xMin == null ? point.pValue : Math.min(xMin, point.pValue);
        xMax = xMax == null ? point.pValue : Math.max(xMax, point.pValue);
        yMin = yMin == null ? point.fold : Math.min(yMin, point.fold);
        yMax = yMax == null ? point.fold : Math.max(yMax, point.fold);
    });
    if (xMin === xMax) {
        xMin -= 0.5;
        xMax += 0.5;
    }
    if (yMin === yMax) {
        yMin -= 0.5;
        yMax += 0.5;
    }

    const plotLeft = GE_PLOT_MARGIN.left;
    const plotTop = GE_PLOT_MARGIN.top + 28;
    const plotWidth = canvasWidth - GE_PLOT_MARGIN.left - GE_PLOT_MARGIN.right;
    const plotHeight = canvasHeight - plotTop - GE_PLOT_MARGIN.bottom;
    const xPosByPixel = plotWidth / (xMax - xMin || 1);
    const yPosByPixel = plotHeight / (yMax - yMin || 1);
    const { foldThreshold, pValueThreshold } = topGeLabelThresholds(visiblePoints);
    const annotations = plotModel.annotations || [];

    doc.append(
        svgGeAxis({
            plotLeft,
            plotTop,
            plotWidth,
            plotHeight,
            xMin,
            xMax,
            yMin,
            yMax,
            utils: options.utils,
        })
    );

    visiblePoints.forEach((point) => {
        const color = `${solidAnnotationColor(
            annotationColorForKey(point.annotation, annotations, colors)
        )}BF`;
        const xPos = plotLeft + (point.pValue - xMin) * xPosByPixel;
        const yPos = plotTop + plotHeight - (point.fold - yMin) * yPosByPixel;
        doc.append(
            svgCircle({
                cx: xPos,
                cy: yPos,
                r: 8,
                fill: color,
                stroke: "none",
            })
        );
        const shouldLabel =
            (foldThreshold != null && point.fold >= foldThreshold) ||
            (pValueThreshold != null && point.pValue >= pValueThreshold);
        if (shouldLabel) {
            const rightSide = xPos > plotLeft + plotWidth * 0.75;
            doc.append(
                svgText(
                    {
                        x: rightSide ? xPos - 14 : xPos + 14,
                        y: yPos + 6,
                        "text-anchor": rightSide ? "end" : "start",
                        "font-family": "Arial, sans-serif",
                        "font-size": 24,
                        fill: "#000",
                    },
                    point.tissue
                )
            );
        }
    });

    return {
        svg: serializeSvg(doc),
        width: canvasWidth,
        height: canvasHeight,
    };
}

function truncateLabel(text, maxChars = 22) {
    const value = String(text || "");
    if (value.length <= maxChars) {
        return value;
    }
    return `${value.slice(0, Math.max(0, maxChars - 1))}…`;
}

function resolveGeFilterList(value) {
    const normalized = normalizeGeFilterStringList(value);
    // Empty array means “no methods selected” in UI state, but for export we
    // treat empty as unrestricted (same as null) so tracks still render.
    if (Array.isArray(normalized) && !normalized.length) {
        return null;
    }
    return normalized;
}

/**
 * One annotation panel matching the live workspace tissue-track layout.
 */
function exportOneAnnotationTrackSvg(options = {}) {
    const {
        annotation,
        tissueMap,
        geTissueStats = {},
        visibleRegion,
        margin,
        canvasWidth,
        recombPeakIntervals = [],
        plotMarkers = null,
        selectedMethods = null,
        selectedSources = null,
        llmRelevance = null,
        enabledMutedAnnotationTissues = {},
        disabledAnnotationTissues = {},
        tissueTrackSort = "alphabetical",
        pValueMax = GE_TRACK_P_VALUE_MAX,
        utils = null,
    } = options;

    if (!annotation || !tissueMap || !visibleRegion) {
        return null;
    }

    const tissues = resolveGeTissuesForDisplay(Object.keys(tissueMap), {
        annotation,
        llmRelevance,
        enabledMutedAnnotationTissues,
        disabledAnnotationTissues,
        geTissueStats,
        sort: tissueTrackSort,
        pValueMax: normalizeGeTrackPValueMax(pValueMax),
    });
    if (!tissues.length) {
        return null;
    }

    const xMin = Number(visibleRegion.start);
    const xMax = Number(visibleRegion.end);
    const plotWidth = canvasWidth - margin.left * 2;
    const bump = margin.bump ?? 11;
    const plotLeft = margin.left;
    const titleBlock =
        VKS_ANNO_BIOSAMPLE_TITLE_H + VKS_ANNO_BIOSAMPLE_TITLE_GAP;
    const plotTop = margin.top + titleBlock + VKS_ANNO_TRACK_STATS_HEADER;
    const plotHeight = tissues.length * VKS_ANNO_TRACK_PER_TISSUE;
    const axisGap = VKS_ANNO_TRACK_X_AXIS_GAP;
    // Match workspace canvas: full bottom margin so tick labels are not clipped.
    const canvasHeight =
        plotTop + plotHeight + axisGap + Math.max(margin.bottom, bump * 4 + 28);
    const foldColumnLeft = plotLeft + plotWidth + VKS_ANNO_TRACK_FOLD_GAP;
    const xPosByPixel = plotWidth / (xMax - xMin || 1);

    const doc = createSvgDocument({
        width: canvasWidth,
        height: canvasHeight,
        background: "#ffffff",
    });

    doc.append(
        svgText(
            {
                x: 12,
                y: margin.top + 22,
                "text-anchor": "start",
                "font-family": "Arial, sans-serif",
                "font-size": 26,
                "font-weight": 700,
                fill: "#333333",
            },
            annotation
        )
    );

    doc.append(
        svgText(
            {
                x: foldColumnLeft,
                y: margin.top + titleBlock + VKS_ANNO_TRACK_STATS_HEADER / 2,
                "text-anchor": "start",
                "dominant-baseline": "middle",
                "font-family": "Arial, sans-serif",
                "font-size": 22,
                fill: "#000000",
            },
            "Fold"
        )
    );

    doc.append(
        svgTrackHighlightBands({
            intervals: recombPeakIntervals,
            visibleRegion,
            margin,
            plotWidth,
            plotHeight,
            bandTop: plotTop,
            bandHeight: plotHeight,
        })
    );

    tissues.forEach((tissue, tissueIndex) => {
        const y = plotTop + tissueIndex * VKS_ANNO_TRACK_PER_TISSUE;
        if (tissueIndex % 2 === 0) {
            doc.append(
                svgRect({
                    x: plotLeft,
                    y,
                    width: plotWidth,
                    height: VKS_ANNO_TRACK_PER_TISSUE,
                    fill: "#00000010",
                    stroke: "none",
                })
            );
        }

        const regionList = Array.isArray(tissueMap[tissue]?.region)
            ? tissueMap[tissue].region
            : [];
        regionList
            .filter((region) =>
                regionPassesGeMethodSourceFilter(region, {
                    selectedMethods,
                    selectedSources,
                })
            )
            .forEach((region) => {
                const start = Number(region.start);
                const end = Number(region.end);
                if (
                    Number.isNaN(start) ||
                    Number.isNaN(end) ||
                    end < xMin ||
                    start > xMax
                ) {
                    return;
                }
                const x1 =
                    plotLeft + (Math.max(start, xMin) - xMin) * xPosByPixel;
                const x2 =
                    plotLeft + (Math.min(end, xMax) - xMin) * xPosByPixel;
                doc.append(
                    svgRect({
                        x: Math.max(plotLeft, x1),
                        y,
                        width: Math.max(2, x2 - x1),
                        height: VKS_ANNO_TRACK_PER_TISSUE - 1,
                        fill: VKS_GE_TRACK_REGION_COLOR,
                        stroke: "none",
                    })
                );
            });

        doc.append(
            svgText(
                {
                    x: 10,
                    y: y + VKS_ANNO_TRACK_PER_TISSUE / 2,
                    "text-anchor": "start",
                    "dominant-baseline": "middle",
                    "font-family": "Arial, sans-serif",
                    "font-size": 22,
                    fill: "#000000",
                },
                truncateLabel(tissue, 18)
            )
        );

        const foldLabel = formatGeFoldLabel(geTissueStats[tissue]?.fold);
        if (foldLabel && foldLabel !== "—") {
            doc.append(
                svgText(
                    {
                        x: foldColumnLeft,
                        y: y + VKS_ANNO_TRACK_PER_TISSUE / 2,
                        "text-anchor": "start",
                        "dominant-baseline": "middle",
                        "font-family": "Arial, sans-serif",
                        "font-size": 20,
                        fill: "#333333",
                    },
                    foldLabel
                )
            );
        }
    });

    const axisY = plotTop + plotHeight + axisGap;
    doc.append(
        svgLine({
            x1: plotLeft - bump,
            y1: plotTop,
            x2: plotLeft - bump,
            y2: axisY,
            stroke: "#000000",
            "stroke-width": 1,
        }),
        svgLine({
            x1: plotLeft - bump,
            y1: axisY,
            x2: plotLeft + plotWidth,
            y2: axisY,
            stroke: "#000000",
            "stroke-width": 1,
        })
    );
    const xStep = Math.ceil((xMax - xMin) / 5);
    const xTickDistance = plotWidth / 5;
    const xGap = xMax - xMin;
    const xDecimal = xGap <= 1 ? 2 : xGap <= 50 ? 1 : 0;
    for (let i = 0; i < 6; i += 1) {
        const tickX = plotLeft + i * xTickDistance;
        doc.append(
            svgLine({
                x1: tickX,
                y1: axisY,
                x2: tickX,
                y2: axisY + bump,
                stroke: "#000000",
                "stroke-width": 1,
            }),
            svgText(
                {
                    x: tickX,
                    y: axisY + bump * 3,
                    "text-anchor": "middle",
                    "font-family": "Arial, sans-serif",
                    "font-size": 22,
                    fill: "#000000",
                },
                formatAxisTick(xMin + i * xStep, xDecimal, utils)
            )
        );
    }

    doc.append(
        svgPlotMarkerLines({
            starredVariants: plotMarkers?.starredVariants || [],
            positionMarkers: plotMarkers?.positionMarkers || [],
            visibleRegion,
            margin,
            plotWidth,
            plotHeight: VKS_ANNO_TRACK_STATS_HEADER + plotHeight + axisGap,
        })
    );

    return {
        svg: serializeSvg(doc),
        width: canvasWidth,
        height: canvasHeight,
    };
}

export function exportAnnotationTracksSvg(options = {}) {
    const geState = options.globalEnrichmentState || {};
    const annoData = geState.annoData || {};
    const annotationIds =
        Array.isArray(options.annotationIds) && options.annotationIds.length
            ? options.annotationIds
            : Array.isArray(geState.selectedAnnotations) &&
                geState.selectedAnnotations.length
              ? geState.selectedAnnotations
              : Object.keys(annoData);
    const visibleRegion = options.visibleRegion;
    const margin = normalizePlotMargin(options.margin);
    const canvasWidth = Math.max(1, Number(options.canvasWidth) || 1800);
    if (!visibleRegion || !annotationIds.length) {
        return null;
    }

    const phenotype = resolvePhenotypeName(
        options.phenotype,
        geState.geRows || []
    );
    const ancestry = options.ancestry || "Mixed";
    const selectedMethods = resolveGeFilterList(geState.selectedMethods);
    const selectedSources = resolveGeFilterList(geState.selectedSources);
    const pValueMax =
        geState.geTrackPValueMax != null
            ? geState.geTrackPValueMax
            : GE_TRACK_P_VALUE_MAX;

    const panels = annotationIds
        .map((annotation) => {
            const tissueMap = annoData[annotation];
            if (!tissueMap || typeof tissueMap !== "object") {
                return null;
            }
            const geTissueStats = buildGeTissueStatsForAnnotation({
                geRows: geState.geRows || [],
                annotation,
                phenotype,
                ancestry,
            });
            const part = exportOneAnnotationTrackSvg({
                annotation,
                tissueMap,
                geTissueStats,
                visibleRegion,
                margin,
                canvasWidth,
                recombPeakIntervals: options.recombPeakIntervals || [],
                plotMarkers: options.plotMarkers,
                selectedMethods,
                selectedSources,
                llmRelevance: geState.llmRelevance,
                enabledMutedAnnotationTissues:
                    geState.enabledMutedAnnotationTissues || {},
                disabledAnnotationTissues:
                    geState.disabledAnnotationTissues || {},
                tissueTrackSort: geState.tissueTrackSort || "alphabetical",
                pValueMax,
                utils: options.utils,
            });
            if (!part) {
                return null;
            }
            return {
                id: annotation,
                label: annotation,
                ...part,
            };
        })
        .filter(Boolean);

    return panels;
}

/**
 * Stacked GE figure (scatter + all annotation tracks). Prefer
 * exportGlobalEnrichmentSectionParts for separate download files.
 */
export function exportGlobalEnrichmentSectionSvg(options = {}) {
    const scatter = exportGlobalEnrichmentScatterSvg(options);
    const tracks = exportAnnotationTracksSvg(options);
    return stackSvgDocuments(
        [scatter, ...tracks].filter(Boolean),
        { gap: 12 }
    );
}

/**
 * GE export as separate named parts: scatter + one file per annotation track.
 * @returns {{ id: string, label: string, svg: string, width: number, height: number }[]}
 */
export function exportGlobalEnrichmentSectionParts(options = {}) {
    const parts = [];
    const scatter = exportGlobalEnrichmentScatterSvg(options);
    if (scatter?.svg) {
        parts.push({
            id: "scatter",
            label: "Enrichment scatter",
            ...scatter,
        });
    }
    const tracks = exportAnnotationTracksSvg(options);
    tracks.forEach((track) => {
        if (track?.svg) {
            parts.push(track);
        }
    });
    return parts;
}
