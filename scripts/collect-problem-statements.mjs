import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = resolve(import.meta.dirname, '..');
const cache = resolve(root, 'docs/problem-statements');
const delay = ms => new Promise(resolve => setTimeout(resolve, ms));
const query = 'query questionData($titleSlug: String!) { question(titleSlug: $titleSlug) { questionFrontendId title titleSlug content isPaidOnly exampleTestcases codeSnippets { lang langSlug code } } }';

/** Read-only public specifications. Never authenticates, bypasses paid content, or publishes source text. */
export async function collectStatements({ limit = Infinity } = {}) {
  const catalog = JSON.parse(await readFile(resolve(root, 'dsa/data/catalog.json'), 'utf8'));
  const items = catalog.items.filter(item => item.type === 'problem');
  await mkdir(cache, { recursive: true });
  const results = new Map(), pending = [];
  for (const item of items) {
    const file = resolve(cache, encodeURIComponent(item.id) + '.json');
    try {
      const saved = JSON.parse(await readFile(file, 'utf8'));
      if (saved.id === item.id && saved.url === item.url && ['available', 'paid', 'unavailable'].includes(saved.status)) { results.set(item.id, saved); continue; }
    } catch { /* Missing or invalid cache is fetched again. */ }
    pending.push({ item, file });
  }
  let next = 0, completed = 0, stopped = '', lastStart = 0;
  let gate = Promise.resolve();
  const reserve = () => {
    const turn = gate.then(async () => { await delay(Math.max(0, 450 - (Date.now() - lastStart))); lastStart = Date.now(); });
    gate = turn.catch(() => {}); return turn;
  };
  const report = async () => {
    const records = items.map(item => {
      const saved = results.get(item.id);
      return { id: item.id, title: item.title, url: item.url, status: saved?.status || 'pending', ...(saved?.message ? { message: saved.message } : {}) };
    });
    const counts = Object.fromEntries([...new Set(records.map(record => record.status))].map(status => [status, records.filter(record => record.status === status).length]));
    await writeFile(resolve(root, 'docs/problem-source-coverage.json'), JSON.stringify({ total: items.length, counts, stopped: stopped || null, records }, null, 2) + '\n');
    return counts;
  };
  async function worker() {
    while (!stopped && next < pending.length && next < limit) {
      const { item, file } = pending[next++];
      await reserve();
      if (stopped) break;
      try {
        const slug = new URL(item.url).pathname.match(/^\/problems\/([^/]+)/)?.[1];
        if (!slug) throw new Error('Invalid original problem URL.');
        const response = await fetch('https://leetcode.com/graphql/', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ query, variables: { titleSlug: slug } }), signal: AbortSignal.timeout(20000) });
        if ([401,403,429].includes(response.status)) { stopped = 'Stopped on HTTP ' + response.status + '; no access-control bypass or automatic retry.'; await response.body?.cancel(); break; }
        if (!response.ok) throw new Error('HTTP ' + response.status);
        const body = await response.json(), source = body.data?.question;
        if (body.errors?.length) throw new Error(body.errors.map(error => error.message).join('; ').slice(0,300));
        const status = !source ? 'unavailable' : source.isPaidOnly ? 'paid' : source.content ? 'available' : 'unavailable';
        const record = { id: item.id, url: item.url, status, fetchedAt: new Date().toISOString(), source: source ? { ...source, content: status === 'available' ? source.content : null, codeSnippets: status === 'available' ? (source.codeSnippets || []).filter(snippet => ['javascript','python3','java','cpp'].includes(snippet.langSlug)) : [] } : null };
        await writeFile(file, JSON.stringify(record));
        results.set(item.id, record);
      } catch (error) {
        results.set(item.id, { status: 'error', message: error.message });
        if (error.name === 'TimeoutError' || /fetch failed/i.test(error.message)) stopped = 'Network unavailable; rerun to resume from cached entries.';
      }
      completed++;
      if (completed % 100 === 0) { const counts = await report(); console.log(JSON.stringify({ fetchedThisRun: completed, counts })); }
    }
  }
  await Promise.all([worker(), worker()]);
  const counts = await report();
  return { total: items.length, counts, stopped: stopped || null, cache };
}
if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const at = process.argv.indexOf('--limit');
  const limit = at < 0 ? Infinity : Number(process.argv[at + 1]);
  if (!(limit > 0)) throw new Error('Use a positive --limit value.');
  collectStatements({ limit }).then(result => console.log(JSON.stringify(result, null, 2))).catch(error => { console.error(error); process.exitCode = 1; });
}
