/**
 * Native SVG exporter for the association region scatter plot.
 */

import { isVariantStarred } from "./variantSifterPlotMarkers.js";
import {
    associationRowRsidLabel,
    getLdDotColor,
    resolveRowLdScore,
    VKS_LD_REFERENCE_COLOR,
} from "./variantSifterPlotShared.js";
import { buildAssociationRegionPlotLayout } from "./variantSifterAssociationRegionPlotRender.js";
import {
    svgDiamond,
    svgPlotAxis,
    svgPlotDot,
    svgRecombinationLine,
    svgRefVariantRsidLabel,
    svgStarDot,
    svgTrackHighlightBands,
} from "./variantSifterPlotSvg.js";
import { createSvgDocument, serializeSvg, svgLine, svgCircle } from "./variantSifterSvg.js";
import {
    VKS_POSITION_MARKER_COLOR,
    VKS_STAR_LINE_COLOR,
} from "./variantSifterPlotMarkers.js";
import { genomicPositionToCanvasX } from "./variantSifterPlotMarkers.js";

function svgPlotMarkerLines(options) {
    const {
        starredVariants = [],
        positionMarkers = [],
        visibleRegion,
        margin,
        plotWidth,
        plotHeight,
        starLineColor = VKS_STAR_LINE_COLOR,
        positionLineColor = VKS_POSITION_MARKER_COLOR,
    } = options;
    if (!visibleRegion || !margin || !plotWidth || !plotHeight) {
        return "";
    }
    const yTop = margin.top - margin.bump * 3;
    const yBottom = margin.top + plotHeight + margin.bump * 3;
    const parts = [];
    starredVariants.forEach((star) => {
        const position = Number(star.position ?? star.row?.Position);
        if (!Number.isFinite(position)) {
            return;
        }
        const xPos = genomicPositionToCanvasX(
            position,
            visibleRegion,
            margin,
            plotWidth
        );
        parts.push(
            svgLine({
                x1: xPos,
                y1: yTop,
                x2: xPos,
                y2: yBottom,
                stroke: starLineColor,
                "stroke-width": 3,
                "stroke-dasharray": "6 2",
            }),
            svgCircle({
                cx: xPos,
                cy: yBottom,
                r: 5,
                fill: starLineColor,
            })
        );
    });
    positionMarkers.forEach((position) => {
        const xPos = genomicPositionToCanvasX(
            position,
            visibleRegion,
            margin,
            plotWidth
        );
        parts.push(
            svgLine({
                x1: xPos,
                y1: yTop,
                x2: xPos,
                y2: yBottom,
                stroke: positionLineColor,
                "stroke-width": 1,
                "stroke-dasharray": "6 2",
            }),
            svgCircle({
                cx: xPos,
                cy: yBottom,
                r: 5,
                fill: positionLineColor,
            })
        );
    });
    return parts.join("");
}

export function exportAssociationRegionPlotSvg(options = {}) {
    const layout = buildAssociationRegionPlotLayout(options);
    const {
        margin,
        canvasWidth,
        canvasHeight,
        plotWidth,
        plotHeight,
        yMin,
        yMax,
        visibleRegion,
        plotRows,
    } = layout;

    if (!visibleRegion || !plotRows.length || plotWidth <= 0) {
        return null;
    }

    const doc = createSvgDocument({
        width: canvasWidth,
        height: canvasHeight,
        background: "#ffffff",
    });

    const xMin = visibleRegion.start;
    const xMax = visibleRegion.end;
    const xPosByPixel = plotWidth / (xMax - xMin || 1);
    const yPosByPixel = plotHeight / (yMax - yMin || 1);
    const xStart = margin.left;
    const yStart = margin.top + plotHeight;
    const ldScoreMap = options.ldScoreMap || new Map();
    const activeRefVariant = options.activeRefVariant || null;
    const starredVariants = options.starredVariants || [];

    doc.append(
        svgPlotAxis({
            margin,
            plotWidth,
            plotHeight,
            yMin,
            yMax,
            xMin,
            xMax,
            type: "asso",
            utils: options.utils,
            yAxisLabel: "-log10(p-value)",
            xAxisLabel: "",
        })
    );

    doc.append(
        svgTrackHighlightBands({
            intervals: options.recombPeakIntervals || [],
            visibleRegion,
            margin,
            plotWidth,
            plotHeight,
        })
    );

    doc.append(
        svgRecombinationLine(
            margin,
            plotWidth,
            plotHeight,
            visibleRegion,
            options.recombData
        )
    );

    plotRows.forEach((row) => {
        const position = row.Position;
        const negLog10 = row["-log10(P-Value)"];
        if (
            position == null ||
            negLog10 == null ||
            Number.isNaN(negLog10) ||
            position < xMin ||
            position > xMax
        ) {
            return;
        }
        const xPos = xStart + (position - xMin) * xPosByPixel;
        const yPos = yStart - (negLog10 - yMin) * yPosByPixel;
        const ldScore = resolveRowLdScore(row, ldScoreMap);
        const dotColor = getLdDotColor(ldScore);
        const variantId = row["Variant ID"];
        const isRef = variantId === activeRefVariant;
        const isStarred = isVariantStarred(starredVariants, variantId);

        if (isRef) {
            doc.append(svgDiamond(xPos, yPos, VKS_LD_REFERENCE_COLOR));
            doc.append(
                svgRefVariantRsidLabel(
                    xPos,
                    yPos,
                    associationRowRsidLabel(row)
                )
            );
        } else if (isStarred) {
            doc.append(svgStarDot(xPos, yPos, dotColor));
        } else {
            doc.append(svgPlotDot(xPos, yPos, dotColor));
        }
    });

    doc.append(
        svgPlotMarkerLines({
            starredVariants,
            positionMarkers: options.positionMarkers || [],
            visibleRegion,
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

export { svgPlotMarkerLines };
