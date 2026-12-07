import Vue from "vue";
import Template from "./Template.vue";
import "../../assets/layout.css";
import "../../assets/pkb-styles.css";
import { pankbaseMixin } from "@/portals/PanKbase/mixins/pankbaseMixin.js";

//import LigerBrowser from "@/components/researchPortal/LIGER/LigerBrowser.vue";
import CellEvolutionBrowser from "@/components/researchPortal/LIGER/v2/CellEvolutionBrowser.vue";

new Vue({
    mixins: [pankbaseMixin],

    components: {
        CellEvolutionBrowser
    },

    data() {
        return {
             liger_config: {
                prodHost: "https://bioindex.pankbase.org",
                devHost: "https://bioindex-dev.pankbase.org",
                documentationUrl: "/cell-states-docs.html",
                exampleGenes: ["CFTR", "PDX1", "INS"],
                primaryColor: "#219197",
                secondaryColor: "#219197",
                singleCellBrowserUrl: "/single-cell.html"
             },
        };
    },

    render(createElement) {
        return createElement(Template);
    }
}).$mount("#app");
