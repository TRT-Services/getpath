/** A reading spotlight. The overlay never captures clicks, touches or scrolling. */
import { icon } from './icons.js';

const KEY = 'getpath.torch.v1';
const bounded = (value, fallback, min, max) => Number.isFinite(Number(value)) ? Math.min(max, Math.max(min, Number(value))) : fallback;

export function mountTorch() {
  const toggle = document.querySelector('[data-torch-toggle]');
  if (!toggle) return;
  let preferences = {};
  try { preferences = JSON.parse(localStorage.getItem(KEY)) || {}; } catch { /* Use defaults. */ }
  let dim = bounded(preferences.dim, 65, 35, 85);
  let size = bounded(preferences.size, 240, 140, 400);
  let enabled = false, frame = 0, x = innerWidth / 2, y = innerHeight * .42;
  const overlay = document.createElement('div');
  overlay.id = 'reading-torch';
  overlay.setAttribute('aria-hidden', 'true');
  overlay.hidden = true;
  const controls = document.createElement('section');
  controls.id = 'torch-controls';
  controls.className = 'torch-controls';
  controls.setAttribute('aria-label', 'Reading torch controls');
  controls.hidden = true;
  controls.innerHTML = '<div class="torch-heading"><strong>' + icon('torch') + 'Reading torch</strong><button type="button" data-torch-off>Turn off<span class="sr-only"> reading torch</span></button></div>' +
    '<p id="torch-help">Move your mouse or tap to position the light.</p>' +
    '<div class="torch-sliders"><label for="torch-dim">Dim surroundings <output id="torch-dim-value" for="torch-dim"></output><input id="torch-dim" type="range" min="35" max="85" step="5"></label>' +
    '<label for="torch-size">Light size <output id="torch-size-value" for="torch-size"></output><input id="torch-size" type="range" min="140" max="400" step="20"></label></div>';
  document.body.append(overlay, controls);
  toggle.hidden = false;
  const dimInput = controls.querySelector('#torch-dim'), sizeInput = controls.querySelector('#torch-size');
  const off = controls.querySelector('[data-torch-off]');
  const paint = () => {
    frame = 0;
    overlay.style.setProperty('--torch-x', x + 'px');
    overlay.style.setProperty('--torch-y', y + 'px');
    overlay.style.setProperty('--torch-size', size + 'px');
    overlay.style.setProperty('--torch-dim', dim / 100);
  };
  const place = (nextX, nextY) => {
    x = Math.max(0, Math.min(innerWidth, nextX));
    y = Math.max(0, Math.min(innerHeight, nextY));
    if (!frame) frame = requestAnimationFrame(paint);
  };
  const updateSettings = () => {
    dimInput.value = dim; sizeInput.value = size;
    controls.querySelector('#torch-dim-value').textContent = dim + '%';
    controls.querySelector('#torch-size-value').textContent = size + ' px';
    dimInput.setAttribute('aria-valuetext', dim + '% dimming');
    sizeInput.setAttribute('aria-valuetext', size + ' pixels');
    paint();
  };
  const persist = () => {
    try { localStorage.setItem(KEY, JSON.stringify({ dim, size })); } catch { /* Settings still work for this visit. */ }
  };
  const pointer = event => {
    if (!enabled || event.target.closest?.('#torch-controls,[data-torch-toggle]')) return;
    if (event.type === 'pointermove' && event.pointerType === 'touch') return;
    place(event.clientX, event.clientY);
  };
  const focus = event => {
    if (!enabled || event.target.closest?.('#torch-controls,[data-torch-toggle],dialog')) return;
    const rect = event.target.getBoundingClientRect();
    place(rect.left + rect.width / 2, rect.top + rect.height / 2);
  };
  const resize = () => { if (enabled) place(innerWidth / 2, innerHeight * .42); };
  const setEnabled = value => {
    enabled = value;
    document.documentElement.toggleAttribute('data-reading-torch', enabled);
    overlay.hidden = !enabled; controls.hidden = !enabled;
    toggle.setAttribute('aria-pressed', String(enabled));
    toggle.setAttribute('aria-expanded', String(enabled));
    toggle.setAttribute('aria-label', enabled ? 'Turn off reading torch' : 'Turn on reading torch');
    toggle.title = (enabled ? 'Turn off' : 'Turn on') + ' reading torch (Alt + Shift + L)';
    if (enabled) {
      place(innerWidth / 2, innerHeight * .42);
      document.addEventListener('pointermove', pointer, { passive: true });
      document.addEventListener('pointerdown', pointer, { passive: true });
      document.addEventListener('focusin', focus);
      window.addEventListener('resize', resize);
    } else {
      document.removeEventListener('pointermove', pointer);
      document.removeEventListener('pointerdown', pointer);
      document.removeEventListener('focusin', focus);
      window.removeEventListener('resize', resize);
      if (frame) cancelAnimationFrame(frame);
      frame = 0;
    }
  };
  const onToggle = () => setEnabled(!enabled);
  const onOff = () => { setEnabled(false); toggle.focus({ preventScroll: true }); };
  const keyboard = event => {
    if (event.repeat || document.querySelector('dialog[open]')) return;
    if (event.altKey && event.shiftKey && !event.ctrlKey && !event.metaKey && event.key.toLowerCase() === 'l') {
      event.preventDefault(); onToggle();
    } else if (enabled && event.key === 'Escape') {
      const insideControls = controls.contains(document.activeElement);
      setEnabled(false);
      if (insideControls) toggle.focus({ preventScroll: true });
    }
  };
  dimInput.addEventListener('input', () => { dim = Number(dimInput.value); updateSettings(); persist(); });
  sizeInput.addEventListener('input', () => { size = Number(sizeInput.value); updateSettings(); persist(); });
  toggle.addEventListener('click', onToggle);
  off.addEventListener('click', onOff);
  document.addEventListener('keydown', keyboard);
  updateSettings(); setEnabled(false);
  return { destroy() {
    setEnabled(false); overlay.remove(); controls.remove();
    toggle.removeEventListener('click', onToggle); off.removeEventListener('click', onOff);
    document.removeEventListener('keydown', keyboard); toggle.hidden = true;
  } };
}
