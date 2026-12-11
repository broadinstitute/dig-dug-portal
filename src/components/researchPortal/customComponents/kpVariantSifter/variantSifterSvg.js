/**
 * Lightweight SVG document builder for Variant Sifter / GP2 plot export.
 * No external deps — produces real vector markup (paths, circles, text).
 */

const SVG_NS = "http://www.w3.org/2000/svg";

function escapeXml(value) {
    return String(value ?? "")
        .replace(/&/g, "&amp;")
        .replace(/</g, "&lt;")
        .replace(/>/g, "&gt;")
        .replace(/"/g, "&quot;")
        .replace(/'/g, "&apos;");
}

/**
 * Convert canvas-friendly colors (#RRGGBBAA / rgba()) into SVG paints that
 * vector editors reliably accept: solid #RRGGBB + fill-opacity / stroke-opacity.
 */
export function normalizeSvgPaint(color) {
    if (color == null || color === "" || color === "none" || color === "transparent") {
        return { color, opacity: null };
    }
    const value = String(color).trim();

    const hex8 = value.match(
        /^#([0-9a-fA-F]{2})([0-9a-fA-F]{2})([0-9a-fA-F]{2})([0-9a-fA-F]{2})$/
    );
    if (hex8) {
        return {
            color: `#${hex8[1]}${hex8[2]}${hex8[3]}`.toUpperCase(),
            opacity: Number((parseInt(hex8[4], 16) / 255).toFixed(4)),
        };
    }

    const rgba = value.match(
        /^rgba?\(\s*([0-9.]+)\s*,\s*([0-9.]+)\s*,\s*([0-9.]+)(?:\s*,\s*([0-9.]+))?\s*\)$/i
    );
    if (rgba) {
        const r = Math.max(0, Math.min(255, Math.round(Number(rgba[1]))));
        const g = Math.max(0, Math.min(255, Math.round(Number(rgba[2]))));
        const b = Math.max(0, Math.min(255, Math.round(Number(rgba[3]))));
        const a =
            rgba[4] != null ? Number(rgba[4]) : 1;
        const toHex = (n) => n.toString(16).padStart(2, "0").toUpperCase();
        return {
            color: `#${toHex(r)}${toHex(g)}${toHex(b)}`,
            opacity: Number(Math.max(0, Math.min(1, a)).toFixed(4)),
        };
    }

    return { color: value, opacity: null };
}

function attrsToString(attrs = {}) {
    const normalized = { ...attrs };
    ["fill", "stroke"].forEach((paintKey) => {
        if (normalized[paintKey] == null || normalized[paintKey] === "") {
            return;
        }
        const opacityKey = `${paintKey}-opacity`;
        // Respect an explicit opacity already set by the caller.
        if (normalized[opacityKey] != null && normalized[opacityKey] !== "") {
            const parsed = normalizeSvgPaint(normalized[paintKey]);
            normalized[paintKey] = parsed.color;
            return;
        }
        const parsed = normalizeSvgPaint(normalized[paintKey]);
        normalized[paintKey] = parsed.color;
        if (parsed.opacity != null && parsed.opacity < 1) {
            normalized[opacityKey] = String(parsed.opacity);
        }
    });
    return Object.keys(normalized)
        .filter((key) => normalized[key] != null && normalized[key] !== "")
        .map((key) => `${key}="${escapeXml(normalized[key])}"`)
        .join(" ");
}

/**
 * @returns {{
 *   width: number,
 *   height: number,
 *   children: string[],
 *   append: (markup: string) => void,
 *   el: (tag: string, attrs?: object, content?: string) => string
 * }}
 */
export function createSvgDocument({ width, height, background = "#ffffff" } = {}) {
    const w = Math.max(1, Math.round(Number(width) || 1));
    const h = Math.max(1, Math.round(Number(height) || 1));
    const children = [];
    if (background) {
        children.push(
            `<rect x="0" y="0" width="${w}" height="${h}" fill="${escapeXml(
                background
            )}" />`
        );
    }
    const doc = {
        width: w,
        height: h,
        children,
        append(...markup) {
            markup.forEach((piece) => {
                if (piece) {
                    children.push(piece);
                }
            });
        },
        el(tag, attrs = {}, content = null) {
            const open = `<${tag} ${attrsToString(attrs)}`.trim();
            if (content == null) {
                return `${open} />`;
            }
            return `${open}>${content}</${tag}>`;
        },
    };
    return doc;
}

export function svgGroup(attrs = {}, content = "") {
    return `<g ${attrsToString(attrs)}>${content}</g>`;
}

export function svgRect(attrs = {}) {
    return `<rect ${attrsToString(attrs)} />`;
}

export function svgLine(attrs = {}) {
    return `<line ${attrsToString(attrs)} />`;
}

export function svgCircle(attrs = {}) {
    return `<circle ${attrsToString(attrs)} />`;
}

export function svgPolygon(attrs = {}) {
    return `<polygon ${attrsToString(attrs)} />`;
}

export function svgPath(attrs = {}) {
    return `<path ${attrsToString(attrs)} />`;
}

export function svgText(attrs = {}, text = "") {
    return `<text ${attrsToString(attrs)}>${escapeXml(text)}</text>`;
}

export function serializeSvg(doc) {
    if (!doc) {
        return "";
    }
    const { width, height, children } = doc;
    return `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="${SVG_NS}" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}">
${(children || []).join("\n")}
</svg>
`;
}

/**
 * Stack SVG docs vertically into one document (shared width = max of parts).
 */
export function stackSvgDocuments(parts = [], { gap = 0, background = "#ffffff" } = {}) {
    const list = (parts || []).filter((part) => part && part.svg);
    if (!list.length) {
        return null;
    }
    const width = Math.max(...list.map((part) => Number(part.width) || 0), 1);
    const height =
        list.reduce((sum, part) => sum + (Number(part.height) || 0), 0) +
        gap * Math.max(0, list.length - 1);
    const doc = createSvgDocument({ width, height, background });
    let y = 0;
    list.forEach((part, index) => {
        const inner = String(part.svg)
            .replace(/^<\?xml[^>]*>\s*/i, "")
            .replace(/^<svg[^>]*>/i, "")
            .replace(/<\/svg>\s*$/i, "");
        doc.append(
            svgGroup(
                { transform: `translate(0, ${y})` },
                inner
            )
        );
        y += (Number(part.height) || 0) + (index < list.length - 1 ? gap : 0);
    });
    return {
        svg: serializeSvg(doc),
        width,
        height,
    };
}

/**
 * Append optional figure caption below an SVG document.
 */
export function appendSvgCaption(
    part,
    figure = {},
    { fontSizeId = "medium", align = "left" } = {}
) {
    if (!part?.svg) {
        return part;
    }
    const title = String(figure.name || "").trim();
    const description = String(figure.description || "").trim();
    if (!title && !description) {
        return part;
    }
    const multiplier =
        fontSizeId === "small" ? 0.75 : fontSizeId === "large" ? 1.35 : 1;
    const width = Math.max(1, Number(part.width) || 1);
    const scale = Math.max(1, width / 900) * multiplier;
    const titleSize = Math.max(14, Math.round(16 * scale));
    const bodySize = Math.max(12, Math.round(14 * scale));
    const pad = Math.max(16, Math.round(14 * Math.max(1, width / 900)));
    const lineHeight = Math.round(titleSize * 1.4);
    const lines = [title, description].filter(Boolean);
    const captionHeight = pad * 2 + lines.length * lineHeight;
    const height = (Number(part.height) || 0) + captionHeight;
    const anchor =
        align === "center" ? "middle" : align === "right" ? "end" : "start";
    const x =
        align === "center" ? width / 2 : align === "right" ? width - pad : pad;

    const doc = createSvgDocument({ width, height, background: "#ffffff" });
    const inner = String(part.svg)
        .replace(/^<\?xml[^>]*>\s*/i, "")
        .replace(/^<svg[^>]*>/i, "")
        .replace(/<\/svg>\s*$/i, "");
    doc.append(inner);
    lines.forEach((line, index) => {
        const isTitle = index === 0 && title;
        const y = (Number(part.height) || 0) + pad + index * lineHeight + titleSize;
        doc.append(
            svgText(
                {
                    x,
                    y,
                    "text-anchor": anchor,
                    "font-family": "Helvetica, Arial, sans-serif",
                    "font-size": isTitle ? titleSize : bodySize,
                    "font-weight": isTitle ? 700 : 400,
                    fill: "#33363d",
                },
                line
            )
        );
    });
    return { svg: serializeSvg(doc), width, height };
}

/** Soft browser canvas limit; keep under typical Chromium max texture size. */
const SVG_RASTER_MAX_EDGE = 16384;

function parseSvgSizeAttrs(svg) {
    const widthMatch = String(svg).match(/\bwidth\s*=\s*["']?\s*([0-9.]+)/i);
    const heightMatch = String(svg).match(/\bheight\s*=\s*["']?\s*([0-9.]+)/i);
    const viewBoxMatch = String(svg).match(
        /\bviewBox\s*=\s*["']?\s*[0-9.-]+\s+[0-9.-]+\s+([0-9.]+)\s+([0-9.]+)/i
    );
    const width = Number(widthMatch?.[1] || viewBoxMatch?.[1] || 0);
    const height = Number(heightMatch?.[1] || viewBoxMatch?.[2] || 0);
    return {
        width: Number.isFinite(width) && width > 0 ? Math.round(width) : 0,
        height: Number.isFinite(height) && height > 0 ? Math.round(height) : 0,
    };
}

function svgToDataUrl(svg) {
    // Base64 data URLs are more reliable than blob: URLs for SVG→canvas in
    // Chromium / Safari (avoids empty naturalWidth and tainted-canvas issues).
    const normalized = String(svg).trim().startsWith("<?xml")
        ? String(svg).trim()
        : `<?xml version="1.0" encoding="UTF-8"?>\n${String(svg).trim()}`;
    const base64 =
        typeof btoa === "function"
            ? btoa(unescape(encodeURIComponent(normalized)))
            : Buffer.from(normalized, "utf8").toString("base64");
    return `data:image/svg+xml;base64,${base64}`;
}

function loadSvgImage(dataUrl) {
    return new Promise((resolve, reject) => {
        const img = new Image();
        img.onload = async () => {
            try {
                if (typeof img.decode === "function") {
                    await img.decode();
                }
            } catch (_error) {
                // decode() can reject on some browsers even when onload fired.
            }
            resolve(img);
        };
        img.onerror = () =>
            reject(new Error("Could not decode SVG for raster export."));
        img.src = dataUrl;
    });
}

/**
 * Rasterize an SVG string to PNG or JPG blob via an offscreen Image + canvas.
 * Uses the same SVG composition as vector download (including GE tracks).
 */
export async function svgStringToPngOrJpgBlob(svgString, format = "png") {
    const svg = String(svgString || "");
    if (!svg) {
        throw new Error("Empty SVG.");
    }

    const parsed = parseSvgSizeAttrs(svg);
    const dataUrl = svgToDataUrl(svg);
    const image = await loadSvgImage(dataUrl);

    let width = Math.max(
        1,
        Math.round(image.naturalWidth || image.width || parsed.width || 1)
    );
    let height = Math.max(
        1,
        Math.round(image.naturalHeight || image.height || parsed.height || 1)
    );

    // If the browser reports 0×0 for SVG (common with some blob/data loads),
    // fall back to explicit SVG width/height attributes.
    if ((image.naturalWidth === 0 || image.naturalHeight === 0) && parsed.width && parsed.height) {
        width = parsed.width;
        height = parsed.height;
    }

    if (width > SVG_RASTER_MAX_EDGE || height > SVG_RASTER_MAX_EDGE) {
        const scale = Math.min(
            SVG_RASTER_MAX_EDGE / width,
            SVG_RASTER_MAX_EDGE / height
        );
        width = Math.max(1, Math.floor(width * scale));
        height = Math.max(1, Math.floor(height * scale));
    }

    const canvas = document.createElement("canvas");
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext("2d");
    if (!ctx) {
        throw new Error("Could not create canvas for raster export.");
    }
    // JPG has no alpha — always paint an opaque white background.
    ctx.fillStyle = "#ffffff";
    ctx.fillRect(0, 0, width, height);
    ctx.drawImage(image, 0, 0, width, height);

    const type = format === "jpg" ? "image/jpeg" : "image/png";
    const quality = format === "jpg" ? 0.92 : undefined;
    const out = await new Promise((resolve, reject) => {
        canvas.toBlob(
            (result) => {
                if (!result) {
                    reject(new Error("Could not encode image."));
                    return;
                }
                resolve(result);
            },
            type,
            quality
        );
    });
    return out;
}
