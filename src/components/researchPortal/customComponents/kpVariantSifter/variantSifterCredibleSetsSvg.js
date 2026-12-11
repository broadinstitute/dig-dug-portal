/**
 * Native SVG exporter for credible-sets PPA track.
 */

import { isVariantStarred } from "./variantSifterPlotMarkers.js";
import {
    getInternalPlotHeight,
    normalizePlotMargin,
} from "./variantSifterPlotShared.js";
import {
    VKS_CS_TRACK_DISPLAY_HEIGHT,
} from "./variantSifterCredibleSetsRender.js";
import { svgPlotMarkerLines } from "./variantSifterAssociationRegionPlotSvg.js";
import {
    svgPlotAxis,
    svgPlotDot,
    svgStarDot,
    svgTrackHighlightBands,
} from "./variantSifterPlotSvg.js";
import {
    createSvgDocument,
    serializeSvg,
    svgText,
} from "./variantSifterSvg.js";

const CS_Y_MIN = 0;
const CS_Y_MAX = 1;

export function exportCredibleSetsTrackSvg(options = {}) {
    const viewRegion = options.viewRegion || options.visibleRegion;
    const selectedSets = options.selectedSets || [];
    const margin = normalizePlotMargin(options.margin);
    const canvasWidth = Math.max(1, Number(options.canvasWidth) || 1800);
    const plotHeight = getInternalPlotHeight(VKS_CS_TRACK_DISPLAY_HEIGHT);
    const plotWidth = canvasWidth - margin.left * 2;
    const canvasHeight = margin.top + plotHeight + margin.bottom;

    if (!viewRegion || !selectedSets.length || plotWidth <= 0) {
        return null;
    }

    const xMin = Number(viewRegion.start);
    const xMax = Number(viewRegion.end);
    const xSpan = xMax - xMin;
    if (!xSpan) {
        return null;
    }

    const xPosByPixel = plotWidth / xSpan;
    const yPosByPixel = plotHeight / (CS_Y_MAX - CS_Y_MIN);
    const xStart = margin.left;
    const yStart = margin.top + plotHeight;
    const starredVariants = options.starredVariants || [];
    const colorBySetId = options.colorBySetId || {};

    const doc = createSvgDocument({
        width: canvasWidth,
        height: canvasHeight,
        background: "#ffffff",
    });

    if (options.phenotypeLabel) {
        doc.append(
            svgText(
                {
                    x: margin.bump || 11,
                    y: margin.top - 6,
                    "text-anchor": "start",
                    "font-family": "Arial, sans-serif",
                    "font-size": 24,
                    fill: "#333333",
                },
                options.phenotypeLabel
            )
        );
    }

    doc.append(
        svgPlotAxis({
            margin,
            plotWidth,
            plotHeight,
            yMin: CS_Y_MIN,
            yMax: CS_Y_MAX,
            xMin,
            xMax,
            type: "cs",
            utils: options.utils,
            yAxisLabel: "PPA",
            xAxisLabel: "",
        })
    );

    doc.append(
        svgTrackHighlightBands({
            intervals: options.recombPeakIntervals || [],
            visibleRegion: viewRegion,
            margin,
            plotWidth,
            plotHeight,
        })
    );

    let dotsInRegion = 0;
    selectedSets.forEach(
        ({ selectionKey, credibleSetId, variants, formattedVariants }) => {
            const colorKey = selectionKey || credibleSetId;
            const color = colorBySetId?.[colorKey] || "#32AFD550";
            (variants || []).forEach((variant, index) => {
                const position = Number(variant.position ?? variant.Position);
                const ppa = Number(
                    variant.PPA ?? variant.posteriorProbability ?? 0
                );
                if (Number.isNaN(position) || position < xMin || position > xMax) {
                    return;
                }
                const formattedRow =
                    formattedVariants?.[index] || {
                        "Variant ID":
                            variant?.varId || variant?.["Variant ID"] || "",
                        Position: position,
                        PPA: ppa,
                    };
                const variantId =
                    formattedRow?.["Variant ID"] ||
                    variant?.varId ||
                    variant?.["Variant ID"] ||
                    "";
                const xPos = xStart + (position - xMin) * xPosByPixel;
                const yPos = yStart - (ppa - CS_Y_MIN) * yPosByPixel;
                if (isVariantStarred(starredVariants, variantId)) {
                    doc.append(svgStarDot(xPos, yPos, color));
                } else {
                    doc.append(svgPlotDot(xPos, yPos, color));
                }
                dotsInRegion += 1;
            });
        }
    );

    if (dotsInRegion === 0) {
        doc.append(
            svgText(
                {
                    x: margin.left + plotWidth / 2,
                    y: margin.top + plotHeight / 2,
                    "text-anchor": "middle",
                    "font-family": "Arial, sans-serif",
                    "font-size": 28,
                    fill: "#666666",
                },
                "No credible variants in the visible region"
            )
        );
    }

    doc.append(
        svgPlotMarkerLines({
            starredVariants: options.plotMarkers?.starredVariants || starredVariants,
            positionMarkers: options.plotMarkers?.positionMarkers || [],
            visibleRegion: viewRegion,
            margin,
            plotWidth,
            plotHeight,
        })
    );

    return {
        svg: serializeSvg(doc),
        width: canvasWidth,
        height: canvasHeight,
    };
}
