/**
 * Join currently filtered GWAS association rows with QTL rows for the
 * temporary GWAS vs QTL compare drawer (β vs β, −log10(P) vs −log10(P)).
 */
import { qtlVariantLabel } from "./gp2BrowserQtlApi.js";
import { getLatestGp2LdScoreMap } from "./gp2BrowserLdServer.js";
import { resolveRowLdScore } from "../kpVariantSifter/variantSifterPlotShared.js";
import { variantAliasKeys } from "../kpVariantSifter/variantSifterLdServer.js";

function associationVariantKeys(row) {
    const candidates = [row?.["Variant ID"], row?.varId].filter(Boolean);
    const keys = new Set();
    candidates.forEach((candidate) => {
        variantAliasKeys(candidate).forEach((key) => keys.add(key));
    });
    return keys;
}

function qtlVariantKeys(row) {
    const label = qtlVariantLabel(row) || row?.["Variant ID"] || row?.varId;
    if (!label) {
        return [];
    }
    return variantAliasKeys(label);
}

function associationBeta(row) {
    const value = Number(row?.Beta ?? row?.beta);
    return Number.isFinite(value) ? value : null;
}

function associationNegLog10P(row) {
    const direct = Number(row?.["-log10(P-Value)"]);
    if (Number.isFinite(direct)) {
        return direct;
    }
    const pValue = Number(row?.["P-Value"] ?? row?.pValue);
    if (Number.isFinite(pValue) && pValue > 0) {
        return -Math.log10(pValue);
    }
    return null;
}

function qtlBeta(row) {
    const value = Number(row?.beta ?? row?.Beta);
    return Number.isFinite(value) ? value : null;
}

function qtlNegLog10P(row) {
    const pValue = Number(row?.pValue ?? row?.["P-Value"]);
    if (Number.isFinite(pValue) && pValue > 0) {
        return -Math.log10(pValue);
    }
    return null;
}

/**
 * Build a Variant-ID alias → association row map from filtered GWAS rows.
 * First match wins when aliases collide.
 */
export function buildAssociationRowByVariantKey(associationRows = []) {
    const map = new Map();
    (associationRows || []).forEach((row) => {
        associationVariantKeys(row).forEach((key) => {
            if (!map.has(key)) {
                map.set(key, row);
            }
        });
    });
    return map;
}

/**
 * One compare point per QTL row that joins to a GWAS association variant.
 * Duplicate QTL hits (tissues/genes) for the same variant are kept.
 *
 * @returns {{
 *   variantId: string,
 *   gwasBeta: number,
 *   qtlBeta: number,
 *   gwasNegLog10P: number,
 *   qtlNegLog10P: number,
 *   ldScore: number|null,
 *   gene: string,
 *   tissue: string,
 *   dataset: string,
 * }[]}
 */
export function buildGwasQtlComparePoints(
    associationRows = [],
    qtlRows = [],
    { ldScoreMap = null } = {}
) {
    const byVariant = buildAssociationRowByVariantKey(associationRows);
    if (!byVariant.size) {
        return [];
    }
    const scoreMap = ldScoreMap || getLatestGp2LdScoreMap();
    const points = [];

    (qtlRows || []).forEach((qtlRow) => {
        const keys = qtlVariantKeys(qtlRow);
        let gwasRow = null;
        for (const key of keys) {
            if (byVariant.has(key)) {
                gwasRow = byVariant.get(key);
                break;
            }
        }
        if (!gwasRow) {
            return;
        }

        const gwasBetaValue = associationBeta(gwasRow);
        const qtlBetaValue = qtlBeta(qtlRow);
        const gwasNeg = associationNegLog10P(gwasRow);
        const qtlNeg = qtlNegLog10P(qtlRow);
        if (
            gwasBetaValue == null ||
            qtlBetaValue == null ||
            gwasNeg == null ||
            qtlNeg == null
        ) {
            return;
        }

        const qtlLabel = qtlVariantLabel(qtlRow);
        // Prefer the association Variant ID so starring syncs with Associations
        // tables/plots; fall back to the QTL label (same form when both exist).
        const variantId = String(
            gwasRow["Variant ID"] || gwasRow.varId || qtlLabel || ""
        ).trim();
        const positionRaw = Number(
            gwasRow.Position ?? gwasRow.position ?? qtlRow.position
        );
        const ldScore = resolveRowLdScore(
            {
                LDS: gwasRow.LDS,
                "Variant ID": variantId,
                varId: gwasRow.varId || qtlRow.varId,
            },
            scoreMap
        );

        points.push({
            variantId,
            "Variant ID": variantId,
            Position: Number.isFinite(positionRaw) ? positionRaw : null,
            gwasBeta: gwasBetaValue,
            qtlBeta: qtlBetaValue,
            gwasNegLog10P: gwasNeg,
            qtlNegLog10P: qtlNeg,
            ldScore: ldScore == null || Number.isNaN(ldScore) ? null : ldScore,
            gene: String(qtlRow.gene || qtlRow.Gene || "").trim(),
            tissue: String(qtlRow.region || qtlRow.Tissue || "").trim(),
            dataset: String(qtlRow.dataset || qtlRow.Dataset || "").trim(),
        });
    });

    return points;
}
