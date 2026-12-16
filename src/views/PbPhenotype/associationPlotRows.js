import { getGeneExons } from '../PbGene/geneExonReference';

// GRCh38 primary chromosomes, in display order.
const chromosomeLengths = new Map([
    ['1', 248956422], ['2', 242193529], ['3', 198295559], ['4', 190214555],
    ['5', 181538259], ['6', 170805979], ['7', 159345973], ['8', 145138636],
    ['9', 138394717], ['10', 133797422], ['11', 135086622], ['12', 133275309],
    ['13', 114364328], ['14', 107043718], ['15', 101991189], ['16', 90338345],
    ['17', 83257441], ['18', 80373285], ['19', 58617616], ['20', 64444167],
    ['21', 46709983], ['22', 50818468], ['X', 156040895], ['Y', 57227415], ['MT', 16569],
]);
const chromosomeBands = Array.from(chromosomeLengths.keys(), key => ({ key, label: key, name: 'Chromosome ' + key }));

export function geneResultUrl(gene) {
    return `/pb_gene2.html?query=${encodeURIComponent(gene)}`;
}

export function genePlotData(genes) {
    const rows = [];
    const unknown = [];
    for (const { gene, association } of genes) {
        const row = { id: gene, label: gene, p: association.pValue, href: geneResultUrl(gene) };
        const exons = getGeneExons(gene);
        const group = exons[0]?.chrom;
        const length = chromosomeLengths.get(group);
        if (!length || exons.some(exon => exon.chrom !== group)) {
            unknown.push(row);
            continue;
        }
        const start = Math.min(...exons.map(exon => exon.start));
        const end = Math.max(...exons.map(exon => exon.end));
        rows.push({ ...row, group, position: (start + end) / (2 * length) });
    }
    const groups = [...chromosomeBands];
    if (unknown.length) {
        groups.push({ key: 'unknown', label: '?', name: 'Chromosome unavailable' });
        unknown.sort((a, b) => a.label.localeCompare(b.label)).forEach((row, index) => {
            rows.push({ ...row, group: 'unknown', position: (index + 0.5) / unknown.length });
        });
    }
    return { groups, rows };
}
