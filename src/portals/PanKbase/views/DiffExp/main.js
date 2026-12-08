import Vue from "vue";
import Template from "./Template.vue";
import store from "./store.js";

import "../../assets/layout.css";
import "../../assets/pkb-styles.css";

import { pankbaseMixin } from "../../mixins/pankbaseMixin.js";
import { getPankbaseContent } from "@/portals/PanKbase/utils/content";
import Scatterplot from "../../../../components/Scatterplot.vue";
import BulkHeatmap from "../../components/BulkHeatmap.vue";
import BulkVolcanoPlot from "../../components/BulkVolcanoPlot.vue";
import BulkTable from "../../components/BulkTable.vue";
import GeneSelectPicker from "../../../../components/GeneSelectPicker.vue";
import MouseGeneSelect from "../../../../components/MouseGeneSelect.vue";
import Formatters from "@/utils/formatters";
import uiUtils from "@/utils/uiUtils";
import CriterionFunctionGroup from "@/components/criterion/group/CriterionFunctionGroup.vue";
import FilterGreaterThan from "@/components/criterion/FilterGreaterThan.vue";
import ResearchSingleCellBrowser from "@/components/researchPortal/singleCellBrowser/ResearchSingleCellBrowser.vue";
import ResearchSingleCellInfo from "@/components/researchPortal/singleCellBrowser/ResearchSingleCellInfo.vue";
import * as scUtils from "@/components/researchPortal/singleCellBrowser/singleCellUtils.js";
import * as d3 from "d3";
import keyParams from "@/utils/keyParams";

import * as biUtils from "@/utils/bioIndexUtils";
const BIO_INDEX_HOST = biUtils.BIO_INDEX_HOST.indexOf("dev") === -1 
    ? "https://bioindex.pankbase.org"
    : "https://bioindex-dev.pankbase.org";

new Vue({
    store,
    components: {
        Scatterplot,
        BulkHeatmap,
        BulkVolcanoPlot,
        BulkTable,
        GeneSelectPicker,
        MouseGeneSelect,
        CriterionFunctionGroup,
        FilterGreaterThan,
        ResearchSingleCellBrowser,
        ResearchSingleCellInfo,
        uiUtils,
    },
    mixins: [pankbaseMixin],
    props: [],
    data() {
        return {
            loading: true,
            sampleDataId: "brusman_749",
            sampleData: [],
            heatmapSampleDataId: "brusman_750",
            heatmapSampleData: [],
            dataReady: false,
            bulkMetadata: null,
            plotId: "bulk_heatmap",
            plotHeight: 300,
            chart: null,
            chartWidth: 0,
            datasets: [],
            endpoint: "single-cell-bulk-z-norm",
            documentation: null,
            t1dVsControl: "T1D vs. control",
            sampleMetadata: {},
            utils: {
                uiUtils: uiUtils,
            },
            colors: [
                "#007bff",
                "#048845",
                "#8490C8",
                "#BF61A5",
                "#EE3124",
                "#FCD700",
                "#5555FF",
                "#7aaa1c",
                "#9F78AC",
                "#F88084",
                "#F5A4C7",
                "#CEE6C1",
                "#cccc00",
                "#6FC7B6",
                "#D5A768",
                "#d4d4d4",
            ],
            margin: {
                top: 20,
                bottom: 175,
                left: 100,
                right: 10,
                bump: 0,
                middleSpacing: 0,
                legendSpacing: 35,
            },
            svg: null,
            tableConfig: {
                fields: [
                    { key: "gene", label: "Gene", sortable: true },
                    {
                        key: "logFoldChange",
                        label: "log2 Fold Change",
                        sortable: true,
                        formatter: Formatters.tpmFormatter,
                    },
                    {
                        key: "-log10P",
                        label: "-log10(P adj.)",
                        sortable: true,
                        formatter: Formatters.tpmFormatter,
                    },
                    { key: "expand", label: "Gene query" },
                ],
                queryParam: "gene",
                subtableEndpoint: "single-cell-bulk-melted",
                subtableFields: [
                    { key: "gene_set", label: "Gene set", sortable: true },
                    { key: "beta", label: "Effect (joint)", sortable: true },
                ],
            },
            volcanoYCondition: 0.05,
            volcanoXConditionGreater: 1.5,
            selectedCellType: null
        };
    },
    computed: {
        selectedDataset() {
            return this.$store.state.selectedDataset;
        },
        selectedGene() {
            return this.$store.state.selectedGene;
        },
        zNormData() {
            let outputData = structuredClone(
                this.$store.state.singleBulkZNormData
            );
            outputData.forEach((item) => {
                item["-log10P"] = item.log10FDR;
                for (let i = 0; i < this.samplesColumns.length; i++) {
                    let expressionDataPoint = item.expression[i];
                    let sampleLabel = this.samplesColumns[i];
                    item[sampleLabel] = expressionDataPoint;
                }
            });
            return this.getTop20(outputData);
        },
        bulkData19K() {
            let bulkData = this.$store.state.bulkData19K.filter(
                (item) =>
                    item.gene !== undefined &&
                    item.comparison_id ===
                        this.$store.state.selectedComparison &&
                    item["-log10P"] !== "NA"
            );
            return bulkData;
        },
        volcanoConfig() {
            let config = {
                type: "volcano plot",
                label: "This is a Test",
                legend: "This is a Test",
                "render by": "gene",
                "x axis field": "logFoldChange",
                "x axis label": "log2 Fold Change",
                "y axis field": "-log10P",
                "y axis label": "-log10 (P adj.)",
                width: 600,
                height: this.plotHeight,
                "x condition": {
                    combination: "or",
                    "greater than": this.volcanoXConditionGreater,
                    "lower than": -this.volcanoXConditionGreater,
                },
                //combination for condition can be "greater than", "lower than", "or" and "and."
                "y condition": {
                    combination: "greater than",
                    "greater than": -Math.log10(
                        parseFloat(this.volcanoYCondition)
                    ),
                },
                "dot label score": 2,
                "pValue": this.volcanoYCondition
                //number of conditions that the value of each dot to meet to have labeled
            };
            return config;
        },
        comparisons() {
            let items = Object.keys(this.$store.state.currentComparisons);
            return items;
        },
        kpDataset() {
            return keyParams.dataset;
        },
        kpComparison() {
            return keyParams.comparison;
        },
        kpGene() {
            return keyParams.gene;
        },
        isMouse() {
            return this.bulkMetadata?.species === "Mus musculus";
        },
        regulationConditions() {
            return {
                xGreater: this.volcanoXConditionGreater,
                xLower: -this.volcanoXConditionGreater,
                yGreater: -Math.log10(this.volcanoYCondition),
            };
        },
        samplesColumns() {
            let sampleIds = this.sampleMetadata["ID"] || this.sampleMetadata["sample_id"];
            if (sampleIds === undefined) {
                sampleIds = [];
            }
            return sampleIds;
        },
        diseaseData() {
            let metadataLabels = this.sampleMetadata.metadata_labels;
            let comparison = this.$store.state.selectedComparison;
            let info = {};
            if (metadataLabels !== undefined && comparison !== "") {
                info["diseaseLabels"] = metadataLabels[comparison];
                info["diseaseConditions"] =
                    this.sampleMetadata.metadata[comparison];
            }
            return info;
        },
        upregulatedIn() {
            let label =
                this.$store.state.currentComparisons[
                    this.$store.state.selectedComparison
                ];
            return label.split(/[^w]vs/)[0];
        },
        annotatedDatasets(){
            let prefix = this.findCommonPrefix(this.datasets);
            let cellTypes = this.datasets.map(d => {
                let entry = {
                    dataset: d,
                    trimmed: d.slice(prefix.length),
                }
                return entry;
            });
            cellTypes.forEach(c => {
                let splitPoint = c.trimmed.indexOf("_");
                let cellType = splitPoint === -1 ? c.trimmed : c.trimmed.slice(splitPoint + 1);
                c.cellType = cellType;
                c.comp = splitPoint === -1 ? this.t1dVsControl : c.trimmed.slice(0,splitPoint);
            })
            console.log(JSON.stringify(cellTypes));
            return cellTypes;
        },
        cellTypes(){
            return Array.from(new Set(this.annotatedDatasets.map(c => c.cellType))).sort();
        },
        applicableDatasets(){
            if (this.selectedCellType === null){
                return [];
            }
            return this.annotatedDatasets.filter(d => d.cellType === this.selectedCellType);
        },
        bulkMetadataEntry(){
            return this.bulkMetadata.find(d => d.datasetId === this.$store.state.selectedDataset);
        },
        isDefaultComp(){
            return this.annotatedDatasets.find(
                d => d.dataset === this.$store.state.selectedDataset
            ).comp === this.t1dVsControl;
        }
    },
    async mounted() {
        await this.init();
        this.dataReady = true;
    },
    created() {},
    methods: {
        async init() {
            this.bulkMetadata = await this.getBulkMetadata();
            let datasetSupplied = !!this.$store.state.selectedDataset 
                && this.$store.state.selectedDataset === keyParams.dataset;
            this.datasets = await this.getParams();
            if (!datasetSupplied){
                this.selectedCellType = this.cellTypes[0];
            } else {
                this.selectedCellType = this.annotatedDatasets.find(
                    d => d.dataset === this.$store.state.selectedDataset
                ).cellType;
            }
            if (!keyParams.gene) {
                keyParams.set({ gene: this.$store.state.selectedGene });
            }
            await this.$store.dispatch("queryBulkFile");
            await this.$store.dispatch("queryBulk");

            this.getDocumentation();
            this.sampleMetadata = await this.getSampleIds(
                this.$store.state.selectedDataset
            );
        },
        async getBulkMetadata() {
            let metadataUrl = `${BIO_INDEX_HOST}/api/raw/file/single_cell_all_metadata/dataset_metadata.json.gz`;
            let myMetadata = await scUtils.fetchMetadata(metadataUrl);
            return myMetadata;
        },
        async getDocumentation() {
            const CONTENT_URL =
                "https://hugeampkpncms.org/rest/byor_content?id=pankbase_differentialexpressionbrowser";

            let jsonContent = await fetch(CONTENT_URL).then((resp) =>
                resp.json()
            );
            if (jsonContent.length === 0) {
                this.documentation = null;
            }
            this.documentation = jsonContent[0];
        },
        getTop20(data) {
            let field = "-log10P";
            let top10Up = data.filter((d) => d.logFoldChange > 0);
            let top10Down = data.filter((d) => d.logFoldChange < 0);
            top10Up = top10Up.sort((a, b) => b[field] - a[field]).slice(0, 10);
            top10Down = top10Down
                .sort((a, b) => b[field] - a[field])
                .slice(0, 10);
            return top10Down.concat(top10Up);
        },
        async getParams() {
            let url = `${BIO_INDEX_HOST}/api/bio/keys/${this.endpoint}/2`;
            let datasets = [];
            try {
                const response = await fetch(url);
                const data = await response.json();
                let allKeys = data.keys;
                datasets = Array.from(new Set(allKeys.map((item) => item[0])));
            } catch (error) {
                console.error("Error: ", error);
            }
            return datasets;
        },
        highlight(highlightedGene) {
            this.$store.state.selectedGene = highlightedGene;
        },

        async getSampleIds(dataset) {
            let queryUrl = `${BIO_INDEX_HOST}/api/raw/file/single_cell_bulk/${dataset}/fields.json.gz`;
            try {
                const response = await fetch(queryUrl);
                const data = await response.json();
                return data;
            } catch (error) {
                console.error("Error: ", error);
                return [];
            }
        },
        findCommonPrefix(datasets){
            let sortedDatasets = datasets.sort((a,b) => a.length - b.length);
            for (let i = 0; i < sortedDatasets[0].length; i++){
                let currentPrefix = sortedDatasets[0].slice(0, i);
                for (let j = 0; j < sortedDatasets.length; j++){
                    let matchPrefix = sortedDatasets[j].slice(0, i);
                    if (currentPrefix !== matchPrefix){
                        return sortedDatasets[0].slice(0, i - 1);
                    }
                }
            }
            return sortedDatasets[0];
        }
    },
    watch: {
        async selectedDataset(newData, oldData) {
            if (newData !== oldData) {
                keyParams.set({ dataset: newData });
                await this.$store.dispatch("queryBulkFile");
                await this.$store.dispatch("queryBulk");
                this.sampleMetadata = await this.getSampleIds(newData);
            }
        },
        "this.$store.state.selectedComparison"(newData, oldData) {
            if (newData !== oldData) {
                keyParams.set({ comparison: newData });
                this.$store.dispatch("queryBulk");
            }
        },
        selectedGene(newData, oldData) {
            if (newData !== oldData) {
                keyParams.set({ gene: newData });
            }
        },
        comparisons(newData) {
            if (!newData.includes(this.selectedComparison)) {
                this.$store.dispatch("resetComparison");
            }
        },
        kpDataset(newData, oldData) {
            if (newData !== oldData) {
                this.$store.state.selectedDataset = newData;
            }
        },
        kpComparison(newData, oldData) {
            if (newData !== oldData) {
                this.$store.state.selectedComparison = newData;
            }
        },
        kpGene(newData, oldData) {
            if (newData !== oldData) {
                this.$store.state.selectedGene = newData;
            }
        },
        selectedCellType(newData, oldData){
            if (newData !== oldData){
                if (this.applicableDatasets.find(d => d.dataset === this.$store.state.selectedDataset) === undefined){
                    this.$store.state.selectedDataset = this.applicableDatasets[0].dataset;
                }
            }
        }
    },

    render(createElement, context) {
        return createElement(Template);
    },
}).$mount("#app");
