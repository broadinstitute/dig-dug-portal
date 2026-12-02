<template>
    <div class="gp2-gwas-vs-qtl-table research-data-table-wrapper">
        <template v-if="rows.length">
            <VariantSifterTableSettings
                :per-page="Number(perPageNumber)"
                :columns="tableColumns"
                :visible-columns="visibleColumns"
                @update:perPage="onPerPageUpdate"
                @export-csv="exportCsv"
                @export-json="exportJson"
                @update:columnVisible="onColumnVisibleUpdate"
            >
                <template #before>
                    <div class="vks-data-table-view-total">
                        Total rows: {{ displayRows.length.toLocaleString() }}
                    </div>
                </template>
            </VariantSifterTableSettings>

            <div class="gp2-gwas-vs-qtl-table-block">
                <div class="gp2-gwas-vs-qtl-table-scroll">
                    <table
                        class="table table-sm research-data-table gp2-gwas-vs-qtl-data-table"
                        cellpadding="0"
                        cellspacing="0"
                    >
                        <thead>
                            <tr>
                                <th class="gp2-gwas-vs-qtl-star-th">
                                    <b-icon
                                        :icon="showStarredOnly ? 'star-fill' : 'star'"
                                        style="color: #ffcc00; cursor: pointer"
                                        title="Show starred only"
                                        @click="showStarredOnly = !showStarredOnly"
                                    ></b-icon>
                                </th>
                                <th
                                    v-for="column in visibleTableColumns"
                                    :key="column"
                                    class="byor-tooltip sortable-th"
                                    :class="getColumnId(column)"
                                    @click="applySorting(column)"
                                >
                                    <span>{{ column }}</span>
                                </th>
                            </tr>
                        </thead>
                        <tbody>
                            <tr
                                v-for="(row, rowIndex) in pagedRows"
                                :key="rowKey(row, rowIndex)"
                            >
                                <td class="gp2-gwas-vs-qtl-star-td">
                                    <b-icon
                                        :icon="isStarred(row) ? 'star-fill' : 'star'"
                                        :style="{
                                            color: isStarred(row)
                                                ? '#ffcc00'
                                                : '#aaaaaa',
                                            cursor: 'pointer',
                                        }"
                                        :title="
                                            isStarred(row)
                                                ? 'Unstar variant'
                                                : 'Star variant'
                                        "
                                        @click="toggleStar(row)"
                                    ></b-icon>
                                </td>
                                <td
                                    v-for="column in visibleTableColumns"
                                    :key="`${rowKey(row, rowIndex)}-${column}`"
                                    :class="getColumnId(column)"
                                >
                                    {{ formatCell(row, column) }}
                                </td>
                            </tr>
                        </tbody>
                    </table>
                </div>

                <b-pagination
                    v-if="perPageNumber !== '0' && perPageNumber !== 0"
                    v-model="currentPage"
                    class="pagination-sm justify-content-center gp2-gwas-vs-qtl-pagination"
                    :total-rows="displayRows.length"
                    :per-page="Number(perPageNumber)"
                ></b-pagination>
            </div>
        </template>
        <div v-else class="gp2-gwas-vs-qtl-table-empty">
            No overlapping GWAS / QTL variants for the current filters.
        </div>
    </div>
</template>

<script>
import VariantSifterTableSettings from "../kpVariantSifter/VariantSifterTableSettings.vue";

export const GP2_GWAS_VS_QTL_TABLE_COLUMNS = [
    "Variant",
    "QTL gene",
    "GWAS β",
    "QTL β",
    "GWAS −log10(P)",
    "QTL −log10(P)",
    "LD r²",
    "Tissue",
    "Dataset",
];

export default {
    name: "GP2BrowserGwasVsQtlTable",
    components: {
        VariantSifterTableSettings,
    },
    props: {
        rows: {
            type: Array,
            default: () => [],
        },
        starredVariantIds: {
            type: Array,
            default: () => [],
        },
        utils: {
            type: Object,
            default: null,
        },
    },
    data() {
        return {
            perPageNumber: "10",
            currentPage: 1,
            sortKey: "GWAS −log10(P)",
            sortDirection: "desc",
            visibleColumns: {},
            showStarredOnly: false,
        };
    },
    computed: {
        tableColumns() {
            return GP2_GWAS_VS_QTL_TABLE_COLUMNS;
        },
        visibleTableColumns() {
            return this.tableColumns.filter(
                (column) => this.visibleColumns[column] !== false
            );
        },
        starredIdSet() {
            return new Set(
                (this.starredVariantIds || [])
                    .map((id) => String(id || "").trim())
                    .filter(Boolean)
            );
        },
        starredFilteredRows() {
            if (!this.showStarredOnly) {
                return this.rows || [];
            }
            return (this.rows || []).filter((row) => this.isStarred(row));
        },
        sortedRows() {
            const sourceRows = this.starredFilteredRows;
            const key = this.sortKey;
            const ascending = this.sortDirection === "asc";
            if (!key) {
                return sourceRows;
            }

            const withValues = [];
            const withoutValues = [];
            sourceRows.forEach((row) => {
                const value = this.sortValue(row, key);
                if (value == null || value === "") {
                    withoutValues.push(row);
                } else {
                    withValues.push(row);
                }
            });

            const isNumeric = withValues.length
                ? typeof this.sortValue(withValues[0], key) === "number"
                : false;

            withValues.sort((a, b) => {
                const aVal = this.sortValue(a, key);
                const bVal = this.sortValue(b, key);
                if (aVal === bVal) {
                    return String(a.variantId || "").localeCompare(
                        String(b.variantId || "")
                    );
                }
                if (aVal == null) {
                    return 1;
                }
                if (bVal == null) {
                    return -1;
                }
                if (isNumeric) {
                    const cmp = Number(aVal) > Number(bVal) ? 1 : -1;
                    return ascending ? cmp : -cmp;
                }
                const cmp = String(aVal).localeCompare(String(bVal));
                return ascending ? cmp : -cmp;
            });

            return withValues.concat(withoutValues);
        },
        displayRows() {
            return this.sortedRows;
        },
        pagedRows() {
            const perPage = Number(this.perPageNumber);
            if (!perPage) {
                return this.displayRows;
            }
            const start = (this.currentPage - 1) * perPage;
            return this.displayRows.slice(start, start + perPage);
        },
        exportRows() {
            return this.displayRows.map((row) => {
                const out = {};
                this.visibleTableColumns.forEach((column) => {
                    out[column] = this.formatCell(row, column);
                });
                return out;
            });
        },
    },
    watch: {
        rows() {
            this.currentPage = 1;
        },
        showStarredOnly() {
            this.currentPage = 1;
        },
        perPageNumber() {
            this.currentPage = 1;
        },
        tableColumns: {
            immediate: true,
            handler(columns) {
                (columns || []).forEach((column) => {
                    if (this.visibleColumns[column] === undefined) {
                        this.$set(this.visibleColumns, column, true);
                    }
                });
            },
        },
    },
    methods: {
        rowKey(row, rowIndex) {
            return [
                row?.variantId,
                row?.gene,
                row?.tissue,
                row?.dataset,
                rowIndex,
            ].join("|");
        },
        rowVariantId(row) {
            return String(
                row?.["Variant ID"] || row?.variantId || row?.varId || ""
            ).trim();
        },
        getColumnId(label) {
            return String(label || "").replace(/\W/g, "").toLowerCase();
        },
        onPerPageUpdate(perPage) {
            this.perPageNumber = String(perPage);
        },
        onColumnVisibleUpdate({ column, visible }) {
            this.$set(this.visibleColumns, column, Boolean(visible));
        },
        applySorting(key) {
            if (this.sortKey === key) {
                this.sortDirection =
                    this.sortDirection === "asc" ? "desc" : "asc";
            } else {
                this.sortKey = key;
                this.sortDirection = "asc";
            }
            this.currentPage = 1;
        },
        isStarred(row) {
            const id = this.rowVariantId(row);
            return Boolean(id) && this.starredIdSet.has(id);
        },
        toggleStar(row) {
            const variantId = this.rowVariantId(row);
            if (!variantId) {
                return;
            }
            this.$emit("toggle-star-variant", {
                ...row,
                "Variant ID": variantId,
                Position:
                    Number.isFinite(Number(row?.Position))
                        ? Number(row.Position)
                        : null,
            });
        },
        finiteNumber(value) {
            const number = Number(value);
            return Number.isFinite(number) ? number : null;
        },
        sortValue(row, column) {
            switch (column) {
                case "Variant":
                    return row?.variantId || "";
                case "QTL gene":
                    return row?.gene || "";
                case "GWAS β":
                    return this.finiteNumber(row?.gwasBeta);
                case "QTL β":
                    return this.finiteNumber(row?.qtlBeta);
                case "GWAS −log10(P)":
                    return this.finiteNumber(row?.gwasNegLog10P);
                case "QTL −log10(P)":
                    return this.finiteNumber(row?.qtlNegLog10P);
                case "LD r²":
                    return this.finiteNumber(row?.ldScore);
                case "Tissue":
                    return row?.tissue || "";
                case "Dataset":
                    return row?.dataset || "";
                default:
                    return "";
            }
        },
        formatNumber(value, digits = 4) {
            const number = Number(value);
            if (!Number.isFinite(number)) {
                return "—";
            }
            if (number !== 0 && Math.abs(number) < 1e-4) {
                return number.toExponential(2);
            }
            return number.toFixed(digits);
        },
        formatLd(value) {
            const number = Number(value);
            if (!Number.isFinite(number)) {
                return "—";
            }
            return number.toFixed(3);
        },
        formatCell(row, column) {
            switch (column) {
                case "Variant":
                    return row?.variantId || "—";
                case "QTL gene":
                    return row?.gene || "—";
                case "GWAS β":
                    return this.formatNumber(row?.gwasBeta);
                case "QTL β":
                    return this.formatNumber(row?.qtlBeta);
                case "GWAS −log10(P)":
                    return this.formatNumber(row?.gwasNegLog10P);
                case "QTL −log10(P)":
                    return this.formatNumber(row?.qtlNegLog10P);
                case "LD r²":
                    return this.formatLd(row?.ldScore);
                case "Tissue":
                    return row?.tissue || "—";
                case "Dataset":
                    return row?.dataset || "—";
                default:
                    return "—";
            }
        },
        exportCsv() {
            if (!this.utils?.uiUtils?.saveByorCsv) {
                return;
            }
            this.utils.uiUtils.saveByorCsv(
                this.exportRows,
                "gp2_gwas_vs_qtl_compare"
            );
        },
        exportJson() {
            if (!this.utils?.uiUtils?.saveJson) {
                return;
            }
            this.utils.uiUtils.saveJson(
                this.exportRows,
                "gp2_gwas_vs_qtl_compare"
            );
        },
    },
};
</script>

<style scoped>
.gp2-gwas-vs-qtl-table {
    display: flex;
    flex-direction: column;
    gap: 5px;
    width: 100%;
}

.gp2-gwas-vs-qtl-table >>> .vks-table-settings {
    margin-bottom: 4px;
}

.vks-data-table-view-total {
    margin: 0;
    font-size: 13px;
    font-weight: 600;
    color: var(--cfde-ink, #33363d);
}

.gp2-gwas-vs-qtl-table-block {
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: 8px;
    width: 100%;
}

.gp2-gwas-vs-qtl-table-scroll {
    width: 100%;
    overflow: auto;
    max-height: 360px;
}

.gp2-gwas-vs-qtl-data-table {
    margin: 0;
    width: 100%;
    font-size: 12px;
}

.gp2-gwas-vs-qtl-data-table thead th {
    position: sticky;
    top: 0;
    z-index: 1;
    background: #f7f7f7;
}

.gp2-gwas-vs-qtl-star-th,
.gp2-gwas-vs-qtl-star-td {
    width: 28px;
    text-align: center;
    vertical-align: middle;
}

.research-data-table >>> thead > tr > th.sortable-th {
    cursor: pointer;
    user-select: none;
}

.research-data-table >>> thead > tr > th.sortable-th:hover {
    background: #eeeeee;
}

.gp2-gwas-vs-qtl-pagination {
    margin: 0;
}

.gp2-gwas-vs-qtl-table-empty {
    font-size: 13px;
    color: var(--cfde-muted, #6b6b6b);
}
</style>
