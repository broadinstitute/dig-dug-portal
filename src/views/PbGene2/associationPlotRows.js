import ontology from '../PbVariant/hpoTree.generated.json';
import { hpoPath } from '../PbVariant/hpoHierarchy';

const categories = [
    ['HP:0001871', 'Blood'], ['HP:0000769', 'Breast'], ['HP:0001626', 'Cardio'],
    ['HP:0025354', 'Cellular'], ['HP:0025142', 'Constitutional'], ['HP:0025031', 'Digestive'],
    ['HP:0000598', 'Ear'], ['HP:0000818', 'Endocrine'], ['HP:0000478', 'Eye'],
    ['HP:0000119', 'Genitourinary'], ['HP:0001507', 'Growth'], ['HP:0000152', 'Head / neck'],
    ['HP:0002715', 'Immune'], ['HP:0001574', 'Integument'], ['HP:0040064', 'Limbs'],
    ['HP:0001939', 'Metabolic'], ['HP:0033127', 'Musculoskeletal'], ['HP:0002664', 'Neoplasm'],
    ['HP:0000707', 'Nervous'], ['HP:0001197', 'Prenatal'], ['HP:0002086', 'Respiratory'],
    ['HP:0045027', 'Thorax'], ['HP:0001608', 'Voice'],
].map(([key, label]) => ({ key, label, name: ontology.nodes[key]?.[0] }));
const groups = [...categories, { key: 'other', label: 'Other' }];

export function phenotypePlotData(associations, phenotypeUrl) {
    const byCategory = new Map(groups.map(({ key }) => [key, []]));
    for (const row of associations) {
        if (!Number.isFinite(row.pValue) || row.pValue < 0 || row.pValue > 1) continue;
        const category = hpoPath(row.hpoId)[1];
        (byCategory.get(category) || byCategory.get('other')).push(row);
    }

    const activeGroups = groups.filter(({ key }) => byCategory.get(key).length);
    const rows = activeGroups.flatMap(({ key }) => {
        const results = byCategory.get(key).sort((a, b) => a.label.localeCompare(b.label) || a.hpoId.localeCompare(b.hpoId));
        return results.map((row, index) => ({
            id: row.hpoId, label: row.label, p: row.pValue, group: key, href: phenotypeUrl(row.hpoId),
            position: (index + 0.5) / results.length,
        }));
    });
    return { groups: activeGroups, rows };
}
