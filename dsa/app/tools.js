import { icon } from './icons.js';
import { loadContent } from './catalog.js';

const EXCALIDRAW = 'https://excalidraw.com/';
const AI_MODE = 'https://www.google.com/aimode?q=';
const YOUTUBE = 'https://www.youtube.com/results?search_query=';
const MODES = [
  ['resources', 'Resources', 'book'], ['video', 'Videos', 'play'],
  ['ai', 'AI explanations', 'message'], ['notebook', 'Whiteboard', 'code'],
  ['related', 'Related practice', 'layers']
];
const safeURL = value => { try { const url = new URL(String(value)); return ['http:', 'https:'].includes(url.protocol) ? url.href : ''; } catch { return ''; } };
function node(tag, className, text) {
  const result = document.createElement(tag);
  if (className) result.className = className;
  if (text !== undefined) result.textContent = text;
  return result;
}
function symbol(name) { const result = node('span', 'tools-symbol'); result.innerHTML = icon(name); result.setAttribute('aria-hidden', 'true'); return result; }
function action(text, handler, className = 'button button-white') {
  const result = node('button', className, text); result.type = 'button'; result.addEventListener('click', handler); return result;
}
function link(url, title, description, glyph = 'external') {
  const result = node('a', 'tools-card');
  result.href = safeURL(url); result.target = '_blank'; result.rel = 'noopener noreferrer';
  const copy = node('span', 'tools-card-copy'); copy.append(node('strong', '', title));
  if (description) copy.append(node('small', '', description));
  result.append(symbol(glyph), copy, symbol('external')); return result;
}
function card(title, description, glyph, handler) {
  const result = action('', handler, 'tools-card');
  const copy = node('span', 'tools-card-copy'); copy.append(node('strong', '', title), node('small', '', description));
  result.append(symbol(glyph), copy, symbol('chevron')); return result;
}
function heading(title, detail) { const result = node('div', 'tools-section-heading'); result.append(node('h3', '', title)); if (detail) result.append(node('p', '', detail)); return result; }
function videoId(value) {
  if (/^[\w-]{11}$/.test(String(value))) return String(value);
  try {
    const url = new URL(String(value));
    const host = url.hostname.replace(/^www\./, '');
    const candidate = host === 'youtu.be' ? url.pathname.split('/')[1] : ['youtube.com', 'm.youtube.com', 'youtube-nocookie.com'].includes(host) ? url.searchParams.get('v') || url.pathname.match(/^\/(?:embed|shorts)\/([\w-]{11})(?:\/|$)/)?.[1] : '';
    return /^[\w-]{11}$/.test(candidate || '') ? candidate : '';
  } catch { return ''; }
}

/** The four existing prompt templates, with the selected catalog item inserted. */
export function buildAIPrompt(kind, item = {}, { query = '', company = '' } = {}) {
  const title = item.title || query || '';
  const section = item.section || item.topics?.[0] || '';
  if (kind === 'custom') return query;
  if (kind === 'quick') return 'solve leetcode ' + title + ' ' + (item.difficulty || '') + ' solution';
  if (kind === 'coding') return 'solve leetcode ' + (item.number || '') + ' ' + title + ' problem. ' +
    'provide: 1) problem understanding 2) pattern identification 3) optimal java solution with code ' +
    '4) step-by-step dry run 5) time space complexity 6) edge cases. ' +
    'rules: full response no links use tables complete code';
  if (kind === 'interview') return 'leetcode problem ' + title + ' ' + company + ' solve given problem provide detailed depth solution now. ' +
    'your response must be interview-focused structured and optimized for java. ' +
    'output format requirements: ' +
    '1) problem-understanding briefly explain problem in simple interview-friendly language clarify what is being asked mention common misunderstandings candidates make ' +
    '2) explain the edge-cases cover all important edge cases for this question to solve ' +
    '3) then dsa-pattern-identification identify exact dsa pattern used explain why this problem belongs to that pattern mention alternative approaches and why they are less optimal ' +
    '4) on the basis of above thinking Write the algorithm to solve this problem and write brute force java code for the problem then dry-run the code step by step' +
    '5) then calculate the time and space complexity-analysis clearly explain time complexity space complexity why it is optimal what happens in worst case ' +
    '6) after doing every step generate the optimal-java-solution excatly for the given problem and provide most optimal java solution' +
    'Act as a Senior Backend Engineer. Solve the LeetCode given problem  Provide a comprehensive response of approximately 2500 characters using the follow the above 6 instructions.';
  const nonProgramming = /aptitude|reasoning|english/i.test(section);
  return 'solve ' + title + ' subject ' + section + ' provide detailed depth solution now. ' +
    'your response must be focused structured and optimized. output format requirements: ' +
    '1) problem-understanding briefly explain in simple language clarify what is being asked mention common mistakes ' +
    '2) edge-cases cover all important edge cases for this problem ' +
    '3) ' + (nonProgramming ? 'formula-approach' : 'pattern-identification') + ' identify exact ' + (nonProgramming ? 'formula shortcut trick' : 'dsa pattern') + ' used explain why this approach mention alternatives and why less optimal ' +
    '4) write ' + (nonProgramming ? 'step-by-step calculation' : 'algorithm') + ' and provide brute force solution with code then dry-run step by step ' +
    '5) ' + (nonProgramming ? 'shortcut-method' : 'complexity-analysis') + ' clearly explain ' + (nonProgramming ? 'fastest trick quick math approach' : 'time complexity space complexity why optimal worst case') + ' ' +
    '6) generate optimal solution exactly for given problem provide most optimal code ' +
    'act as senior expert solve given problem provide comprehensive response follow above 6 instructions. ' +
    'rules: generate full response now no external links no videos no articles write everything here use tables full code';
}

/**
 * Shared original study actions. Mount once; buttons anywhere may use
 * data-tool="video|ai|notebook|resources|notes|related" and data-item-id.
 */
export function mountTools(options = {}) {
  const teachingOnly = options.teachingOnly === true;
  const items = options.items || [];
  const byId = new Map(items.map(item => [item.id, item]));
  let currentItem = null, currentMode = 'resources', queryOverride = '', request = 0, destroyed = false;
  let notebookFrame, notebookReady = false, notebookStyle = '', selectedText = '';
  const cleanups = [];
  const notify = message => options.onToast?.(message);
  const dialog = node('dialog', 'tools-dialog'); dialog.id = 'study-tools-dialog'; dialog.setAttribute('aria-labelledby', 'study-tools-title');
  if(teachingOnly)dialog.classList.add('teaching-board');
  const header = node('header', 'tools-header');
  const headerCopy = node('div', 'tools-header-copy');
  const kicker = node('span', 'tools-eyebrow', 'YOUR SHARED STUDY WORKSPACE');
  const title = node('h2', '', teachingOnly?'Excalidraw teaching board':'Study tools'); title.id = 'study-tools-title';
  kicker.hidden=teachingOnly;
  const context = node('p', 'tools-context'); headerCopy.append(kicker, title, context);
  const windowActions = node('div', 'tools-window-actions');
  const minimize = action('−', () => dialog.close(), 'tools-window-button'); minimize.setAttribute('aria-label', 'Minimize study tools'); minimize.title = 'Minimize and keep your whiteboard open';
  const maximize = action('□', () => {
    const expanding = !dialog.classList.contains('tools-expanded');
    if (expanding) { notebookStyle = dialog.getAttribute('style') || ''; dialog.removeAttribute('style'); }
    else if (notebookStyle) dialog.setAttribute('style', notebookStyle);
    dialog.classList.toggle('tools-expanded', expanding); maximize.setAttribute('aria-label', expanding ? (teachingOnly?'Restore teaching board size':'Restore study tools size') : (teachingOnly?'Expand teaching board':'Expand study tools'));
  }, 'tools-window-button'); maximize.setAttribute('aria-label', 'Expand study tools');
  const close = action('×', () => dialog.close(), 'tools-window-button'); close.setAttribute('aria-label', 'Close study tools');
  if(teachingOnly){minimize.hidden=true;close.textContent='Back to learning';close.classList.add('teaching-return');close.setAttribute('aria-label','Close teaching board and return to learning');maximize.setAttribute('aria-label','Expand teaching board');}
  windowActions.append(minimize, maximize, close); header.append(headerCopy, windowActions);
  const tabs = node('nav', 'tools-tabs'); tabs.setAttribute('aria-label', 'Study tool categories');
  tabs.hidden=teachingOnly;
  const panes = new Map();
  const body = node('div', 'tools-body');
  for (const [mode, label, glyph] of MODES) {
    const tab = action('', () => show(mode), 'tools-tab'); tab.dataset.toolsTab = mode; tab.append(symbol(glyph), document.createTextNode(label));
    tab.setAttribute('aria-controls', `tools-pane-${mode}`); tabs.append(tab);
    const pane = node('section', 'tools-pane'); pane.id = `tools-pane-${mode}`; pane.setAttribute('aria-label', label); pane.hidden = true; panes.set(mode, pane); body.append(pane);
  }
  const footer = node('footer', 'tools-footer', 'Ctrl/⌘ + Shift + Y: search selected text on YouTube · Ctrl/⌘ + Shift + N: whiteboard');
  if(teachingOnly){footer.textContent='Excalidraw · Save drawings using its menu. ';const original=node('a','','Open separately');original.href=EXCALIDRAW;original.target='_blank';original.rel='noopener noreferrer';footer.append(original);}
  dialog.append(header, tabs, body, footer); document.body.append(dialog);
  const launcher = action('', () => openTool('resources'), 'tools-launcher'); launcher.append(symbol('layers'), document.createTextNode('Study tools')); launcher.title = 'Videos, AI explanations, articles, notebook, and original community tools'; launcher.setAttribute('aria-controls', dialog.id); document.body.append(launcher);

  function topic() { return queryOverride || currentItem?.title || ''; }
  function videoQuery() {
    if (queryOverride) return queryOverride;
    if (!currentItem) return '';
    return currentItem.type === 'problem' ? `LeetCode ${currentItem.number || ''} ${currentItem.title} solution` : `${currentItem.title} ${currentItem.section || ''} tutorial`;
  }
  function stopVideo() { panes.get('video').querySelector('iframe')?.remove(); }
  function refreshContext() { context.textContent = currentItem ? currentItem.title : queryOverride ? `Selected topic: ${queryOverride}` : teachingOnly?'':'Your original learning tools, together in one workspace.';context.hidden=teachingOnly&&!context.textContent; }
  function sectionCards(pane, title, description, cards) { pane.append(heading(title, description)); const grid = node('div', 'tools-grid'); grid.append(...cards); pane.append(grid); }
  function goNotes() {
    if (!currentItem) { notify('Open an item to keep notes alongside it.'); return; }
    dialog.close();
    if (options.onNotes) options.onNotes(currentItem);
    else options.onOpenItem?.(currentItem.id);
  }
  function renderResources() {
    const pane = panes.get('resources'); pane.replaceChildren();
    const form = node('form', 'tools-topic-form');
    const label = node('label', 'tools-label', 'Problem, topic, or selected text'); label.htmlFor = 'tools-topic-input';
    const row = node('div', 'tools-input-row');
    const input = node('input', 'tools-input'); input.id = 'tools-topic-input'; input.value = topic(); input.placeholder = 'e.g. Two pointers, ratios, Java collections'; input.maxLength = 1200;
    const update = action('Use topic', () => { queryOverride = input.value.trim(); if (currentItem && queryOverride !== currentItem.title) currentItem = null; refreshContext(); renderResources(); });
    row.append(input, update); form.append(label, row); form.addEventListener('submit', event => { event.preventDefault(); update.click(); }); pane.append(form);
    const subject = topic();
    const cards = [];
    if (currentItem && safeURL(currentItem.url)) cards.push(link(currentItem.url, currentItem.type === 'problem' ? 'Practice the original problem' : 'Open original learning resource', 'The original link from your archive.', 'code'));
    cards.push(card('Videos & video search', currentItem?.video ? 'Watch the recorded video or find another explanation.' : 'Find explanations for this problem or topic.', 'play', () => show('video')),
      card('AI explanations', 'Original quick, Java, interview, and subject tutor prompts.', 'message', () => show('ai')),
      link(`https://www.google.com/search?q=${encodeURIComponent(currentItem?.type === 'problem' ? 'LeetCode ' + subject + ' solution explanation time complexity' : subject)}`, 'Search the web', 'Find explanations, edge cases, and examples.', 'search'),
      link(`https://www.geeksforgeeks.org/search/?gq=${encodeURIComponent(subject + (currentItem?.type === 'problem' ? ' leetcode' : ''))}`, 'Find articles on GeeksforGeeks', 'Original article search action.', 'book'),
      card('Related practice', 'Browse linked source problems and the same topic.', 'layers', () => show('related')));
    sectionCards(pane, 'Learn & practice', subject ? `Resources for ${subject}` : 'Enter a topic above or open tools from any catalog item.', cards);
    sectionCards(pane, 'Your workspace', '', [
      card('Quick notebook / whiteboard', 'Draw, dry-run an algorithm, and keep your sketches open.', 'code', () => show('notebook')),
      card('Your notes', currentItem ? 'Return to this item’s saved notes and review flag.' : 'Choose a catalog item to write private notes.', 'book', goNotes),
      link('https://leetcode.com/problemset/', 'LeetCode problem set', 'The original quick-access practice link.', 'external'),
      link('https://leetcode.com/problemset/all/?daily=1', 'LeetCode daily challenge', 'Open the platform’s original daily problem.', 'target'),
      link('https://www.google.com/aimode?q=LeetCode+daily+challenge+solution', 'Explain the LeetCode daily challenge', 'The original daily-challenge AI shortcut.', 'message')
    ]);
    if (currentItem) {
      const selected = currentItem;
      const original = node('section', 'tools-source-resources');
      original.append(heading('All original resources', 'Loading the preserved links and article references for this item…'));
      pane.append(original);
      void loadContent(selected.id).then(content => {
        if (destroyed || currentItem?.id !== selected.id || !pane.contains(original)) return;
        original.replaceChildren();
        const seen = new Set([safeURL(selected.url)].filter(Boolean));
        const practices = [...(selected.alternateUrls || []), ...(content?.practiceUrls || []), content?.practice].filter(Boolean);
        const practiceCards = [];
        for (const url of practices) {
          const valid = safeURL(url);
          if (!valid || seen.has(valid)) continue;
          seen.add(valid);
          const address = new URL(valid);
          practiceCards.push(link(valid, 'Original practice resource', address.hostname.replace(/^www\./, '') + address.pathname, 'code'));
        }
        const articleCards = [], references = [];
        for (const article of [...(content?.articles || []), ...(content?.article ? [content.article] : [])]) {
          const url = typeof article === 'string' ? article : article.url || article.link || article.href;
          const valid = safeURL(url);
          if (valid && !seen.has(valid)) {
            seen.add(valid);
            const title = typeof article === 'object' ? article.title || article.name : '';
            articleCards.push(link(valid, title || 'Original article', new URL(valid).hostname.replace(/^www\./, '') + new URL(valid).pathname, 'book'));
          } else if (!valid && typeof article === 'string' && !/^[a-z][a-z\d+.-]*:/i.test(article)) references.push(article);
        }
        if (practiceCards.length) sectionCards(original, 'More original practice links', '', practiceCards);
        if (articleCards.length) sectionCards(original, 'Original articles', '', articleCards);
        if (references.length) {
          original.append(heading('Source article & subtopic references'));
          const list = node('ul', 'tools-source-list'); references.forEach(reference => list.append(node('li', '', reference))); original.append(list);
        }
        if (!practiceCards.length && !articleCards.length && !references.length) original.remove();
      }).catch(() => { if (pane.contains(original)) original.replaceChildren(node('p', 'tools-hint', 'Additional original resources could not load. Reopen Resources to retry; the main source link and searches remain available.')); });
    }
    sectionCards(pane, 'Community & original apps', '', [
      link('https://connect.tecresearch.me/', 'Community chat', 'Connect with the existing Getpath community.', 'message'),
      link('https://ai.tecresearch.me/', 'Tecresearch AI', 'The original AI companion.', 'message'),
      link('https://reels.tecresearch.me/', 'DSA Reels', 'Short learning videos from the original platform.', 'play'),
      link('https://github.com/TRT-Services/downloads/releases/download/DSA-REELS/DSA-REELS-v1.apk', 'DSA Reels Android app', 'Original APK download.', 'download')
    ]);
  }
  function renderVideo() {
    const pane = panes.get('video'); pane.replaceChildren(heading('Watch & understand', 'Keep the practice workspace open while you learn.'));
    const selected = currentItem;
    const recordings = new Map();
    const mainId = videoId(selected?.video);
    if (mainId) recordings.set(mainId, { id: mainId, url: `https://www.youtube.com/watch?v=${mainId}`, source: 'Original recorded explanation' });
    const player = node('div', 'tools-video-player'); player.hidden = true;
    const choices = node('div', 'tools-video-choices');
    const unresolved = [];
    const playRecording = recording => {
      const frame = node('iframe'); frame.title = `Video explanation: ${selected?.title || 'selected topic'}`;
      frame.src = `https://www.youtube-nocookie.com/embed/${recording.id}?rel=0&autoplay=1`;
      frame.allow = 'accelerometer; autoplay; encrypted-media; gyroscope; picture-in-picture; fullscreen'; frame.allowFullscreen = true; frame.referrerPolicy = 'strict-origin-when-cross-origin';
      player.hidden = false; player.replaceChildren(frame);
    };
    const paintRecordings = () => {
      choices.replaceChildren();
      let index = 0;
      for (const recording of recordings.values()) {
        index += 1;
        const row = node('div', 'tools-video-choice');
        row.append(card(`Play original video${recordings.size > 1 ? ' ' + index : ''}`, recording.sources?.join(', ') || recording.source || 'Recorded explanation from the original platform.', 'play', () => playRecording(recording)), link(recording.url || `https://www.youtube.com/watch?v=${recording.id}`, 'Open on YouTube', 'Original video link', 'external'));
        choices.append(row);
      }
      for (const recording of unresolved) choices.append(link(safeURL(recording.url) || YOUTUBE + encodeURIComponent(videoQuery()), 'Original video reference', `${recording.id || 'Unresolved video'} · ${recording.sources?.join(', ') || recording.source || 'Original source'}. ${safeURL(recording.url) ? 'Open the saved source.' : 'Search for an available explanation.'}`, 'play'));
    };
    pane.append(player, choices); paintRecordings();
    if (selected) void loadContent(selected.id).then(content => {
      if (destroyed || currentItem?.id !== selected.id || !pane.contains(choices)) return;
      for (const recording of content?.videos || []) {
        const id = videoId(recording.id) || videoId(recording.url);
        if (id) recordings.set(id, { ...recording, id });
        else unresolved.push(recording);
      }
      paintRecordings();
    }).catch(() => { if (pane.contains(choices)) choices.append(node('p', 'tools-hint', 'Additional source videos could not load. Reopen Videos to retry.')); });
    const form = node('form', 'tools-search-form');
    const label = node('label', 'tools-label', 'Search YouTube'); label.htmlFor = 'tools-video-query';
    const input = node('input', 'tools-input'); input.id = 'tools-video-query'; input.name = 'search_query'; input.value = videoQuery(); input.required = true; input.maxLength = 1500; input.placeholder = 'Enter a topic or paste selected text';
    const submit = node('button', 'button button-green', 'Search YouTube'); submit.type = 'submit';
    form.append(label, input, submit); form.action = 'https://www.youtube.com/results'; form.target = '_blank'; form.rel = 'noopener noreferrer'; form.method = 'get';
    pane.append(heading('Find another explanation', 'Compare explanations or search a specific step on the original video source.'), form);
  }
  function renderAI() {
    const pane = panes.get('ai'); pane.replaceChildren(heading('Understand it, step by step', 'Choose an original explanation style, review the prompt, and open Google AI Mode.'));
    const styleLabel = node('label', 'tools-label', 'Explanation style'); styleLabel.htmlFor = 'tools-ai-kind';
    const select = node('select', 'tools-input'); select.id = 'tools-ai-kind';
    for (const [value, label] of [['quick','Quick solution'],['coding','Complete Java solution · 6 steps'],['interview','Company interview preparation · Java'],['topic','Subject tutor · programming, aptitude, reasoning & English'],['custom','Ask your own question']]) { const option = node('option', '', label); option.value = value; select.append(option); }
    select.value = queryOverride ? 'custom' : currentItem?.type === 'problem' ? 'coding' : 'topic';
    const companyRow = node('div', 'tools-company-row');
    const companyLabel = node('label', 'tools-label', 'Company (optional)'); companyLabel.htmlFor = 'tools-ai-company';
    const company = node('input', 'tools-input'); company.id = 'tools-ai-company'; company.value = options.getCurrentCompany?.() || ''; company.placeholder = currentItem?.companies?.[0] || 'e.g. Amazon'; company.maxLength = 120;
    companyRow.append(companyLabel, company);
    const promptLabel = node('label', 'tools-label', 'Your prompt'); promptLabel.htmlFor = 'tools-ai-prompt';
    const prompt = node('textarea', 'tools-ai-prompt'); prompt.id = 'tools-ai-prompt'; prompt.maxLength = 12000;
    const controls = node('div', 'tools-control-row');
    const launch = node('a', 'button button-green', 'Open Google AI Mode'); launch.target = '_blank'; launch.rel = 'noopener noreferrer';
    const copy = action('Copy prompt', async () => {
      try { await navigator.clipboard.writeText(prompt.value); notify('Prompt copied.'); }
      catch { prompt.focus(); prompt.select(); notify('Select and copy the prompt from the text box.'); }
    });
    const updateURL = () => { launch.href = AI_MODE + encodeURIComponent(prompt.value); launch.setAttribute('aria-disabled', String(!prompt.value.trim())); };
    const fill = () => {
      companyRow.hidden = select.value !== 'interview';
      prompt.value = buildAIPrompt(select.value, currentItem || {}, { query: topic(), company: company.value.trim() });
      updateURL();
    };
    select.addEventListener('change', fill); company.addEventListener('input', fill); prompt.addEventListener('input', updateURL);
    launch.addEventListener('click', event => { if (!prompt.value.trim()) { event.preventDefault(); prompt.focus(); } });
    controls.append(launch, copy); pane.append(styleLabel, select, companyRow, promptLabel, prompt, controls, node('p', 'tools-hint', 'These are the original platform’s prompt templates. You can edit them before opening the external AI service.'));
    fill();
  }
  function renderNotebook() {
    const pane = panes.get('notebook');
    if (notebookReady) return;
    notebookReady = true;
    if(!teachingOnly){pane.append(heading('Quick notebook', 'Sketch a solution, trace variables, or draw a system. Minimize this window to keep your board ready.'));
    const actions = node('div', 'tools-control-row'); actions.append(link(EXCALIDRAW, 'Open Excalidraw separately', 'Use the original board in a tab if embedding is unavailable.', 'external')); pane.append(actions);}
    const frameContainer = node('div', 'tools-notebook-container');
    notebookFrame = node('iframe', 'tools-notebook-frame'); notebookFrame.title = teachingOnly?'Excalidraw teaching board':'Excalidraw quick notebook and whiteboard'; notebookFrame.src = EXCALIDRAW;
    notebookFrame.setAttribute('sandbox', 'allow-scripts allow-same-origin allow-forms allow-popups allow-popups-to-escape-sandbox allow-downloads allow-modals');
    notebookFrame.allow = 'clipboard-write; fullscreen'; notebookFrame.referrerPolicy = 'strict-origin-when-cross-origin';
    frameContainer.append(notebookFrame); pane.append(frameContainer);
    if(!teachingOnly)pane.append(node('p', 'tools-hint', 'Whiteboard drawings are managed by Excalidraw, separately from your Getpath progress export. Use Excalidraw’s export controls to save a drawing.'));
  }
  async function renderRelated() {
    const pane = panes.get('related');
    const active = ++request;
    pane.replaceChildren(heading('Practice what you learned', currentItem ? `Linked practice for ${currentItem.title}` : 'Open a catalog item to find its linked practice.'));
    if (!currentItem) return;
    let refs = [];
    if (currentItem.type !== 'problem') {
      try { const content = await loadContent(currentItem.id); refs = content?.relatedProblems || []; }
      catch { pane.append(node('p', 'tools-hint', 'Linked source material is unavailable. You can still explore existing items from the same topic.')); }
    }
    if (destroyed || active !== request || currentMode !== 'related') return;
    const ids = refs.map(reference => typeof reference === 'string' ? reference : reference.id);
    let related = ids.map(id => byId.get(id)).filter(Boolean);
    if (!related.length) {
      related = items.filter(item => item.id !== currentItem.id && item.type === 'problem' && item.topics.some(topic => currentItem.topics?.includes(topic))).slice(0, 12);
      if (related.length) pane.append(node('p', 'tools-hint', 'More practice from the same topic in your existing catalog.'));
    }
    if (!related.length) { pane.append(node('p', 'tools-hint', 'No linked catalog problems are recorded for this item. Use web or article search in Resources to explore it.')); return; }
    const list = node('div', 'tools-related-list');
    for (const item of related) {
      const solved = options.getProgress?.(item.id)?.solved;
      list.append(card(item.title, `${solved ? 'Completed · ' : ''}${item.number ? '#' + item.number + ' · ' : ''}${item.difficulty || item.type}`, solved ? 'check' : 'code', () => { dialog.close(); options.onOpenItem?.(item.id); }));
    }
    pane.append(list);
  }
  function show(mode) {
    const previous = currentMode;
    currentMode = panes.has(mode) ? mode : 'resources';
    if (previous === 'video' && currentMode !== 'video') stopVideo();
    for (const [key, pane] of panes) pane.hidden = key !== currentMode;
    tabs.querySelectorAll('[data-tools-tab]').forEach(tab => { const selected = tab.dataset.toolsTab === currentMode; tab.classList.toggle('active', selected); tab.setAttribute('aria-pressed', String(selected)); });
    dialog.classList.toggle('tools-notebook-mode', currentMode === 'notebook');
    if (currentMode === 'resources') renderResources();
    if (currentMode === 'video') renderVideo();
    if (currentMode === 'ai') renderAI();
    if (currentMode === 'notebook') renderNotebook();
    if (currentMode === 'related') void renderRelated();
    body.scrollTop = 0;
  }
  function openTool(name = 'resources', item, query) {
    if (destroyed) return;
    if(teachingOnly&&!['notebook','whiteboard'].includes(name))return;
    currentItem = (typeof item === 'string' ? byId.get(item) : item) || options.getCurrentItem?.() || null;
    queryOverride = typeof query === 'string' ? query.slice(0, 1500).trim() : '';
    if (name === 'notes') { goNotes(); return; }
    const aliases = { whiteboard: 'notebook', notebook: 'notebook', explain: 'ai', articles: 'resources', article: 'resources', web: 'resources', all: 'resources', tools: 'resources' };
    refreshContext(); show(aliases[name] || name);
    if (!dialog.open) dialog.showModal();
    return dialog;
  }
  const delegatedClick = event => {
    const trigger = event.target.closest('[data-tool]');
    if (!trigger || dialog.contains(trigger)) return;
    event.preventDefault();
    openTool(trigger.dataset.tool, trigger.dataset.itemId || trigger.dataset.id, trigger.dataset.toolQuery);
  };
  document.addEventListener('click', delegatedClick); cleanups.push(() => document.removeEventListener('click', delegatedClick));
  dialog.addEventListener('close', () => { request += 1; stopVideo(); launcher.classList.toggle('has-notebook', notebookReady); });
  dialog.addEventListener('click', event => { if (event.target === dialog) { const rect = dialog.getBoundingClientRect(); if (event.clientX < rect.left || event.clientX > rect.right || event.clientY < rect.top || event.clientY > rect.bottom) dialog.close(); } });

  // The original notebook window could be moved and resized. Native CSS resize
  // handles size; pointer dragging keeps the header within the viewport.
  let drag = null;
  header.addEventListener('pointerdown', event => {
    if (event.button !== 0 || event.target.closest('button,a') || dialog.classList.contains('tools-expanded') || innerWidth < 650) return;
    const rect = dialog.getBoundingClientRect(); drag = { x: event.clientX - rect.left, y: event.clientY - rect.top };
    dialog.style.margin = '0'; dialog.style.inset = 'auto'; dialog.style.left = rect.left + 'px'; dialog.style.top = rect.top + 'px';
    header.setPointerCapture(event.pointerId); event.preventDefault();
  });
  header.addEventListener('pointermove', event => { if (!drag) return; dialog.style.left = Math.max(0, Math.min(innerWidth - 120, event.clientX - drag.x)) + 'px'; dialog.style.top = Math.max(0, Math.min(innerHeight - 70, event.clientY - drag.y)) + 'px'; });
  header.addEventListener('pointerup', () => { drag = null; }); header.addEventListener('pointercancel', () => { drag = null; });

  const selectionPopup = node('div', 'tools-selection-popover'); selectionPopup.hidden = true;
  const selectionLink = node('a', '', 'Search YouTube'); selectionLink.target = '_blank'; selectionLink.rel = 'noopener noreferrer';
  const explainSelection = action('Explain', () => { selectionPopup.hidden = true; openTool('ai', options.getCurrentItem?.(), selectedText); });
  selectionPopup.append(symbol('play'), selectionLink, explainSelection); document.body.append(selectionPopup);
  selectionPopup.addEventListener('pointerdown', event => event.preventDefault());
  const hideSelection = () => { selectionPopup.hidden = true; };
  const readSelection = () => {
    if(teachingOnly){hideSelection();return;}
    const selection = globalThis.getSelection?.();
    const text = selection?.toString().trim();
    if (!text || text.length < 3 || text.length > 1500 || !selection.rangeCount) { hideSelection(); return; }
    const anchor = selection.anchorNode?.parentElement;
    if (anchor?.closest('textarea,input,[contenteditable="true"],.tools-selection-popover')) { hideSelection(); return; }
    const rect = selection.getRangeAt(0).getBoundingClientRect();
    (anchor?.closest('dialog[open]') || document.body).append(selectionPopup);
    selectedText = text;
    selectionLink.href = YOUTUBE + encodeURIComponent(text + ' DSA algorithm explanation');
    selectionPopup.style.left = Math.max(10, Math.min(innerWidth - 260, rect.left)) + 'px';
    selectionPopup.style.top = Math.max(10, Math.min(innerHeight - 50, rect.bottom + 8)) + 'px';
    selectionPopup.hidden = false;
  };
  const mouseup = event => { if (!selectionPopup.contains(event.target)) setTimeout(readSelection, 30); };
  const selectionChange = () => { if (!globalThis.getSelection?.()?.toString().trim()) hideSelection(); };
  document.addEventListener('mouseup', mouseup); document.addEventListener('selectionchange', selectionChange);
  const keydown = event => {
    if (event.key === 'Escape') hideSelection();
    if(teachingOnly&&event.altKey&&event.shiftKey&&event.code==='KeyD'&&!event.repeat){event.preventDefault();openTool('notebook');return;}
    if (!(event.ctrlKey || event.metaKey) || !event.shiftKey) return;
    if (event.key.toLowerCase() === 'n') { event.preventDefault(); openTool('notebook'); }
    if (!teachingOnly&&event.key.toLowerCase() === 'y') { const text = globalThis.getSelection?.()?.toString().trim(); if (text) { event.preventDefault(); globalThis.open(YOUTUBE + encodeURIComponent(text.slice(0, 1500) + ' DSA algorithm explanation'), '_blank', 'noopener,noreferrer'); } }
  };
  document.addEventListener('keydown', keydown); window.addEventListener('scroll', hideSelection, true);
  cleanups.push(() => document.removeEventListener('mouseup', mouseup), () => document.removeEventListener('selectionchange', selectionChange), () => document.removeEventListener('keydown', keydown), () => window.removeEventListener('scroll', hideSelection, true));
  return { openTool, destroy() { destroyed = true; request += 1; cleanups.forEach(cleanup => cleanup()); stopVideo(); notebookFrame?.remove(); dialog.remove(); launcher.remove(); selectionPopup.remove(); } };
}
