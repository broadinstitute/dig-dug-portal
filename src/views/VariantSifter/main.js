import Vue from "vue";
import Template from "./Template.vue";
import store from "./store.js";

import kpVariantSifter from "@/components/researchPortal/customComponents/kpVariantSifter.vue";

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
import { pageMixin } from "@/mixins/pageMixin.js";

new Vue({
    store,
    mixins: [pageMixin],
    components: {
        kpVariantSifter,
    },
    data() {
        return {
            sectionConfigs: {},
        };
    },
    computed: {
        utilsBox() {
            return {
                Formatters,
                uiUtils,
                alertUtils,
                keyParams,
                dataConvert,
                sortUtils,
                plotUtils,
                filterUtils,
                regionUtils,
                userUtils,
            };
        },
        phenotypesInSession() {
            if (this.$store.state.phenotypesInSession == null) {
                return this.$store.state.bioPortal.phenotypes;
            }
            return this.$store.state.phenotypesInSession;
        },
        rawPhenotypes() {
            return this.$store.state.bioPortal.phenotypes;
        },
    },
    created() {
        this.$store.dispatch("bioPortal/getDiseaseSystems");
        this.$store.dispatch("bioPortal/getDiseaseGroups");
        this.$store.dispatch("bioPortal/getPhenotypes");
        this.$store.dispatch("bioPortal/getDatasets");
    },
    render(createElement) {
        return createElement(Template);
    },
}).$mount("#app");
