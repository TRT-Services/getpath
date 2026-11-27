import { readFile, writeFile, mkdir, access } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { Script } from 'node:vm';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const dsa = resolve(root, 'dsa');
const readJSON = async path => JSON.parse(await readFile(resolve(dsa, path), 'utf8'));
async function source(path) {
  const archived = resolve(dsa, 'legacy', path);
  try { await access(archived); return readFile(archived, 'utf8'); }
  catch { return readFile(resolve(dsa, path), 'utf8'); }
}

// Extract only a balanced data literal, never run a page or its browser scripts.
function literalAfter(text, marker) {
  const found = text.indexOf(marker);
  if (found < 0) throw new Error(`Missing legacy dataset: ${marker}`);
  const equal = text.indexOf('=', found + marker.length);
  const start = text.slice(equal + 1).search(/[\[{]/) + equal + 1;
  const stack = [];
  let quote = '', escaped = false, lineComment = false, blockComment = false;
  for (let i = start; i < text.length; i++) {
    const c = text[i], next = text[i + 1];
    if (lineComment) { if (c === '\n') lineComment = false; continue; }
    if (blockComment) { if (c === '*' && next === '/') { blockComment = false; i++; } continue; }
    if (quote) {
      if (escaped) escaped = false;
      else if (c === '\\') escaped = true;
      else if (c === quote) quote = '';
      continue;
    }
    if (c === '/' && next === '/') { lineComment = true; i++; continue; }
    if (c === '/' && next === '*') { blockComment = true; i++; continue; }
    if (c === '"' || c === "'" || c === '`') { quote = c; continue; }
    if (c === '[' || c === '{') stack.push(c);
    if (c === ']' || c === '}') {
      stack.pop();
      if (!stack.length) return text.slice(start, i + 1);
    }
  }
  throw new Error(`Unclosed legacy dataset: ${marker}`);
}
function parseLiteral(value) {
  // These checked-in literals use JS object keys, not JSON. No globals, DOM,
  // filesystem or network capabilities are exposed to the isolated evaluator.
  return JSON.parse(new Script(`JSON.stringify((${value}))`).runInNewContext(Object.create(null), { timeout: 1500 }));
}
const slugify = value => String(value || '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
const titleKey = value => String(value || '').toLowerCase().replace(/[^a-z0-9]/g, '');
const unique = values => [...new Set(values.filter(Boolean))];
const level = value => ({ easy: 'Easy', medium: 'Medium', hard: 'Hard', beginner: 'Beginner', intermediate: 'Intermediate', advanced: 'Advanced', important: 'Intermediate' })[String(value || '').toLowerCase()] || 'Beginner';
const safeURL = value => {
  if (!value) return '';
  try { const url = new URL(value); return ['http:', 'https:'].includes(url.protocol) ? url.href : ''; }
  catch { return ''; }
};
const slugFromURL = value => {
  try { return new URL(value).pathname.match(/^\/problems\/([^/]+)/)?.[1] || ''; }
  catch { return ''; }
};
const companyName = name => name === 'Facebook' ? 'Meta' : String(name || '').trim();
const topicAliases = {
  'Hash Map / Hashing': 'Hash Table', 'Hash Map': 'Hash Table', 'HashMap': 'Hash Table',
  'Frequency Map / Counting': 'Counting', 'Frequency Map': 'Counting',
  'DFS': 'Depth-First Search', 'Depth First Search (DFS)': 'Depth-First Search',
  'BFS': 'Breadth-First Search', 'Breadth First Search (BFS)': 'Breadth-First Search',
  'Greedy Algorithms': 'Greedy', 'DP (1D)': 'Dynamic Programming (1D)',
  'DP (2D)': 'Dynamic Programming (2D)', 'Divide & Conquer': 'Divide and Conquer',
  'Math / Number Theory': 'Number Theory', 'Heap / Priority Queue': 'Heap (Priority Queue)',
  'Heap': 'Heap (Priority Queue)', 'Union Find (DSU)': 'Union Find',
  'Longest Increasing Subsequence (LIS)': 'Longest Increasing Subsequence',
  'Longest Common Subsequence (LCS)': 'Longest Common Subsequence',
};
const normalizeTopics = values => unique(values.map(x => topicAliases[x] || x).map(x => String(x).trim()));
const companyTags = value => unique(String(value || '').split(',').map(x => x.trim().replace(/\s+\d+$/, '')).filter(x => x && !['Various', 'Multiple'].includes(x)).map(companyName));
const platformFromURL = value => {
  try {
    const host = new URL(value).hostname.toLowerCase();
    const known = [['leetcode.com', 'leetcode'], ['lintcode.com', 'lintcode'], ['geeksforgeeks.org', 'geeksforgeeks'], ['hackerrank.com', 'hackerrank'], ['codeforces.com', 'codeforces'], ['atcoder.jp', 'atcoder'], ['interviewbit.com', 'interviewbit'], ['indiabix.com', 'indiabix']];
    return known.find(([domain]) => host === domain || host.endsWith(`.${domain}`))?.[1] || '';
  } catch { return ''; }
};

export async function buildCatalog() {
  const [problems, companyData, concepts, syllabus, patternSyllabus, patternPage, interviewPage, bankPage] = await Promise.all([
    readJSON('problems.json'), readJSON('companies.json'), readJSON('all92patterns.json'),
    readJSON('learn-dsa-syllabus.json'), readJSON('patterns/learn-patterns-syllabus.json'),
    source('patterns.html'), source('interview.html'), source('problems-bank/problems-bank.js'),
  ]);
  const items = new Map(), bySlug = new Map(), byTitle = new Map(), content = {};
  const stats = { baseProblems: problems.length, companyDatasets: companyData.companies.length, companyEntries: 0, bankEntries: 0, curatedEntries: 0, sourceLessons: 0, sourceConcepts: concepts.length };
  const taxonomySources = [
    { source: 'Original curated patterns', groups: parseLiteral(literalAfter(patternPage, 'const PATTERNS')) },
    { source: 'Original pattern problem bank', groups: parseLiteral(literalAfter(bankPage, 'const ALL_PATTERNS_GROUPED')) },
  ];
  const patternTaxonomy = ['core', 'extended', 'advanced'].map(id => {
    const sourceGroups = taxonomySources.flatMap(source => Object.entries(source.groups).filter(([name]) => name.toLowerCase().startsWith(id)).map(([name, patterns]) => ({ source: source.source, name, patterns })));
    return { id, name: `${id[0].toUpperCase()}${id.slice(1)} patterns`, sourceGroups, patterns: unique(sourceGroups.flatMap(group => group.patterns)) };
  });

  function makeRow(id, type, title) {
    return { id, type, title, difficulty: type === 'problem' ? 'Medium' : 'Beginner', topics: [], patterns: [], sourcePatterns: [], patternBands: [], patternGroups: [], platforms: [], sourcePlatforms: [], premium: false, companies: [], collections: [], url: '', video: '', description: '', legacyIds: {} };
  }
  function mergeArray(row, key, values) { row[key] = unique([...row[key], ...values]); }
  function platforms(row, sourcePlatform, urls = []) {
    if (sourcePlatform) {
      mergeArray(row, 'sourcePlatforms', [sourcePlatform]);
      mergeArray(row, 'platforms', [sourcePlatform === 'leetcode-premium' ? 'leetcode' : sourcePlatform]);
      if (sourcePlatform === 'leetcode-premium') row.premium = true;
    }
    mergeArray(row, 'platforms', urls.map(platformFromURL));
  }
  function legacy(row, key, id) {
    if (id === undefined || id === null || id === '') return;
    row.legacyIds[key] = unique([...(row.legacyIds[key] || []), String(id)]);
  }
  function addVideo(details, raw, sourceName) {
    if (typeof raw !== 'string' || !raw.trim()) return;
    const id = raw.trim();
    details.videos ||= [];
    const existing = details.videos.find(video => video.id === id);
    if (existing) { existing.sources = unique([...(existing.sources || [existing.source]), sourceName]); return; }
    details.videos.push({ id, url: safeURL(id) || (/^[\w-]{11}$/.test(id) ? `https://www.youtube.com/watch?v=${id}` : ''), source: sourceName, sources: [sourceName] });
  }
  function addProblem(p, collections = [], sourceName = 'problems.json') {
    const sourceSlug = p.titleSlug || p.slug || slugFromURL(p.link || p.url || '');
    const number = p.frontendQuestionId || p.lcNum || p.lc;
    const existing = (number && items.get(`leetcode:${number}`)) || bySlug.get(sourceSlug) || byTitle.get(titleKey(p.title || p.name));
    const id = existing?.id || `leetcode:${number || sourceSlug || slugify(p.title || p.name)}`;
    const row = existing || makeRow(id, 'problem', p.title || p.name);
    if (!items.has(id)) items.set(id, row);
    if (number && !row.number) row.number = String(number);
    if (!row.slug && sourceSlug) row.slug = sourceSlug;
    if (!row.url && sourceSlug) row.url = `https://leetcode.com/problems/${sourceSlug}/`;
    if (!row.url) row.url = safeURL(p.link || p.url || p.altUrl);
    if (!row.video) row.video = p.video || p.videoId || '';
    if (!existing || p.frontendQuestionId) row.difficulty = level(p.difficulty || p.level);
    mergeArray(row, 'topics', normalizeTopics([...(p.topicTags || []).map(t => t.name), ...(Array.isArray(p.topics) ? p.topics : []), p.topic].filter(Boolean)));
    mergeArray(row, 'patterns', normalizeTopics(p.patterns || []));
    mergeArray(row, 'sourcePatterns', p.patterns || []);
    platforms(row, p.platform, [row.url, p.link, p.url, p.altUrl]);
    mergeArray(row, 'companies', Array.isArray(p.companies) ? p.companies.map(companyName) : companyTags(p.companies));
    mergeArray(row, 'collections', ['all-problems', ...collections]);
    if (p.altUrl) {
      row.alternateUrls = unique([...(row.alternateUrls || []), safeURL(p.altUrl)]);
    }
    if (p.altUrl || p.video || p.videoId || typeof p.companies === 'string') {
      const details = content[row.id] ||= {};
      details.practiceUrls = unique([...(details.practiceUrls || []), row.url, safeURL(p.link || p.url), safeURL(p.altUrl)]);
      addVideo(details, p.video || p.videoId, sourceName);
      if (typeof p.companies === 'string' && p.companies !== 'Various') {
        details.companyMentions ||= [];
        if (!details.companyMentions.some(entry => entry.source === sourceName && entry.text === p.companies)) details.companyMentions.push({ source: sourceName, text: p.companies });
      }
    }
    if (sourceSlug) bySlug.set(sourceSlug, row);
    byTitle.set(titleKey(row.title), row);
    if (p.name) byTitle.set(titleKey(p.name), row);
    return row;
  }
  for (const p of problems) addProblem(p);

  // The bank is a deterministic local builder. Evaluate only its reviewed data
  // function and video mapping, stopping before any UI, storage or network code.
  const functionStart = bankPage.indexOf('function buildRealProblemDataset()');
  const functionEnd = bankPage.indexOf('// The full dataset continues', functionStart);
  if (functionStart < 0 || functionEnd < 0) throw new Error('Legacy bank builder boundaries missing');
  const knownVideos = literalAfter(bankPage, 'const knownVideos');
  const builder = bankPage.slice(functionStart, functionEnd).trim();
  const bank = JSON.parse(new Script(`JSON.stringify((() => { const knownVideos = ${knownVideos}; ${builder}; return buildRealProblemDataset(); })())`).runInNewContext(Object.create(null), { timeout: 1500 }));
  stats.bankEntries = bank.length;
  for (const p of bank) legacy(addProblem(p, ['patterns'], 'Original pattern problem bank'), 'dsarchive_real_solved', p.id);

  const curatedPatterns = parseLiteral(literalAfter(patternPage, 'const problems'));
  const interviews = parseLiteral(literalAfter(interviewPage, 'const problems'));
  stats.curatedEntries = curatedPatterns.length + interviews.length;
  for (const p of curatedPatterns) legacy(addProblem(p, ['curated', 'patterns', 'interview'], 'Original curated patterns'), 'dsarchive_solved_problems', p.id);
  for (const p of interviews) addProblem(p, ['curated', 'interview'], 'Original interview collection');

  for (const company of companyData.companies) {
    for (const [period, entries] of Object.entries(company.files || {})) {
      for (const p of entries) {
        stats.companyEntries++;
        const row = addProblem({ ...p, companies: [company.name] }, ['companies']);
        const companyID = companyName(company.name);
        row.companyPeriods ||= {};
        row.companyPeriods[companyID] = unique([...(row.companyPeriods[companyID] || []), period]);
        row.companyStats ||= {};
        row.companyStats[companyID] ||= {};
        row.companyStats[companyID][period] = {
          frequency: typeof p.frequency === 'number' && Number.isFinite(p.frequency) ? p.frequency : null,
          acceptance: typeof p.acceptance === 'number' && Number.isFinite(p.acceptance) ? p.acceptance : null,
        };
        // Earlier pages produced Company_ for every URL ending in /. Such keys
        // are ambiguous and cannot safely mark every company problem solved.
        const oldSlug = (p.link || '').split('/').pop();
        if (oldSlug) legacy(row, 'cdsa_done', `${company.name}_${oldSlug}`);
      }
    }
  }

  const conceptNames = new Map();
  for (const [sourcePosition, c] of concepts.entries()) {
    const row = makeRow(`concept:${c.id}`, 'concept', c.name);
    row.difficulty = level(c.level);
    row.topics = normalizeTopics([c.section]);
    row.patterns = normalizeTopics([c.name]);
    row.sourcePatterns = [c.name];
    row.collections = ['concepts'];
    row.section = c.section;
    row.description = String(c.definition || '').slice(0, 330);
    row.url = safeURL(c.article || c.practice);
    platforms(row, c.platform, [c.article, c.practice]);
    row.order = c.num;
    row.sourceOrder = [{ source: 'concepts', position: sourcePosition, sectionId: c.section }];
    legacy(row, 'dsa_concepts_completed', c.id);
    legacy(row, 'dsa_concepts_bookmarks', c.id);
    if (c.section === 'Getting Started') row.collections.push('beginner');
    items.set(row.id, row);
    conceptNames.set(titleKey(c.name), row);
    content[row.id] = { ...c };
  }

  function lessonDifficulty(moduleName, collection) {
    if (/advanced|expert/i.test(moduleName)) return 'Advanced';
    if (/intermediate/i.test(moduleName)) return 'Intermediate';
    return collection === 'learn-patterns' ? 'Beginner' : 'Beginner';
  }
  const lessonNames = new Map();
  for (const [data, collection] of [[syllabus, 'learn-dsa'], [patternSyllabus, 'learn-patterns']]) {
    let sourcePosition = 0;
    for (const [sectionIndex, section] of data.sections.entries()) for (const [moduleIndex, module] of section.modules.entries()) for (const [topicIndex, topic] of module.topics.entries()) {
      stats.sourceLessons++;
      const oldID = slugify(`${section.id}-${topic.name}`);
      // A pattern lesson and its existing complete explanation share one row.
      // Programming language topics keep section identity to avoid e.g. merging
      // Java recursion and C++ recursion into a single language-specific lesson.
      const concept = section.id === 'dsa-patterns-roadmap' ? conceptNames.get(titleKey(topic.name)) : null;
      const canonical = `${section.id}:${slugify(topic.name)}`;
      const row = concept || lessonNames.get(canonical) || makeRow(`lesson:${canonical}`, 'lesson', topic.name);
      if (!items.has(row.id)) items.set(row.id, row);
      lessonNames.set(canonical, row);
      row.sourceOrder ||= [];
      row.sourceOrder.push({ source: collection, position: sourcePosition++, sectionId: section.id, sectionIndex, moduleIndex, topicIndex });
      row.section ||= section.name.trim();
      row.module ||= module.name;
      if (!concept) row.difficulty = lessonDifficulty(module.name, collection);
      mergeArray(row, 'topics', [section.name.trim(), module.name]);
      if (section.id === 'dsa-patterns-roadmap') mergeArray(row, 'patterns', normalizeTopics([topic.name]));
      if (section.id === 'dsa-patterns-roadmap') mergeArray(row, 'sourcePatterns', [topic.name]);
      platforms(row, topic.platform, [topic.practice, topic.article]);
      mergeArray(row, 'collections', [collection]);
      if (section.id === 'company-wise') mergeArray(row, 'companies', [companyName(topic.name)]);
      if (!row.url) row.url = safeURL(topic.article || topic.practice);
      if (!row.video && /^[\w-]{11}$/.test(topic.videoId || '')) row.video = topic.videoId;
      if (!row.description) row.description = (topic.articles || []).filter(x => !/^https?:/.test(x)).join(' · ').slice(0, 330) || `${topic.name} · ${section.name.trim()} · ${module.name}`;
      legacy(row, 'learn_dsa_progress', oldID);
      const details = content[row.id] ||= {};
      details.articles = unique([...(details.articles || []), ...(topic.articles || []), topic.article].filter(Boolean));
      details.practiceUrls = unique([...(details.practiceUrls || []), safeURL(details.practice), safeURL(topic.practice)]);
      details.practice ||= safeURL(topic.practice);
      addVideo(details, topic.videoId, collection === 'learn-dsa' ? 'Original foundations syllabus' : 'Original pattern syllabus');
      details.sourceLessons ||= [];
      details.sourceLessons.push({ source: collection, section: section.id, module: module.name, ...topic });
      details.relatedProblems = unique([...(details.relatedProblems || []), ...(topic.leetcode || []).map(number => `leetcode:${String(number).replace(/[^0-9]/g, '')}`).filter(id => items.has(id))]);
      if (!details.definition) details.definition = row.description;
      for (const id of details.relatedProblems) {
        const p = items.get(id);
        if (section.id === 'dsa-patterns-roadmap') mergeArray(p, 'patterns', normalizeTopics([topic.name]));
        if (section.id === 'dsa-patterns-roadmap') mergeArray(p, 'sourcePatterns', [topic.name]);
      }
    }
  }

  // A short entry path using real existing problems. Completing any one of these
  // updates the very same problem shown under a topic, pattern, or company.
  const beginnerIDs = ['1', '217', '242', '20', '704', '121', '26', '125', '21', '206', '104', '226', '70', '283', '169'];
  beginnerIDs.forEach((number, index) => {
    const row = items.get(`leetcode:${number}`);
    if (row) { row.collections.push('beginner'); row.beginnerOrder = index + 1; }
  });

  const rows = [...items.values()];
  for (const row of rows) {
    row.topics = normalizeTopics(row.topics);
    row.patterns = normalizeTopics(row.patterns);
    const patternNames = new Set(normalizeTopics([...row.patterns, ...row.sourcePatterns]));
    for (const band of patternTaxonomy) {
      const exactMatch = normalizeTopics(band.patterns).some(name => patternNames.has(name));
      const sourceSection = row.type === 'concept' && String(row.section || '').toLowerCase().startsWith(`${band.id} `);
      const sourceModule = (row.legacyIds.learn_dsa_progress || []).some(id => id.startsWith('dsa-patterns-roadmap-')) && String(row.module || '').toLowerCase().includes(band.id);
      if (exactMatch || sourceSection || sourceModule) {
        row.patternBands.push(band.id);
        row.patternGroups.push(...band.sourceGroups.map(group => group.name));
      }
    }
    row.patternBands = unique(row.patternBands);
    row.patternGroups = unique(row.patternGroups);
    row.companies = unique(row.companies).sort((a, b) => a.localeCompare(b));
    row.collections = unique(row.collections);
    if (!row.description && row.type === 'problem') row.description = `Practice ${row.title}${row.topics.length ? ` with ${row.topics.slice(0, 3).join(', ')}` : ''}.`;
  }
  const meta = {
    version: 1,
    total: rows.length,
    problems: rows.filter(x => x.type === 'problem').length,
    lessons: rows.filter(x => x.type === 'lesson').length,
    concepts: rows.filter(x => x.type === 'concept').length,
    companies: unique(rows.filter(x => x.type === 'problem').flatMap(x => x.companies)).length,
    patterns: unique(rows.filter(x => x.type === 'problem').flatMap(x => x.patterns)).length,
    sourceStats: stats,
    patternTaxonomy,
    collections: [
      { id: 'all-problems', name: 'All problems', description: 'Every coding problem, with one shared progress record.' },
      { id: 'beginner', name: 'Start here', description: 'A focused introduction and 15 beginner practice problems.' },
      { id: 'curated', name: 'Interview essentials', description: 'The existing curated problem collection, without duplicates.' },
      { id: 'patterns', name: 'Pattern practice', description: 'Practice problems organized by their problem-solving techniques.' },
      { id: 'companies', name: 'Company preparation', description: 'Filter existing company datasets in the same problem table.' },
      { id: 'learn-dsa', name: 'Learn the foundations', description: 'Programming, data structures, algorithms and placement preparation.' },
      { id: 'learn-patterns', name: 'Learn patterns', description: 'Pattern lessons and related practice problems.' },
      { id: 'concepts', name: 'Concept library', description: 'Complete explanations, algorithms, code and interview notes.' },
      { id: 'interview', name: 'Interview practice', description: 'The existing interview problem list, linked to your shared progress.' },
    ].map(c => ({ ...c, count: rows.filter(row => row.collections.includes(c.id)).length })),
    notes: ['Company frequency and membership data come from the checked-in JSON; they are not live interview statistics.', 'Detailed learning material is preserved as source content and may refer to the former page structure.', 'Ambiguous legacy Company_ completion keys are retained in browser storage but are not applied to multiple problems.'],
  };
  return { catalog: { meta, items: rows }, content };
}

async function main() {
  const { catalog, content } = await buildCatalog();
  await mkdir(resolve(dsa, 'data'), { recursive: true });
  await writeFile(resolve(dsa, 'data/catalog.json'), JSON.stringify(catalog));
  await writeFile(resolve(dsa, 'data/content.json'), JSON.stringify(content));
  console.log(JSON.stringify(catalog.meta, null, 2));
}
if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) main().catch(error => { console.error(error); process.exitCode = 1; });
