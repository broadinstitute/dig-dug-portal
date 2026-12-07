<template>
  <div>
    <download-chart
        :chartId="`${plotId}_svg`"
        :filename="`${$store.state.selectedDataset}_differential_expression`"
        >
    </download-chart>
    <div :id="plotId">
    </div>
  </div>
</template>
<script>
import Vue from "vue";
import * as d3 from 'd3';
const BIO_INDEX_HOST = "https://bioindex.pankbase.org";
import sortUtils from "@/utils/sortUtils";
import "../assets/pkb-styles.css";
import mouseTooltip from "../../../components/researchPortal/singleCellBrowser/mouseTooltip.js";
import DownloadChart from "@/components/DownloadChart.vue";

export default Vue.component("bulk-heatmap", {
    components: {
        DownloadChart
    },
    props: [
        "zNormData",
        "comparisonId",
        "margin",
        "plotHeight",
        "selectedGene",
        "filter",
        "samplesColumns",
        "plotId",
        "diseaseData",
    ],
    data() {
        return {
          chart: null,
          chartWidth: 0,
          colorWeak: "rgb(249 249 249)", // colorblind safe gray
          colorStrong: "rgb(179 021 041)", // colorblind safe red
          colorNegative: "rgb(016 101 171)", // colorblind safe blue
          fontSize: "13px",
          minExp: null,
          maxExp: null,
          colorScaleArray: [],
          compField: null,
          sampleCharacters: ["▒", "█"], // for additional visual data besides color
          sampleColors: [
                "rgb(092 174 000)",
                "rgb(116 040 129)"], // Green and purple sample labels for colorblind accessibility
          captionText: "Heatmap showing the expression of the top differentially expressed genes. Each row is a gene, each column is a sample. Color shows RUV-corrected expression, from low (blue) to high (red)."
        };
    },
    computed: {
        plotData(){
            if (!!this.filter){
                return this.zNormData.filter(this.filter);
            }
            return this.zNormData;
        },
        sampleGroups(){
            return this.diseaseData.diseaseLabels;
        },
        sortedSamples(){
            let samples = structuredClone(this.samplesColumns);
            samples.sort((a,b) => this.diseaseMap[a].groupIndex - this.diseaseMap[b].groupIndex);
            return samples;
        },
        diseaseMap(){
            let indices = this.diseaseData.diseaseConditions;
            let output = {};
            for (let i = 0; i < this.samplesColumns.length; i++){
                let sample = this.samplesColumns[i];
                let groupIndex = indices[i];
                let groupInfo = {
                    sample: sample,
                    group: this.sampleGroups[groupIndex]
                }
                // If the groups are already numeric (i.e. age) use them as indices
                groupInfo.groupIndex = this.isNumeric ? groupInfo.group : groupIndex;
                output[sample] = groupInfo;
            }
            return output;
        },
        isNumeric(){
            for (let i = 0; i < this.sampleGroups.length; i++){
                let item = this.sampleGroups[i];
                if (isNaN(parseFloat(item))){
                    return false;
                }
            }
            return true;
        },
        caption(){
            let textLines = [];
            let words = this.captionText.split(" ");
            let currentLine = "";
            let maxLineLength = 85;
            words.forEach(word => {
                if (currentLine.length + word.length <= maxLineLength){
                    currentLine = `${currentLine}${word} `;
                } else {
                    textLines.push(currentLine);
                    currentLine = `${word} `;
                }
            });
            textLines.push(currentLine);
            return {bold: "Figure A. ", text: textLines};
        }
    },
    methods: {
        ...sortUtils,
      async drawHeatMap(){
        //empty the wrapper first
        document.getElementById(this.plotId).innerHTML = "";

          let plotId = `#${this.plotId}`;
          // Clear existing
          d3.select(plotId)
              .selectAll("svg")
              .remove();
          d3.select(plotId)
              .selectAll("g")
              .remove();
        d3.select(plotId)
              .selectAll("text")
              .remove();
          let width = this.chartWidth - this.margin.left - this.margin.right - this.margin.middleSpacing;
          let height = this.plotHeight;
          let vertPadding = 20;
          let adjHeight = height + vertPadding;

          this.margin.top = this.margin.top < 20 ? 20 : this.margin.top;

          this.svg = d3.select(plotId)
              .append("svg")
                  .attr("width", width + this.margin.left + this.margin.right)
                  .attr("height", height + this.margin.top + this.margin.bottom)
                  .attr("id", `${this.plotId}_svg`)
              .append("g")
                  .attr("transform",  `translate(${this.margin.left},${this.margin.top})`);                


          let genesRows = this.plotData.map(d => d.gene);
          let collatedData = this.collateData(this.plotData, this.samplesColumns)

          // Build X scales and axis:
          let x = d3.scaleBand()
              .range([ 0, width ])
              .domain(this.sortedSamples) // Pass sorted samples so the domain comes out sorted
              .padding(0.01);
        
            let labelingInterval = Math.round(this.sortedSamples.length / 5);
            let labelingIndex = 0;
          this.svg.append("g")
              .attr("transform", `translate(0,${adjHeight})`)
              .call(d3.axisBottom(x)) //Need to rotate axis labels!!
              .selectAll("text")
                      .style("text-anchor", "middle")
                      .style("fill", d => this.getColor(d))
                      .attr('font-size', this.fontSize)
                      .text(!this.isNumeric ? "" : d => {
                        let group = this.diseaseMap[d].group;
                        let shouldLabel = 
                            labelingIndex % labelingInterval === 0;
                        let label = shouldLabel ? group : "";
                        labelingIndex = labelingIndex + 1;
                        return label;
                      });

          // Build Y scales and axis:
          let selectedGene = this.selectedGene
          var y = d3.scaleBand()
              .range([ adjHeight, 0 + vertPadding ])
              .domain(genesRows)
              .padding(0.01);
          this.svg.append("g")
              .call(d3.axisLeft(y))
                .selectAll("text")
                .style('fill',function(d) {
                    return ( d == selectedGene)? "#FF8800":"black"}) //set colors by group
                  .attr('font-size', this.fontSize);

            
            // There may be > 2 conditions in some datasets;
            // using a loop to account for any number
            let textTopMargin = 10;
            for (let i = 0; i < this.sampleGroups.length; i++){
                let startSample = this.sortedSamples.find(
                    s => this.diseaseMap[s].groupIndex === i);
                let endSample = this.sortedSamples.find(
                    s => this.diseaseMap[s].groupIndex > i);
                let endPoint = endSample === undefined ? width : x(endSample);
                this.svg.append('rect')
                    .attr('x', x(startSample))
                    .attr('y', adjHeight + 1)
                    .attr("height", 15)
                    .attr("width", endPoint - x(startSample))
                    .attr("fill", this.sampleColors[i]);
                if (!this.isNumeric){
                    let sampleLabel = this.diseaseMap[startSample].group;
                    this.svg.append("text")
                        .attr("x", x(startSample))
                        .attr("y", adjHeight + this.margin.top + textTopMargin)
                        .text(sampleLabel);
                }
            }

          // Build color scale
          let scaleDomain, scaleRange;
          let colorStops = [];

          if (this.minExp < 0 && this.maxExp > 0){
            let zeroPoint = (0 - this.minExp) / (this.maxExp - this.minExp) * 100;
            scaleDomain = [this.minExp, 0, this.maxExp];
            scaleRange = [this.colorNegative, this.colorWeak, this.colorStrong];
            colorStops.push({offset: "0%", color: this.colorNegative});
            colorStops.push({offset: `${zeroPoint}%`, color: this.colorWeak});
          } else {
            scaleDomain = [this.minExp, this.maxExp];
            scaleRange = [this.colorWeak, this.colorStrong];
            colorStops.push({offset: "0%", color: this.colorWeak});
          }
          colorStops.push ({offset: "100%", color: this.colorStrong});

          let colorScale = d3.scaleLinear(scaleDomain, scaleRange);
          let step = 0.01 * (this.maxExp - this.minExp);
          this.colorScaleArray = d3.range(this.minExp, this.maxExp, step).map(t => colorScale(t)).join(', ');

        // Gradient legend
        let defs = this.svg.append("defs");
        let linearGradient = defs.append("linearGradient")
            .attr("id", "linear-gradient");
        linearGradient
            .attr("x1", "0%")
            .attr("y1", "0%")
            .attr("x2", "100%")
            .attr("y2", "0%");
        linearGradient.selectAll("stop")
            .data(colorStops)
            .enter()
            .append("stop")
            .attr("offset", d => d.offset)
            .attr("stop-color", d=> d.color);
        
        this.svg.append("rect")
          .attr("id", "heatmap-legend-block")
          .attr("width", 200)
          .attr("height", 15)
          .attr("x", 0)
          .attr("y", -15)
          .style("fill", "url(#linear-gradient)");

        this.svg.append("text")
          .attr("x", -5)
          .attr("y", 0)
          .attr("text-anchor", "end")
          .text(this.minExp);
        
        this.svg.append("text")
          .attr("x", 205)
          .attr("y", 0)
          .attr("text-anchor", "start")
          .text(this.maxExp);
    

          // Building the heatmap
          this.svg.selectAll()
              .data(collatedData, function(d) {return d.sample+':'+d.expval;})
              .enter()
              .append("rect")
                  .attr("id", d => d.gene)
                  .attr("class", d => this.dataToClass(d))
                  .attr("x", function(d) { return x(d.sample) })
                  .attr("y", function(d) { return y(d.gene) })
                  .attr("width", x.bandwidth() )
                  .attr("height", y.bandwidth() )
                  .style("fill", function(d) { return colorScale(d.expval)} )
                  .on("mouseover", d => this.showTooltip(d))
                  .on("mouseleave", d=> mouseTooltip.hide())
                  .on("click", d => this.clickSquare(d));

            this.svg.append("g")
				.attr("id", "axisLabelsGroup")
				.attr("transform", "translate(0,0)")
                .style("text-anchor", "end");

			this.svg.select("#axisLabelsGroup")
				.append("text")
				.attr("x", ((width / 2)))
				.attr("y", (adjHeight + 50))
				.text(this.compField.startsWith("disease") ? "Sample group" : this.compField);

            this.svg.select("#axisLabelsGroup")
				.append("text")
				.attr("transform", 
					`translate(${- 2.5 * this.margin.legendSpacing
                        },${(adjHeight)/2})rotate(-90)`)
				.attr("x", 0)
				.attr("y", 0)
				.text("Gene");

            this.svg.select("#axisLabelsGroup")
                .append("text")
                .attr("x", -2)
                .attr("y", adjHeight + 100)
                .attr("font-weight", "bold")
                .attr("text-anchor", "end")
                .attr("font-size", "smaller")
                .text(this.caption.bold);

            let captionLineSpace = 15;
            for (let i = 0; i < this.caption.text.length; i++){
                this.svg
                    .select("#axisLabelsGroup")
                    .append("text")
                    .attr("x", 0)
                    .attr("y", adjHeight + 100 + i * captionLineSpace)
                    .attr("text-anchor", "start")
                    .attr("font-size", "smaller")
                    .text(this.caption.text[i]);
            }

        this.loading = false;
      },
      getColor(sample){
        let index = this.diseaseMap[sample].groupIndex;
        return this.sampleColors[index];
      },
      getCharacter(sample){
        let index = this.diseaseMap[sample].groupIndex;
        return this.sampleCharacters[index];
      },
      collateData(rawData, samplesColumns){
            let outputData = [];
            let minExp = null;
            let maxExp = null;

            rawData.forEach(item => {
                ///DK: Modified to add group
                samplesColumns.map(sample =>{

                    let groupInfo = this.diseaseMap[sample]

                    let currentExp = item[sample];
                    minExp = (currentExp < minExp) || minExp === null ? currentExp : minExp;
                    maxExp = (currentExp > maxExp) || maxExp === null ? currentExp : maxExp;

                    let expvalEntry = {
                        gene: item.gene,
                        sample: sample,
                        condition: sample.split("_")[0],
                        expval: currentExp,
                        group: groupInfo.group,
                        groupIndex: groupInfo.groupIndex
                    };

                    outputData.push(expvalEntry);
                })
            });

            this.minExp = minExp;
            this.maxExp = maxExp;

            return outputData;
        },
      showTooltip(event){
        let gene = d3.event.target.id;
        let tooltipHtml = `<strong>${gene}</strong>`;
        let classes = d3.event.target.classList;
        let sample = classes[0];
        tooltipHtml = tooltipHtml.concat(
          `<div>Sample: ${sample}</div>`);
        let condition = this.diseaseMap[sample].group;
        tooltipHtml = tooltipHtml.concat(
            `<div>Condition: ${condition}<div>`);
        let expval = classes[1].replace("expr_", "");
        expval = expval.replace("dot", ".");
        tooltipHtml = tooltipHtml.concat(
          `<div>RUV-normalized counts: ${expval}</div>`);
        mouseTooltip.show(tooltipHtml);
      },
      clickSquare(event){
        let gene = d3.event.target.id;
        this.$emit("highlight", gene);
      },
      dataToClass(value){
        let expr = `expr_${value.expval}`.replaceAll(".", "dot");
        return `${value.sample} ${expr}`;
    },
    },
    watch: {
      plotData:{
            handler(newData, oldData){
                if(newData !== oldData){
                    this.compField = newData[0].comparison_field;
                    this.drawHeatMap();
                }
            },
            deep: true
        },
        selectedGene(newGene, oldGene){
            let geneInMap = 
                this.zNormData.map(i => i.gene).includes(newGene) ||
                this.zNormData.map(i => i.gene).includes(oldGene);
            if (newGene !== oldGene && geneInMap){
                this.drawHeatMap();
            }
        },
    },
    mounted(){
        this.chart = document.getElementById(this.plotId);
        this.chartWidth = this.chart.clientWidth;
        this.drawHeatMap();
    }
});
</script>
<style scoped>
.legends {
    gap: 20px;
}

.legend {
    margin: 0 10px 0 0;
    gap:1px;
}
.legend .label {
    font-size: 11px !important;
    line-height: 11px;
}
.legend .gradient {
    height: 20px;
    min-width: 200px !important;
    border-radius: 20px;
}
.legend span {
  padding-left: 15px;
  padding-right: 15px;
}

.group-legend-box {
    display: inline-block;
    width: 15px;
    height: 15px;
    padding: 0 !important;
    text-align: right;
}

.group-legend-name {
    padding-left: 3px !important;
    padding-right: 15px !important;
    vertical-align: text-bottom;
}
</style>