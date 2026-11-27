/** Render source learning material as readable, escaped HTML in the page drawer. */
const displayText = value => value && typeof value === 'object' ? JSON.stringify(value) : String(value ?? '');
const escapeHTML = value => displayText(value).replace(/[&<>"']/g, character => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[character]);
const label = value => String(value).replace(/([a-z0-9])([A-Z])/g, '$1 $2').replace(/[_-]+/g, ' ').replace(/^./, character => character.toUpperCase());
const hasContent = value => value !== undefined && value !== null && (typeof value === 'string' ? value.trim().length > 0 : typeof value === 'object' ? Object.values(value).some(hasContent) : ['number', 'boolean'].includes(typeof value));
function safeURL(value) {
  try {
    const url = new URL(String(value));
    return ['https:', 'http:'].includes(url.protocol) ? url.href : '';
  } catch { return ''; }
}
function link(url, text) {
  const valid = safeURL(url);
  return valid ? `<a href="${escapeHTML(valid)}" target="_blank" rel="noopener noreferrer">${escapeHTML(text || valid)}</a>` : escapeHTML(text || String(url || ''));
}
function paragraphs(value) {
  return String(value).trim().split(/\n\s*\n/).filter(Boolean).map(paragraph => `<p>${escapeHTML(paragraph.trim()).replace(/\n/g, '<br>')}</p>`).join('');
}
function valueHTML(value, depth = 0) {
  if (!hasContent(value)) return '';
  if (typeof value === 'string') return paragraphs(value);
  if (typeof value === 'number' || typeof value === 'boolean') return paragraphs(String(value));
  // Source JSON has no cycles. Bound optional caller-supplied nested objects so
  // malformed material cannot create an unbounded recursion in the reader.
  if (depth > 12) return '<p>Further nested detail is unavailable.</p>';
  if (Array.isArray(value)) return `<ul>${value.filter(hasContent).map(item => `<li>${valueHTML(item, depth + 1)}</li>`).join('')}</ul>`;
  if (typeof value === 'object') return Object.entries(value).filter(([, item]) => hasContent(item)).map(([key, item]) => `<div><strong>${escapeHTML(label(key))}</strong>${valueHTML(item, depth + 1)}</div>`).join('');
  return '';
}
function section(title, body) {
  return body ? `<section class="detail-section"><h3>${escapeHTML(title)}</h3>${body}</section>` : '';
}

function outline(lines) {
  const roots = [], stack = [{ indent: -1, children: roots }];
  for (const line of lines) {
    if (!line.trim()) continue;
    const indent = line.match(/^\s*/)[0].replace(/\t/g, '    ').length;
    const text = line.trim().replace(/^(?:[-•→]|\d+[.)])\s+/, '');
    while (stack.length > 1 && indent <= stack.at(-1).indent) stack.pop();
    const node = { indent, text, children: [] };
    stack.at(-1).children.push(node);
    stack.push(node);
  }
  function render(nodes) {
    return `<ul>${nodes.map(node => `<li>${escapeHTML(node.text)}${node.children.length ? render(node.children) : ''}</li>`).join('')}</ul>`;
  }
  return roots.length ? render(roots) : '';
}
function algorithmHTML(value) {
  if (!hasContent(value)) return '';
  if (typeof value === 'object' && (!Array.isArray(value) || value.some(item => typeof item !== 'string'))) return valueHTML(value);
  const lines = (Array.isArray(value) ? value : [value]).flatMap(item => String(item).split('\n'));
  let html = '', group = [];
  const flush = () => { html += outline(group); group = []; };
  for (const line of lines) {
    const heading = line.trim().match(/^={2,}\s*(.*?)\s*={2,}$/);
    const step = /^Step\s+\d+[a-z]?:\s*/i.test(line.trim());
    if (heading || step) {
      flush();
      html += `<h4>${escapeHTML(heading ? heading[1] : line.trim())}</h4>`;
    } else if (line.trim()) group.push(line);
  }
  flush();
  return html;
}
function codeLanguage(code) {
  if (/\bpublic\s+(?:static\s+)?(?:int|class|boolean|void|ListNode|TreeNode)|\bHashMap\s*</.test(code)) return 'Java';
  if (/#include\s*[<"]|\bstd::/.test(code)) return 'C++';
  if (/^\s*(?:def |class \w+:|from \w+ import )/m.test(code)) return 'Python';
  if (/\b(?:const |let |function )|=>/.test(code)) return 'JavaScript';
  return 'Code';
}
function preformatted(value, description, code = false) {
  const text = escapeHTML(value);
  const pre = `<pre tabindex="0" aria-label="${escapeHTML(description)}">${code ? `<code>${text}</code>` : text}</pre>`;
  return code ? `<div class="code-example"><button type="button" class="copy-code" data-copy-code aria-label="Copy this code example">Copy code</button>${pre}</div>` : pre;
}
function codeHTML(value) {
  if (!hasContent(value)) return '';
  if (typeof value === 'string') return `<details><summary>${escapeHTML(codeLanguage(value))} example</summary>${preformatted(value.trim(), `${codeLanguage(value)} code example; scroll to read all code`, true)}</details>`;
  if (Array.isArray(value)) return value.filter(hasContent).map((entry, index) => {
    if (typeof entry === 'string') return codeHTML(entry);
    if (!entry || typeof entry !== 'object') return valueHTML(entry);
    const code = entry.code ?? entry.source ?? entry.content;
    if (typeof code === 'string') return `<details><summary>${escapeHTML(entry.language || entry.name || entry.title || `Example ${index + 1}`)}</summary>${preformatted(code, 'Code example; scroll to read all code', true)}</details>`;
    return valueHTML(entry);
  }).join('');
  if (typeof value === 'object') {
    const code = value.code ?? value.source ?? value.content;
    if (typeof code === 'string') return `<details><summary>${escapeHTML(value.language || value.name || value.title || codeLanguage(code))}</summary>${preformatted(code, 'Code example; scroll to read all code', true)}</details>`;
    return Object.entries(value).filter(([, nestedCode]) => hasContent(nestedCode)).map(([language, nestedCode]) => `<details><summary>${escapeHTML(label(language))}</summary>${typeof nestedCode === 'string' ? preformatted(nestedCode, `${label(language)} code; scroll to read all code`, true) : codeHTML(nestedCode)}</details>`).join('');
  }
  return valueHTML(value);
}
function examplesHTML(value) {
  if (!hasContent(value)) return '';
  if (typeof value === 'string') return `<details><summary>Trace the example</summary>${preformatted(value.trim(), 'Worked example; scroll to read the full trace')}</details>`;
  return valueHTML(value);
}
function resourcesHTML(content) {
  const resources = [...(Array.isArray(content.articles) ? content.articles : hasContent(content.articles) ? [content.articles] : [])];
  if (content.article) resources.push(content.article);
  if (content.practice) resources.push({ title: 'Practice this topic', url: content.practice });
  for (const [index, url] of (content.practiceUrls || []).entries()) resources.push({ title: `Practice resource ${index + 1}`, url });
  for (const [index, video] of (content.videos || []).entries()) {
    const url = typeof video === 'string' ? safeURL(video) || (/^[\w-]{11}$/.test(video) ? `https://www.youtube.com/watch?v=${video}` : '') : video.url;
    if (url) resources.push({ title: `Video tutorial ${index + 1}${video.source ? ` · ${video.source}` : ''}`, url });
  }
  const seen = new Set();
  return resources.filter(hasContent).map(resource => {
    const rawURL = typeof resource === 'string' ? resource : resource.url || resource.link || resource.href;
    const url = safeURL(rawURL);
    const text = typeof resource === 'string' ? resource : resource.title || resource.name || rawURL;
    const identity = url || JSON.stringify(resource);
    if (seen.has(identity)) return '';
    seen.add(identity);
    if (url) {
      const friendly = /^https?:\/\//i.test(String(text)) ? `${new URL(url).hostname.replace(/^www\./, '')}${new URL(url).pathname === '/' ? '' : new URL(url).pathname}` : text;
      return `<li>${link(url, friendly)}</li>`;
    }
    // Unsafe URL-shaped source values have no reason to appear as resources.
    if (typeof rawURL === 'string' && /^[a-z][a-z\d+.-]*:/i.test(rawURL)) return '';
    return `<li>${typeof resource === 'object' ? valueHTML(resource) : escapeHTML(resource)}</li>`;
  }).filter(Boolean).join('');
}
function relatedHTML(value, options) {
  if (!Array.isArray(value)) return hasContent(value) ? `<li>${valueHTML(value)}</li>` : '';
  const index = options.byId instanceof Map ? options.byId : new Map((options.items || []).map(item => [item.id, item]));
  return value.filter(hasContent).map(reference => {
    const id = typeof reference === 'string' ? reference : reference.id;
    const row = index.get(id) || (typeof reference === 'object' ? reference : null);
    if (row && safeURL(row.url)) return `<li>${link(row.url, row.title || row.name || id)}</li>`;
    if (row?.id) return `<li><button type="button" class="text-button" data-open-item="${escapeHTML(row.id)}">${escapeHTML(row.title || row.id)}</button></li>`;
    if (typeof id === 'string' && /^leetcode:\d+$/.test(id)) {
      const number = id.slice('leetcode:'.length);
      return `<li><button type="button" class="text-button" data-open-item="${escapeHTML(id)}">LeetCode #${escapeHTML(number)}</button></li>`;
    }
    return `<li>${valueHTML(reference)}</li>`;
  }).join('');
}

/**
 * Every source value is escaped; source HTML is always displayed as literal text.
 * Pass {items} or {byId: Map} to resolve related IDs to exact catalog URLs/titles.
 */
export function renderContent(content, options = {}) {
  if (!content || typeof content !== 'object') return '<p>This item has no additional learning material yet.</p>';
  const resources = resourcesHTML(content);
  const related = relatedHTML(content.relatedProblems || [], options);
  const html = [
    section('Overview', valueHTML(content.definition || content.description || content.summary)),
    section('Topic learning objective', valueHTML(content.learningObjective)),
    section('Topic interview practice', valueHTML(content.topicPractice)),
    section('Why it matters', valueHTML(content.whyItMatters)),
    section('Build your intuition', valueHTML(content.intuition)),
    section('How it works', valueHTML(content.internalWorking || content.explanation)),
    section('Algorithm', algorithmHTML(content.algorithm || content.steps)),
    section('Worked examples', examplesHTML(content.dryRun || content.examples || content.example)),
    section('Implementation', codeHTML(content.code || content.implementations)),
    section('Time and space complexity', valueHTML(content.complexity)),
    section('Common mistakes', valueHTML(content.mistakes)),
    section('Interview notes', valueHTML(content.interviewNotes)),
    section('Module worked example', content.moduleGuide ? `${valueHTML({ scope: content.moduleGuide.scope, overview: content.moduleGuide.overview, scenario: content.moduleGuide.scenario })}${algorithmHTML(content.moduleGuide.solutionSteps)}${codeHTML(content.moduleGuide.example)}${valueHTML({ explanation: content.moduleGuide.example?.explanation, interviewQuestions: content.moduleGuide.interviewQuestions, pitfalls: content.moduleGuide.pitfalls, checklist: content.moduleGuide.checklist })}` : ''),
    section('Original syllabus outline', content.sourceOutline ? `<details><summary>Source topic, neighboring topics and original wording</summary>${valueHTML(content.sourceOutline)}${valueHTML({ prerequisiteNote: content.prerequisiteNote, contentSource: content.sourceLabel })}</details>` : ''),
    section('Original company references', Array.isArray(content.companyMentions) && content.companyMentions.length ? `<details><summary>Company notes from the original collections</summary>${valueHTML(content.companyMentions)}</details>` : ''),
    section('Further reading', resources ? `<ul>${resources}</ul>` : ''),
    section('Related practice', related ? `<ul>${related}</ul>` : ''),
    section('Related concepts', valueHTML(content.related)),
  ].join('');
  return html || '<p>This item has no additional learning material yet.</p>';
}
