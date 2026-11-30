/**
 * Fixed 50 kb (±25 kb) viewing region helpers for GP2 Browser.
 */

export const GP2_VIEWING_REGION_HALF_BP = 25000;
export const GP2_VIEWING_REGION_WIDTH_BP = GP2_VIEWING_REGION_HALF_BP * 2;

/** Narrowest focused viewing window from the Zoom panel slider. */
export const GP2_ZOOM_MIN_WIDTH_BP = 10000;

/**
 * Focused windows at or below this width refetch full (undownsampled)
 * association data for the viewing region.
 */
export const GP2_ZOOM_FULL_DATA_MAX_WIDTH_BP = 100000;

/** Whether a focused viewing width should load full association rows. */
export function shouldRefetchFullAssociationsForZoomWidth(widthBp) {
    const width = Number(widthBp);
    return Number.isFinite(width) && width > 0 && width <= GP2_ZOOM_FULL_DATA_MAX_WIDTH_BP;
}

/**
 * Build a viewing window for a gene inside `searchRegion`.
 * Pads short genes evenly to at least `minWidthBp` and clamps to the search span.
 * Returns `{ centerBp, widthBp }` or null.
 */
export function computeGeneZoomWindow(
    gene,
    searchRegion,
    { minWidthBp = GP2_ZOOM_MIN_WIDTH_BP } = {}
) {
    if (!gene || !searchRegion) {
        return null;
    }
    const geneStart = Number(gene.start);
    const geneEnd = Number(gene.end);
    const searchStart = Number(searchRegion.start);
    const searchEnd = Number(searchRegion.end);
    if (
        !Number.isFinite(geneStart) ||
        !Number.isFinite(geneEnd) ||
        geneEnd <= geneStart ||
        !Number.isFinite(searchStart) ||
        !Number.isFinite(searchEnd) ||
        searchEnd <= searchStart
    ) {
        return null;
    }

    let width = Math.max(Math.round(geneEnd - geneStart), Math.round(minWidthBp));
    const searchSpan = Math.round(searchEnd - searchStart);
    width = Math.min(width, searchSpan);
    if (width < Math.round(minWidthBp) && searchSpan >= Math.round(minWidthBp)) {
        width = Math.round(minWidthBp);
    }

    let center = Math.round((geneStart + geneEnd) / 2);
    const half = Math.round(width / 2);
    if (searchSpan > width) {
        const minCenter = searchStart + half;
        const maxCenter = searchEnd - half;
        center = Math.max(minCenter, Math.min(maxCenter, center));
    } else {
        center = Math.round((searchStart + searchEnd) / 2);
        width = searchSpan;
    }

    return { centerBp: center, widthBp: width };
}

/**
 * GP2 disables the shared Variant Sifter active-region width cap (500 kb).
 * Welcome / session-bubble searches must pass this into
 * `ensureRegionWithinActiveDataLimit` or they still trim at 500 kb.
 */
export const GP2_MAX_ACTIVE_REGION_WIDTH_BP = Infinity;

/**
 * Extract numeric genomic position (bp) from a formatted row, raw row, or variant ID string.
 */
export function extractVariantPositionBp(variantOrRow) {
    if (!variantOrRow) {
        return null;
    }
    if (typeof variantOrRow === "object") {
        const pos = Number(variantOrRow.Position ?? variantOrRow.position);
        if (Number.isFinite(pos) && pos > 0) {
            return Math.round(pos);
        }
        const idStr =
            variantOrRow["Variant ID"] ||
            variantOrRow.varId ||
            variantOrRow.variantId ||
            "";
        return extractVariantPositionBp(idStr);
    }
    const match = String(variantOrRow).match(
        /^(?:chr)?(?:\d+|X|Y|MT)[:_](\d+)/i
    );
    if (!match) {
        return null;
    }
    const parsed = Number(match[1]);
    return Number.isFinite(parsed) && parsed > 0 ? Math.round(parsed) : null;
}

/**
 * Clamp the 50 kb viewing window center so [center - 25kb, center + 25kb] stays
 * within the searching region bounds when the searching region is >= 50 kb.
 */
export function clampViewingCenterBp(
    centerBp,
    searchRegion,
    halfWidthBp = GP2_VIEWING_REGION_HALF_BP
) {
    if (!searchRegion || searchRegion.start == null || searchRegion.end == null) {
        const numeric = Number(centerBp);
        return Number.isFinite(numeric) && numeric > 0 ? Math.round(numeric) : null;
    }

    const start = Number(searchRegion.start);
    const end = Number(searchRegion.end);
    if (!Number.isFinite(start) || !Number.isFinite(end) || end <= start) {
        return null;
    }

    const midpoint = Math.round((start + end) / 2);
    const numeric = Number(centerBp);
    const target =
        Number.isFinite(numeric) && numeric > 0 ? Math.round(numeric) : midpoint;

    const span = end - start;
    if (span <= halfWidthBp * 2) {
        return Math.max(start, Math.min(end, target));
    }

    const minCenter = start + halfWidthBp;
    const maxCenter = end - halfWidthBp;
    return Math.max(minCenter, Math.min(maxCenter, target));
}

/**
 * Compute the 50 kb (±25 kb) viewing region around `centerBp` within `searchRegion`.
 */
export function computeGp2ViewingRegion(
    searchRegion,
    centerBp = null,
    halfWidthBp = GP2_VIEWING_REGION_HALF_BP
) {
    if (!searchRegion || !searchRegion.chr) {
        return null;
    }
    const start = Number(searchRegion.start);
    const end = Number(searchRegion.end);
    if (!Number.isFinite(start) || !Number.isFinite(end) || end <= start) {
        return null;
    }

    const clampedCenter = clampViewingCenterBp(
        centerBp,
        searchRegion,
        halfWidthBp
    );
    if (clampedCenter == null) {
        return null;
    }

    const viewStart = Math.max(0, clampedCenter - halfWidthBp);
    const viewEnd = viewStart + halfWidthBp * 2;
    return {
        chr: searchRegion.chr,
        start: viewStart,
        end: viewEnd,
    };
}
