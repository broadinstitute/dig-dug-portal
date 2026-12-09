import Vue from "vue";
import Template from "./Template.vue";
import ResearchSingleSearch from "@/components/researchPortal/ResearchSingleSearch.vue";
import DonorSnapshot from "@/portals/PanKbase/views/Donors/DonorSnapshot.vue";
import { loadDonorDataset } from "@/portals/PanKbase/views/Donors/donorDataset";
import uiUtils from "@/utils/uiUtils";
import plotUtils from "@/utils/plotUtils";
import sortUtils from "@/utils/sortUtils";
import alertUtils from "@/utils/alertUtils";
import Formatters from "@/utils/formatters";
import dataConvert from "@/utils/dataConvert";
import keyParams from "@/utils/keyParams";
import filterUtils from "@/utils/filterUtils";
import regionUtils from "@/utils/regionUtils";
import userUtils from "@/utils/userUtils.js";

import "../../assets/layout.css";
import "../../assets/pkb-styles.css";

import { pankbaseMixin } from "../../mixins/pankbaseMixin.js";
import { getPankbaseContent } from "@/portals/PanKbase/utils/content";
import { BootstrapVue, IconsPlugin } from "bootstrap-vue";
Vue.use(BootstrapVue);
Vue.use(IconsPlugin);

new Vue({
    components: {
        ResearchSingleSearch,
        DonorSnapshot
    },

    mixins: [pankbaseMixin],

    data: {
        newsFeed: null,
        upcoming: null,
        content: {
            hero: {
                blurb: "A centralized knowledge base of the human pancreas for diabetes research.",
            },
            resources: {
                title: "Resources",
                subtitle: "Learn what is unique to PanKbase",
                rows: [
                    [
                        {
                            title: "Integrated Maps of Pancreatic Islets",
                            body: "Single cell maps of gene expression and chromatin accessibility with data from >100 human donors from <a href='/hpap-program.html'>HPAP</a>, <a href='/iidp-program.html'>IIDP</a>, and <a target='_blank' href='https://prodolabs.com/'>Prodo</a>",
                            linkLabel: "Learn More",
                            linkUrl: "/single-cell.html",
                            bgImage: "https://hugeampkpncms.org/sites/default/files/images/pankbase/pkb-landing-umap3.png",
                            type: "medium",
                            comingSoon: false,
                        },
                        {
                            title: "PanKgraph",
                            body: "Transforms multimodal pancreas and type 1 diabetes data into structured, evidence-backed knowledge linking genes, variants, chromatin, pathways, donors, and samples.",
                            linkLabel: "Learn More",
                            linkUrl: "https://pankgraph.org/",
                            bgImage: "https://hugeampkpncms.org/sites/default/files/images/pankbase/pkb-landing-pankgraph-ctfr.png",
                            type: "medium",
                            comingSoon: false,
                        },
                        {
                            title: "Data Library",
                            body: "Harmonized meta-data and data of human donors, biosamples, assays, and more all standardized using Common Data Elements.",
                            linkLabel: "Learn More",
                            linkUrl: "https://data.pankbase.org/",
                            bgImage: "https://hugeampkpncms.org/sites/default/files/images/pankbase/pkb-landing-datalibrary.png",
                            type: "medium",
                            comingSoon: false,
                        },
                        {
                            title: "MCP Server",
                            body: "Connect <span id='ai-tooltip'>SI </span> assistant with PanKbase and explore human pancreas donors, biosamples and genomics & genetics datasets, then analyze them right in the same chat.",
                            linkLabel: "Learn More",
                            linkUrl: "/mcp-server.html",
                            bgImage: "https://hugeampkpncms.org/sites/default/files/images/pankbase/pkb-landing-mcp-llmgen.png",
                            type: "medium",
                            comingSoon: false
                        }
                    ],[
                        /*
                        {
                            title: "Donor Summary",
                            body: "Summarized metadata of ~3500 donors from <a href='/hpap-program.html'>HPAP</a>, <a href='/iidp-program.html'>IIDP</a>, <a target='_blank' href='https://prodolabs.com/'>Prodo</a>, <a href='/adi-program.html'>ADI IsletCore</a>, <a href='/npod-program.html'>nPOD</a>, and <a href='/pancreatlas-program.html'>Pancreatlas</a>",
                            linkLabel: "Learn More",
                            linkUrl: "/donor-metadata.html",
                            bgImage: "https://hugeampkpncms.org/sites/default/files/images/pankbase/pkb-landing-donors2.png",
                            type: "large",
                            comingSoon: false,
                        },
                        {
                            title: "Genetic Associations",
                            body: "",
                            linkLabel: "Learn More",
                            linkUrl: "/",
                            bgImage:
                                "https://hugeampkpncms.org/sites/default/files/images/pankbase/pkb-landing-manhattan.png",
                            type: "medium",
                            comingSoon: true,
                        },
                        {
                            title: "Image Browser",
                            body: "",
                            linkLabel: "Learn More",
                            linkUrl: "/",
                            bgImage:
                                "https://hugeampkpncms.org/sites/default/files/images/pankbase/pkb-landing-histology.png",
                            type: "medium",
                            comingSoon: true,
                        },
                        */
                    ],[
                        {
                            title: "Cell State Browser",
                            body: "Explore where a gene is expressed in the pancreas and the cell states and gene programs associated with its expression.",
                            linkLabel: "Learn More",
                            linkUrl: "/cell-states.html",
                            bgImage: "https://hugeampkpncms.org/sites/default/files/images/pankbase/pkb-landing-cell-states.png",
                            type: "medium",
                            comingSoon: false,
                        },
                        {
                            title: "Differential Expression Browser",
                            body: "Interactive visualizations of differentially expressed genes in bulk and pseudobulk RNA-seq datasets from human islet donors.",
                            linkLabel: "Learn More",
                            linkUrl: "/diff-exp.html",
                            bgImage: "https://hugeampkpncms.org/sites/default/files/images/pankbase/pkb-landing-volcano.png",
                            type: "medium",
                            comingSoon: false,
                        },
                        {
                            title: "Genome Browser",
                            body: "Explore ATAC-seq signals and peaks across pancreatic cell types with data from 41 human donors from <a href='https://pankbase.org/hpap-program.html' target='_blank'>HPAP</a>.",
                            linkLabel: "Learn More",
                            linkUrl: "/atacseq.html",
                            bgImage: "https://hugeampkpncms.org/sites/default/files/images/pankbase/pkb-landing-genome.png",
                            type: "medium",
                            comingSoon: false,
                        },
                        {
                            title: "Gene Browser",
                            body: "Obtain summarized pancreas-relevant information about your favorite gene using data from PanKbase and external resources.",
                            linkLabel: "Learn More",
                            linkUrl: "/gene.html",
                            bgImage: "https://hugeampkpncms.org/sites/default/files/images/pankbase/pkb-landing-gene.png",
                            type: "medium",
                            comingSoon: false,
                        },
                        {
                            title: "Functional Browser",
                            body: "Explore interactive visualizations of dynamic perfusion assays, which show how islets from human donors secrete insulin and glucagon over time upon exposure to a sequence of stimulatory and inhibitory conditions.",
                            linkLabel: "Learn More",
                            linkUrl: "/functional.html",
                            bgImage: "https://hugeampkpncms.org/sites/default/files/images/pankbase/pkb-landing-functional.png",
                            type: "medium",
                            comingSoon: false,
                        },
                    ]
                ],
            },
            tools: {
                title: "Tools and Workflows",
                subtitle: "Analyses you can do on PanKbase",
                rows: [
                    {
                        title: "Cell Browser",
                        body: "",
                        linkLabel: "Learn More",
                        linkUrl: "/single-cell.html",
                        bgImage: "https://hugeampkpncms.org/sites/default/files/images/pankbase/pkb-landing-umap3.png",
                        type: "medium",
                        comingSoon: false,
                    },
                    {
                        title: "Find Relationships",
                        body: "",
                        linkLabel: "Learn More",
                        linkUrl: "https://pankgraph.org/",
                        bgImage: "https://hugeampkpncms.org/sites/default/files/images/pankbase/pkb-landing-relationships.png",
                        type: "medium",
                        comingSoon: false,
                    },
                    {
                        title: "Differential Expression",
                        body: "",
                        linkLabel: "Learn More",
                        linkUrl: "/diff-exp.html",
                        bgImage: "https://hugeampkpncms.org/sites/default/files/images/pankbase/pkb-landing-volcano.png",
                        type: "medium",
                        comingSoon: false,
                    },
                    {
                        title: "eQTLs",
                        body: "",
                        linkLabel: "Learn More",
                        linkUrl: "/",
                        bgImage: "https://hugeampkpncms.org/sites/default/files/images/pankbase/pkb-landing-eqtl.png",
                        type: "medium",
                        comingSoon: true,
                    },
                ],
            },
            examples: {
                title: "Browse Examples",
                subtitle: "Explore what is in PanKbase",
                rows: [
                    {
                        title: "Pancreatic islet all donor single cell map",
                        linkLabel: "Explore",
                        linkUrl: "/single-cell.html?PKBdatasetId=islet_of_Langerhans_scRNA_v3-4",
                    },
                    {
                        title: "Identify quantitative trait loci for a gene",
                        linkLabel: "Explore",
                        linkUrl: "https://pankgraph.org/result?snpId=rs2402203&leadSnp=rs2402203&geneId=ENSG00000001626&relationship=fine_mapped_eQTL&tissueKey=&dataSource=splicing%3B+GTEx&geneSymbol=CFTR",
                    },
                    {
                        title: "Catalog of multi-program pancreatic donors",
                        linkLabel: "Explore",
                        linkUrl: "https://data.pankbase.org",
                    },
                    {
                        title: "Interactive maps of harmonized multi-program metadata",
                        linkLabel: "Explore",
                        linkUrl: "https://data.pankbase.org/analysis-sets/PKBDS5236MJJT/",
                    },
                    {
                        title: "Differential expression analyses from human pancreatic islets",
                        linkLabel: "Explore",
                        linkUrl: "/diff-exp.html"
                    }
                ],
            },
            external: {
                title: "External Resources",
                subtitle:
                    "Research knowledge and tools from specialized sources",
                byor_node: "pankbase_programs",
                rows: [],
            },
            partners: {
                title: "Our Partners",
                list: [
                    {
                        url:"https://pancreatlas.org/",
                        logo:"https://hugeampkpncms.org/sites/default/files/images/pankbase/logo_pancreatlas.png"
                    },{
                        url:"https://cmdga.org/",
                        logo:"https://hugeampkpncms.org/sites/default/files/images/pankbase/logo_cmdga_new.png"
                    },{
                        url:"https://hugeamp.org/",
                        logo:"https://hugeampkpncms.org/sites/default/files/images/pankbase/logo_cmdkp_new1.png"
                    },{
                        url:"https://dknet.org/",
                        logo:"https://hugeampkpncms.org/sites/default/files/images/pankbase/logo_dknet.png"
                    },
                ],
            },

            extras: [
                {
                    title: "Available Funding",
                    body: "See <a href='/funding.html'>here</a> for more information about funding opportunities relevant to T1D and pancreatic research.",
                    icon: "https://hugeampkpncms.org/sites/default/files/images/pankbase/icons/funding_icon.svg"
                },
                {
                    title: "Collaborate",
                    body: "PanKbase is a growing resource that is actively under development. If you have new data, analysis tools, features, or visualizations that you'd like us to incorporate, please contact us at <a href='mailto:help@pankbase.org'>help@pankbase.org</a>",
                    icon: null
                }
            ],

            news: {
                feedUrl:
                    "https://hugeampkpncms.org/rest/news_list?project=pankbase",
                newsUrl: "/news.html",
                newsItemUrl: "/news.html?id=",
            },
        },
        aiTooltipBox: null,
        preparedDataset: null
    },

    computed: {
        utilsBox() {
            let utils = {
                Formatters: Formatters,
                uiUtils: uiUtils,
                alertUtils: alertUtils,
                keyParams: keyParams,
                dataConvert: dataConvert,
                sortUtils: sortUtils,
                plotUtils: plotUtils,
                filterUtils: filterUtils,
                regionUtils: regionUtils,
                userUtils: userUtils,
            };
            return utils;
        },
    },

    watch: {},

    async created() {
        this.getNews();
        let extResources = await getPankbaseContent(
            this.content.external.byor_node
        );
        extResources.forEach(
            (item) => (item.comingSoon = item.comingSoon === "TRUE")
        );
        this.content.external.rows = extResources;

        this.preparedDataset = await loadDonorDataset();

        let aiTooltipIcon = document.getElementById('ai-tooltip-icon');
        aiTooltipIcon.parentNode.removeChild(aiTooltipIcon);
        let aiTooltip = document.getElementById('ai-tooltip');
        aiTooltip.appendChild(aiTooltipIcon);

        this.aiTooltipBox = document.getElementById('ai-tooltip-box')
        this.aiTooltipBox.parentNode.removeChild(this.aiTooltipBox);
        aiTooltip.parentNode.appendChild(this.aiTooltipBox);
        aiTooltip.addEventListener("mouseover", event => {
            this.aiTooltipBox.classList.remove("hide-box")
            this.aiTooltipBox.classList.add("show-box");
            console.log("mouse in");
        });
        aiTooltip.addEventListener("mouseout", event => {
            this.aiTooltipBox.classList.remove("show-box");
            this.aiTooltipBox.classList.add("hide-box");
            console.log("mouse out");
        })
        
    },

    methods: {
        async getNews() {
            const newsFeedUrl = this.content.news.feedUrl;
            const newsFeed = await fetch(newsFeedUrl).then((resp) => {
                return resp.json();
            });
            //trim feed to 5 items
            if (newsFeed.length > 5) newsFeed.length = 3;
            newsFeed.forEach((item) => {
                //extract only the img element frforom thumbnail, wysiwyg html can be polluted sometimes
                item.field_thumbnail_image =
                    new DOMParser()
                        .parseFromString(
                            item.field_thumbnail_image,
                            "text/html"
                        )
                        .querySelector("img")?.outerHTML || "";
            });
            this.newsFeed = newsFeed;
            let upcoming = this.newsFeed.filter(d => !!d.promote_until);
            let msPerDay = 1000 * 60 * 60 * 24;
            let months = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"]
            // Dates are entered in US Eastern time
            upcoming.forEach(u => {
                u.promoTime = Date.parse(u.promote_until);
                u.timeLeft = u.promoTime - Date.now();
                u.daysLeft = Math.round(u.timeLeft / msPerDay);
                u.date = new Date(u.promoTime);
                u.prettyDate = `${months[u.date.getMonth()]}. ${u.date.getDate()}, ${u.date.getFullYear()}`;
            });
            upcoming = upcoming.filter(u => u.timeLeft > 0);
            console.log(JSON.stringify(upcoming));
            this.upcoming = upcoming;
        },
    },

    render(createElement) {
        return createElement(Template);
    },
}).$mount("#app");
