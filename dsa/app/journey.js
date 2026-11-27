/**
 * The original preparation strategy, expressed as stages over canonical items.
 * A lesson or problem can be useful in several groups; its ID and progress never
 * change. The original archive stays intact; explicitly requested new syllabuses
 * are added as separate, labeled collections rather than replacing its lessons.
 */
const slug = value => String(value).toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
const unique = values => [...new Set(values)];
const isLearning = item => item.type === 'lesson' || item.type === 'concept';
const isProblem = item => item.type === 'problem';
const inCollection = (item, collection) => (item.collections || []).includes(collection);
const hasSource = (item, prefix) => (item.legacyIds?.learn_dsa_progress || []).some(id => id.startsWith(`${prefix}-`));
const bySource = prefix => item => isLearning(item) && (hasSource(item, prefix) || item.kind === 'exercise' && item.prerequisites?.some(id => id.startsWith('lesson:'+prefix+':')));
const cpp = item => isLearning(item) && (hasSource(item, 'cpp') || item.section === 'Introduction to C++');
const java = item => isLearning(item) && (hasSource(item, 'java') || item.section === 'Introduction to Java');
const patternTheory = item => item.type === 'concept' && /^(Core |Extended )/.test(item.section || '');
const patternLesson = item => isLearning(item) && hasSource(item, 'dsa-patterns-roadmap');
const companyGuide = item => isLearning(item) && hasSource(item, 'company-wise');
const companyKey = value => {
  const key = slug(value);
  return ['facebook', 'facebook-meta', 'meta'].includes(key) ? 'meta' : key;
};
const PATTERN_MODULES = [
  'Beginner Core Pointer', 'Beginner Core Prefix', 'Beginner Core Hashmap',
  'Beginner Core Search', 'Beginner Core Matrix', 'Beginner Core Recursive',
  'Beginner Core Tree', 'Beginner Core Graph', 'Beginner Core Greedy', 'Beginner Core DP',
  'Intermediate Extended String/Hashing', 'Intermediate Extended Bit/Math',
  'Intermediate Extended Data Structures', 'Intermediate Extended Simulation',
  'Intermediate Extended Graph', 'Advanced DP & Optimization', 'Advanced Graph & Flow', 'Advanced Expert Topics',
];
const PRACTICE_TOPICS = [
  'Array', 'String', 'Hash Table', 'Two Pointers', 'Sliding Window', 'Prefix Sum',
  'Sorting', 'Binary Search', 'Linked List', 'Stack', 'Queue', 'Recursion',
  'Backtracking', 'Tree', 'Binary Tree', 'Binary Search Tree', 'Heap (Priority Queue)',
  'Graph', 'Depth-First Search', 'Breadth-First Search', 'Dynamic Programming',
  'Greedy', 'Bit Manipulation', 'Math',
];
const ordered = (values, preferred = []) => [...values].sort((a, b) => {
  const ai = preferred.indexOf(a), bi = preferred.indexOf(b);
  if (ai >= 0 || bi >= 0) return (ai >= 0 ? ai : preferred.length) - (bi >= 0 ? bi : preferred.length);
  return a.localeCompare(b);
});

/** Build a serializable journey from the actual catalog, with no copied rows. */
export function buildJourney(items) {
  if (!Array.isArray(items)) throw new TypeError('The journey needs a catalog item array.');
  const seen = new Set();
  const rows = items.filter(item => {
    if (!item?.id || seen.has(item.id)) return false;
    seen.add(item.id);
    return true;
  });
  const group = (id, title, description, predicate, extra = {}) => {
    const kindOrder = { lesson: 0, concept: 1, problem: 2 };
    const patternGroup = ['core-patterns','extended-patterns','advanced-patterns','pattern-theory'].includes(id)||id.startsWith('pattern-beginner-')||id.startsWith('pattern-intermediate-')||id.startsWith('pattern-advanced-');
    const sourcePosition = item => Math.min(...(item.sourceOrder||[]).filter(order=>order.source==='learn-patterns'&&order.sectionId==='dsa-patterns-roadmap').map(order=>order.position),Number.MAX_SAFE_INTEGER);
    const conceptPosition = item => (item.sourceOrder||[]).find(order=>order.source==='concepts')?.position??Number.MAX_SAFE_INTEGER;
    const matched = rows.filter(predicate).sort((a, b) => patternGroup ? sourcePosition(a)-sourcePosition(b)||conceptPosition(a)-conceptPosition(b) : kindOrder[a.type] - kindOrder[b.type] || (id === 'beginner-problems' ? (a.beginnerOrder || 9999) - (b.beginnerOrder || 9999) : 0));
    if(id==='python')matched.sort((a,b)=>a.order-b.order);
    return { id, title, description, itemIds: matched.map(item => item.id), available: matched.length > 0, ...extra };
  };
  const stage = (id, step, title, description, groups, extra = {}) => ({
    id, step, title, description, groups: groups.filter(entry => entry.itemIds.length > 0),
    itemIds: unique(groups.flatMap(entry => entry.itemIds)),
    primaryItemIds: unique(groups.filter(entry => !entry.reference).flatMap(entry => entry.itemIds)),
    ...extra,
  });

  const starting = stage('starting', 0, 'Aptitude & programming',
    'Begin with aptitude, reasoning and English, then choose C++, Java or Python and learn its basics before starting DSA. You can study the aptitude and language tracks alongside each other.', [
      group('quantitative-aptitude', 'Quantitative aptitude', 'Number systems, arithmetic, probability and placement mathematics.', bySource('quantitative-aptitude')),
      group('reasoning', 'Reasoning ability', 'Verbal and non-verbal reasoning, puzzles, deductions and visual reasoning.', bySource('reasoning')),
      group('english', 'English & communication', 'Grammar, vocabulary, comprehension and sentence improvement.', bySource('english')),
      group('cpp', 'C++ programming', 'C++ basics, OOP, STL, pointers and memory, including the original detailed explanations.', cpp),
      group('java', 'Java programming', 'Java basics, OOP, collections, control flow and Stream API, including the original detailed explanations.', java),
      group('python', 'Python programming', 'An ordered Python syllabus, from first programs to collections, functions, OOP and problem-solving tools.', item=>isLearning(item)&&inCollection(item,'python')),
      group('aptitude', 'Aptitude', 'Quantitative aptitude, reasoning and English in the original syllabus order.', item=>['quantitative-aptitude','reasoning','english'].some(section=>bySource(section)(item)), {reference:true}),
    ]);

  const foundations = stage('foundations', 1, 'DSA foundations & core concepts',
    'Learn the vocabulary, understand complexity, and study how data structures and algorithms work. Keep the concept library available as you move into patterns and practice.', [
      group('roadmap', 'Roadmap & getting started', 'The original learning roadmap, platform reference and coding-platform guide.', item => item.type === 'concept' && item.section === 'Getting Started'),
      group('dsa-fundamentals', 'DSA fundamentals & Big-O', 'What data structures and algorithms are, how complexity grows, and how to compare approaches.', item => ['concept:fdm-funda-big-o', 'concept:data-types', 'concept:complexity-analysis'].includes(item.id)),
      group('data-structures', 'Data structures', 'Linear and non-linear structures: arrays, lists, stacks, queues, trees, heaps and graphs.', item => bySource('data-structures')(item) || item.type === 'concept' && item.section === 'Data Structure'),
      group('algorithms', 'Core algorithms', 'Searching, sorting, graph algorithms and dynamic programming from the original syllabus.', bySource('algorithms')),
      group('terminology', 'DSA terminology', 'Use the existing concept definitions to understand terms such as node, edge, recursion, traversal, stack and complexity.', item => item.type === 'concept' && (item.section === 'Data Structure' || ['fdm-funda-big-o', 'recursion', 'backtracking'].includes(item.id.replace(/^concept:/, ''))), { reference: true }),
      group('core-cs', 'Core CS subjects', 'Available source material covers OOP, memory management, exception handling, file I/O and multithreading. Separate operating-systems, database-theory and computer-network courses were not included in the source archive.', item => (cpp(item) || java(item)) && (item.module === 'C++ OOP' || /\b(?:OOP|Memory|Multithreading|File I\/O|Pointers|Exception Handling)\b/i.test(item.title)), { missingSubjects: ['Operating systems', 'Database management systems', 'Computer networks'] }),
      group('concept-library', 'Complete concept library', 'All original detailed concepts, including definitions, intuition, algorithms, dry runs, code, complexity, mistakes and interview notes. Use this as a reference throughout your journey.', item => item.type === 'concept', { reference: true }),
    ]);

  const patternModules = unique(rows.filter(patternLesson).flatMap(item => [item.module, ...(item.topics || []).filter(topic => PATTERN_MODULES.includes(topic))]).filter(Boolean));
  const patterns = stage('patterns', 2, 'Learn problem-solving patterns',
    'Recognize the technique behind a problem. Work through the original beginner, intermediate and advanced pattern modules, read the theory, and use each lesson’s linked problems and videos to apply it.', [
      ...['core', 'extended', 'advanced'].map(band => group(`${band}-patterns`, `${band[0].toUpperCase()}${band.slice(1)} patterns`, `The original ${band} pattern classification, with its matching explanations and lessons.`, item => isLearning(item) && (item.patternBands || []).includes(band))),
      ...ordered(patternModules, PATTERN_MODULES).map(module => group(`pattern-${slug(module)}`, module, `Study the original ${module.toLowerCase()} module and its linked practice resources.`, item => patternLesson(item) && (item.module === module || (item.topics || []).includes(module)))),
      group('pattern-theory', 'Detailed pattern explanations', 'Full explanations for the core and extended patterns, including advanced variants and decision guides.', patternTheory),
    ], { relatedCollection: 'patterns' });

  const problemRows = rows.filter(isProblem);
  const topics = ordered(unique(problemRows.flatMap(item => item.topics || [])), PRACTICE_TOPICS);
  const practice = stage('practice', 3, 'Solve coding problems',
    'Apply the concepts and patterns to the original problem archive. Start with the foundation set, practice by topic or pattern, and keep one completion record wherever a problem appears.', [
      group('beginner-problems', 'Foundation practice', 'A starting sequence of existing Easy problems, before moving to the full archive.', item => isProblem(item) && inCollection(item, 'beginner')),
      group('pattern-practice', 'Original pattern problem bank', 'The original pattern-mapped problem bank and curated pattern problems, with duplicates merged.', item => isProblem(item) && inCollection(item, 'patterns')),
      group('interview-essentials', 'Interview essentials', 'The original interview questions, tracked with all coding practice.', item => isProblem(item) && inCollection(item, 'interview')),
      ...topics.map(topic => group(`practice-${slug(topic)}`, topic, `Practice the original ${topic.toLowerCase()} problems.`, item => isProblem(item) && (item.topics || []).includes(topic))),
      group('all-problems', 'Complete problem archive', 'Every original coding problem, including database, shell, concurrency and other specialist categories.', isProblem),
    ]);

  // Fold Facebook/Meta guide spelling into the existing Meta company group.
  // Other guide-only companies stay visible even without a company problem file.
  const companyNames = new Map();
  const companyMembership = new Map(rows.map(item => [item.id, new Set((item.companies || []).map(companyKey))]));
  for (const item of [...problemRows, ...rows.filter(companyGuide)]) for (const name of item.companies || []) {
    const key = companyKey(name);
    if (!companyNames.has(key)) companyNames.set(key, key === 'meta' ? 'Meta' : name);
  }
  const companies = stage('companies', 4, 'Company preparation',
    'Finally, focus on your target company. Combine its preparation guide with the original company question lists, while reusing the progress you have already made.', [
      group('company-guides', 'Company preparation guides', 'The original company lessons, article resources, preparation notes and linked problems.', companyGuide),
      ...[...companyNames].sort(([, a], [, b]) => a.localeCompare(b)).map(([key, name]) => group(`company-${key}`, name, `Preparation guides and original problem memberships for ${name}.`, item => (isProblem(item) || companyGuide(item)) && companyMembership.get(item.id).has(key))),
    ]);

  const fullstackModules = [...new Map(rows.filter(item => inCollection(item, 'fullstack')).map(item => [item.moduleId, item.moduleTitle || item.module])).entries()].sort(([a], [b]) => Number(a) - Number(b));
  const fullstack = stage('fullstack', 'FS', 'Full Stack Engineering',
    'Follow every topic in the supplied 67-module roadmap, from design and web foundations to backend, cloud, architecture and production AI. Topic progress, module assignments and authored interview practice share the same learning record.',
    fullstackModules.map(([number, title]) => {
      const entry = group(`fullstack-module-${number}`, `${number} · ${title}`, `Study the supplied ${title} topics in their original order, then apply the module assignment and authored interview questions.`, item => inCollection(item, 'fullstack') && item.moduleId === number);
      const positions = new Map(rows.filter(item => item.moduleId === number && inCollection(item, 'fullstack')).map(item => [item.id, item.order]));
      entry.itemIds.sort((a, b) => positions.get(a) - positions.get(b));
      return entry;
    }));
  return [starting, foundations, ...(fullstack.itemIds.length ? [fullstack] : []), patterns, practice, companies];
}

/** Find the earliest teaching stage, avoiding broad optional reference groups. */
export function getStageForItem(itemOrId, stages) {
  const id = typeof itemOrId === 'string' ? itemOrId : itemOrId?.id;
  if (!id || !Array.isArray(stages)) return null;
  return stages.find(stage => stage.primaryItemIds?.includes(id)) || stages.find(stage => stage.itemIds.includes(id)) || null;
}
