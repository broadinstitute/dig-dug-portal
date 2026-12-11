/**
 * Compact SVG legend builders for Download Manager Include → Legends.
 */

import {
    VKS_LD_DOT_COLORS,
    VKS_LD_REFERENCE_COLOR,
    VKS_RECOMB_SIGNAL_BAND_MIN_RATE,
    VKS_TRACK_HIGHLIGHT_BAND_FILL,
} from "./variantSifterPlotShared.js";
import {
    createSvgDocument,
    serializeSvg,
    svgCircle,
    svgPolygon,
    svgRect,
    svgText,
} from "./variantSifterSvg.js";

const LD_LEGEND_ITEMS = [
    { color: VKS_LD_DOT_COLORS[5], label: "r2 == 1" },
    { color: VKS_LD_DOT_COLORS[4], label: "1 > r2 >= 0.8" },
    { color: VKS_LD_DOT_COLORS[3], label: "0.8 > r2 >= 0.6" },
    { color: VKS_LD_DOT_COLORS[2], label: "0.6 > r2 >= 0.4" },
    { color: VKS_LD_DOT_COLORS[1], label: "0.4 > r2 >= 0.2" },
    { color: VKS_LD_DOT_COLORS[0], label: "0.2 > r2 > 0" },
    { color: "#33333320", label: "No data" },
];

function estimateLabelWidth(label, fontSize) {
    return Math.ceil(String(label || "").length * fontSize * 0.55);
}

/**
 * Lay legend items out in a single horizontal row (wraps only if width is tight).
 */
function layoutLegendItemsHorizontal(items, width, { fontSize = 18, padX = 16, gap = 22 } = {}) {
    const rowHeight = Math.max(28, fontSize + 12);
    const rows = [];
    let x = padX;
    let row = [];
    const maxX = width - padX;

    items.forEach((item) => {
        const swatch = item.type === "band" ? 22 : 18;
        const itemWidth = swatch + 8 + estimateLabelWidth(item.label, fontSize);
        if (row.length && x + itemWidth > maxX) {
            rows.push(row);
            row = [];
            x = padX;
        }
        row.push({ item, x, swatch });
        x += itemWidth + gap;
    });
    if (row.length) {
        rows.push(row);
    }

    return { rows, rowHeight, height: 12 + rows.length * rowHeight };
}

function appendLegendItem(doc, item, x, y, swatch) {
    if (item.type === "diamond") {
        const cx = x + 8;
        doc.append(
            svgPolygon({
                points: `${cx},${y - 8} ${cx - 7},${y} ${cx},${y + 8} ${cx + 7},${y}`,
                fill: VKS_LD_REFERENCE_COLOR,
                stroke: "#824099",
            })
        );
    } else if (item.type === "band") {
        doc.append(
            svgRect({
                x,
                y: y - 7,
                width: 20,
                height: 14,
                fill: item.color,
                stroke: "#999999",
                "stroke-width": 1,
            })
        );
    } else if (item.type === "tri-up" || item.type === "tri-down") {
        const cx = x + 8;
        const size = 7;
        const points =
            item.type === "tri-up"
                ? `${cx},${y - size} ${cx - size},${y + size} ${cx + size},${y + size}`
                : `${cx},${y + size} ${cx - size},${y - size} ${cx + size},${y - size}`;
        doc.append(
            svgPolygon({
                points,
                fill: item.color || "#4DB052",
                stroke: "none",
            })
        );
    } else {
        doc.append(
            svgCircle({
                cx: x + 8,
                cy: y,
                r: 7,
                fill: item.color,
                stroke: "none",
            })
        );
    }
    doc.append(
        svgText(
            {
                x: x + swatch + 6,
                y,
                "text-anchor": "start",
                "dominant-baseline": "middle",
                "font-family": "Arial, sans-serif",
                "font-size": 18,
                fill: "#333333",
            },
            item.label
        )
    );
}

export function exportAssociationLegendSvg({
    width = 1800,
    recombinationBandMinRate = VKS_RECOMB_SIGNAL_BAND_MIN_RATE,
} = {}) {
    const items = [
        { type: "diamond", label: "Reference variant" },
        ...LD_LEGEND_ITEMS.map((item) => ({ type: "dot", ...item })),
        {
            type: "band",
            label: `Recombination hotspot (> ${recombinationBandMinRate} cM/Mb)`,
            color: VKS_TRACK_HIGHLIGHT_BAND_FILL,
        },
    ];
    const { rows, rowHeight, height } = layoutLegendItemsHorizontal(items, width);
    const doc = createSvgDocument({ width, height, background: "#ffffff" });
    rows.forEach((row, rowIndex) => {
        const y = 10 + rowIndex * rowHeight + rowHeight / 2;
        row.forEach(({ item, x, swatch }) => {
            appendLegendItem(doc, item, x, y, swatch);
        });
    });
    return { svg: serializeSvg(doc), width, height };
}

export function exportSimpleSwatchLegendSvg(items = [], { width = 1800 } = {}) {
    const list = (Array.isArray(items) ? items : []).map((item) => ({
        type: "band",
        color: item.color || "#888888",
        label: item.label || "",
    }));
    if (!list.length) {
        return null;
    }
    const { rows, rowHeight, height } = layoutLegendItemsHorizontal(list, width);
    const doc = createSvgDocument({ width, height, background: "#ffffff" });
    rows.forEach((row, rowIndex) => {
        const y = 10 + rowIndex * rowHeight + rowHeight / 2;
        row.forEach(({ item, x, swatch }) => {
            appendLegendItem(doc, item, x, y, swatch);
        });
    });
    return { svg: serializeSvg(doc), width, height };
}

export function exportHorizontalLegendSvg(items = [], { width = 1800 } = {}) {
    const list = Array.isArray(items) ? items : [];
    if (!list.length) {
        return null;
    }
    const { rows, rowHeight, height } = layoutLegendItemsHorizontal(list, width);
    const doc = createSvgDocument({ width, height, background: "#ffffff" });
    rows.forEach((row, rowIndex) => {
        const y = 10 + rowIndex * rowHeight + rowHeight / 2;
        row.forEach(({ item, x, swatch }) => {
            appendLegendItem(doc, item, x, y, swatch);
        });
    });
    return { svg: serializeSvg(doc), width, height };
}
