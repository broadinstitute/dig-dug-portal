/**
 * Native SVG exporter for the genes track.
 */

import { geneColorForGene } from "./variantSifterGenesColors.js";
import {
    computeGenesTrackCanvasHeight,
    computeRegionPlotWidth,
    layoutGenesInLanes,
    VKS_GENE_TRACK_ROW_HEIGHT,
} from "./variantSifterGenesTrackRender.js";
import { normalizePlotMargin } from "./variantSifterPlotShared.js";
import {
    createSvgDocument,
    serializeSvg,
    svgLine,
    svgRect,
    svgText,
} from "./variantSifterSvg.js";

const STRAND_RIGHT = "\u{2192}";
const STRAND_LEFT = "\u{2190}";

function formatGeneLabel(gene) {
    if (gene.strand === "+") {
        return `${gene.gene_name} ${STRAND_RIGHT}`;
    }
    return `${STRAND_LEFT} ${gene.gene_name}`;
}

function svgGeneExons(gene, xMin, xMax, xStart, xPosByPixel, yPos, color) {
    if (!Array.isArray(gene.exons)) {
        return "";
    }
    return gene.exons
        .map((exon) => {
            if (exon.start >= xMax || exon.end <= xMin) {
                return "";
            }
            const xonStartPos =
                exon.start > xMin
                    ? xStart + (exon.start - xMin) * xPosByPixel
                    : xStart;
            const xonEndPos =
                exon.end < xMax
                    ? xStart + (exon.end - xMin) * xPosByPixel
                    : xStart + (xMax - xMin) * xPosByPixel;
            const xonWidth = Math.max(1, xonEndPos - xonStartPos);
            return svgRect({
                x: xonStartPos,
                y: yPos + 10,
                width: xonWidth,
                height: 20,
                fill: color,
                stroke: "none",
            });
        })
        .join("");
}

export function exportGenesTrackSvg(options = {}) {
    const genes = Array.isArray(options.genes) ? options.genes : [];
    const visibleRegion = options.visibleRegion;
    const margin = normalizePlotMargin(options.margin);
    const canvasWidth = Math.max(1, Number(options.canvasWidth) || 1800);
    const colorByGeneType = options.colorByGeneType || {};

    if (!visibleRegion || !genes.length) {
        return null;
    }

    const xMin = Number(visibleRegion.start);
    const xMax = Number(visibleRegion.end);
    const plotWidth = computeRegionPlotWidth(canvasWidth, margin);
    const xStart = margin.left;
    const xPosByPixel = plotWidth / (xMax - xMin || 1);
    const { layouts, laneCount } = layoutGenesInLanes(
        genes,
        xMin,
        xMax,
        xStart,
        xPosByPixel
    );
    if (!laneCount) {
        return null;
    }

    const canvasHeight = computeGenesTrackCanvasHeight(margin, laneCount);
    const doc = createSvgDocument({
        width: canvasWidth,
        height: canvasHeight,
        background: "#ffffff",
    });

    layouts.forEach(({ gene, lane, xStartPos, xEndPos }) => {
        const yPos = margin.top + lane * VKS_GENE_TRACK_ROW_HEIGHT;
        const color = geneColorForGene(gene, colorByGeneType);
        doc.append(
            svgText(
                {
                    x: xStartPos + (xEndPos - xStartPos) / 2,
                    y: yPos,
                    "text-anchor": "middle",
                    "font-family": "Arial, sans-serif",
                    "font-size": 24,
                    "font-style": "italic",
                    "font-weight": 700,
                    fill: color,
                },
                formatGeneLabel(gene)
            )
        );
        doc.append(
            svgLine({
                x1: xStartPos,
                y1: yPos + 20,
                x2: xEndPos,
                y2: yPos + 20,
                stroke: color,
                "stroke-width": 1,
            })
        );
        doc.append(
            svgGeneExons(gene, xMin, xMax, xStart, xPosByPixel, yPos, color)
        );
    });

    return {
        svg: serializeSvg(doc),
        width: canvasWidth,
        height: canvasHeight,
    };
}
