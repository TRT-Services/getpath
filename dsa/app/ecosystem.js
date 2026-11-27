/** Supplemental resources are compiled from JSON; no framework or service needed. */
const MANIFEST_URL = new URL('../data/search-manifest.json', import.meta.url);
let pending;

export function getRecords(ecosystem, kindOrDataset) {
  const records = Array.isArray(ecosystem) ? ecosystem : ecosystem?.records || [];
  if (!kindOrDataset) return records;
  const requested = String(kindOrDataset).toLowerCase();
  const aliases = { roles: 'role-skill', role: 'role-skill', certificates: 'certification', certificate: 'certification', jobs: 'job', careers: 'career-link' };
  return records.filter(record => record.datasetId === requested || record.kind === requested || record.kind === aliases[requested]);
}

async function json(url) {
  const response = await fetch(url, { headers: { Accept: 'application/json' } });
  if (!response.ok) throw new Error(`Unable to load the resource search (${response.status}). Please try again.`);
  return response.json();
}

export async function loadEcosystem() {
  pending ||= (async () => {
    const manifest = await json(MANIFEST_URL);
    if (!manifest || !Array.isArray(manifest.datasets) || typeof manifest.indexUrl !== 'string') throw new Error('The resource search manifest is invalid.');
    const documents = await json(new URL(manifest.indexUrl, MANIFEST_URL));
    if (!Array.isArray(documents?.records)) throw new Error('The resource search index is invalid.');
    const records = documents.records;
    const byId = new Map(records.map(record => [record.id, record]));
    const ecosystem = { manifest, records, byId, datasets: manifest.datasets.map(dataset => ({ ...dataset, records: records.filter(record => record.datasetId === dataset.id) })) };
    ecosystem.getRecords = kind => getRecords(ecosystem, kind);
    return ecosystem;
  })().catch(error => { pending = null; throw error; });
  return pending;
}
