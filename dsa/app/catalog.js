/** Shared catalog for the single-page workspace. No framework or dependencies. */
import { loadFullStack, loadFullStackContent } from './fullstack.js';
import { authoredSolutions } from './solutions.js';
import { buildPracticeItems, practiceByParent, practiceById } from './practical-exercises.js';
import { buildPythonItems } from './python.js';
const DATA_URL = new URL('../data/catalog.json', import.meta.url);
const CONTENT_URL = new URL('../data/content.json', import.meta.url);
let catalogPromise;
let contentPromise;

export const COLLECTIONS = Object.freeze({
  ALL: 'all-problems', BEGINNER: 'beginner', CURATED: 'curated', PATTERNS: 'patterns',
  COMPANIES: 'companies', LEARN: 'learn-dsa', LEARN_PATTERNS: 'learn-patterns',
  CONCEPTS: 'concepts', INTERVIEW: 'interview', FULLSTACK: 'fullstack',
});

/** Validate the generated data at the boundary, once, before it enters the UI. */
export function buildCatalog(raw) {
  if (!raw || !Array.isArray(raw.items) || !raw.meta) throw new Error('The learning catalog has an invalid format.');
  const seen = new Set();
  for (const item of raw.items) {
    if (!item.id || !item.title || !['problem', 'lesson', 'concept'].includes(item.type)) throw new Error('The learning catalog contains an incomplete item.');
    if (seen.has(item.id)) throw new Error(`The learning catalog contains a duplicate: ${item.id}`);
    seen.add(item.id);
    for (const field of ['topics', 'patterns', 'companies', 'collections']) {
      if (!Array.isArray(item[field])) throw new Error(`The learning catalog has invalid ${field}.`);
    }
  }
  return raw;
}

async function fetchJSON(url, fetcher = fetch) {
  const response = await fetcher(url, { headers: { Accept: 'application/json' } });
  if (!response.ok) throw new Error(`Unable to load the learning catalog (${response.status}). Please try again.`);
  return response.json();
}

/** Rejected requests are retryable; successful requests are shared by all views. */
export async function loadCatalog() {
  catalogPromise ||= Promise.all([fetchJSON(DATA_URL), loadFullStack({ includeContent: false }),fetchJSON(new URL('../data/topic-tree.json',import.meta.url)),fetchJSON(new URL('../data/python-syllabus.json',import.meta.url)),fetchJSON(new URL('../patterns/learn-patterns-syllabus.json',import.meta.url)),fetchJSON(new URL('../all92patterns.json',import.meta.url)).catch(()=>[])]).then(([legacy, fullstack, tree, python, patternSyllabus, concepts]) => {
    const items = [...legacy.items, ...fullstack.items, ...buildPracticeItems(legacy.items),...tree.items,...buildPythonItems(python)];
    const types = Object.fromEntries(['problem', 'lesson', 'concept'].map(type => [type, items.filter(item => item.type === type).length]));
    const patternReferences = (Array.isArray(concepts) ? concepts : []).map(concept => ({id:'concept:'+concept.id,problemIds:[...String(concept.related||'').matchAll(/#(\d+)/g)].map(match=>'leetcode:'+match[1])}));
    return buildCatalog({ ...legacy, items, topicTree:tree, patternSyllabus, patternReferences, fullstackModules: fullstack.modules, meta: { ...legacy.meta, total: items.length, itemCount: items.length, types, collections: [...legacy.meta.collections, {id:"fullstack", name:"Full Stack Engineering"}, {id:"practice-exercises",name:"Worked practice exercises"}, {id:"python",name:"Python programming"}], fullstack: fullstack.meta } });
  }).catch(error => { catalogPromise = null; throw error; });
  return catalogPromise;
}

/** Detailed theory is loaded only when a learner opens the on-page reader. */
export async function loadContent(id) {
  if(practiceById[id]){const exercise=practiceById[id];return {definition:exercise.question,practicalExercises:[exercise],authored:true,sourceLabel:'Getpath authored worked exercise'};}
  if (id?.startsWith('fullstack:')) return loadFullStackContent(id);
  contentPromise ||= fetchJSON(CONTENT_URL).catch(error => { contentPromise = null; throw error; });
  const content = await contentPromise;
  if(!id)return content;
  const source=content[id];if(practiceByParent[id])return {...source,practicalExercises:practiceByParent[id],interviewQuestions:[],definition:null};if(authoredSolutions[id])return {...source,...authoredSolutions[id]};
  if(id.startsWith('concept:')&&source?.definition&&source.definition.length>200)return {...source,interviewQuestions:[{id,question:'Explain '+(source.name||source.topic||id.replace(/^[^:]+:/,'').replaceAll('-',' '))+', including its approach and trade-offs.',answer:source.definition,steps:source.algorithm,code:source.code,complexity:source.complexity,solution:source.interviewNotes}]};
  return source||null;
}

export function getFacets(items) {
  const values = field => [...new Set(items.flatMap(item => item[field] || []))].sort((a, b) => a.localeCompare(b));
  return {
    topics: values('topics'), patterns: [...new Set([...values('patterns'), ...values('sourcePatterns')])].sort((a, b) => a.localeCompare(b)), sourcePatterns: values('sourcePatterns'), companies: values('companies'),
    platforms: values('platforms'), patternBands: values('patternBands'), patternGroups: values('patternGroups'),
    collections: values('collections'), types: [...new Set(items.map(item => item.type))],
    difficulties: ['Easy', 'Medium', 'Hard', 'Beginner', 'Intermediate', 'Advanced'].filter(level => items.some(item => item.difficulty === level)),
  };
}

/** Pure filtering usable by the table, recommendations and progress reports. */
export function filterCatalog(items, filters = {}, getProgress = () => ({})) {
  const query = String(filters.query || filters.search || filters.q || '').trim().toLowerCase();
  const words = query.split(/\s+/).filter(Boolean);
  const matches = (value, requested) => !requested || requested === 'all' || requested === 'All' || value === requested || (Array.isArray(value) && value.includes(requested));
  return items.filter(item => {
    if (!matches(item.type, filters.type) || !matches(item.collections, filters.collection) || !matches(item.difficulty, filters.difficulty)) return false;
    if (!matches(item.topics, filters.topic) || !matches([...(item.patterns || []), ...(item.sourcePatterns || [])], filters.pattern) || !matches(item.companies, filters.company)) return false;
    if (!matches(item.platforms || [], filters.platform) || !matches(item.patternBands || [], filters.patternBand) || !matches(item.patternGroups || [], filters.patternGroup)) return false;
    if (filters.period && filters.period !== 'all' && filters.company && !item.companyPeriods?.[filters.company]?.includes(filters.period)) return false;
    const state = getProgress(item.id) || {};
    if (filters.status === 'solved' && !state.solved) return false;
    if (['unsolved', 'todo'].includes(filters.status) && state.solved) return false;
    if (['saved', 'bookmarked'].includes(filters.status) && !(state.favorite || state.bookmarked)) return false;
    if (filters.status === 'review' && !state.review) return false;
    if (words.length) {
      const haystack = `${item.number || ''} ${item.title} ${item.type} ${item.topics.join(' ')} ${item.patterns.join(' ')} ${(item.sourcePatterns || []).join(' ')} ${(item.platforms || []).join(' ')} ${item.companies.join(' ')} ${item.description || ''}`.toLowerCase();
      if (!words.every(word => haystack.includes(word))) return false;
    }
    return true;
  });
}
