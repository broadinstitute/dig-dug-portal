/**
 * Pure association region plot draw (Canvas2D). Extracted from
 * VariantSifterAssociationRegionPlot.vue so export can reuse the same layout.
 */

import {
    isVariantStarred,
    renderGeneRegionXAxisBands,
    renderLivePositionGuideline,
    renderPlotMarkerLines,
    renderStarDot,
    renderXAxisBandHoverHighlight,
} from "./variantSifterPlotMarkers.js";
import {
    associationRowRsidLabel,
    computeNegLog10Extents,
    getInternalPlotHeight,
    getLdDotColor,
    normalizePlotMargin,
    renderDiamond,
    renderPlotAxis,
    renderPlotDot,
    renderRecombinationLine,
    renderRefVariantRsidLabel,
    renderTrackHighlightBands,
    resolveRowLdScore,
    setupPlotCanvas,
    VKS_LD_REFERENCE_COLOR,
    VKS_PLOT_DISPLAY_HEIGHT,
} from "./variantSifterPlotShared.js";

export function buildAssociationRegionPlotLayout(options = {}) {
    const margin = normalizePlotMargin(options.margin);
    const canvasWidth = Math.max(1, Number(options.canvasWidth) || 1800);
    const plotHeight =
        options.plotHeight != null
            ? Number(options.plotHeight)
            : getInternalPlotHeight(VKS_PLOT_DISPLAY_HEIGHT);
    const plotWidth = canvasWidth - margin.left * 2;
    const canvasHeight = plotHeight + margin.top + margin.bottom;
    const plotRows = Array.isArray(options.plotRows) ? options.plotRows : [];
    const { yMin, yMax } =
        options.yExtents || computeNegLog10Extents(plotRows);
    const visibleRegion = options.visibleRegion || options.region;
    return {
        margin,
        canvasWidth,
        canvasHeight,
        plotWidth,
        plotHeight,
        yMin,
        yMax,
        visibleRegion,
        plotRows,
    };
}

/**
 * Draw association scatter onto an existing 2d context (or create from canvas).
 * Returns { dotPositions, canvasWidth, plotWidth }.
 */
export function renderAssociationRegionPlot(ctxOrCanvas, options = {}) {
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

    let ctx = ctxOrCanvas;
    if (ctxOrCanvas && typeof ctxOrCanvas.getContext === "function") {
        ctx = setupPlotCanvas(ctxOrCanvas, canvasWidth, canvasHeight);
    }
    if (!ctx || !visibleRegion || !plotRows.length || plotWidth <= 0) {
        return { dotPositions: [], canvasWidth, plotWidth, layout };
    }

    const xMin = visibleRegion.start;
    const xMax = visibleRegion.end;
    const xPosByPixel = plotWidth / (xMax - xMin || 1);
    const yPosByPixel = plotHeight / (yMax - yMin || 1);
    const xStart = margin.left;
    const yStart = margin.top + plotHeight;
    const ldScoreMap = options.ldScoreMap || new Map();
    const activeRefVariant = options.activeRefVariant || null;
    const starredVariants = options.starredVariants || [];

    renderPlotAxis(ctx, {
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
    });

    renderTrackHighlightBands(ctx, {
        intervals: options.recombPeakIntervals || [],
        visibleRegion,
        margin,
        plotWidth,
        plotHeight,
    });

    renderRecombinationLine(
        ctx,
        margin,
        plotWidth,
        plotHeight,
        visibleRegion,
        options.recombData
    );

    const dotPositions = [];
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

        dotPositions.push({
            x: xPos,
            y: yPos,
            row,
            ldScore,
        });

        if (isRef) {
            renderDiamond(ctx, xPos, yPos, VKS_LD_REFERENCE_COLOR);
            renderRefVariantRsidLabel(
                ctx,
                xPos,
                yPos,
                associationRowRsidLabel(row)
            );
        } else if (isStarred) {
            renderStarDot(ctx, xPos, yPos, dotColor);
        } else {
            renderPlotDot(ctx, xPos, yPos, dotColor);
        }
    });

    renderPlotMarkerLines(ctx, {
        starredVariants,
        positionMarkers: options.positionMarkers || [],
        visibleRegion,
        margin,
        plotWidth,
        plotHeight,
        canvasHeight,
    });

    renderGeneRegionXAxisBands(ctx, {
        geneRegionMarkers: options.geneRegionMarkers || [],
        visibleRegion,
        margin,
        plotWidth,
        plotHeight,
        canvasHeight,
    });

    if (options.xAxisBandHover && options.livePositionMarkerX != null) {
        renderXAxisBandHoverHighlight(ctx, {
            margin,
            plotWidth,
            plotHeight,
            canvasHeight,
        });
        renderLivePositionGuideline(ctx, options.livePositionMarkerX, {
            margin,
            plotHeight,
        });
    }

    return { dotPositions, canvasWidth, plotWidth, layout };
}
