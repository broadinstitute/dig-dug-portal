<template>
    <figure class="association-plot" v-if="points.length">
        <div class="association-plot-header">
            <h3>{{ title }}</h3>
            <span>{{ points.length.toLocaleString() }} {{ pointLabel }} · CRDC precomputed</span>
        </div>
        <div class="association-plot-scroll" tabindex="0" :aria-label="title + ' chart'">
            <svg ref="chart" :viewBox="angledLabels ? '0 0 940 286' : '0 0 940 230'" role="img" :aria-label="description"
                @pointermove="inspect" @pointerleave="hovered = null" @click="select">
                <title>{{ description }}</title>
                <rect v-for="band in bands" :key="band.label" :x="band.x" :y="top" :width="bandWidth"
                    :height="bottom - top" :fill="band.index % 2 ? '#f2f7ff' : '#f8fafc'"/>
                <g v-for="tick in ticks" :key="tick.value">
                    <line :x1="left" :x2="right" :y1="tick.y" :y2="tick.y" stroke="#e1e7ef"/>
                    <text :x="left - 9" :y="tick.y" dy=".35em" text-anchor="end">{{ tick.value }}</text>
                </g>
                <line :x1="left" :x2="right" :y1="y(guideHeight)" :y2="y(guideHeight)"
                    stroke="#64748b" stroke-dasharray="5 4"/>
                <path v-for="(path, index) in dotPaths" :key="'dots-' + index" :d="path"
                    fill="none" :stroke="index ? '#2369bc' : '#74859b'" stroke-opacity=".63"
                    stroke-width="3.8" stroke-linecap="round"/>
                <path :d="'M' + left + ',' + top + 'V' + bottom + 'H' + right" fill="none" stroke="#66758a"/>
                <text x="17" y="111" transform="rotate(-90 17 111)" text-anchor="middle">−log₁₀(p)</text>
                <text v-for="band in bands" :key="'label-' + band.label" :x="band.center" :y="bottom + 16"
                    :text-anchor="angledLabels ? 'end' : 'middle'"
                    :transform="angledLabels ? 'rotate(-42 ' + band.center + ' ' + (bottom + 16) + ')' : null">
                    <title>{{ band.name || band.label }}</title>{{ band.label }}
                </text>
                <text :x="(left + right) / 2" :y="angledLabels ? 278 : 222" text-anchor="middle">{{ axisLabel }}</text>
                <circle v-for="point in pinnedPoints" :key="point.id" :cx="point.x" :cy="point.y"
                    class="association-plot-pinned-marker" :data-result-id="point.id"
                    r="5" fill="#fbbf24" stroke="#663f09" stroke-width="1.5" pointer-events="none">
                    <title>{{ point.label }} · p = {{ formatP(point.p) }}</title>
                </circle>
                <g v-if="active" class="association-plot-callout" pointer-events="none">
                    <line :x1="active.x" :y1="active.y" :x2="callout.anchor" :y2="callout.y + 19" stroke="#8498b2"/>
                    <circle :cx="active.x" :cy="active.y" r="5" :fill="pinnedIdSet.has(active.id) ? '#fbbf24' : '#113c6d'" stroke="white" stroke-width="1.5"/>
                    <rect :x="callout.x" :y="callout.y" :width="callout.width" height="38" rx="5" fill="white" stroke="#aebed1"/>
                    <text :x="callout.x + 9" :y="callout.y + 15" class="association-plot-callout-label">{{ callout.label }}</text>
                    <text :x="callout.x + 9" :y="callout.y + 30">p = {{ formatP(active.p) }}</text>
                </g>
            </svg>
        </div>
        <figcaption>
            <span class="association-plot-result">
                <strong>{{ resultLabel }}</strong>
                {{ result.label }}
                <a class="association-plot-open" :href="result.href" :aria-label="'Open details for ' + result.label"
                    :title="'Open details for ' + result.label"><span aria-hidden="true">→</span></a>
                · p = {{ formatP(result.p) }}
            </span>
            <span class="association-plot-guide"><i aria-hidden="true"></i> Nominal p = 0.05</span>
            <div v-if="pinnedPoints.length" class="association-plot-pins">
                <strong>Pinned {{ pointLabel }}</strong>
                <button v-for="point in pinnedPoints" :key="point.id" type="button"
                    :aria-pressed="String(result.id === point.id)" @click="selectPoint(point)">{{ point.label }}</button>
            </div>
            <span class="association-plot-note">{{ note }} The plot uses the available release results across table filters and pages.<template v-if="hasZeroP"> Results reported as p = 0 are placed at the top edge.</template></span>
        </figcaption>
    </figure>
</template>

<script>
export default {
    name: 'AssociationPlot',
    props: {
        title: { type: String, required: true },
        axisLabel: { type: String, required: true },
        pointLabel: { type: String, required: true },
        note: { type: String, required: true },
        groups: { type: Array, required: true },
        rows: { type: Array, required: true },
        pinnedIds: { type: Array, default: () => [] },
        angledLabels: Boolean,
    },
    data() {
        return { hovered: null, selected: null, left: 57, right: 923, top: 25, bottom: 186 };
    },
    computed: {
        hasZeroP() { return this.rows.some(point => point.p === 0); },
        guideHeight() { return -Math.log10(0.05); },
        highest() {
            return this.rows.reduce((max, point) => point.p === 0 ? max : Math.max(max, -Math.log10(point.p)), this.guideHeight);
        },
        tickStep() {
            const estimate = this.highest / 4;
            const scale = 10 ** Math.floor(Math.log10(estimate || 1));
            return ([1, 2, 2.5, 5, 10].find(step => step * scale >= estimate) || 10) * scale;
        },
        yMax() { return Math.ceil(this.highest * 1.12 / this.tickStep) * this.tickStep; },
        ticks() {
            return Array.from({ length: Math.round(this.yMax / this.tickStep) + 1 }, (_, index) => {
                const value = index * this.tickStep;
                return { value: Number(value.toPrecision(4)), y: this.y(value) };
            });
        },
        bandWidth() { return (this.right - this.left) / Math.max(1, this.groups.length); },
        bands() {
            return this.groups.map((group, index) => {
                const x = this.left + index * this.bandWidth;
                return { ...group, index, x, center: x + this.bandWidth / 2 };
            });
        },
        bandByKey() { return new Map(this.bands.map(band => [band.key, band])); },
        points() {
            return this.rows.map(point => {
                const band = this.bandByKey.get(point.group);
                const x = band.x + this.bandWidth * (0.05 + 0.90 * point.position);
                const y = point.p === 0 ? this.top : this.y(-Math.log10(point.p));
                return { ...point, band: band.index, x, y };
            });
        },
        pointById() { return new Map(this.points.map(point => [point.id, point])); },
        pinnedIdSet() { return new Set(this.pinnedIds); },
        pinnedPoints() { return this.pinnedIds.map(id => this.pointById.get(id)).filter(Boolean); },
        dotPaths() {
            const paths = [[], []];
            for (const point of this.points) {
                paths[point.band % 2].push(`M${point.x.toFixed(2)},${point.y.toFixed(2)}h.01`);
            }
            return paths.map(commands => commands.join(''));
        },
        peak() { return this.points.reduce((top, point) => !top || point.p < top.p ? point : top, null); },
        result() { return this.selected || this.pinnedPoints[this.pinnedPoints.length - 1] || this.peak; },
        resultLabel() {
            if (this.pinnedIdSet.has(this.result.id)) return 'Pinned result';
            return this.selected ? 'Selected result' : 'Top plotted result';
        },
        active() { return this.hovered || this.result; },
        description() {
            return `${this.title}. ${this.points.length.toLocaleString()} ${this.pointLabel}, grouped by ${this.axisLabel.toLowerCase()}; vertical axis is negative log base 10 of p. Top plotted result is ${this.peak.label}, p = ${this.formatP(this.peak.p)}.`;
        },
        callout() {
            const point = this.active;
            const label = point.label.length > 33 ? point.label.slice(0, 31) + '…' : point.label;
            const width = Math.max(99, label.length * 7.4 + 18);
            const after = point.x + 13 + width < this.right;
            const x = after ? point.x + 13 : point.x - width - 13;
            const y = Math.max(3, Math.min(this.bottom - 42, point.y - 35));
            return { x, y, width, label, anchor: after ? x : x + width };
        },
    },
    watch: {
        rows() { this.selectPoint(null); },
        pinnedIds() { this.selectPoint(null); },
    },
    methods: {
        y(value) { return this.bottom - value / this.yMax * (this.bottom - this.top); },
        formatP(value) { return value > 0 && value < 0.001 ? value.toExponential(2) : Number(value.toPrecision(3)).toString(); },
        nearest(event) {
            const svg = this.$refs.chart;
            const matrix = svg.getScreenCTM();
            if (!matrix) return null;
            const cursor = svg.createSVGPoint();
            cursor.x = event.clientX;
            cursor.y = event.clientY;
            const { x, y } = cursor.matrixTransform(matrix.inverse());
            let best = null;
            let distance = 10 ** 2;
            for (const point of this.points) {
                const candidate = (point.x - x) ** 2 + (point.y - y) ** 2;
                if (candidate < distance) {
                    best = point;
                    distance = candidate;
                }
            }
            return best;
        },
        inspect(event) { this.hovered = this.nearest(event); },
        select(event) { this.selectPoint(this.nearest(event)); },
        selectPoint(point) { this.hovered = null; this.selected = point; },
    },
};
</script>

<style scoped>
.association-plot { margin: 12px 0 16px; padding: 13px 14px 10px; border: 1px solid #dbe4ef; border-radius: 8px; background: #fff; color: #192c43; }
.association-plot-header, figcaption, .association-plot-guide { display: flex; align-items: baseline; }
.association-plot-header, figcaption { flex-wrap: wrap; justify-content: space-between; gap: 4px 14px; }
.association-plot-header h3 { margin: 0; color: #192c43; font-size: 1rem; font-weight: 700; }
.association-plot-header span, figcaption { color: #4c5e75; font-size: .8125rem; }
.association-plot-scroll { overflow-x: auto; }
.association-plot-scroll:focus-visible { outline: 2px solid #2369bc; outline-offset: -2px; }
svg { display: block; width: 100%; min-width: 650px; }
svg text { fill: #374b64; font-family: inherit; font-size: 12px; }
.association-plot-callout-label { fill: #192c43; font-weight: 700; }
.association-plot-result strong { margin-right: .35em; color: #192c43; }
.association-plot-open { display: inline-flex; align-items: center; justify-content: center; width: 1.8em; height: 1.7em; border: 1px solid #afc0d6; border-radius: 4px; color: #15579a; font-weight: 700; text-decoration: none; }
.association-plot-open:hover { background: #edf4ff; text-decoration: none; }
.association-plot-guide { align-items: center; gap: .4em; }
.association-plot-guide i { width: 1.6em; border-top: 1px dashed #64748b; }
.association-plot-pins { display: flex; align-items: center; flex-wrap: wrap; gap: 4px 8px; flex: 0 0 100%; }
.association-plot-pins button { padding: 1px 7px; border: 1px solid #e4b958; border-radius: 999px; background: #fff6db; color: #663f09; font-weight: 700; }
.association-plot-pins button[aria-pressed=true] { border-color: #93620d; background: #fde6a4; }
.association-plot-note { flex: 0 0 100%; }
</style>
