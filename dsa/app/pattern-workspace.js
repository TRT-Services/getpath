// Pattern names and question IDs come from the existing syllabus and catalogue.
// This is a view over canonical records; it never creates a second progress ID.
const unique = values => [...new Set(values)];
const nameKey = value => String(value).toLowerCase().replace(/&/g, ' and ')
  .replace(/\bpatterns?\b/g, '').replace(/[^a-z0-9]+/g, ' ').trim();
const patternAliases = {
  '1d dp': ['Dynamic Programming (1D)', 'DP (1D)'],
  '2d dp': ['Dynamic Programming (2D)', 'DP (2D)'],
  'knapsack': ['0/1 Knapsack', 'Unbounded Knapsack'],
  'heap': ['Heap (Priority Queue)'],
  'priority queue': ['Heap (Priority Queue)'],
  'dsu': ['Union Find', 'Union Find (DSU)'],
  'frequency count': ['Frequency Map', 'Frequency Map / Counting'],
  'prefix trie': ['Trie'], 'kmp': ['KMP Algorithm']
};
const isLeetCode = item => {
  try { const url = new URL(item.url); return item.type === 'problem' && url.protocol === 'https:' && url.hostname === 'leetcode.com' && /^\/problems\/[^/]+\/?$/.test(url.pathname); }
  catch { return false; }
};

export function buildPatternWorkspace(items, stage, syllabus, patternPlan, learningPaths, references = []) {
  const byId = new Map(items.map(item => [item.id, item]));
  const roots = (stage?.itemIds || []).map(id => byId.get(id)).filter(item => item && item.type !== 'problem');
  const sourcePositions = new Map();
  for (const item of roots) for (const order of item.sourceOrder || []) {
    if (order.source === 'learn-patterns' && order.sectionId === 'dsa-patterns-roadmap') sourcePositions.set(order.position, item);
  }
  const groups = [], byItem = new Map();
  function add(item) {
    const group = {id: 'pattern-name-' + item.id, title: item.title,
      primaryId: item.id, learningIds: [item.id], problemIds: [], available: true,
      description: 'Learn the pattern, then solve its linked LeetCode problems.'};
    groups.push(group); byItem.set(item.id, group); return group;
  }
  let position = 0;
  for (const module of syllabus?.sections?.find(section => section.id === 'dsa-patterns-roadmap')?.modules || []) {
    for (const topic of module.topics || []) {
      const item = sourcePositions.get(position++); if (!item) continue;
      const group = byItem.get(item.id) || add(item);
      for (const number of topic.leetcode || []) {
        const problem = byId.get('leetcode:' + number);
        if (problem && isLeetCode(problem)) group.problemIds.push(problem.id);
      }
      // Preserve a direct source practice link when its problem is in the bank.
      const direct = items.find(problem => problem.url === topic.practice && isLeetCode(problem));
      if (direct) group.problemIds.push(direct.id);
    }
  }
  // Distinct variants retain their own prerequisite position. Folding an
  // advanced explanation into its introductory pattern would put it too early.
  for (const item of roots) {
    if (byItem.has(item.id)) continue;
    add(item);
  }
  const problemsByPattern = new Map();
  for (const problem of items.filter(isLeetCode)) for (const tag of unique([...(problem.patterns || []), ...(problem.sourcePatterns || [])])) {
    const key = nameKey(tag); if (!problemsByPattern.has(key)) problemsByPattern.set(key, []);
    problemsByPattern.get(key).push(problem.id);
  }
  const difficulty = {Easy: 0, Medium: 1, Hard: 2};
  for (const reference of references) {
    const group = byItem.get(reference.id);
    if (group) group.problemIds.push(...reference.problemIds.filter(id => byId.has(id) && isLeetCode(byId.get(id))));
  }
  for (const group of groups) {
    for (const id of group.learningIds) {
      const item = byId.get(id);
      const names = [item.title, ...(item.patterns || []), ...(item.sourcePatterns || []), ...(patternAliases[nameKey(item.title)] || [])];
      for (const name of names) group.problemIds.push(...(problemsByPattern.get(nameKey(name)) || []));
    }
    group.problemIds = unique(group.problemIds).sort((a, b) => (difficulty[byId.get(a).difficulty] ?? 3) - (difficulty[byId.get(b).difficulty] ?? 3));
    group.itemIds = [...group.learningIds, ...group.problemIds];
    group.displayIds = unique([...learningPaths.flatten(group.learningIds), ...group.problemIds]);
    group.positions = new Map(group.displayIds.map((id, index) => [id, index]));
    group.prerequisites = (patternPlan.prerequisites[group.primaryId] || []).filter(id => !group.learningIds.includes(id));
    group.rank = patternPlan.position[group.primaryId] ?? Number.MAX_SAFE_INTEGER;
  }
  // Respect prerequisites between named patterns, keeping source order as the
  // tie-breaker. Foundation topics outside this view stay linked as prerequisites.
  const pending = new Set(groups), ordered = [];
  while (pending.size) {
    const ready = [...pending].filter(group => group.prerequisites.every(id => !pending.has(byItem.get(id)))).sort((a, b) => a.rank - b.rank);
    if (!ready.length) throw new Error('Pattern categories contain circular prerequisites.');
    const group = ready[0]; pending.delete(group); ordered.push(group);
  }
  ordered.forEach((group, index) => { group.step = index + 1; });
  return {groups: ordered, byItem, byGroup: new Map(ordered.map(group => [group.id, group])),
    overviewIds: new Set(ordered.map(group => group.primaryId)),
    positions: new Map(ordered.map((group, index) => [group.primaryId, index]))};
}
