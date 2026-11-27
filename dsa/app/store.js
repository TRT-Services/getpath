/**
 * One progress record per canonical catalog ID, shared by every view.
 * Local changes are durable before network work starts. The legacy API exposes
 * toggles rather than idempotent writes, so every sync reads the server first.
 */
export const API_URL = 'https://dsarchive-proxy-server.onrender.com/api';
export const GOOGLE_CLIENT_ID = '868197425269-foo4k3mudhtqk9to6vn2jpe7m2sq3rj5.apps.googleusercontent.com';
const PREFIX = 'dsarchive.workspace.v1:';
const LEGACY_OWNER = 'dsarchive.workspace.legacy-owner.v1';
const GUEST_OWNER = 'dsarchive.workspace.guest-owner.v1';
const FIELDS = ['solved', 'favorite', 'review', 'note'];
const EMPTY = { solved: false, favorite: false, review: false, note: '', solvedAt: null, updatedAt: 0 };

export function localDate(date = new Date()) {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
}

const clone = value => JSON.parse(JSON.stringify(value));
const object = value => value && typeof value === 'object' && !Array.isArray(value);
const parse = (value, fallback = null) => { try { return JSON.parse(value) ?? fallback; } catch { return fallback; } };
const timestamp = value => Number.isFinite(Number(value)) ? Math.max(0, Number(value)) : 0;
const blank = () => ({ version: 1, items: {}, activity: {}, _activity: {}, preferences: { dailyGoal: 3 }, preferenceTime: 0, dirty: {}, lastSyncedAt: null, serverStreak: 0 });
function safeProblemLink(url, slug, id) {
  if (slug) return `https://leetcode.com/problems/${encodeURIComponent(slug)}/`;
  try { const parsed = new URL(url); if (['https:', 'http:'].includes(parsed.protocol)) return parsed.href; } catch { /* Fall back to the original platform's search. */ }
  return `https://leetcode.com/problemset/?search=${encodeURIComponent(id)}`;
}

function rebuildActivity(document) {
  document.activity = Object.fromEntries(Object.entries(document._activity).map(([day, entries]) => [day, Object.entries(entries).filter(([, event]) => event.completed).map(([id]) => id)]));
}

function cleanDocument(raw) {
  const result = blank();
  if (!object(raw)) return result;
  if (object(raw.items)) for (const [id, record] of Object.entries(raw.items)) {
    if (!id || id === '__proto__' || id === 'constructor' || !object(record)) continue;
    const row = { ...EMPTY, _time: {} };
    for (const field of FIELDS) {
      row[field] = field === 'note' ? String(record[field] || '').slice(0, 20000) : record[field] === true;
      row._time[field] = timestamp(object(record._time) ? record._time[field] : record.updatedAt);
    }
    row.updatedAt = Math.max(...Object.values(row._time));
    row.solvedAt = typeof record.solvedAt === 'string' ? record.solvedAt : null;
    result.items[id] = row;
  }
  if (object(raw.activity)) for (const [date, ids] of Object.entries(raw.activity)) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || !Array.isArray(ids)) continue;
    result._activity[date] = Object.fromEntries([...new Set(ids.filter(id => typeof id === 'string' && id !== '__proto__' && id !== 'constructor'))].map(id => [id, { completed: true, time: 0 }]));
  }
  if (object(raw._activity)) for (const [date, entries] of Object.entries(raw._activity)) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || !object(entries)) continue;
    for (const [id, event] of Object.entries(entries)) if (id && id !== '__proto__' && id !== 'constructor' && object(event)) {
      (result._activity[date] ||= {})[id] = { completed: event.completed === true, time: timestamp(event.time) };
    }
  }
  rebuildActivity(result);
  if (object(raw.preferences)) result.preferences.dailyGoal = Math.min(30, Math.max(1, Math.round(Number(raw.preferences.dailyGoal) || 3)));
  result.preferenceTime = timestamp(raw.preferenceTime);
  if (object(raw.dirty)) for (const [id, fields] of Object.entries(raw.dirty)) {
    if (!object(fields) || !result.items[id]) continue;
    for (const field of ['solved', 'favorite']) if (timestamp(fields[field])) {
      (result.dirty[id] ||= {})[field] = timestamp(fields[field]);
    }
  }
  result.lastSyncedAt = typeof raw.lastSyncedAt === 'string' ? raw.lastSyncedAt : null;
  result.serverStreak = Math.max(0, Number(raw.serverStreak) || 0);
  return result;
}

function mergeDocuments(left, right) {
  const result = cleanDocument(left);
  const incoming = cleanDocument(right);
  for (const [id, record] of Object.entries(incoming.items)) {
    const current = result.items[id] ||= { ...EMPTY, _time: {} };
    for (const field of FIELDS) if ((record._time[field] || 0) >= (current._time[field] || 0)) {
      current[field] = record[field];
      current._time[field] = record._time[field];
      if (field === 'solved') current.solvedAt = record.solvedAt;
    }
    current.updatedAt = Math.max(...Object.values(current._time));
  }
  for (const [day, entries] of Object.entries(incoming._activity)) for (const [id, event] of Object.entries(entries)) {
    const current = (result._activity[day] ||= {})[id];
    if (!current || event.time >= current.time) result._activity[day][id] = event;
  }
  rebuildActivity(result);
  if (incoming.preferenceTime >= result.preferenceTime) {
    result.preferences = incoming.preferences;
    result.preferenceTime = incoming.preferenceTime;
  }
  // A dirty revision remains only while the matching field revision exists.
  for (const [id, fields] of Object.entries(incoming.dirty)) for (const [field, rev] of Object.entries(fields)) {
    if (rev === result.items[id]?._time[field]) (result.dirty[id] ||= {})[field] = rev;
  }
  for (const [id, fields] of Object.entries(result.dirty)) {
    for (const [field, rev] of Object.entries(fields)) if (rev !== result.items[id]?._time[field]) delete fields[field];
    if (!Object.keys(fields).length) delete result.dirty[id];
  }
  if ((incoming.lastSyncedAt || '') >= (result.lastSyncedAt || '')) {
    result.lastSyncedAt = incoming.lastSyncedAt;
    result.serverStreak = incoming.serverStreak;
  }
  return result;
}

function localStreak(activity, today) {
  const cursor = new Date(`${today}T12:00:00`);
  if (!(activity[localDate(cursor)] || []).length) cursor.setDate(cursor.getDate() - 1);
  let days = 0;
  while ((activity[localDate(cursor)] || []).length) {
    days += 1;
    cursor.setDate(cursor.getDate() - 1);
  }
  return days;
}

export function createStore(catalog = [], options = {}) {
  const rows = Array.isArray(catalog) ? catalog : catalog.items || [];
  const byId = new Map(rows.map(row => [String(row.id), row]));
  const listeners = new Set();
  const eventTarget = options.eventTarget || globalThis.window;
  const clock = options.now || (() => new Date());
  const fetcher = options.fetch || globalThis.fetch?.bind(globalThis);
  const apiUrl = options.apiUrl || globalThis.DSARCHIVE_CONFIG?.apiUrl || API_URL;
  let storage;
  let storageError = false;
  const fallbackValues = new Map();
  try { storage = options.storage || globalThis.localStorage; } catch { storageError = true; }
  function read(key) { if (fallbackValues.has(key)) return fallbackValues.get(key); try { return storage?.getItem(key) ?? null; } catch { storageError = true; return null; } }
  function write(key, value) { try { if (!storage) throw new Error('Storage unavailable'); storage.setItem(key, value); fallbackValues.delete(key); return true; } catch { storageError = true; fallbackValues.set(key, value); return false; } }
  function remove(key) { fallbackValues.delete(key); try { storage?.removeItem(key); } catch { storageError = true; fallbackValues.set(key, null); } }
  function getUser(raw) {
    if (!object(raw) || !String(raw.id || '').trim()) return null;
    return { id: String(raw.id), name: String(raw.name || 'Learner'), email: String(raw.email || ''), picture: String(raw.picture || '') };
  }
  let user = getUser(parse(read('dsa_user')));
  let token = read('dsa_token') || '';
  let profile = user?.id || 'guest';
  let key = PREFIX + encodeURIComponent(profile);
  let document = cleanDocument(parse(read(key)));
  let monotonic = clock().getTime();
  let syncState = { status: 'local', message: 'Saved on this device', pending: 0, lastSyncedAt: document.lastSyncedAt };
  let timer = null;
  let job = null;
  let generation = 0;
  let destroyed = false;
  const requestControllers = new Set();
  const clientId = globalThis.crypto?.randomUUID?.() || `tab-${Math.random().toString(36).slice(2)}`;

  const apiId = id => {
    const row = byId.get(id);
    const value = row?.leetcodeId ?? row?.frontendQuestionId ?? (/^leetcode:\d+$/.test(id) ? id.slice(9) : null);
    return value !== null && /^\d+$/.test(String(value)) ? String(value) : null;
  };
  const nextTime = () => (monotonic = Math.max(clock().getTime(), monotonic + 1));
  const pull = () => { document = mergeDocuments(document, parse(read(key))); };
  const persist = () => { write(key, JSON.stringify(document)); };
  const pending = () => Object.entries(document.dirty).reduce((count, [id, fields]) => count + (apiId(id) ? Object.keys(fields).length : 0), 0);
  const defaultItem = id => ({ ...EMPTY, ...(document.items[id] || {}) });
  function snapshot() {
    const result = clone(document);
    delete result.dirty;
    delete result.preferenceTime;
    delete result.serverStreak;
    delete result._activity;
    for (const record of Object.values(result.items)) delete record._time;
    const today = localDate(clock());
    const cloudIsCurrent = document.lastSyncedAt && localDate(new Date(document.lastSyncedAt)) === today;
    return { ...result, user: user ? { ...user } : null, streak: Math.max(cloudIsCurrent ? document.serverStreak : 0, localStreak(document.activity, today)), sync: { ...syncState, pending: pending(), lastSyncedAt: document.lastSyncedAt, storageAvailable: !storageError } };
  }
  function emit() {
    if (destroyed) return;
    if (storageError) syncState = { ...syncState, message: 'Browser storage is unavailable. Export progress before closing this tab.' };
    const state = snapshot();
    for (const listener of listeners) listener(state);
  }
  function changeSync(status, message) { syncState = { ...syncState, status, message }; emit(); }
  function scheduleSync() {
    if (!token || !user || options.autoSync === false || destroyed) return;
    clearTimeout(timer);
    timer = setTimeout(() => { timer = null; void sync(); }, options.syncDelay ?? 350);
  }
  function put(id, field, value, { activity = true, deferred = false } = {}) {
    id = String(id);
    if (!byId.has(id)) throw new Error('This item is not in the catalog.');
    if(!deferred)pull();
    const record = document.items[id] ||= { ...EMPTY, _time: {} };
    const desired = field === 'note' ? String(value || '').slice(0, 20000) : Boolean(value);
    if (record[field] === desired) return defaultItem(id);
    monotonic = Math.max(monotonic, record.updatedAt || 0);
    const rev = nextTime();
    record[field] = desired;
    record._time[field] = rev;
    record.updatedAt = rev;
    if (field === 'solved') {
      record.solvedAt = desired ? clock().toISOString() : null;
      const day = localDate(clock());
      if (activity && (desired || document._activity[day]?.[id])) {
        (document._activity[day] ||= {})[id] = { completed: desired, time: rev };
        rebuildActivity(document);
      }
    }
    if (['solved', 'favorite'].includes(field) && apiId(id)) (document.dirty[id] ||= {})[field] = rev;
    if(!deferred)persist();
    if (!token || !user) syncState = { ...syncState, status: 'local', message: 'Saved on this device. Sign in to sync coding progress.' };
    else if (pending()) syncState = { ...syncState, status: 'local', message: 'Saved on this device. Cloud sync pending.' };
    if(!deferred){emit();scheduleSync();}
    const result = defaultItem(id); delete result._time;
    return result;
  }

  // Existing keys contain page-specific IDs, never globally unique problem IDs.
  // The generated catalog carries the explicit mapping so migration is lossless.
  function migrateLegacy() {
    if (read(LEGACY_OWNER)) return;
    const legacy = new Map();
    for (const row of rows) for (const storageKey of Object.keys(row.legacyIds || {})) {
      if (legacy.has(storageKey)) continue;
      const old = parse(read(storageKey), []);
      legacy.set(storageKey, new Set(Array.isArray(old) ? old.map(String) : []));
    }
    for (const row of rows) for (const [storageKey, ids] of Object.entries(row.legacyIds || {})) {
      if (!ids.some(id => legacy.get(storageKey)?.has(String(id)))) continue;
      const field = storageKey.includes('bookmark') ? 'favorite' : 'solved';
      const record = document.items[row.id] ||= { ...EMPTY, _time: {} };
      if (record._time[field]) continue;
      record[field] = true;
      record._time[field] = nextTime();
      record.updatedAt = record._time[field];
      if (apiId(row.id)) (document.dirty[row.id] ||= {})[field] = record._time[field];
    }
    if (write(key, JSON.stringify(document))) write(LEGACY_OWNER, profile);
    else fallbackValues.set(LEGACY_OWNER, profile);
  }
  migrateLegacy();

  async function apiCall(action, data = {}, credentials = token) {
    if (!credentials || !user) { const error = new Error('Sign in to use cloud progress and the leaderboard.'); error.code = 'AUTH'; throw error; }
    if (!fetcher) throw new Error('Network requests are unavailable in this browser.');
    const controller = new AbortController();
    requestControllers.add(controller);
    const timeout = setTimeout(() => controller.abort(), options.requestTimeout ?? 18000);
    try {
      const response = await fetcher(apiUrl, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ ...data, token: credentials, action }), signal: controller.signal });
      if (!response.ok) {
        const error = new Error(response.status === 401 || response.status === 403 ? 'Your session expired. Sign in again; your progress is saved on this device.' : `Cloud service returned ${response.status}. Your progress is saved on this device.`);
        error.code = response.status === 401 || response.status === 403 ? 'AUTH' : 'HTTP';
        throw error;
      }
      const result = await response.json();
      if (result?.error) { const error = new Error(typeof result.error === 'string' ? result.error : 'Cloud service could not save this change.'); error.code = 'API'; throw error; }
      return result;
    } finally {
      clearTimeout(timeout);
      requestControllers.delete(controller);
    }
  }
  const serverIds = values => new Set((Array.isArray(values) ? values : []).map(value => String(object(value) ? value.frontendQuestionId ?? value.problemId ?? value.id : value)));
  function remoteSnapshot(response) {
    if (!object(response) || !Array.isArray(response.solved) || !Array.isArray(response.favorites)) throw new Error('Cloud service returned an invalid progress response.');
    return { solved: serverIds(response.solved), favorite: serverIds(response.favorites), streak: Math.max(0, Number(response.streak) || 0) };
  }
  function mergeRemote(remote) {
    pull();
    // Also keep valid server IDs absent from the current catalog for later data updates.
    const ids = new Set([...Object.keys(document.items), ...[...remote.solved, ...remote.favorite].filter(id => /^\d+$/.test(id)).map(id => `leetcode:${id}`)]);
    for (const id of ids) {
      const number = apiId(id);
      if (!number) continue;
      const record = document.items[id] ||= { ...EMPTY, _time: {} };
      for (const field of ['solved', 'favorite']) {
        const exists = remote[field].has(number);
        const dirty = document.dirty[id]?.[field];
        if (dirty && record[field] === exists) delete document.dirty[id][field];
        if (document.dirty[id]?.[field]) continue;
        if (record[field] !== exists) {
          record[field] = exists;
          record._time[field] = nextTime();
          record.updatedAt = record._time[field];
          if (field === 'solved' && !exists) record.solvedAt = null;
        }
      }
      if (document.dirty[id] && !Object.keys(document.dirty[id]).length) delete document.dirty[id];
    }
    document.serverStreak = remote.streak;
    persist();
    emit();
  }
  function problemPayload(id) {
    const row = byId.get(id) || {};
    return { frontendQuestionId: apiId(id), title: row.title || row.name || `Problem ${apiId(id)}`, difficulty: row.difficulty || 'Medium', topicTags: (row.topics || row.topicTags || []).map(topic => typeof topic === 'string' ? topic : topic.name).filter(Boolean), isPotd: false };
  }
  async function performSync(activeGeneration) {
    if (!user || !token || destroyed) { changeSync('local', 'Saved on this device. Sign in to sync coding progress.'); return snapshot(); }
    changeSync('syncing', 'Syncing coding progress…');
    try {
      let remote = remoteSnapshot(await apiCall('getUserData'));
      if (activeGeneration !== generation || destroyed) return snapshot();
      mergeRemote(remote);
      // Every iteration reconciles desired state against the confirmed response.
      // A timeout stops the job. The next job begins with getUserData again.
      let passes = 0;
      while (passes++ < 1000) {
        pull();
        const entry = Object.entries(document.dirty).flatMap(([id, fields]) => Object.entries(fields).map(([field, rev]) => ({ id, field, rev }))).find(({ id }) => apiId(id));
        if (!entry) break;
        const { id, field } = entry;
        const desired = document.items[id][field];
        if (remote[field].has(apiId(id)) === desired) { mergeRemote(remote); continue; }
        const response = await apiCall(field === 'solved' ? 'toggleSolved' : 'toggleFavorite', field === 'solved' ? { problem: problemPayload(id) } : { problemId: apiId(id) });
        if (activeGeneration !== generation || destroyed) return snapshot();
        // Some older proxy versions return favorites only for favorite toggles.
        if (field === 'favorite' && Array.isArray(response?.favorites) && !Array.isArray(response.solved)) response.solved = [...remote.solved];
        if (object(response) && response.streak === undefined) response.streak = remote.streak;
        remote = remoteSnapshot(response);
        if (remote[field].has(apiId(id)) !== desired) throw new Error('The cloud did not confirm this change. It remains saved here; sync again to check the server.');
        mergeRemote(remote);
      }
      document.lastSyncedAt = clock().toISOString();
      persist();
      changeSync(pending() ? 'local' : 'synced', pending() ? 'More changes are waiting to sync.' : 'Coding progress synced. Notes, reviews, and lessons stay on this device.');
    } catch (error) {
      if (activeGeneration !== generation || destroyed) return snapshot();
      changeSync(globalThis.navigator?.onLine === false ? 'offline' : 'error', error.name === 'AbortError' ? 'Cloud request timed out. Changes remain saved here; sync again to check the server.' : error.message || 'Cloud sync is unavailable. Your progress is saved on this device.');
    }
    return snapshot();
  }
  async function withSyncLock(task) {
    const lockName = `dsarchive-cloud:${profile}`;
    if (globalThis.navigator?.locks?.request) return globalThis.navigator.locks.request(lockName, task);
    // Older browsers use a short shared lease. A busy tab leaves work pending.
    const leaseKey = `${PREFIX}lease:${encodeURIComponent(profile)}`;
    const lease = parse(read(leaseKey));
    if (lease?.expires > Date.now() && lease.owner !== clientId) { changeSync('local', 'Another tab is syncing. Changes are saved on this device.'); return snapshot(); }
    const renew = () => write(leaseKey, JSON.stringify({ owner: clientId, expires: Date.now() + 45000 }));
    renew();
    if (parse(read(leaseKey))?.owner !== clientId && !storageError) return snapshot();
    const heartbeat = setInterval(renew, 10000);
    try { return await task(); } finally { clearInterval(heartbeat); if (parse(read(leaseKey))?.owner === clientId) remove(leaseKey); }
  }
  function sync() {
    if (job) return job;
    clearTimeout(timer); timer = null;
    const activeGeneration = generation;
    const activeJob = withSyncLock(() => activeGeneration === generation ? performSync(activeGeneration) : snapshot()).finally(() => { if (job === activeJob) job = null; });
    job = activeJob;
    return activeJob;
  }

  /** Preserve the original daily-challenge action, separately from toggles. */
  async function markPotdSolved(id) {
    id = String(id);
    const requestedGeneration = generation;
    if (!byId.has(id) || !apiId(id)) throw new Error('Choose a coding problem for the daily challenge.');
    put(id, 'solved', true);
    const day = localDate(clock());
    if (!document._activity[day]?.[id]?.completed) {
      (document._activity[day] ||= {})[id] = { completed: true, time: nextTime() };
      rebuildActivity(document); persist(); emit();
    }
    clearTimeout(timer); timer = null;
    if (!user || !token) { changeSync('local', 'Daily practice saved on this device. Sign in to record the challenge with your account.'); return snapshot(); }
    if (job) await job;
    if (!user || !token || destroyed || requestedGeneration !== generation) return snapshot();
    const activeGeneration = generation;
    const activeJob = withSyncLock(async () => {
      if (activeGeneration !== generation) return snapshot();
      changeSync('syncing', 'Recording your daily challenge…');
      try {
        const before = remoteSnapshot(await apiCall('getUserData'));
        if (activeGeneration !== generation || destroyed) return snapshot();
        mergeRemote(before);
        const row = byId.get(id);
        const problem = problemPayload(id);
        delete problem.isPotd;
        problem.link = safeProblemLink(row.url, row.slug, apiId(id));
        const response = await apiCall('markPotdSolved', { problem });
        if (activeGeneration !== generation || destroyed) return snapshot();
        if (object(response) && !Array.isArray(response.favorites)) response.favorites = [...before.favorite];
        const after = remoteSnapshot(response);
        if (!after.solved.has(apiId(id))) throw new Error('The daily challenge was not confirmed by the server. Your local practice is saved; try recording it again later.');
        mergeRemote(after);
        document.lastSyncedAt = clock().toISOString(); persist();
        changeSync('synced', 'Daily challenge recorded. Your account streak has been updated.');
      } catch (error) {
        if (activeGeneration !== generation || destroyed) return snapshot();
        changeSync('error', error.name === 'AbortError' ? 'Daily challenge confirmation timed out. Your local practice is saved; check your account before recording it again.' : error.message || 'The challenge could not reach the server. Your local practice is saved.');
      }
      return snapshot();
    }).finally(() => { if (job === activeJob) job = null; });
    job = activeJob;
    return activeJob;
  }

  function endRequests() {
    generation += 1;
    clearTimeout(timer); timer = null;
    for (const controller of requestControllers) controller.abort();
    requestControllers.clear();
    job = null;
  }
  function switchProfile(nextUser, nextToken) {
    endRequests();
    pull(); persist();
    user = nextUser;
    token = nextToken || '';
    profile = nextUser?.id || 'guest';
    key = PREFIX + encodeURIComponent(profile);
    document = cleanDocument(parse(read(key)));
    // Guest work can be claimed by one account; switching accounts never copies
    // the previous account's cloud data into another student's profile.
    if (user && (!read(GUEST_OWNER) || read(GUEST_OWNER) === profile)) {
      document = mergeDocuments(document, parse(read(PREFIX + 'guest')));
      if (write(key, JSON.stringify(document))) write(GUEST_OWNER, profile);
      else fallbackValues.set(GUEST_OWNER, profile);
    }
    syncState = { status: 'local', message: 'Saved on this device', pending: pending(), lastSyncedAt: document.lastSyncedAt };
    emit();
  }
  function setSession(nextUser, nextToken) {
    const validUser = getUser(nextUser);
    if (!validUser || !nextToken) throw new Error('A valid user and sign-in token are required.');
    write('dsa_user', JSON.stringify({ ...validUser, time: clock().getTime() }));
    write('dsa_token', String(nextToken));
    switchProfile(validUser, String(nextToken));
    return options.autoSync === false ? Promise.resolve(snapshot()) : sync();
  }
  function signOut() {
    remove('dsa_user'); remove('dsa_token');
    switchProfile(null, '');
    return snapshot();
  }
  function handleStorage(event) {
    if (event.key === 'dsa_user' || event.key === 'dsa_token' || event.key === null) {
      const nextUser = getUser(parse(read('dsa_user')));
      const nextToken = read('dsa_token') || '';
      if ((nextUser?.id || 'guest') !== profile || nextToken !== token) switchProfile(nextUser, nextToken);
      scheduleSync();
    }
    if (event.key === key || event.key === null) { pull(); emit(); }
  }
  function handleOnline() { scheduleSync(); }
  eventTarget?.addEventListener('storage', handleStorage);
  eventTarget?.addEventListener('online', handleOnline);

  function importProgress(raw) {
    if (!object(raw) || raw.app !== 'DSArchive' || raw.version !== 1 || !object(raw.progress?.items)) throw new Error('Choose a DSArchive progress export (version 1).');
    pull();
    const imported = cleanDocument(raw.progress);
    let count = 0;
    for (const [id, record] of Object.entries(imported.items)) {
      if (!byId.has(id)) continue;
      const target = document.items[id] ||= { ...EMPTY, _time: {} };
      for (const field of FIELDS) {
        target[field] = record[field]; target._time[field] = nextTime();
        if (['solved', 'favorite'].includes(field) && apiId(id)) (document.dirty[id] ||= {})[field] = target._time[field];
      }
      target.updatedAt = Math.max(...Object.values(target._time));
      target.solvedAt = record.solvedAt;
      count += 1;
    }
    for (const [day, ids] of Object.entries(imported.activity)) for (const id of ids.filter(id => byId.has(id))) (document._activity[day] ||= {})[id] = { completed: true, time: nextTime() };
    rebuildActivity(document);
    document.preferences = imported.preferences;
    document.preferenceTime = nextTime();
    persist(); emit(); scheduleSync();
    return count;
  }
  const topicChildren=new Map();for(const item of byId.values())if(item.parentTopicId&&byId.has(item.parentTopicId)){const children=topicChildren.get(item.parentTopicId)||[];children.push(item.id);topicChildren.set(item.parentTopicId,children);}
  function setCompletion(id,value){
    id=String(id);if(!byId.has(id))throw new Error('This item is not in the catalog.');
    if(!topicChildren.has(id)&&!byId.get(id).parentTopicId)return put(id,'solved',value);
    pull();const changes=new Map(),visit=target=>{if(changes.has(target))return;changes.set(target,!!value);for(const child of topicChildren.get(target)||[])visit(child);};visit(id);
    const complete=target=>changes.has(target)?changes.get(target):topicChildren.has(target)?topicChildren.get(target).every(complete):!!defaultItem(target).solved;
    let parent=byId.get(id).parentTopicId;const seen=new Set();while(parent&&byId.has(parent)&&!seen.has(parent)){seen.add(parent);changes.set(parent,(topicChildren.get(parent)||[]).every(complete));parent=byId.get(parent).parentTopicId;}
    for(const [target,solved]of changes)put(target,'solved',solved,{deferred:true,activity:!topicChildren.has(target)});
    persist();emit();scheduleSync();return defaultItem(id);
  }
  function exportProgress() {
    const state = snapshot();
    return { app: 'DSArchive', version: 1, exportedAt: clock().toISOString(), progress: { items: state.items, activity: state.activity, preferences: state.preferences } };
  }

  scheduleSync();
  return {
    getState: snapshot,
    getCompletionSync(id) {
      const record=document.items[id],pending=!!document.dirty[id]?.solved;
      return {touched:!!record?.solved||!!record?._time?.solved,cloudSupported:!!apiId(id),signedIn:!!user&&!!token,pending,confirmed:!!document.lastSyncedAt&&!pending,storageAvailable:!storageError,status:syncState.status};
    },
    getItem(id) { const record = defaultItem(String(id)); delete record._time; return clone(record); },
    subscribe(listener) { listeners.add(listener); return () => listeners.delete(listener); },
    setSolved: setCompletion,
    toggleSolved: id => { pull(); return setCompletion(id, !defaultItem(id).solved); },
    setFavorite: (id, value) => put(id, 'favorite', value),
    toggleFavorite: id => { pull(); return put(id, 'favorite', !defaultItem(id).favorite); },
    setReview: (id, value) => put(id, 'review', value),
    toggleReview: id => { pull(); return put(id, 'review', !defaultItem(id).review); },
    setNote: (id, value) => put(id, 'note', value),
    setGoal(value) { pull(); document.preferences.dailyGoal = Math.min(30, Math.max(1, Math.round(Number(value) || 3))); document.preferenceTime = nextTime(); persist(); emit(); return document.preferences.dailyGoal; },
    sync, markPotdSolved, setSession, signOut, importProgress, exportProgress,
    async fetchLeaderboard() { const result = await apiCall('getLeaderboard'); const leaders = Array.isArray(result) ? result : result?.leaderboard; if (!Array.isArray(leaders)) throw new Error('Cloud service returned an invalid leaderboard.'); return leaders; },
    getUserDetail: userId => apiCall('getUserDetail', { targetUserId: String(userId) }),
    destroy() { destroyed = true; endRequests(); listeners.clear(); eventTarget?.removeEventListener('storage', handleStorage); eventTarget?.removeEventListener('online', handleOnline); }
  };
}
