/**
 * SVG twins of canvas plot primitives in variantSifterPlotShared.js.
 * Keep layout math identical so export matches on-screen plots.
 */

import {
    VKS_DEFAULT_DOT_RADIUS,
    VKS_LD_BG_COLORS,
    VKS_LD_REFERENCE_COLOR,
    VKS_TRACK_HIGHLIGHT_BAND_FILL,
} from "./variantSifterPlotShared.js";
import {
    svgCircle,
    svgGroup,
    svgLine,
    svgPath,
    svgPolygon,
    svgRect,
    svgText,
} from "./variantSifterSvg.js";

export function svgPlotDot(xPos, yPos, color, width = VKS_DEFAULT_DOT_RADIUS) {
    return svgCircle({
        cx: xPos,
        cy: yPos,
        r: width,
        fill: color || "#00000030",
        stroke: "none",
    });
}

export function svgDiamond(xPos, yPos, color = VKS_LD_REFERENCE_COLOR) {
    const width = 18;
    const height = 24;
    const points = [
        `${xPos},${yPos - height / 2}`,
        `${xPos - width / 2},${yPos}`,
        `${xPos},${yPos + height / 2}`,
        `${xPos + width / 2},${yPos}`,
    ].join(" ");
    return svgPolygon({
        points,
        fill: color,
        stroke: "#824099",
        "stroke-width": 1,
    });
}

export function svgStarDot(xPos, yPos, color) {
    const spikes = 5;
    const outer = 10;
    const inner = 6;
    let rot = (Math.PI / 2) * 3;
    const step = Math.PI / spikes;
    const parts = [];
    parts.push(`M ${xPos} ${yPos - outer}`);
    for (let i = 0; i < spikes; i += 1) {
        parts.push(
            `L ${xPos + Math.cos(rot) * outer} ${yPos + Math.sin(rot) * outer}`
        );
        rot += step;
        parts.push(
            `L ${xPos + Math.cos(rot) * inner} ${yPos + Math.sin(rot) * inner}`
        );
        rot += step;
    }
    parts.push("Z");
    return svgPath({
        d: parts.join(" "),
        fill: color || "#000",
        stroke: color || "#000",
        "stroke-width": 1,
    });
}

export function svgTrackHighlightBands(options) {
    const {
        intervals,
        visibleRegion,
        margin,
        plotWidth,
        plotHeight,
        bandTop = null,
        bandHeight = null,
        fillStyle = VKS_TRACK_HIGHLIGHT_BAND_FILL,
    } = options;

    if (!intervals?.length || !visibleRegion || !plotWidth || !plotHeight) {
        return "";
    }

    const xMin = Number(visibleRegion.start);
    const xMax = Number(visibleRegion.end);
    const xSpan = xMax - xMin;
    if (!xSpan) {
        return "";
    }

    const xPosByPixel = plotWidth / xSpan;
    const top = bandTop ?? margin.top;
    const height = bandHeight ?? plotHeight;
    const minWidthPx = 4;
    const clips = [];
    intervals.forEach(({ start, end }) => {
        const x1 = margin.left + (start - xMin) * xPosByPixel;
        const x2 = margin.left + (end - xMin) * xPosByPixel;
        const rawWidth = x2 - x1;
        const width = Math.max(rawWidth, minWidthPx);
        const x = rawWidth < minWidthPx ? (x1 + x2) / 2 - minWidthPx / 2 : x1;
        clips.push(
            svgRect({
                x,
                y: top,
                width,
                height,
                fill: fillStyle,
                stroke: "none",
            })
        );
    });
    const clipId = `vks-band-clip-${Math.round(margin.left)}-${Math.round(plotWidth)}`;
    return (
        `<defs><clipPath id="${clipId}">` +
        svgRect({
            x: margin.left,
            y: top,
            width: plotWidth,
            height,
        }) +
        `</clipPath></defs>` +
        svgGroup({ "clip-path": `url(#${clipId})` }, clips.join(""))
    );
}

export function svgRecombinationLine(
    margin,
    plotWidth,
    plotHeight,
    region,
    recombData
) {
    if (!recombData?.position?.length || !region) {
        return "";
    }

    const xPixel = plotWidth / (region.end - region.start || 1);
    const yPixel = plotHeight / 100;
    const plotLeft = margin.left;
    const plotTop = margin.top;
    const regionStart = region.start;
    const regionEnd = region.end;
    const segments = [];

    recombData.position.forEach((xPos, index) => {
        if (index >= recombData.position.length - 1) {
            return;
        }
        const nextX = recombData.position[index + 1];
        if (nextX < regionStart && xPos < regionStart) {
            return;
        }
        if (xPos > regionEnd && nextX > regionEnd) {
            return;
        }
        const x1 = plotLeft + (xPos - regionStart) * xPixel;
        const y1 = plotTop + plotHeight - recombData.recomb_rate[index] * yPixel;
        const x2 = plotLeft + (nextX - regionStart) * xPixel;
        const y2 =
            plotTop + plotHeight - recombData.recomb_rate[index + 1] * yPixel;
        segments.push(
            svgLine({
                x1,
                y1,
                x2,
                y2,
                stroke: "#007BFF",
                "stroke-width": 1,
                fill: "none",
            })
        );
    });

    const clipId = `vks-recomb-clip-${Math.round(plotLeft)}-${Math.round(plotWidth)}`;
    return (
        `<defs><clipPath id="${clipId}">` +
        svgRect({
            x: plotLeft,
            y: plotTop,
            width: plotWidth,
            height: plotHeight,
        }) +
        `</clipPath></defs>` +
        svgGroup({ "clip-path": `url(#${clipId})` }, segments.join(""))
    );
}

export function svgRefVariantRsidLabel(
    xPos,
    yPos,
    label,
    color = VKS_LD_REFERENCE_COLOR
) {
    const text = String(label || "").trim();
    if (!text) {
        return "";
    }
    const labelX = xPos + 14;
    const labelY = yPos - 12;
    const approxWidth = Math.max(40, text.length * 11);
    const height = 18;
    return (
        svgRect({
            x: labelX - 3,
            y: labelY - height + 2,
            width: approxWidth + 6,
            height,
            fill: "rgba(255,255,255,0.9)",
            stroke: "none",
        }) +
        svgText(
            {
                x: labelX,
                y: labelY,
                "text-anchor": "start",
                "dominant-baseline": "ideographic",
                "font-family": "sans-serif",
                "font-size": 20,
                "font-weight": 700,
                fill: color,
            },
            text
        )
    );
}

function formatAxisTickValue(value, decimalPlaces, utils) {
    if (utils?.Formatters?.decimalFormatter) {
        return utils.Formatters.decimalFormatter(value, decimalPlaces);
    }
    return String(Math.round(value));
}

export function svgPlotAxis(options) {
    const {
        margin,
        plotWidth,
        plotHeight,
        yMin,
        yMax,
        xMin,
        xMax,
        type,
        utils,
        yAxisLabel = "-log10(p-value)",
        xAxisLabel = "Chromosome",
        ldBackground = false,
    } = options;

    const bump = margin.bump ?? 10;
    const yMaxMinGap = yMax - yMin;
    const yDecimal = yMaxMinGap <= 1 ? 2 : yMaxMinGap <= 50 ? 1 : 0;
    const xMaxMinGap = xMax - xMin;
    const xDecimal = xMaxMinGap <= 1 ? 2 : xMaxMinGap <= 50 ? 1 : 0;
    const recomXpos = Math.round(margin.left + plotWidth + bump);
    const parts = [];

    if (type === "ld" && ldBackground) {
        const xBGDistance = plotWidth / 5;
        for (let i = 0; i < 5; i += 1) {
            const bgXPos = Math.floor(margin.left + i * xBGDistance);
            parts.push(
                svgRect({
                    x: bgXPos,
                    y: margin.top,
                    width: xBGDistance - 1,
                    height: plotHeight,
                    fill: VKS_LD_BG_COLORS[i],
                    stroke: "none",
                })
            );
        }
    }

    parts.push(
        svgLine({
            x1: margin.left - bump,
            y1: margin.top,
            x2: margin.left - bump,
            y2: plotHeight + margin.top + bump,
            stroke: "#000000",
            "stroke-width": 1,
        })
    );

    if (type === "asso") {
        parts.push(
            svgLine({
                x1: recomXpos,
                y1: margin.top,
                x2: recomXpos,
                y2: plotHeight + margin.top + bump,
                stroke: "#000000",
                "stroke-width": 1,
            })
        );
    }

    parts.push(
        svgLine({
            x1: margin.left - bump,
            y1: plotHeight + margin.top + bump,
            x2:
                type === "asso"
                    ? plotWidth + margin.left + bump
                    : plotWidth + margin.left,
            y2: plotHeight + margin.top + bump,
            stroke: "#000000",
            "stroke-width": 1,
        })
    );

    const yStep = (yMax - yMin) / 5;
    const yTickDistance = plotHeight / 5;
    for (let i = 0; i < 6; i += 1) {
        const tickYPos = margin.top + i * yTickDistance;
        const adjTickYPos = Math.floor(tickYPos);
        parts.push(
            svgLine({
                x1: margin.left - bump * 2,
                y1: adjTickYPos,
                x2: margin.left - bump,
                y2: adjTickYPos,
                stroke: "#000000",
                "stroke-width": 1,
            })
        );
        let tickValue = formatAxisTickValue(yMin + i * yStep, yDecimal, utils);
        if (yMaxMinGap >= 100000) {
            tickValue += "k";
        }
        parts.push(
            svgText(
                {
                    x: margin.left - bump * 3,
                    y: margin.top + plotHeight + bump - i * yTickDistance,
                    "text-anchor": "end",
                    "dominant-baseline": "middle",
                    "font-family": "Arial, sans-serif",
                    "font-size": 24,
                    fill: "#000000",
                },
                tickValue
            )
        );
    }

    if (type === "asso") {
        const recombStep = 20;
        for (let i = 0; i < 6; i += 1) {
            const tickYPos = margin.top + i * yTickDistance;
            const adjTickYPos = Math.floor(tickYPos);
            parts.push(
                svgLine({
                    x1: recomXpos,
                    y1: adjTickYPos,
                    x2: recomXpos + bump,
                    y2: adjTickYPos,
                    stroke: "#000000",
                    "stroke-width": 1,
                })
            );
            parts.push(
                svgText(
                    {
                        x: margin.left + plotWidth + bump * 3,
                        y: margin.top + plotHeight + 5 - i * yTickDistance,
                        "text-anchor": "start",
                        "dominant-baseline": "middle",
                        "font-family": "Arial, sans-serif",
                        "font-size": 24,
                        fill: "#000000",
                    },
                    String(i * recombStep)
                )
            );
        }
    }

    const xStep =
        type === "asso" || type === "cs" ? Math.ceil((xMax - xMin) / 5) : 0.2;
    const xTickDistance = plotWidth / 5;
    for (let i = 0; i < 6; i += 1) {
        const tickXPos = margin.left + i * xTickDistance;
        const adjTickXPos = Math.floor(tickXPos);
        parts.push(
            svgLine({
                x1: adjTickXPos,
                y1: margin.top + plotHeight + bump,
                x2: adjTickXPos,
                y2: margin.top + plotHeight + bump * 2,
                stroke: "#000000",
                "stroke-width": 1,
            })
        );
        let positionLabel = formatAxisTickValue(
            xMin + i * xStep,
            xDecimal,
            utils
        );
        if ((type === "asso" || type === "cs") && Number(positionLabel) >= 100000) {
            positionLabel = `${Math.round(Number(positionLabel) * 0.001)}k`;
        }
        parts.push(
            svgText(
                {
                    x: adjTickXPos,
                    y: margin.top + plotHeight + bump * 4,
                    "text-anchor": "middle",
                    "font-family": "Arial, sans-serif",
                    "font-size": 24,
                    fill: "#000000",
                },
                positionLabel
            )
        );
    }

    const yLabelX = bump + 24;
    const yLabelY = margin.top + plotHeight / 2;
    parts.push(
        svgText(
            {
                x: yLabelX,
                y: yLabelY,
                transform: `rotate(-90 ${yLabelX} ${yLabelY})`,
                "text-anchor": "middle",
                "font-family": "Arial, sans-serif",
                "font-size": 24,
                fill: "#000000",
            },
            yAxisLabel
        )
    );

    if (type === "asso") {
        const rx = margin.left * 2 + plotWidth - (bump + 24);
        parts.push(
            svgText(
                {
                    x: rx,
                    y: yLabelY,
                    transform: `rotate(-90 ${rx} ${yLabelY})`,
                    "text-anchor": "middle",
                    "font-family": "Arial, sans-serif",
                    "font-size": 24,
                    fill: "#000000",
                },
                "Recombination Rate (cM/Mb)"
            )
        );
    }

    if (xAxisLabel) {
        parts.push(
            svgText(
                {
                    x: plotWidth / 2 + margin.left,
                    y: margin.top + margin.bottom + plotHeight - 24,
                    "text-anchor": "middle",
                    "font-family": "Arial, sans-serif",
                    "font-size": 24,
                    fill: "#000000",
                },
                xAxisLabel
            )
        );
    }

    return parts.join("");
}
