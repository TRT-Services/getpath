import { readFile, writeFile, mkdir, readdir, access } from 'node:fs/promises';
import { resolve, dirname, relative, extname, basename } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildJourney } from '../dsa/app/journey.js';
import {syllabusCategories} from '../dsa/app/syllabus-categories.js';
import { buildPythonItems } from '../dsa/app/python.js';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const dsa = resolve(root, 'dsa');
const dataDirectory = resolve(dsa, 'data');
const ecosystemDirectory = resolve(dataDirectory, 'ecosystem');
const readJSON = async path => JSON.parse(await readFile(path, 'utf8'));
const slug = value => String(value || '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
const unique = values => [...new Set(values.filter(Boolean))];
const guidance = { sourceLabel: 'Getpath authored guidance', authored: true };
const entity = (id, kind, title, description, extra = {}) => ({ id, kind, title, description, tags: [], ...extra, action: extra.action || { type: 'entity', recordId: id } });
const route = (stage, group) => ({ type: 'filter', view: 'practice', stage, ...(group ? { group } : {}) });
function flatten(value) {
  if (value === null || value === undefined) return '';
  if (typeof value !== 'object') return String(value);
  if (Array.isArray(value)) return value.map(flatten).join(' ');
  return Object.entries(value).filter(([key]) => !['legacyIds', 'id', 'action', 'searchText', 'itemIds'].includes(key)).map(([key, nested]) => `${key} ${flatten(nested)}`).join(' ');
}
const text = value => String(value || '').replace(/\s+/g, ' ').trim();
const titleFromPath = path => basename(path, '.json').replace(/[-_]/g, ' ').replace(/^./, char => char.toUpperCase());

/** Seed only absent files. Existing editorial JSON is never overwritten. */
export async function seedEcosystem(items, content, { refresh = [] } = {}) {
  await mkdir(ecosystemDirectory, { recursive: true });
  const stages = buildJourney(items.filter(item=>!item.rootTopicId));
  const interviewPractice=stages.find(stage=>stage.id==='practice').groups.find(group=>group.id==='interview-essentials');
  const byId = new Map(items.map(item => [item.id, item]));
  const datasets = new Map();
  const add = (id, title, kind, records, extra = {}) => datasets.set(id, { id, title, kind, description: `${title} for the Getpath preparation workspace.`, records, ...extra });
  const original = { sourceLabel: 'Existing DSArchive learning archive', authored: false };
  const courseGroups = stages.slice(0, 3).flatMap(stage => stage.groups.filter(group => !group.reference && group.itemIds.length && !['core-cs', 'pattern-theory'].includes(group.id)).map(group => ({ stage, group })));
  add('courses', 'Courses', 'course', courseGroups.map(({ stage, group }) => entity(`course:${group.id}`, 'course', group.title, group.description, { ...original, itemIds: group.itemIds, tags: ['course', 'learn', stage.title], action: route(stage.id, group.id) })));
  const officialSubjects = [
    ['react', 'React', 'Component, event and shared-state fundamentals in the official React learning guide.', 'https://react.dev/learn', ['frontend', 'JavaScript', 'components']],
    ['spring-security', 'Spring Security', 'Study authentication, authorization and application security using the Spring Security reference.', 'https://docs.spring.io/spring-security/reference/index.html', ['Java', 'backend', 'authentication', 'authorization']],
    ['kafka', 'Apache Kafka', 'Explore event streaming concepts and the Apache Kafka documentation.', 'https://kafka.apache.org/documentation/', ['Kafka', 'backend', 'events', 'streaming']],
    ['microservices', 'Microservices', 'An architecture preparation resource from Microsoft Learn, using .NET examples.', 'https://learn.microsoft.com/en-us/dotnet/architecture/microservices/', ['architecture', 'distributed systems', 'backend']],
    ['operating-systems', 'Operating systems · OS', 'Operating-system engineering course materials from MIT OpenCourseWare, taught in Fall 2012.', 'https://ocw.mit.edu/courses/6-828-operating-system-engineering-fall-2012/', ['OS', 'processes', 'memory', 'core CS']],
    ['sql-join', 'SQL JOIN', 'Study joins and table expressions in the official PostgreSQL documentation.', 'https://www.postgresql.org/docs/current/queries-table-expressions.html', ['SQL', 'JOIN', 'database', 'DBMS']],
  ].map(([id, title, description, url, tags]) => entity(`subject:${id}`, 'subject', title, description, { sourceLabel: 'Curated official documentation', authored: true, existingArchive: false, resourceCheckedOn: '2026-11-25', url, tags, itemIds: [], action: { type: 'url', url } }));
  add('subjects', 'Subjects & terminology', 'subject', [...stages.find(stage => stage.id === 'foundations').groups.map(group => entity(`subject:${group.id}`, 'subject', group.title, group.description, { ...original, itemIds: group.itemIds, tags: ['subject', 'core CS', 'DSA', 'terminology'], action: route('foundations', group.id) })), ...officialSubjects]);
  add('notes', 'Study notes', 'note', ['concept:fdm-funda-big-o', 'concept:complexity-analysis', 'concept:recursion', 'concept:two-pointers', 'concept:bs-binary-search', 'concept:oned-dp-1d'].filter(id => byId.has(id)).map(id => entity(`note:${id.slice(8)}`, 'note', `${byId.get(id).title} · revision notes`, text(content[id]?.interviewNotes || content[id]?.definition || byId.get(id).description).slice(0, 600), { ...original, itemIds: [id], content: content[id]?.complexity || content[id]?.definition, tags: ['notes', 'revision', ...byId.get(id).topics], action: { type: 'item', itemId: id } })));
  const videos = new Map();
  for (const [id, details] of Object.entries(content)) for (const video of details.videos || []) if (video.url) {
    const existing = videos.get(video.url);
    if (existing) existing.itemIds = unique([...existing.itemIds, id]);
    else videos.set(video.url, entity(`video:${video.id}`, 'video', `${byId.get(id)?.title || 'DSA'} · video tutorial`, `A video resource retained from ${video.source || 'the original archive'}.`, { ...original, url: video.url, itemIds: [id], tags: ['video', 'tutorial', ...(byId.get(id)?.topics || [])], action: { type: 'url', url: video.url } }));
  }
  add('videos', 'Video library', 'video', [...videos.values()]);
  add('coding', 'Coding practice', 'coding', [entity('coding:foundation', 'coding', 'Start coding with foundation problems', 'A short starting set of existing Easy coding problems.', { ...original, itemIds: stages.find(stage => stage.id === 'practice').groups[0].itemIds, tags: ['coding', 'beginner', 'practice'], action: route('practice', 'beginner-problems') }), entity('coding:patterns', 'coding', 'Pattern-based coding practice', 'Apply the original pattern problem bank in the central practice table.', { ...original, itemIds: stages.find(stage => stage.id === 'practice').groups.find(group => group.id === 'pattern-practice').itemIds, tags: ['coding', 'patterns', 'practice'], action: route('practice', 'pattern-practice') })]);
  add('aptitude', 'Aptitude preparation', 'aptitude', stages.find(stage => stage.id === 'starting').groups.slice(0, 3).map(group => entity(`aptitude:${group.id}`, 'aptitude', group.title, group.description, { ...original, itemIds: group.itemIds, tags: ['aptitude', 'placement', 'foundation'], action: route('starting', group.id) })));
  add('flashcards', 'Concept flashcards', 'flashcard', ['concept:fdm-funda-big-o', 'concept:recursion', 'concept:two-pointers', 'concept:prefix-sum', 'concept:backtracking', 'concept:bs-binary-search'].filter(id => content[id]).map(id => entity(`flashcard:${id.slice(8)}`, 'flashcard', `Explain ${byId.get(id).title}`, 'Recall the concept, then reveal its original definition and compare your explanation.', { ...original, itemIds: [id], prompt: `How would you explain ${byId.get(id).title}?`, answer: content[id].definition, tags: ['flashcard', 'recall', 'revision', ...byId.get(id).topics] })));
  add('interviews', 'Interview preparation', 'interview', [entity('interview:essentials', 'interview', 'Curated coding interview essentials', interviewPractice.description, { ...original, itemIds: interviewPractice.itemIds, tags: ['interview', 'coding interview', 'revision'], action: route('practice', 'interview-essentials') }), entity('interview:practice-session', 'interview', 'Run a structured practice interview', 'Explain the problem, discuss an approach and complexity, implement it, and test edge cases. Use your saved notes to review the attempt.', { ...guidance, itemIds: interviewPractice.itemIds.slice(0, 15), tags: ['mock interview', 'communication', 'practice'], checklist: ['Clarify inputs, outputs and constraints.', 'Explain a basic approach and its complexity.', 'Describe an improvement before writing code.', 'Test boundary cases and discuss tradeoffs.', 'Record what to revisit.'] })]);
  add('jobs', 'Jobs & official openings', 'job', [], { description: 'Explore the official company career directory and verify role details on the employer’s website.', emptyMessage: 'No live vacancies have been imported. Use official career pages to find current openings.', vacanciesImported: false });
  add('resume', 'Resume preparation', 'resume', [entity('resume:engineering-evidence', 'resume', 'Build an engineering resume with evidence', 'Describe projects and experience with clear scope, your contribution, technical choices and outcomes you can substantiate.', { ...guidance, tags: ['resume', 'CV', 'projects', 'career'], checklist: ['Choose experience relevant to the role.', 'Describe your contribution with concrete verbs.', 'Include project links and the technologies you used.', 'Quantify results only when you can support the numbers.', 'Review dates, links, spelling and readability.'] }), entity('resume:student', 'resume', 'Student resume checklist', 'Use coursework, projects, internships and collaboration to show what you can build and explain.', { ...guidance, tags: ['student', 'resume', 'internship', 'fresher'], checklist: ['Add contact and portfolio links.', 'Select a few projects you can explain in detail.', 'List relevant technical skills backed by examples.', 'Include education and relevant experience.', 'Keep formatting consistent and export a readable PDF.'] })]);
  add('roadmaps', 'Preparation roadmaps', 'roadmap', [entity('roadmap:complete-journey', 'roadmap', 'Complete engineering preparation roadmap', 'Follow the original strategy from aptitude and programming through DSA, patterns, practice, interviews and company preparation.', { ...original, tags: ['roadmap', 'learning path', 'start', 'engineer'], stages: stages.map(stage => ({ id: stage.id, step: stage.step, title: stage.title, description: stage.description, itemIds: stage.itemIds })), itemIds: unique(stages.flatMap(stage => stage.itemIds)), action: route('starting') })]);
  add('certifications', 'Completion certificates', 'certification', [entity('certification:foundations-completion', 'certification', 'DSArchive foundations completion certificate', 'Track completion of the existing foundations syllabus and retain your learning record.', { ...original, tags: ['certificate', 'certification', 'completion', 'foundations'], credentialType: 'Platform completion certificate', itemIds: items.filter(item => item.collections.includes('learn-dsa')).map(item => item.id), requirements: ['Complete the original foundations syllabus.', 'Use the platform certificate tool to review eligible completion evidence.'] })]);
  add('projects', 'Practice projects', 'project', [entity('project:progress-workspace', 'project', 'Build a learning progress workspace', 'Apply HTML, CSS and JavaScript to a searchable table with filters, shared checkbox state, persistence and keyboard access.', { ...guidance, tags: ['project', 'frontend', 'JavaScript', 'HTML', 'CSS'], skills: ['DOM events', 'State management', 'Local storage', 'Filtering', 'Accessibility'], milestones: ['Load a JSON dataset.', 'Render one reusable table.', 'Add shared completion and bookmark state.', 'Persist and restore changes.', 'Add accessible controls and empty states.'] }), entity('project:algorithm-visualizer', 'project', 'Build an algorithm visualizer', 'Use an existing sorting or search concept as the basis for a step-through explanation.', { ...guidance, tags: ['project', 'algorithms', 'visualization', 'DSA'], itemIds: items.filter(item => item.title === 'Binary Search' || item.title === 'Merge Sort').map(item => item.id), milestones: ['Choose an existing algorithm lesson.', 'Define an input and its intermediate states.', 'Build next, previous and reset controls.', 'Explain each transition and complexity.'] })]);
  add('salary', 'Salary research', 'salary', [entity('salary:research-checklist', 'salary', 'Research engineering compensation', 'Compare role, location, experience, employment type and the date of each source before assessing compensation information.', { ...guidance, tags: ['salary', 'compensation', 'career', 'offer'], salaryFigures: [], checklist: ['Compare similar roles and experience levels.', 'Record location, currency and source date.', 'Distinguish base pay, variable pay and equity.', 'Check employer-provided ranges when available.', 'Keep the source link beside any figure you collect.'] })], { salaryFiguresImported: false });
  const roleDefinitions = [
    ['frontend-engineer', 'Frontend engineer', ['HTML', 'CSS', 'JavaScript', 'React', 'Accessibility', 'Testing'], ['project:progress-workspace']],
    ['backend-engineer', 'Backend engineer', ['Java or C++ fundamentals', 'Data structures', 'Algorithms', 'API design', 'Databases'], ['project:algorithm-visualizer']],
    ['software-engineering-intern', 'Software engineering intern', ['Programming fundamentals', 'Aptitude', 'DSA', 'Projects', 'Communication'], ['project:progress-workspace']],
    ['full-stack-engineer', 'Full-stack engineer', ['Frontend fundamentals', 'Backend fundamentals', 'APIs', 'Databases', 'Testing'], ['project:progress-workspace']],
    ['java-backend-engineer', 'Java backend engineer', ['Java', 'Spring Security', 'Kafka', 'Microservices', 'SQL JOIN', 'Data structures', 'API design'], ['project:algorithm-visualizer']],
  ];
  const foundationIds = stages.find(stage => stage.id === 'foundations').groups.find(group => group.id === 'dsa-fundamentals').itemIds;
  const javaIds = stages.find(stage => stage.id === 'starting').groups.find(group => group.id === 'java').itemIds;
  const structures = stages.find(stage => stage.id === 'foundations').groups.find(group => group.id === 'data-structures').itemIds;
  const algorithms = stages.find(stage => stage.id === 'foundations').groups.find(group => group.id === 'algorithms').itemIds;
  const starters = stages.find(stage => stage.id === 'practice').groups.find(group => group.id === 'beginner-problems').itemIds;
  const roleItems = {
    'frontend-engineer': [...foundationIds, ...starters, ...structures],
    'backend-engineer': [...javaIds, ...foundationIds, ...structures, ...algorithms, ...interviewPractice.itemIds],
    'software-engineering-intern': [...stages.find(stage => stage.id === 'starting').groups.slice(0, 3).flatMap(group => group.itemIds), ...javaIds, ...foundationIds, ...starters],
    'full-stack-engineer': [...javaIds, ...foundationIds, ...structures, ...algorithms, ...starters],
    'java-backend-engineer': [...javaIds, ...foundationIds, ...structures, ...algorithms, ...interviewPractice.itemIds],
  };
  const roleResources = {
    'frontend-engineer': ['subject:react'],
    'backend-engineer': ['subject:sql-join', 'subject:operating-systems'],
    'full-stack-engineer': ['subject:react', 'subject:sql-join', 'subject:spring-security'],
    'java-backend-engineer': ['subject:spring-security', 'subject:kafka', 'subject:microservices', 'subject:sql-join'],
  };
  add('role-skills', 'Roles & skill plans', 'role-skill', roleDefinitions.map(([id, title, skills, projectIds]) => entity(`role:${id}`, 'role-skill', `${title} skill plan`, 'An authored preparation outline. Use the existing programming, DSA and interview materials alongside role-specific study and practical projects.', { ...guidance, role: title, skills, projectIds, resourceIds: roleResources[id] || [], itemIds: unique(roleItems[id]), tags: ['role', 'skills', 'roadmap', title, ...skills] })));
  add('learning-paths', 'Learning paths', 'learning-path', stages.map(stage => entity(`learning-path:${stage.id}`, 'learning-path', `Step ${stage.step}: ${stage.title}`, stage.description, { ...original, tags: ['learning path', 'course', 'journey', stage.title], itemIds: stage.itemIds, groups: stage.groups.map(group => ({ id: group.id, title: group.title, itemIds: group.itemIds })), action: route(stage.id) })));
  add('job-preparation', 'Job preparation', 'job-preparation', [entity('job-preparation:application-checklist', 'job-preparation', 'Prepare an engineering job application', 'Connect your target role, skill evidence, projects, resume and interview preparation before applying through the employer’s official channel.', { ...guidance, tags: ['jobs', 'application', 'career', 'placement', 'hiring'], checklist: ['Read the current role description on the official career page.', 'Map required skills to your own evidence.', 'Choose relevant projects and experience for the resume.', 'Practice technical explanations and coding where relevant.', 'Record the application date and follow-up details yourself.'] })]);
  for (const [id, dataset] of datasets) {
    const path = resolve(ecosystemDirectory, `${id}.json`);
    if (refresh.includes(id)) { await writeFile(path, `${JSON.stringify(dataset, null, 2)}\n`); continue; }
    try { await access(path); } catch { await writeFile(path, `${JSON.stringify(dataset, null, 2)}\n`); }
  }
}

const generated = new Set(['data/catalog.json', 'data/content.json', 'data/search-manifest.json', 'data/search-documents.json', 'data/fullstack.json', 'data/fullstack-content.json', 'data/fullstack-guides.json', 'data/topic-tree.json', 'data/career-sources.json', 'data/python-syllabus.json']);
const coreSources = new Set(['problems.json', 'companies.json', 'all92patterns.json', 'learn-dsa-syllabus.json', 'patterns/learn-patterns-syllabus.json']);
export async function discoverJSON(directory = dsa) {
  const files = [];
  for (const entry of await readdir(directory, { withFileTypes: true })) {
    if (entry.name.startsWith('.') || ['legacy', 'node_modules', 'vendor', 'dist'].includes(entry.name)) continue;
    const path = resolve(directory, entry.name);
    if (entry.isDirectory()) files.push(...await discoverJSON(path));
    else if (extname(entry.name).toLowerCase() === '.json' && !generated.has(relative(dsa, path).replaceAll('\\', '/'))) files.push(path);
  }
  return files.sort();
}

export function normalizeDataset(raw, descriptor, catalog = []) {
  const records = [];
  const bySlug = new Map(catalog.filter(item => item.slug).map(item => [item.slug, item]));
  const visit = (node, trail = []) => {
    if (Array.isArray(node)) { node.forEach((value, index) => visit(value, [...trail, index])); return; }
    if (!node || typeof node !== 'object') return;
    const isContainer = Array.isArray(node.records) || Array.isArray(node.items) && !node.title && !node.name;
    const title = node.title || node.name || node.question || node.term || node.role || node.label;
    if (title && !isContainer) {
      let canonical = node.itemId;
      if (!canonical && node.frontendQuestionId) canonical = `leetcode:${node.frontendQuestionId}`;
      const problemSlug = node.titleSlug || (() => { try { return new URL(node.url || node.link).pathname.match(/^\/problems\/([^/]+)/)?.[1]; } catch { return ''; } })();
      if (!canonical && problemSlug) canonical = bySlug.get(problemSlug)?.id;
      const id = canonical || (String(node.id || '').includes(':') ? node.id : `${descriptor.id}:${node.id || `${slug(title)}-${trail.join('-') || 'root'}`}`);
      const kind = node.kind || node.type || descriptor.kind || 'resource';
      const action = node.action || (canonical ? { type: 'item', itemId: canonical } : { type: 'entity', datasetId: descriptor.id, recordId: id });
      // Public chapter text has its own lazy search index; do not add it to the landing payload.
      const explicitText=descriptor.id==='learning-library'&&kind==='library-article'?'':typeof node.searchText==='string'?node.searchText:'';
      records.push({ ...node, id, kind, title: text(title), description: text(node.description || node.summary || node.definition || node.answer || '').slice(0, 1200), datasetId: descriptor.id, sourcePath: descriptor.sourcePath, ...(canonical ? { itemId: canonical } : {}), action, searchText: [flatten(node),explicitText].filter(Boolean).join(' ') });
    }
    for (const [key, value] of Object.entries(node)) if (value && typeof value === 'object' && !['action', 'tags', 'itemIds', 'stages', 'groups', 'sourceLessons', 'companyStats', 'sources'].includes(key)) visit(value, [...trail, key]);
  };
  visit(raw);
  if (!records.length) records.push({ id: `dataset:${descriptor.id}`, kind: 'dataset', title: descriptor.title, description: descriptor.description || text(flatten(raw)).slice(0, 800), datasetId: descriptor.id, sourcePath: descriptor.sourcePath, content: raw, action: { type: 'entity', datasetId: descriptor.id, recordId: `dataset:${descriptor.id}` }, searchText: flatten(raw) });
  return records;
}

export async function buildSearchData({ seed = true } = {}) {
  const original = await readJSON(resolve(dataDirectory, 'catalog.json'));
  const fullstack = await readJSON(resolve(dataDirectory, 'fullstack.json'));
  const topicTree=await readJSON(resolve(dataDirectory,'topic-tree.json'));
  const catalog = {...original, items:[...original.items,...fullstack.items,...topicTree.items]};
  const content = {...await readJSON(resolve(dataDirectory, 'content.json')), ...await readJSON(resolve(dataDirectory, 'fullstack-content.json'))};
  if (seed) await seedEcosystem(catalog.items, content);
  const datasets = [], records = [], sourceFiles = [];
  const design=syllabusCategories(fullstack.items,'28').filter(category=>/^28-0[1-8]$/.test(category.id));
  const designRoute={type:'filter',view:'fullstack',stack:'phase-8',group:'fullstack-module-28'};
  records.push(entity('learning-path:design-patterns','learning-path','Software design patterns','All 23 GoF patterns, plus architectural, enterprise, concurrency, cloud and anti-pattern categories from the original syllabus.',{datasetId:'design-patterns',tags:['design patterns','GoF','creational','structural','behavioral'],action:designRoute}));
  records.push(...design.map(category=>entity('learning-path:design-patterns:'+category.id,'learning-path',category.id==='28-08'?'Anti-patterns':category.title+' design patterns','Study '+category.title.toLowerCase()+' patterns in original syllabus order, with shared progress and interview practice.',{datasetId:'design-patterns',tags:['design patterns',category.title,'syllabus'],action:{...designRoute,category:category.id}})));
  datasets.push({id:'design-patterns',title:'Software design patterns',kind:'learning-path',sourcePath:'data/fullstack.json',url:'../data/fullstack.json',count:design.length+1});
  sourceFiles.push({path:'data/fullstack.json',indexedThrough:'design-patterns'});
  const python=buildPythonItems(await readJSON(resolve(dataDirectory,'python-syllabus.json')));
  datasets.push({id:'python-syllabus',title:'Python programming',kind:'lesson',sourcePath:'data/python-syllabus.json',url:'../data/python-syllabus.json',count:python.length+1});
  sourceFiles.push({path:'data/python-syllabus.json',indexedThrough:'python-syllabus'});
  records.push(...python.map(item=>({...item,kind:item.type,itemId:item.id,datasetId:'python-syllabus',action:{type:'item',itemId:item.id}})));
  records.push(entity('learning-path:python','learning-path','Python','Learn Python step by step: variables, loops, collections, functions, OOP and problem-solving tools.',{datasetId:'python-syllabus',sourceLabel:'Getpath authored Python syllabus',tags:['Python','programming','syllabus','problem solving'],action:{type:'filter',view:'journey',stage:'starting',group:'python'}}));
  for (const path of await discoverJSON()) {
    const sourcePath = relative(dsa, path).replaceAll('\\', '/');
    if (coreSources.has(sourcePath)) { sourceFiles.push({ path: sourcePath, indexedThrough: 'catalog' }); continue; }
    const raw = await readJSON(path);
    const metadata = raw && !Array.isArray(raw) && typeof raw === 'object' ? Object.fromEntries(Object.entries(raw).filter(([key]) => !['records', 'items'].includes(key))) : {};
    const id = typeof raw?.id === 'string' ? raw.id : slug(sourcePath.replace(/\.json$/i, ''));
    const descriptor = { ...metadata, id, title: raw?.title || titleFromPath(path), kind: raw?.kind || 'resource', sourcePath, url: `../${sourcePath}` };
    const normalized = normalizeDataset(raw, descriptor, catalog.items);
    datasets.push({ ...descriptor, count: normalized.length });
    records.push(...normalized);
    sourceFiles.push({ path: sourcePath, indexedThrough: id });
  }
  for (const item of catalog.items) if (content[item.id]) records.push({ id: item.id, kind: item.type, title: item.title, description: item.description, itemId: item.id, datasetId: 'catalog-content', action: { type: 'item', itemId: item.id }, searchText: flatten(content[item.id]) });
  const companies = unique(catalog.items.filter(item => item.type === 'problem').flatMap(item => item.companies));
  for (const company of companies) records.push(entity(`company:${slug(company)}`, 'company', company, `Explore ${company} preparation guides and original company-tagged coding problems.`, { datasetId: 'companies', tags: ['company', 'interview', 'jobs', 'career', company], action: { type: 'filter', view: 'practice', stage: 'companies', company } }));
  for (const topic of unique(catalog.items.flatMap(item => [...item.topics, ...item.patterns, ...(item.sourcePatterns || [])]))) records.push(entity(`topic:${slug(topic)}`, 'topic', topic, `Search the original archive for ${topic} lessons and coding problems.`, { datasetId: 'topics', tags: ['topic', 'pattern', 'concept', topic], action: { type: 'filter', view: 'practice', stage: 'practice', topic } }));
  const manifest = { version: 1, indexUrl: './search-documents.json', datasets, sourceFiles, notes: ['Add JSON anywhere under dsa except legacy/generated files, then run node scripts/build-search-index.mjs.', 'Existing ecosystem JSON is retained; the build only seeds missing starter files.', 'Authored guidance is labeled. No live vacancies or compensation figures are invented.'] };
  return { manifest, documents: { version: 1, records } };
}

async function main() {
  const result = await buildSearchData();
  await mkdir(dataDirectory, { recursive: true });
  await writeFile(resolve(dataDirectory, 'search-manifest.json'), JSON.stringify(result.manifest));
  await writeFile(resolve(dataDirectory, 'search-documents.json'), JSON.stringify(result.documents));
  console.log(`Indexed ${result.documents.records.length} searchable records from ${result.manifest.sourceFiles.length} JSON source files.`);
}
if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) main().catch(error => { console.error(error); process.exitCode = 1; });
