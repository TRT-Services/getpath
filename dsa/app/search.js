import {conceptVector,relatedConcepts,semanticSimilarity} from './knowledge-search.js';
/** One ranked search across coding, learning, careers and future JSON resources. */
const normalize = value => String(value ?? '').toLowerCase().normalize('NFKD').replace(/[\u0300-\u036f]/g, '').replace(/c\+\+/g, ' cpp ').replace(/c#/g, ' csharp ').replace(/[^a-z0-9]+/g, ' ').trim();
const unique = values => [...new Set(values.filter(Boolean))];
function hasPrefix(words,prefix){let lo=0,hi=words.length;while(lo<hi){const mid=lo+Math.floor((hi-lo)/2);if(words[mid]<prefix)lo=mid+1;else hi=mid;}return lo<words.length&&words[lo].startsWith(prefix);}
const kindWords = {
  book:'book books library textbook textbooks chapter chapters reading', 'library-article':'library chapter chapters article articles reading',
  problem: 'coding code challenge solve practice leetcode', lesson: 'learn lesson course topic', concept: 'concept theory definition terminology',
  company: 'company companies hiring interview preparation', 'career-link': 'jobs job career careers hiring official company apply application applications',
  'role-skill': 'role roles skills career roadmap plan', certification: 'certificate certificates certification completion',
  'learning-path': 'learning path roadmap course journey', flashcard: 'flashcard flashcards recall revision',
  note: 'notes note revision', video: 'video videos watch tutorial', resume: 'resume cv application', salary: 'salary compensation offer',
};

function flatten(value, depth = 0) {
  if (value === null || value === undefined || depth > 12) return '';
  if (typeof value !== 'object') return String(value);
  if (Array.isArray(value)) return value.map(item => flatten(item, depth + 1)).join(' ');
  return Object.entries(value).filter(([key]) => !['legacyIds', 'action', 'id', 'itemIds', 'companyStats'].includes(key)).map(([, item]) => flatten(item, depth + 1)).join(' ');
}

export function createSearchIndex(items = [], supplemental = []) {
  const extra = Array.isArray(supplemental) ? supplemental : supplemental.records || [];
  const documents = new Map();
  for (const item of items) {
    const record = { ...item, kind: item.type || item.kind || 'resource', itemId: item.id, action: { type: 'item', itemId: item.id } };
    documents.set(item.id, { record, additions: [] });
  }
  for (const original of extra) {
    if (!original?.id || !original.title) continue;
    const id = original.itemId || original.id;
    const existing = documents.get(id);
    if (existing) { existing.additions.push(flatten(original)); if(original.libraryPath){existing.record.libraryPath=original.libraryPath;existing.record.libraryStatus=original.libraryStatus;} }
    else documents.set(id, { record: { ...original, id }, additions: [] });
  }
  const entries = [...documents.values()].map(({ record, additions }) => {
    const title = normalize(record.title);
    const body = normalize([flatten(record), kindWords[record.kind] || '', ...additions].join(' '));
    const words=new Set(body.split(' '));
    return { record, title, body, words, sortedWords:[...words].sort(),titleWords:new Set(title.split(' ')), vector:conceptVector([record.title,record.subject,record.category,(record.tags||[]).join(' ')].join(' ')) };
  });
  return { entries, size: entries.length };
}

export function searchAll(index, query, { limit = 30, kinds } = {}) {
  const normalized = normalize(query);
  if (!normalized) return [];
  const terms=normalized.split(' '),meaningful=terms.filter(word=>!['to','the','for','in','at','please','show','me','about','of','a','an'].includes(word));
  const tokens = unique(meaningful.length?meaningful:terms);
  const allowed = kinds ? new Set(Array.isArray(kinds) ? kinds : [kinds]) : null;
  const results = [], concepts=relatedConcepts(query);
  for (const entry of index?.entries || []) {
    if (allowed && !allowed.has(entry.record.kind)) continue;
    let score = 0, matched = true;
    for (const token of tokens) {
      const exactWord = entry.words.has(token);
      const prefix = !exactWord && token.length >= 3 && hasPrefix(entry.sortedWords,token);
      if (!exactWord && !prefix) { matched = false; break; }
      score += entry.titleWords.has(token) ? 35 : entry.title.includes(token) ? 22 : exactWord ? 4 : 1;
    }
    if (!matched) { const similarity=semanticSimilarity(concepts,entry.vector||new Map()); if(similarity>=.55)results.push({...entry.record,score:similarity*3,related:true});continue; }
    score+=semanticSimilarity(concepts,entry.vector||new Map())*8;
    if (entry.title === normalized) score += 300;
    else if (entry.title.startsWith(normalized)) score += 90;
    else if (entry.title.includes(normalized)) score += 60;
    if (normalize(entry.record.number || '') === normalized) score += 250;
    if (normalize(kindWords[entry.record.kind] || entry.record.kind).split(' ').includes(normalized)) score += 160;
    results.push({ ...entry.record, score });
  }
  results.sort((a, b) => b.score - a.score || a.title.localeCompare(b.title));
  const requested = Number(limit);
  return results.slice(0, Math.max(0, Math.min(500, Number.isFinite(requested) ? requested : 30)));
}
