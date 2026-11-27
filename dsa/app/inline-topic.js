import { loadContent } from './catalog.js';
import { renderContent } from './reader.js';
import { buildAIPrompt } from './tools.js';
import { getCompanyProgress } from './company-progress.js';

const AI = 'https://www.google.com/aimode?q=';
const YOUTUBE = 'https://www.youtube.com/results?search_query=';
const node = (tag, className, text) => { const element = document.createElement(tag); if (className) element.className = className; if (text !== undefined) element.textContent = text; return element; };
const unique = values => [...new Set(values.filter(Boolean))];
const references = value => Array.isArray(value) ? value : value ? [value] : [];
const canonicalURL = value => { try { const url = new URL(String(value)); return ['https:', 'http:'].includes(url.protocol) ? url.hostname.replace(/^www\./, '') + url.pathname.replace(/\/+$/, '') : ''; } catch { return ''; } };

/** A small inline reader. All completion controls address the shared catalog ID. */
export function mountInlineTopic({ items = [], store, learnerProfile, dependencyPlan, onOpenItem = () => {}, onToast = () => {} } = {}) {
  const byId = new Map(items.map(item => [String(item.id), item]));
  const byURL = new Map();
  for (const item of items) for (const url of [item.url, ...(item.alternateUrls || [])]) { const key = canonicalURL(url); if (key && !byURL.has(key)) byURL.set(key, item); }
  const views = new Map();
  let destroyed = false, account = store?.getState?.().user?.id || 'guest';
  const progress = id => store?.getItem?.(id) || {};
  const resolve = reference => {
    if (reference == null) return null;
    const id = typeof reference === 'object' ? reference.itemId ?? reference.catalogId ?? reference.id ?? reference.frontendQuestionId : reference;
    const raw = String(id ?? '');
    return byId.get(raw) || byId.get(/^\d+$/.test(raw) ? 'leetcode:' + raw : '') || byURL.get(canonicalURL(typeof reference === 'object' ? reference.url || reference.link : reference)) || null;
  };
  function checkbox(item, label = item.title) {
    const input = node('input'); input.type = 'checkbox'; input.dataset.inlineComplete = item.id;
    input.checked = !!progress(item.id).solved; input.setAttribute('aria-label', 'Mark ' + label + ' complete');
    input.addEventListener('change', () => { try { store.setSolved(item.id, input.checked); } catch (error) { input.checked = !!progress(item.id).solved; onToast(error.message || 'Unable to save completion.'); } });
    return input;
  }
  function actions(item, root) {
    const group = node('span', 'inline-topic-actions');
    for (const [kind, title, prefix] of [['google-ai', 'Google AI Mode', AI], ['youtube', 'YouTube', YOUTUBE]]) {
      const link = node('a', '', title);link.target = '_blank';link.rel = 'noopener noreferrer';link.dataset.inlineAction=kind;if(kind==='google-ai'){link.dataset.googleAi='';link.title='Open Google AI Mode in a popup';}
      const refresh = () => {
        const selection = window.getSelection?.();
        const highlighted = selection && !selection.isCollapsed && selection.anchorNode && root.contains(selection.anchorNode) && selection.focusNode && root.contains(selection.focusNode) ? selection.toString().trim().slice(0, 1800) : '';
        const context = highlighted ? highlighted + ' — ' + item.title + (item.section ? ' — ' + item.section : '') : '';
        const query = kind === 'google-ai' ? context || buildAIPrompt(item.type === 'problem' ? 'coding' : 'topic', item) : context || [item.type === 'problem' ? 'LeetCode ' + (item.number || '') : '', item.title, item.section || '', item.type === 'problem' ? 'solution explanation' : 'tutorial explanation'].filter(Boolean).join(' ');
        link.href = prefix + encodeURIComponent(query);
      };
      refresh(); link.addEventListener('pointerdown', refresh); link.addEventListener('click', refresh); group.append(link);
    }
    return group;
  }
  function itemRow(item, root, { prerequisite = false } = {}) {
    const row = node('li', 'inline-question-row'); row.dataset.inlineRelatedId = item.id;
    const title = node('button', 'inline-topic-title', item.title); title.type = 'button'; title.addEventListener('click', () => onOpenItem(item));
    const copy = node('span', 'inline-question-copy'); copy.append(title);
    if (item.type === 'problem' && item.difficulty) copy.append(node('small', '', item.difficulty));
    row.append(checkbox(item), copy);
    if (!prerequisite) row.append(actions(item, root));
    return row;
  }
  function listSection(title, ids, root, description = '') {
    const section = node('details', 'inline-source-section inline-related-section'); section.open = true;
    const summary = node('summary', '', title); section.append(summary);
    if (description) section.append(node('p', 'inline-topic-muted', description));
    const list = node('ul', 'inline-question-list'); for (const id of unique(ids)) { const item = byId.get(id); if (item) list.append(itemRow(item, root)); }
    section.append(list); return section;
  }
  function sourceSections(content, root) {
    const wrapper = node('div');
    // The reader escapes all source fields. Practice references are rebuilt below
    // with canonical checkboxes; the active workflow has only its two links.
    const readable = { ...content, articles: [], article: null, practice: null, practiceUrls: [], videos: [], relatedProblems: [] };
    wrapper.innerHTML = renderContent(readable, { byId });
    wrapper.querySelectorAll('button').forEach(button => button.remove());
    wrapper.querySelectorAll('a').forEach(link => link.replaceWith(document.createTextNode(link.textContent || '')));
    for (const section of [...wrapper.children]) {
      const heading = section.querySelector(':scope > h3');
      if (!heading) { if (section.textContent?.trim() && content && Object.keys(content).length) root.append(section); continue; }
      const detail = node('details', 'inline-source-section');detail.append(node('summary', '', heading.textContent)); heading.remove();
      while (section.firstChild) detail.append(section.firstChild); root.append(detail);
    }
  }
  function practicalContent(item, content, root) {
    if(content?.practicalExercises?.length){
      const section=node('section','inline-practical');section.append(node('h3','','Practice questions'));
      for(const exercise of content.practicalExercises){const known=resolve(exercise);const article=node('article','worked-exercise');const header=node('div','worked-exercise-heading');if(known)header.append(checkbox(known));header.append(node('h4','',exercise.question));article.append(header);
       const answer=node('details','practical-solution');answer.append(node('summary','','Show worked answer'));const steps=node('ol');for(const step of exercise.steps||[])steps.append(node('li','',step));answer.append(steps,node('p','worked-answer',exercise.answer));article.append(answer);if(known)article.append(actions(known,root));section.append(article);
      }
      root.append(section);return;
    }

    const guide=content?.moduleGuide;
    if(!guide&&!content?.code&&!content?.algorithm&&!content?.examples&&!content?.dryRun){const refs=node('details','inline-source-section inline-reference');refs.append(node('summary','','Syllabus & source material'));const body=node('div');sourceSections({...content,topicPractice:null,learningObjective:null},body);refs.append(body);root.append(refs);return;}
    const card=node('section','inline-practical');card.append(node('h3','','Try it'));
    const prompt=guide ? (item.kind==='project'?item.title:'Apply '+item.title+' to this task: '+guide.scenario) : content?.definition || item.description || 'Work through '+item.title+'. Use a small input, trace the result, and check an edge case.';
    const text=typeof prompt==='string'?prompt:String(item.title);card.append(node('p','',text.length>350?text.slice(0,347)+'...':text));
    if(guide){const checks=node('ul','practical-checks');for(const check of (guide.checklist||[]).slice(0,3))checks.append(node('li','',check));card.append(checks);}
    if(content?.examples||content?.dryRun){const example=node('div','practical-example');sourceSections({examples:content.examples||content.dryRun},example);const first=example.querySelector('details');if(first)first.open=true;card.append(example);}
    const solution=guide?{algorithm:guide.solutionSteps,code:guide.example,explanation:guide.example?.explanation}:content?.code||content?.algorithm?{algorithm:content.algorithm,code:content.code,complexity:content.complexity}:null;
    if(solution){const detail=node('details','practical-solution');detail.append(node('summary','',guide?'Show module solution & code':'Show solution & code'));if(guide)detail.append(node('p','inline-topic-muted','Module example: '+guide.title+'. Adapt it to this topic.'));const body=node('div');sourceSections(solution,body);for(const section of body.querySelectorAll(':scope > details'))section.open=true;detail.append(body);card.append(detail);}
    else card.append(node('p','inline-topic-muted','Use Google AI Mode for a worked solution, or YouTube for a walkthrough.'));
    root.append(card);
    const reference=node('details','inline-source-section inline-reference');reference.append(node('summary','','Reference & theory'));const body=node('div');sourceSections({...content,moduleGuide:null,examples:null,dryRun:null,code:null,algorithm:null,topicPractice:null,learningObjective:null},body);reference.append(body);root.append(reference);
  }
  function relatedIds(content) {
    return unique([...references(content?.relatedProblems), ...references(content?.practiceUrls), content?.practice].map(resolve).filter(item => item?.type === 'problem').map(item => item.id));
  }
  function companyName(item) {
    const guide = /company[- ]wise|company preparation|company guide/i.test([item.section, item.module].join(' ')) || (item.type !== 'problem' && (item.companies || []).some(name => name.toLowerCase() === item.title.toLowerCase()));
    return guide ? item.companies?.[0] || item.title : '';
  }
  function companySection(item, content, root, view) {
    const company = companyName(item); if (!company) return false;
    const data = getCompanyProgress(company, items, progress, { relatedIds: relatedIds(content) }); view.company = { name: company, relatedIds: data.guideIds };
    const summary = node('p', 'inline-company-count'); summary.dataset.inlineCompanyCount = company; root.append(summary);
    if (data.membershipIds.length) root.append(listSection(company + ' company question list', data.membershipIds, root, 'Questions listed for this company in the original company dataset. Completion is shared across every topic and company.'));
    if (data.guideIds.length) root.append(listSection('Source-recommended practice', data.guideIds, root, 'Questions linked by this company guide. This set may overlap the company dataset and has no stated time period.'));
    return true;
  }
  function interviewSection(content, root) {
    const questions = references(content?.interviewQuestions); if (!questions.length) return;
    const section = node('details', 'inline-source-section inline-interview-section');
    section.append(node('summary', '', 'Interview questions & worked solutions'));
    for (const [index, reference] of questions.entries()) {
      const known = resolve(reference), question = typeof reference === 'object' ? reference : { question: reference };
      const detail = node('details', 'inline-interview-question');
      const heading = node('summary');
      if (known) heading.append(checkbox(known));
      heading.append(document.createTextNode(question.question || question.title || known?.title || 'Question ' + (index + 1))); detail.append(heading);
      const answer = node('div', 'inline-interview-answer');
      sourceSections({ definition: question.answer || question.definition || question.explanation, algorithm: question.steps || question.algorithm, code: question.code || question.solutionCode, examples: question.examples, interviewNotes: question.solution || question.notes, complexity: question.complexity }, answer);
      if (known) answer.append(actions(known, root));
      detail.append(answer); section.append(detail);
    }
    root.append(section);
  }
  function notes(item, root, view) {
    const detail = node('details', 'inline-source-section inline-topic-notes'); detail.append(node('summary', '', 'My notes'));
    const label = node('label', '', 'Private study notes');
    const field = node('textarea'); field.rows = 4; field.maxLength = 20000; field.dataset.inlineNote = item.id; field.value = progress(item.id).note || '';
    field.setAttribute('aria-label', 'Notes for ' + item.title); label.append(field); detail.append(label);
    detail.append(node('small', 'inline-topic-muted', 'Saved on this browser for the current profile.'));
    field.addEventListener('input', () => { try { store.setNote(item.id, field.value); } catch (error) { onToast(error.message || 'Unable to save notes.'); } });
    for(const [key,title] of [['favorite','Save for later'],['review','Review again']]){const label=node('label','inline-topic-completion');const check=node('input');check.type='checkbox';check.dataset.inlineFlag=key;check.checked=!!progress(item.id)[key];check.addEventListener('change',()=>store[key==='favorite'?'setFavorite':'setReview'](item.id,check.checked));label.append(check,node('span','',title));detail.append(label);}
    view.note = field; root.append(detail);
  }
  function update() {
    if (destroyed) return;
    const nextAccount = store?.getState?.().user?.id || 'guest', switched = nextAccount !== account; account = nextAccount;
    for (const [container, view] of views) {
      if (!container.contains(view.root)) { views.delete(container); continue; }
      for (const checkbox of view.root.querySelectorAll('input[data-inline-complete]')) checkbox.checked = !!progress(checkbox.dataset.inlineComplete).solved;
      for(const flag of view.root.querySelectorAll('[data-inline-flag]'))flag.checked=!!progress(view.item.id)[flag.dataset.inlineFlag];
      if (view.note && (switched || document.activeElement !== view.note)) view.note.value = progress(view.item.id).note || '';
      if (view.company) {
        const data = getCompanyProgress(view.company.name, items, progress, { relatedIds: view.company.relatedIds });
        const label = view.root.querySelector('[data-inline-company-count]');
        if (label) label.textContent = `${data.solved} / ${data.total} unique questions complete · Company dataset: ${data.membershipSolved} / ${data.membershipTotal} · Source-recommended: ${data.guideSolved} / ${data.guideTotal}`;
      }
    }
  }
  async function render(item, container) {
    if (destroyed || !item || !container) return;
    const root = node('article', 'inline-topic'); root.dataset.itemId = item.id;
    const view = { root, item }; views.set(container, view); container.replaceChildren(root);
    const header = node('div', 'inline-topic-header');
    const label = node('label', 'inline-topic-completion'); label.append(checkbox(item), node('span', '', 'Complete: ' + item.title));
    header.append(label, actions(item, root)); root.append(header);
    
    const prerequisites = unique(dependencyPlan?.prerequisites?.[item.id] || []).filter(id => byId.has(id));
    if (prerequisites.length) {
      const section = node('details', 'inline-source-section inline-prerequisites'); section.append(node('summary', '', 'Recommended preparation'));
      section.append(node('p', 'inline-topic-muted', 'Earlier topics recommended for preparation; your progress remains available here.'));
      const list = node('ul', 'inline-question-list'); for (const id of prerequisites) list.append(itemRow(byId.get(id), root, { prerequisite: true })); section.append(list); root.append(section);
    }
    const loading = node('p', 'inline-topic-muted', 'Loading source material…'); loading.setAttribute('role', 'status'); root.append(loading);
    learnerProfile?.visit?.(item.id);
    let content;
    try { content = await loadContent(item.id); }
    catch (error) { if (views.get(container) === view) { loading.textContent = 'Source material could not load. Close and reopen this topic to try again.'; notes(item, root, view); } return; }
    if (destroyed || views.get(container) !== view || !container.contains(root)) return;
    loading.remove();
    if (content && Object.keys(content).length) practicalContent(item, content, root);
    else root.append(node('p', 'inline-topic-muted', item.description || 'Use Google AI Mode or YouTube above for an explanation of this topic.'));
    interviewSection(content, root);
    if (!companySection(item, content, root, view)) {
      const ids = relatedIds(content); if (ids.length) root.append(listSection('Related practice', ids, root, 'Every question uses the same completion state throughout the platform.'));
    }
    notes(item, root, view); update();
  }
  const unsubscribe = store?.subscribe?.(update);
  return { render, update, destroy() { destroyed = true; unsubscribe?.(); views.clear(); } };
}
