<template>
    <div>
        <page-header
            :disease-group="$parent.diseaseGroup"
            :front-contents="$parent.frontContents"
            :raw-phenotypes="$parent.rawPhenotypes"
        ></page-header>

        <div class="variant-sifter-page">
            <kp-variant-sifter
                v-if="phenotypesReady"
                :phenotypes-in-use="$parent.phenotypesInSession"
                :utils-box="$parent.utilsBox"
                :section-configs="$parent.sectionConfigs"
            ></kp-variant-sifter>
            <div v-else class="variant-sifter-loading">
                Loading phenotypes…
            </div>
        </div>

        <page-footer :disease-group="$parent.diseaseGroup"></page-footer>
    </div>
</template>

<script>
import kpVariantSifter from "@/components/researchPortal/customComponents/kpVariantSifter.vue";

export default {
    components: {
        kpVariantSifter,
    },
    computed: {
        phenotypesReady() {
            const phenotypes = this.$parent.phenotypesInSession;
            return Array.isArray(phenotypes) && phenotypes.length > 0;
        },
    },
};
</script>

<style>
@import url("/css/effectorGenes.css");
@import url("/css/tooltipDocumentation.css");

.variant-sifter-page {
    min-height: 60vh;
}

.variant-sifter-loading {
    padding: 2rem;
    color: #555;
}
</style>
