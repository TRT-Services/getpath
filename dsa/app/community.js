import { localDate } from './store.js';

const node = (tag, className, text) => { const result = document.createElement(tag); if (className) result.className = className; if (text !== undefined) result.textContent = text; return result; };
const number = value => Math.max(0, Number.isFinite(Number(value)) ? Number(value) : 0).toLocaleString();
const count = value => Array.isArray(value) ? value.length : value === true ? 1 : Math.max(0, Number(value) || 0);
const action = (text, handler, className = 'button button-white') => { const result = node('button', className, text); result.type = 'button'; result.addEventListener('click', handler); return result; };
const safeURL = value => { try { const url = new URL(String(value)); return ['https:', 'http:'].includes(url.protocol) ? url.href : ''; } catch { return ''; } };

/** Original leaderboard profile, activity calendar and daily-challenge actions. */
export function mountCommunity({ store, items = [], onToast, onOpenItem, onSignIn } = {}) {
  const byId = new Map(items.map(item => [item.id, item]));
  let request = 0, destroyed = false, accountId = store.getState().user?.id;
  const dailyJobs = new Map();
  const dialog = node('dialog', 'tools-dialog community-dialog'); dialog.id = 'community-profile-dialog'; dialog.setAttribute('aria-labelledby', 'community-profile-title');
  const header = node('header', 'tools-header');
  const title = node('h2', '', 'Community profile'); title.id = 'community-profile-title';
  const close = action('×', () => dialog.close(), 'tools-window-button'); close.setAttribute('aria-label', 'Close community profile'); header.append(title, close);
  const body = node('div', 'tools-body community-profile-body'); dialog.append(header, body); document.body.append(dialog);
  dialog.addEventListener('close', () => { request += 1; });
  dialog.addEventListener('click', event => { if (event.target === dialog) { const rect = dialog.getBoundingClientRect(); if (event.clientX < rect.left || event.clientX > rect.right || event.clientY < rect.top || event.clientY > rect.bottom) dialog.close(); } });

  function message(heading, detail, retry) {
    body.replaceChildren(node('h3', '', heading), node('p', 'tools-hint', detail));
    if (retry) body.append(action('Try again', retry, 'button button-green'));
  }
  function renderProfile(profile) {
    body.replaceChildren();
    const identity = node('div', 'community-identity');
    const initials = String(profile.name || 'Learner').trim().split(/\s+/u).slice(0, 2).map(part => Array.from(part)[0] || '').join('').toUpperCase();
    const avatar = node('span', 'avatar', initials); avatar.setAttribute('aria-hidden', 'true');
    const copy = node('div'); copy.append(node('h3', '', profile.name || 'Learner'), node('p', 'tools-hint', 'Progress recorded by the existing Getpath community service.')); identity.append(avatar, copy); body.append(identity);
    const stats = node('div', 'community-profile-stats');
    for (const [label, value] of [['Problems solved', profile.solvedCount ?? profile.solved ?? profile.solvedProblems?.length], ['Current streak', profile.streak], ['Longest streak', profile.maxStreak], ['Saved problems', profile.favorites?.length ?? profile.favoriteCount]]) {
      const stat = node('div'); stat.append(node('strong', '', number(value)), node('span', '', label)); stats.append(stat);
    }
    body.append(stats);
    const activity = profile.activity && typeof profile.activity === 'object' && !Array.isArray(profile.activity) ? profile.activity : {};
    const activityHeading = node('div', 'community-section-heading');
    activityHeading.append(node('h3', '', 'Practice activity'));
    const years = [...new Set([String(new Date().getFullYear()), ...Object.keys(activity).filter(date => /^\d{4}-\d{2}-\d{2}$/.test(date)).map(date => date.slice(0, 4))])].sort().reverse();
    const yearSelect = node('select', 'tools-input community-year'); yearSelect.setAttribute('aria-label', 'Activity calendar year');
    years.forEach(year => { const option = node('option', '', year); option.value = year; yearSelect.append(option); });
    activityHeading.append(yearSelect); body.append(activityHeading);
    const calendar = node('div', 'community-calendar-scroll');
    const calendarSummary = node('p', 'tools-hint');
    function drawCalendar() {
      const year = Number(yearSelect.value);
      const grid = node('div', 'community-calendar'); grid.setAttribute('role', 'img'); grid.setAttribute('aria-label', `${year} activity calendar. Darker cells represent more recorded completions.`);
      const first = new Date(year, 0, 1, 12);
      for (let blank = 0; blank < (first.getDay() + 6) % 7; blank += 1) { const spacer = node('span', 'community-day spacer'); spacer.setAttribute('aria-hidden', 'true'); grid.append(spacer); }
      let total = 0, active = 0;
      for (let date = new Date(first); date.getFullYear() === year; date.setDate(date.getDate() + 1)) {
        const key = localDate(date), amount = count(activity[key]); total += amount; if (amount) active += 1;
        const day = node('span', 'community-day'); day.dataset.level = String(amount === 0 ? 0 : amount < 2 ? 1 : amount < 4 ? 2 : amount < 7 ? 3 : 4);
        day.title = `${key}: ${number(amount)} recorded completion${amount === 1 ? '' : 's'}`; grid.append(day);
      }
      calendar.replaceChildren(grid); calendarSummary.textContent = `${number(total)} recorded completions across ${number(active)} active days in ${year}.`;
    }
    yearSelect.addEventListener('change', drawCalendar); body.append(calendar, calendarSummary); drawCalendar();
    body.append(node('h3', 'community-recent-heading', 'Recent solved problems'));
    const solved = Array.isArray(profile.solvedProblems) ? profile.solvedProblems.slice().reverse() : [];
    const list = node('div', 'tools-related-list'); let limit = 20;
    const more = action('Show more solved problems', () => { limit += 20; drawSolved(); });
    function drawSolved() {
      list.replaceChildren();
      for (const solvedProblem of solved.slice(0, limit)) {
        const id = `leetcode:${solvedProblem.problemId ?? solvedProblem.frontendQuestionId ?? ''}`;
        const item = byId.get(id);
        const row = node('div', 'community-solved-row');
        const label = solvedProblem.title || item?.title || `Problem ${solvedProblem.problemId || ''}`;
        const copy = node('span'); copy.append(node('strong', '', label), node('small', '', solvedProblem.difficulty || item?.difficulty || 'Coding problem'));
        if (item && onOpenItem) {
          const open = action('', () => { dialog.close(); onOpenItem(item.id); }, 'tools-card'); open.append(copy); row.append(open);
        } else {
          const url = safeURL(solvedProblem.link || item?.url);
          if (url) { const link = node('a', 'tools-card'); link.href = url; link.target = '_blank'; link.rel = 'noopener noreferrer'; link.append(copy); row.append(link); }
          else row.append(copy);
        }
        list.append(row);
      }
      more.hidden = solved.length <= limit;
    }
    if (!solved.length) list.append(node('p', 'tools-hint', 'The service has no recent solved-problem details for this learner.'));
    else drawSolved();
    body.append(list, more);
  }
  async function openProfile(userId = store.getState().user?.id) {
    const session = store.getState().user;
    const current = ++request;
    if (!dialog.open) dialog.showModal();
    if (!session || !userId) {
      message('Sign in to view community profiles', 'Your local practice is already saved. Community profiles and account activity are available after sign-in.');
      const signIn = action('Sign in', () => { dialog.close(); if (onSignIn) onSignIn(); else document.querySelector('#account-button')?.click(); }, 'button button-green'); body.append(signIn); return;
    }
    message('Loading learner progress…', 'Fetching the original profile and activity records.');
    try {
      const response = await store.getUserDetail(String(userId));
      if (destroyed || current !== request || store.getState().user?.id !== session.id) return;
      if (!response?.user || typeof response.user !== 'object') throw new Error('The service did not return a learner profile.');
      renderProfile(response.user);
    } catch (error) { if (!destroyed && current === request) message('This profile could not load', error.message || 'Try again in a moment. Your progress remains saved.', () => openProfile(userId)); }
  }
  function markDailySolved(item) {
    const row = typeof item === 'string' ? byId.get(item) : item;
    if (!row) return Promise.reject(new Error('The daily challenge is unavailable.'));
    if (dailyJobs.has(row.id)) return dailyJobs.get(row.id);
    const promise = store.markPotdSolved(row.id).then(state => { onToast?.(state.sync.message); return state; }).catch(error => { onToast?.(error.message); throw error; }).finally(() => { dailyJobs.delete(row.id); });
    dailyJobs.set(row.id, promise); return promise;
  }
  const delegatedClick = event => { const trigger = event.target.closest('[data-community-profile]'); if (trigger) { event.preventDefault(); void openProfile(trigger.dataset.communityProfile || store.getState().user?.id); } };
  document.addEventListener('click', delegatedClick);
  const unsubscribe = store.subscribe(state => { if (state.user?.id !== accountId) { accountId = state.user?.id; request += 1; if (dialog.open) dialog.close(); } });
  return { openProfile, markDailySolved, destroy() { destroyed = true; request += 1; unsubscribe(); document.removeEventListener('click', delegatedClick); dialog.remove(); } };
}
