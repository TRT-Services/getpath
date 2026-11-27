/** Company progress derives from canonical problem records, never guide completion. */
const normalize = value => String(value || '').trim().toLowerCase().replace(/[^a-z0-9]/g, '');
const META_ALIASES = ['Meta', 'Facebook', 'Meta (Facebook)', 'Facebook (Meta)'];

function companyNames(company, aliases = []) {
  const names = new Set([company, ...aliases].filter(Boolean).map(normalize));
  if (META_ALIASES.some(name => names.has(normalize(name)))) META_ALIASES.forEach(name => names.add(normalize(name)));
  return names;
}
function questionSelection(company, items = [], { period = 'all', relatedIds = [], aliases = [] } = {}) {
  const names = companyNames(company, aliases);
  const known = new Set(items.filter(item => item.type === 'problem').map(item => String(item.id)));
  const membership = new Set();
  for (const item of items) {
    if (item.type !== 'problem' || !(item.companies || []).some(name => names.has(normalize(name)))) continue;
    if (period && period !== 'all') {
      const listed = Object.entries(item.companyPeriods || {}).some(([name, periods]) => names.has(normalize(name)) && Array.isArray(periods) && periods.includes(period));
      const hasStatistic = Object.entries(item.companyStats || {}).some(([name, periods]) => names.has(normalize(name)) && periods && Object.hasOwn(periods, period));
      if (!listed && !hasStatistic) continue;
    }
    membership.add(String(item.id));
  }
  const guide = new Set();
  for (const reference of Array.isArray(relatedIds) ? relatedIds : []) {
    const value = reference && typeof reference === 'object' ? reference.id ?? reference.frontendQuestionId ?? reference.problemId : reference;
    const raw = String(value ?? '');
    const id = known.has(raw) ? raw : /^\d+$/.test(raw) ? `leetcode:${raw}` : '';
    if (known.has(id)) guide.add(id);
  }
  // Guide links remain undated; callers label them separately from a period's
  // dataset membership. The union contains each canonical question once.
  return { membershipIds: [...membership], guideIds: [...guide], ids: [...new Set([...membership, ...guide])] };
}

export function getCompanyQuestionIds(company, items, options = {}) {
  return questionSelection(company, items, options).ids;
}

export function getCompanyProgress(company, items, getProgress = () => ({}), options = {}) {
  const selected = questionSelection(company, items, options);
  const isSolved = id => { const progress = getProgress(id); return progress === true || progress?.solved === true; };
  const solvedIds = selected.ids.filter(isSolved);
  const membershipSolvedIds = selected.membershipIds.filter(isSolved);
  const guideSolvedIds = selected.guideIds.filter(isSolved);
  const membershipSet = new Set(selected.membershipIds), guideSet = new Set(selected.guideIds);
  return {
    company: String(company || ''), period: options.period || 'all',
    ...selected, questionIds: selected.ids, solvedIds,
    total: selected.ids.length, solved: solvedIds.length, remaining: selected.ids.length - solvedIds.length,
    percent: selected.ids.length ? Math.round(solvedIds.length / selected.ids.length * 100) : 0,
    membershipTotal: selected.membershipIds.length, membershipSolved: membershipSolvedIds.length, membershipSolvedIds,
    guideTotal: selected.guideIds.length, guideSolved: guideSolvedIds.length, guideSolvedIds,
    guideOnlyIds: selected.guideIds.filter(id => !membershipSet.has(id)),
    membershipOnlyIds: selected.membershipIds.filter(id => !guideSet.has(id)),
    overlapIds: selected.guideIds.filter(id => membershipSet.has(id)),
    guidePeriod: 'undated'
  };
}
