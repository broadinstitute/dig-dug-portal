/**
 * Native SVG exporter for V2G / S2G gene-link tracks.
 */

import {
    buildV2gRenderData,
    collectGenesFromTissueData,
    collectMethodsFromTissueData,
    VKS_V2G_METHOD_COLORS,
} from "./variantSifterV2gData.js";
import { normalizePlotMargin } from "./variantSifterPlotShared.js";
import {
    createSvgDocument,
    serializeSvg,
    svgLine,
    svgRect,
    svgText,
} from "./variantSifterSvg.js";

const SPACE_BY = 20;

function formatAxisTick(position, xMaxMinGap) {
    const decimals = xMaxMinGap <= 1 ? 2 : xMaxMinGap <= 50 ? 1 : 0;
    let label = Number(position);
    if (Number.isNaN(label)) {
        return "";
    }
    if (decimals === 0) {
        label = Math.round(label);
    } else {
        label = Number(label.toFixed(decimals));
    }
    if (label >= 100000) {
        return `${Math.round(label * 0.001)}k`;
    }
    return String(label);
}

export function exportV2gTracksSvg(options = {}) {
    const v2gState = options.v2gState || {};
    const tissueData = v2gState.tissueData || {};
    const renderData =
        options.renderData ||
        buildV2gRenderData(
            tissueData,
            v2gState.deselectedMethods || [],
            v2gState.deselectedGenes || [],
            v2gState.deselectedTissues || [],
            v2gState.deselectedBiosamples || []
        );
    const visibleRegion = options.visibleRegion;
    const margin = normalizePlotMargin(options.margin);
    const canvasWidth = Math.max(1, Number(options.canvasWidth) || 1800);
    const methodColors = options.methodColors || VKS_V2G_METHOD_COLORS;

    if (!visibleRegion) {
        return null;
    }

    const regionStart = Number(visibleRegion.start);
    const regionEnd = Number(visibleRegion.end);
    const plotWidth = canvasWidth - margin.left * 2;
    const methodsArr = collectMethodsFromTissueData(tissueData);
    const genesArr = collectGenesFromTissueData(tissueData);
    const tissues = Object.keys(renderData).sort();
    if (!tissues.length || plotWidth <= 0 || regionEnd <= regionStart) {
        return null;
    }

    const tissueTitleH = SPACE_BY * 2;
    const btwnTissues = SPACE_BY * 5;
    const perMethod = SPACE_BY;
    const topMargin = SPACE_BY * 2;
    const bottomMargin = SPACE_BY * 4;
    const bump = margin.bump != null ? margin.bump : 11;

    let contentHeight = 0;
    tissues.forEach((tissue) => {
        contentHeight += tissueTitleH;
        const genes = renderData[tissue] || {};
        genesArr.forEach((gene) => {
            if (!genes[gene]) {
                return;
            }
            contentHeight += Object.keys(genes[gene]).length * perMethod;
        });
        contentHeight += btwnTissues;
    });
    contentHeight -= btwnTissues;
    const canvasHeight = contentHeight + topMargin + bottomMargin;
    const xPerPixel = plotWidth / (regionEnd - regionStart || 1);

    const doc = createSvgDocument({
        width: canvasWidth,
        height: canvasHeight,
        background: "#ffffff",
    });

    let renderHeight = tissueTitleH;
    tissues.forEach((tissue) => {
        const tValue = renderData[tissue] || {};
        doc.append(
            svgText(
                {
                    x: bump,
                    y: renderHeight,
                    "text-anchor": "start",
                    "font-family": "Arial, sans-serif",
                    "font-size": 28,
                    fill: "#00000075",
                },
                tissue
            )
        );

        let blockHeight = 0;
        renderHeight += perMethod;
        const blockTop = renderHeight;
        let geneIndex = 0;

        genesArr.forEach((gKey) => {
            if (!tValue[gKey]) {
                return;
            }
            const gValue = tValue[gKey];
            doc.append(
                svgText(
                    {
                        x: bump,
                        y: renderHeight + perMethod,
                        "text-anchor": "start",
                        "font-family": "Arial, sans-serif",
                        "font-size": 24,
                        fill: "#000",
                    },
                    gKey
                )
            );
            const methodCount = Object.keys(gValue).length;
            if (geneIndex % 2 === 0) {
                doc.append(
                    svgRect({
                        x: margin.left,
                        y: renderHeight,
                        width: plotWidth,
                        height: perMethod * methodCount,
                        fill: "#00000010",
                        stroke: "none",
                    })
                );
            }

            methodsArr.forEach((mKey) => {
                if (!gValue[mKey]) {
                    return;
                }
                const mValue = gValue[mKey];
                const colorIndex = methodsArr.indexOf(mKey);
                const methodColor =
                    methodColors[colorIndex % methodColors.length];
                mValue.forEach((m) => {
                    if (!(m.start <= regionEnd && m.end >= regionStart)) {
                        return;
                    }
                    let xPosStart =
                        (m.start - regionStart) * xPerPixel + margin.left;
                    xPosStart = Math.max(margin.left, xPosStart);
                    let xPosEnd =
                        (m.end - regionStart) * xPerPixel + margin.left;
                    xPosEnd = Math.min(margin.left + plotWidth, xPosEnd);
                    const xPosWidth = Math.max(2, xPosEnd - xPosStart);
                    doc.append(
                        svgRect({
                            x: xPosStart,
                            y: renderHeight,
                            width: xPosWidth,
                            height: perMethod - 2,
                            fill: methodColor,
                            stroke: "none",
                        })
                    );
                });
                renderHeight += perMethod;
                blockHeight += perMethod;
            });
            geneIndex += 1;
        });

        // Axis under tissue block
        const axisY = blockTop + blockHeight;
        doc.append(
            svgLine({
                x1: margin.left - bump,
                y1: blockTop,
                x2: margin.left - bump,
                y2: axisY + bump,
                stroke: "#000",
                "stroke-width": 1,
            }),
            svgLine({
                x1: margin.left + plotWidth + bump,
                y1: blockTop,
                x2: margin.left + plotWidth + bump,
                y2: axisY + bump,
                stroke: "#000",
                "stroke-width": 1,
            }),
            svgLine({
                x1: margin.left - bump,
                y1: axisY + bump,
                x2: margin.left + plotWidth + bump,
                y2: axisY + bump,
                stroke: "#000",
                "stroke-width": 1,
            })
        );
        const xGap = regionEnd - regionStart;
        const xStep = Math.ceil(xGap / 5);
        const xTickDistance = plotWidth / 5;
        for (let i = 0; i < 6; i += 1) {
            const tickX = margin.left + i * xTickDistance;
            doc.append(
                svgLine({
                    x1: tickX,
                    y1: axisY + bump,
                    x2: tickX,
                    y2: axisY + bump * 2,
                    stroke: "#000",
                    "stroke-width": 1,
                }),
                svgText(
                    {
                        x: tickX,
                        y: axisY + bump * 4,
                        "text-anchor": "middle",
                        "font-family": "Arial, sans-serif",
                        "font-size": 24,
                        fill: "#000",
                    },
                    formatAxisTick(regionStart + i * xStep, xGap)
                )
            );
        }

        renderHeight += btwnTissues;
    });

    return {
        svg: serializeSvg(doc),
        width: canvasWidth,
        height: canvasHeight,
    };
}
