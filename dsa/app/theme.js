/** Shared light/dark preference, including the original problemset storage key. */
const KEY = 'dsarchive.workspace.theme.v1';
const LEGACY_KEY = 'dsa_theme2';
const valid = value => value === 'light' || value === 'dark';
const readPreference = () => { try { const value=localStorage.getItem(KEY) || localStorage.getItem(LEGACY_KEY);return valid(value)?value:'light'; } catch { return 'light'; } };
export function mountTheme({ onToast = () => {} } = {}) {
  let theme = readPreference();
  const update = () => {
    document.documentElement.dataset.theme=theme;
    document.documentElement.style.colorScheme=theme;
    document.querySelectorAll('[data-theme-toggle]').forEach(button=>{
      button.setAttribute('aria-pressed',String(theme==='dark'));
      button.setAttribute('aria-label',`Switch to ${theme==='dark'?'light':'dark'} mode`);
      button.title=`Switch to ${theme==='dark'?'light':'dark'} mode`;
      const label=button.querySelector('[data-theme-label]');if(label)label.textContent=theme==='dark'?'Light mode':'Dark mode';
    });
    const meta=document.querySelector('meta[name="theme-color"]');if(meta)meta.content=theme==='dark'?'#181d1a':'#f7f8f7';
  };
  const setTheme = (next, persist = true) => {
    if(!valid(next))return;
    theme=next;update();
    if(persist)try{localStorage.setItem(KEY,next);localStorage.setItem(LEGACY_KEY,next);}catch{onToast('Theme changed for this visit. Browser storage is unavailable.');}
  };
  const handleClick = event => {if(event.target.closest('[data-theme-toggle]'))setTheme(theme==='dark'?'light':'dark');};
  const handleStorage = event => {if([KEY,LEGACY_KEY,null].includes(event.key))setTheme(readPreference(),false);};
  document.addEventListener('click',handleClick);window.addEventListener('storage',handleStorage);update();
  return {setTheme,toggleTheme:()=>setTheme(theme==='dark'?'light':'dark'),getTheme:()=>theme,destroy(){document.removeEventListener('click',handleClick);window.removeEventListener('storage',handleStorage);}};
}
export const initTheme = mountTheme;
