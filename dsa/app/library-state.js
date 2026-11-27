/** Reading bookmarks are independent of learned-topic checks and never sent to the save API. */
const PREFIX = 'getpath.library.reading.v1:';
const memory = new Map();
const unsaved = new Set();
export function readingAccount() {
  try { return String(JSON.parse(localStorage.getItem('dsa_user'))?.id || 'guest'); } catch { return 'guest'; }
}
function read() {
  const key = PREFIX + readingAccount();
  if (unsaved.has(key) && memory.has(key)) return memory.get(key);
  try {
    const value = JSON.parse(localStorage.getItem(key));
    if (value?.version === 1 && value.books && typeof value.books === 'object' && !Array.isArray(value.books)) {
      memory.set(key, value); return value;
    }
  } catch { /* Continue with the current tab's saved work. */ }
  return memory.get(key) || { version: 1, books: {} };
}
export function getBookProgress(id) {
  const record = read().books[id];
  if (!record || typeof record !== 'object') return { chapter: 0, ratio: 0, completed: false };
  return {
    chapter: Math.max(0, Math.min(10000, Math.floor(Number(record.chapter) || 0))),
    ratio: Math.max(0, Math.min(1, Number(record.ratio) || 0)),
    completed: record.completed === true,
    updatedAt: typeof record.updatedAt === 'string' ? record.updatedAt : '',
    title: typeof record.title === 'string' ? record.title : ''
  };
}
export function saveBookProgress(id, update) {
  if (!/^[a-z0-9-]{1,100}$/.test(id)) return false;
  const data = read(), current = getBookProgress(id);
  data.books[id] = {
    ...current, ...update,
    chapter: Math.max(0, Math.min(10000, Math.floor(Number(update.chapter ?? current.chapter) || 0))),
    ratio: Math.max(0, Math.min(1, Number(update.ratio ?? current.ratio) || 0)),
    completed: (update.completed ?? current.completed) === true,
    title: String(update.title ?? current.title ?? '').slice(0, 200),
    updatedAt: new Date().toISOString()
  };
  const key = PREFIX + readingAccount(); memory.set(key, data);
  let saved = true;
  try { localStorage.setItem(key, JSON.stringify(data)); unsaved.delete(key); } catch { saved = false; unsaved.add(key); }
  window.dispatchEvent(new CustomEvent('library-reading-change'));
  return saved;
}
export function readingSummary() {
  const entries = Object.entries(read().books).map(([id]) => ({ id, ...getBookProgress(id) }));
  return { started: entries.length, completed: entries.filter(entry => entry.completed).length, recent: entries.sort((a,b) => b.updatedAt.localeCompare(a.updatedAt))[0] || null };
}
export function exportReading() { return JSON.parse(JSON.stringify(read())); }
export function importReading(value) {
  if (value?.version !== 1 || !value.books || typeof value.books !== 'object' || Array.isArray(value.books) || Object.keys(value.books).length > 1000) throw new Error('Invalid reading bookmarks.');
  for (const [id, record] of Object.entries(value.books)) {
    if (!/^[a-z0-9-]{1,100}$/.test(id) || !record || typeof record !== 'object' || !Number.isInteger(record.chapter) || record.chapter < 0 || record.chapter > 10000 || !Number.isFinite(record.ratio) || record.ratio < 0 || record.ratio > 1 || typeof record.completed !== 'boolean') throw new Error('Invalid reading bookmark: ' + id);
  }
  for (const [id, record] of Object.entries(value.books)) saveBookProgress(id, record);
}
