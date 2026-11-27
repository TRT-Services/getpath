import { GOOGLE_CLIENT_ID } from './store.js';

const GOOGLE_SCRIPT = 'https://accounts.google.com/gsi/client';
let libraryPromise;
const dialogCleanups = new WeakMap();

function loadGoogle() {
  if (globalThis.google?.accounts?.id) return Promise.resolve(globalThis.google.accounts.id);
  if (libraryPromise) return libraryPromise;
  libraryPromise = new Promise((resolve, reject) => {
    let script = document.querySelector(`script[src="${GOOGLE_SCRIPT}"]`);
    const created = !script;
    if (!script) {
      script = document.createElement('script');
      script.src = GOOGLE_SCRIPT;
      script.async = true;
      script.defer = true;
    }
    let timer;
    let poll;
    let finished = false;
    const cleanup = () => {
      clearTimeout(timer);
      clearInterval(poll);
      script.removeEventListener('load', ready);
      script.removeEventListener('error', failed);
    };
    const ready = () => {
      const api = globalThis.google?.accounts?.id;
      if (!api || finished) return;
      finished = true;
      cleanup();
      resolve(api);
    };
    const failed = () => {
      if (finished) return;
      finished = true;
      cleanup();
      if (created) script.remove();
      reject(new Error('Google sign-in could not load. Check your connection or browser settings, then retry. Your local progress is safe.'));
    };
    script.addEventListener('load', ready);
    script.addEventListener('error', failed);
    timer = setTimeout(failed, 12000);
    poll = setInterval(ready, 100);
    if (created) document.head.append(script);
    ready();
  }).catch(error => { libraryPromise = null; throw error; });
  return libraryPromise;
}

// Decoding supplies display details only. The existing API verifies the token.
function decodeIdentity(credential) {
  if (typeof credential !== 'string' || credential.length > 20000 || credential.split('.').length !== 3) throw new Error('Google returned an invalid sign-in response. Please retry.');
  let payload;
  try {
    let encoded = credential.split('.')[1].replace(/-/g, '+').replace(/_/g, '/');
    encoded += '='.repeat((4 - encoded.length % 4) % 4);
    const bytes = Uint8Array.from(atob(encoded), character => character.charCodeAt(0));
    payload = JSON.parse(new TextDecoder('utf-8', { fatal: true }).decode(bytes));
  } catch { throw new Error('Google returned an unreadable sign-in response. Please retry.'); }
  if (!payload || typeof payload.sub !== 'string' || !payload.sub || payload.aud !== GOOGLE_CLIENT_ID || !['accounts.google.com', 'https://accounts.google.com'].includes(payload.iss)) throw new Error('This sign-in response is not valid for Getpath. Please retry.');
  if (!Number.isFinite(Number(payload.exp)) || Number(payload.exp) * 1000 <= Date.now()) throw new Error('This sign-in has expired. Please sign in again.');
  let picture = '';
  try { const url = new URL(payload.picture); if (url.protocol === 'https:') picture = url.href; } catch { /* A profile image is optional. */ }
  return { id: payload.sub, name: String(payload.name || payload.email || 'Learner'), email: String(payload.email || ''), picture };
}

function element(tag, className, text) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== undefined) node.textContent = text;
  return node;
}
function button(text, style, action) {
  const node = element('button', `button ${style}`, text);
  node.type = 'button';
  node.addEventListener('click', action);
  return node;
}

/** Open the existing account dialog. Google is requested only after a click. */
export function openAccount(store) {
  const dialog = document.getElementById('account-dialog');
  const content = document.getElementById('account-content');
  const title = document.getElementById('account-title');
  const description = document.getElementById('account-description');
  if (!dialog || !content) return;
  dialogCleanups.get(dialog)?.();
  let active = true;
  let attempt = 0;
  let googleMode = false;
  let busy = false;
  let unsubscribe;
  const visible = () => active && dialog.open;
  const headline = (heading, detail) => {
    if (title) title.textContent = heading;
    if (description) description.textContent = detail;
  };

  function showError(message, retry) {
    content.replaceChildren();
    const notice = element('p', 'account-error', message);
    notice.setAttribute('role', 'alert');
    content.append(notice);
    const actions = element('div', 'account-actions');
    actions.append(button('Retry sign-in', 'button-green', retry), button(store.getState().user ? 'Back to account' : 'Continue as guest', 'button-white', () => {
      googleMode = false;
      if (store.getState().user) render(); else dialog.close();
    }));
    content.append(actions);
  }

  async function beginSignIn() {
    const current = ++attempt;
    googleMode = true;
    headline('Sign in to Getpath', 'Use your existing Google account to sync coding completions and saved problems.');
    const status = element('p', 'small muted', 'Loading secure Google sign-in…');
    status.setAttribute('role', 'status');
    const host = element('div');
    host.style.margin = '18px 0';
    const back = button(store.getState().user ? 'Back to account' : 'Continue as guest', 'button-white', () => {
      attempt += 1;
      googleMode = false;
      if (store.getState().user) render(); else dialog.close();
    });
    content.replaceChildren(status, host, back);
    try {
      const api = await loadGoogle();
      if (!visible() || current !== attempt) return;
      api.initialize({
        client_id: GOOGLE_CLIENT_ID,
        auto_select: false,
        callback: async response => {
          if (!visible() || current !== attempt || busy) return;
          try {
            const identity = decodeIdentity(response?.credential);
            busy = true;
            status.textContent = 'Signed in. Checking your saved coding progress…';
            host.replaceChildren();
            back.disabled = true;
            await store.setSession(identity, response.credential);
            googleMode = false;
            busy = false;
            if (visible() && current === attempt) render();
          } catch (error) {
            busy = false;
            if (visible() && current === attempt) showError(error.message || 'Sign-in could not finish. Please retry.', beginSignIn);
          }
        }
      });
      api.renderButton(host, { theme: 'outline', size: 'large', shape: 'rectangular', text: 'signin_with', width: Math.min(340, Math.max(220, content.clientWidth || 340)) });
      status.textContent = 'Choose your account with the Google button below.';
    } catch (error) {
      if (visible() && current === attempt) showError(error.message || 'Sign-in is unavailable. Please retry.', beginSignIn);
    }
  }

  function render() {
    if (!active || googleMode) return;
    const state = store.getState();
    content.replaceChildren();
    if (!state.user) {
      headline('Your progress, wherever you go.', 'Keep practicing as a guest, or sign in to sync your coding completions and saved problems with your existing Getpath account.');
      const actions = element('div', 'account-actions');
      actions.append(button('Sign in with Google', 'button-green', beginSignIn), button('Continue as guest', 'button-white', () => dialog.close()));
      content.append(actions);
      return;
    }
    headline('Your Getpath account', 'Coding completions and saved problems sync with your existing account.');
    const identity = element('div', 'account-user');
    const initials = state.user.name.trim().split(/\s+/u).slice(0, 2).map(part => Array.from(part)[0] || '').join('').toUpperCase();
    const avatar = element('span', 'avatar', initials || 'U');
    avatar.setAttribute('aria-hidden', 'true');
    const copy = element('div');
    copy.append(element('strong', '', state.user.name));
    if (state.user.email) copy.append(element('small', '', state.user.email));
    identity.append(avatar, copy);
    const status = element('p', state.sync.status === 'error' || state.sync.status === 'offline' ? 'account-error' : 'small muted', state.sync.message);
    status.setAttribute('role', 'status');
    status.style.marginBottom = '16px';
    const actions = element('div', 'account-actions');
    const sync = button(state.sync.status === 'syncing' ? 'Syncing…' : 'Sync progress', 'button-green', async () => {
      sync.disabled = true;
      try { await store.sync(); } catch (error) { status.textContent = error.message || 'Sync is unavailable. Your local progress is safe.'; }
      if (visible()) render();
    });
    sync.disabled = state.sync.status === 'syncing';
    const signOut = button('Sign out', 'button-white', () => {
      attempt += 1;
      try { globalThis.google?.accounts?.id?.disableAutoSelect(); } catch { /* Local sign-out still succeeds. */ }
      store.signOut();
      render();
    });
    actions.append(sync, signOut);
    const refresh = button('Refresh Google sign-in', 'button-white button-small', beginSignIn);
    refresh.style.marginTop = '10px';
    content.append(identity, status, actions, refresh);
  }

  function cleanup() {
    if (!active) return;
    active = false;
    attempt += 1;
    unsubscribe?.();
    dialog.removeEventListener('close', cleanup);
    dialogCleanups.delete(dialog);
  }
  unsubscribe = store.subscribe(() => { if (visible()) render(); });
  dialog.addEventListener('close', cleanup);
  dialogCleanups.set(dialog, cleanup);
  render();
  if (!dialog.open) dialog.showModal();
  return dialog;
}
