import {exportLibraryNotebook,importLibraryNotebook,libraryStatistics} from './library-vault.js';
import { loadCatalog, loadContent, getFacets } from './catalog.js';
import { createStore, localDate } from './store.js';
import { icon } from './icons.js';
import {mountCompletionIndicators} from './completion-indicators.js';
import { openAccount } from './auth.js';
import { renderContent } from './reader.js';
import { buildJourney, getStageForItem } from './journey.js';
import { mountTools } from './tools.js';
import { mountCertificates } from './certificate.js';
import { mountTheme } from './theme.js';
import { mountTorch } from './torch.js';
import {exportReading,importReading,readingSummary,readingAccount} from './library-state.js';
import { mountCommunity } from './community.js';
import { loadEcosystem } from './ecosystem.js';
import { createLearnerProfile } from './profile.js';
import { mountExperience } from './experience.js';
import { mountWorkspace } from './workspace.js';
import { buildLearningPaths, studyLinks } from './learning-path.js';
import { buildDependencyPlan } from './dependencies.js';
import {buildPatternWorkspace} from './pattern-workspace.js';
import { getCompanyProgress } from './company-progress.js';
import { buildAIPrompt } from './tools.js';
import { mountGoogleAIPopup } from './google-ai-popup.js';
import { selectedStack, renderStackWorkspace, buildFullStackOrder } from './stack-workspace.js';
import { mountCareer } from './career.js';
import {SUBJECTS,PROBLEM_SUBJECTS,subjectRoute,currentSubject} from './subjects.js';
import {buildInterviewGroups,renderInterviewWorkspace} from './interview-workspace.js';

import {buildInterviewBank,interviewQuestionLinks,QUESTION_TYPES} from './interview-questions.js';
import {progressOverview,renderProgressOverview} from './progress-overview.js';
import {buildContributions,renderContributionCalendar} from './contributions.js';
import {syllabusCategory} from './syllabus-categories.js';
import {createSearchFallback,searchFallbackLink} from './search-fallback.js';

const $ = selector => document.querySelector(selector);
const $$ = selector => [...document.querySelectorAll(selector)];
const escape = value => String(value ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const number = value => Number(value || 0).toLocaleString();
const safeURL = value => { try { const url = new URL(value); return ['https:', 'http:'].includes(url.protocol) ? url.href : ''; } catch { return ''; } };
const views = {
  'problem-solving':{name:'Problem Solving',title:'Problem Solving',description:'Your step-by-step problem-solving syllabus.',table:'Problem Solving',hint:''},
  fullstack:{name:'Full Stack workspace',title:'Your technology stack. Your syllabus.',description:'Choose a stack. Build, test, and track your work.',table:'Technology syllabus',hint:'One checklist, with progress shared across every syllabus.'},
  search:{name:'Search',title:'Find your next topic.',description:'Search all platform resources.',table:'Search results',hint:''},
  home:{name:'Home',title:'Your next step, made clear.',description:'Placement preparation, all together.',table:'Your workspace',hint:''},
  jobs:{name:'Jobs',title:'Your next opportunity.',description:'Official career resources and role preparation.',table:'Career resources',hint:''},
  profile:{name:'Profile',title:'Your preparation profile.',description:'Your goals and progress.',table:'Your progress',hint:''},
  journey: {name:'Preparation journey',title:'Your preparation. <span>Step by step.</span>',description:'Learn the foundations, understand patterns, apply them, and prepare for your role.',table:'Your learning workspace',hint:'Your original learning material, with a shared set of study actions.'},
  catalog: {name:'All resources',title:'Your complete preparation library.',description:'Every original lesson, concept, pattern, problem, and company resource. Use the roadmap when you want a guided starting point.',table:'All learning & practice resources',hint:'Read, watch, practice, ask AI, and take notes from any item.'},
  practice: {name:'Practice',title:'Make progress. <span>One problem at a time.</span>',description:'A clear path from learning the basics to feeling interview ready.',table:'Your practice space',hint:'Find your next challenge. Keep everything in one place.'},
  learn: {name:'Learning paths',title:'Understand the why. <span>Then write the code.</span>',description:'Explore foundations, patterns, and concepts at your own pace.',table:'Your learning library',hint:'Open a lesson to read, watch, take notes, and track completion.'},
  companies: {name:'Company preparation',title:'Prepare with purpose. <span>Focus on your next role.</span>',description:'Company collections, brought together with your existing practice progress.',table:'Company problem collection',hint:'Choose a company to focus your practice. Data comes from the existing archive.'},
  interview: {name:'Interview preparation',title:'Practice with intention. <span>Walk in with confidence.</span>',description:'A focused selection of interview essentials, with all your progress in one place.',table:'Interview essentials',hint:'Work through the collection, save useful problems, and revisit what needs practice.'},
  saved: {name:'Saved for later',title:'Good finds. <span>Ready when you are.</span>',description:'Your saved problems, lessons, and concepts, together in one place.',table:'Your saved collection',hint:'A personal reading and practice list. Save any item using its bookmark.'},
  progress: {name:'My progress',title:'Look how far you have come. <span>Keep your momentum.</span>',description:'Every completed problem and lesson is a step forward. This is your journey.',table:'Your completed work',hint:'Review your completed problems and lessons, or flag something to revisit.'},
  leaderboard: {name:'Leaderboard',title:'A little shared motivation. <span>A lot of personal progress.</span>',description:'Track your progress alongside the Getpath community.',table:'Your practice space',hint:''}
};
let items = [], byId = new Map(), meta, store, snapshot, filtered = [], selectedId = null;
let route = {view:'home',stage:'starting',status:'all',page:1}, pageSize = 15, toastTimer, searchTimer, lastLeaderboardUser, facetView;
const viewFacets = new Map();
let stages=[], stageSets=new Map(), groupSets=new Map(), studyTools, community, certificates, dailyId, learnerProfile, experience, topicWorkspace, career, themeController, ecosystem, inlineTopic, dependencyPlan, expandedId;
const searchIndex = new Map();
let topicTree, patternWorkspace;
let fullstackOrder=new Map();
let interviewGroups=[],interviewSets=new Map(),interviewBank;
let onMissingSearch=()=>false;
let contributionYear=new Date().getFullYear();
const moduleStarts=new Map();
const progress = id => snapshot?.items[id] || {};
function hydrateIcons(root = document) { root.querySelectorAll('[data-icon]').forEach(el => { el.innerHTML = icon(el.dataset.icon); }); }
function toast(message) { clearTimeout(toastTimer); $('#toast').textContent = message; $('#toast').hidden = false; toastTimer = setTimeout(() => { $('#toast').hidden = true; }, 4500); }
function empty(title, message, action = '') { return `<div class="empty-state">${icon('leaf')}<strong>${escape(title)}</strong><p>${escape(message)}</p>${action}</div>`; }
function collectionName(id) { return meta?.collections.find(c => c.id === id)?.name || id; }
function difficultyBadge(value) { return `<span class="difficulty ${String(value).toLowerCase()}">${escape(value)}</span>`; }
function migrateInterviewRoute(next) {
  if(next.view==='interview'||next.view==='journey'&&next.stage==='interview'){
    next.view='interview';next.stage='interview';
    const legacy={'interview-fullstack':'fullstack','interview-worked':'aptitude','interview-concepts':'foundations','interview-essentials':'practice'};
    if(legacy[next.group])next.group=legacy[next.group];else if(next.group?.startsWith('interview-'))next.group='practice';
  }
}
function readRoute() {
  const params = new URLSearchParams(location.hash.replace(/^#/, ''));
  const next = {view:Object.hasOwn(views,params.get('view')) ? params.get('view') : 'home',status:['all','solved','unsolved','review'].includes(params.get('status')) ? params.get('status') : 'all',page:Math.max(1,parseInt(params.get('page'),10)||1)};
  for (const key of ['stack','stage','group','module','category','questionType','q','difficulty','topic','company','collection','sort','period']) if (params.get(key)) next[key] = params.get(key);
  if(next.view==='fullstack'||next.view==='journey'&&next.stage==='fullstack'){next.view='fullstack';next.stage='fullstack';}
  migrateInterviewRoute(next);
  if(next.view==='journey'&&!stages.some(stage=>stage.id===next.stage))next.stage='starting';
  if(next.view==='journey'&&next.stage==='starting'&&!next.group)next.group='aptitude';
  if(next.group&&!(next.view==='interview'?interviewGroups:currentStage(next).groups).some(group=>group.id===next.group))delete next.group;
  return next;
}
function writeRoute(patch, {reset = false, replace = true, scroll = false} = {}) {
  clearTimeout(searchTimer);
  const next = {...(reset ? {view:'journey',stage:'starting',status:'all',page:1} : route), ...patch};
  migrateInterviewRoute(next);
  if(next.view==='journey'&&next.stage==='starting'&&!next.group)next.group='aptitude';
  if(next.view==='fullstack')next.stage='fullstack';
  if (!('page' in patch)) next.page = 1;
  const params = new URLSearchParams();
  for (const key of ['view','stack','stage','group','module','category','questionType','q','difficulty','topic','company','collection','period','status','sort','page']) if (next[key] && !(key === 'status' && next[key] === 'all') && !(key === 'page' && next[key] === 1)) params.set(key, next[key]);
  if (replace) history.replaceState(null,'',`#${params}`); else history.pushState(null,'',`#${params}`);
  route = next; render();
  if (scroll) $('#workspace').scrollIntoView({behavior:'smooth',block:'start'});
}
function currentStage(state=route){return stages.find(stage=>stage.id===state.stage)||stages[0];}
function currentGroup(){return currentStage()?.groups.find(group=>group.id===route.group)||null;}
function companyStats(item){
  if(!route.company)return {};
  const entries=item.companyStats?.[route.company]||{};
  if(route.period)return entries[route.period]||{};
  if(entries.all)return entries.all;
  const values=Object.values(entries), frequencies=values.map(value=>value.frequency).filter(value=>value!=null),acceptances=values.map(value=>value.acceptance).filter(value=>value!=null);
  return {frequency:frequencies.length?Math.max(...frequencies):null,acceptance:acceptances.length?Math.max(...acceptances):null};
}
function nextJourneyItem(){const stage=currentStage();if(!stage)return null;const ids=[...new Set((currentGroup()?.itemIds||stage.primaryItemIds||stage.itemIds).flatMap(id=>dependencyPlan?.leaves(id)||[id]))];return ids.map(id=>byId.get(id)).find(item=>item&&!progress(item.id).solved&&(dependencyPlan.prerequisites[item.id]||[]).every(parent=>progress(parent).solved))||ids.map(id=>byId.get(id)).find(item=>item&&!progress(item.id).solved)||null;}
function selectJourneyGroup(group){
  const found=currentStage().groups.find(entry=>entry.id===group);
  const patch={group:found?.id||'',company:'',q:'',topic:'',difficulty:'',collection:'',period:'',status:'all'};
  if(currentStage().id==='companies'&&found?.id!=='company-guides'&&found){const companies=getFacets(items).companies;if(companies.includes(found.title))patch.company=found.title;}
  writeRoute(patch,{scroll:true});
}
function renderJourney(){
 const active=route.view==='journey';$('#journey-section').hidden=!active;$('#stage-controls').hidden=!active;if(!active)return;
 const stage=currentStage(),subject=currentSubject(route),patterns=stage.id==='patterns';
 $('#journey-steps').innerHTML='<a class="workspace-back" href="#view=problem-solving">Problem Solving</a><label class="subject-picker">Subject<select id="subject-select">'+PROBLEM_SUBJECTS.map((entry,index)=>'<option value="'+entry.id+'" '+(entry.id===subject.id?'selected':'')+'>'+(index+1)+'. '+escape(entry.title)+'</option>').join('')+'</select></label>';
 $('#subject-select').onchange=event=>writeRoute(subjectRoute(SUBJECTS.find(entry=>entry.id===event.target.value)),{reset:true,replace:false});
 const group=currentGroup(),ids=group?.learningIds||group?.itemIds||stage.itemIds,leaves=[...new Set(ids.flatMap(id=>dependencyPlan.leaves(id)))],done=leaves.filter(id=>progress(id).solved).length;
 let introduction='<div class="compact-path"><span>'+escape(group?.title||stage.title)+'</span><span>'+number(done)+' / '+number(leaves.length)+' learned</span></div>';
 if(patterns){
  const problemIds=group?.problemIds||[...new Set(patternWorkspace.groups.flatMap(entry=>entry.problemIds))],solved=problemIds.filter(id=>progress(id).solved).length;
  introduction+='<div class="pattern-summary"><span>'+(problemIds.length?number(solved)+' / '+number(problemIds.length)+' LeetCode problems solved':'No linked LeetCode problems in the source data')+'</span><span>'+(group?'Pattern '+group.step+' of '+patternWorkspace.groups.length:'Choose a pattern below &middot; Follow the numbered order')+'</span></div>';
  if(group){const previous=patternWorkspace.groups[group.step-2],next=patternWorkspace.groups[group.step];introduction+='<nav class="pattern-navigation" aria-label="Pattern learning path"><button type="button" data-journey-group="">All patterns</button><button type="button" '+(previous?'data-journey-group="'+escape(previous.id)+'"':'disabled')+'>&larr; Previous pattern</button><button type="button" '+(next?'data-journey-group="'+escape(next.id)+'"':'disabled')+'>Next pattern &rarr;</button></nav>';}
 }
 $('#stage-introduction').innerHTML=introduction;
 const selected=$('#journey-group-filter');selected.innerHTML='<option value="">'+(patterns?'All patterns &middot; learning order':'All topics in this subject')+'</option>'+stage.groups.filter(entry=>entry.available).map(entry=>'<option value="'+escape(entry.id)+'">'+(patterns?entry.step+'. ':'')+escape(entry.title)+'</option>').join('');selected.value=route.group||'';selected.hidden=stage.id==='starting';
 const label=document.querySelector('label[for="journey-group-filter"]');label.hidden=selected.hidden;label.textContent=patterns?'Pattern':'Syllabus';$('#next-lesson-button').disabled=!nextJourneyItem();
}
function renderContextCounts(){if(route.view==='interview'){const questions=(interviewGroups.find(group=>group.id===route.group)?.itemIds||[]).flatMap(id=>interviewBank.byTopic.get(id)||[]),checks=learnerProfile.getState().interviewChecks;$('#completed-count').textContent=number(questions.filter(question=>checks[question.id]?.checked).length);$('#review-count').textContent='0';return;}const ids=items.filter(matchesView).map(item=>item.id);$('#completed-count').textContent=number(ids.filter(id=>progress(id).solved).length);$('#review-count').textContent=number(ids.filter(id=>progress(id).review).length);}

function routeForItem(item){
 item=byId.get(item.rootTopicId)||item;
 const pattern=patternWorkspace?.byItem.get(item.id);if(pattern)return {view:'journey',stage:'patterns',group:pattern.id,status:'all',page:1};
 if(item.collections.includes('fullstack'))return {view:'fullstack',stage:'fullstack',group:'fullstack-module-'+item.moduleId,status:'all',page:1};
 const stage=getStageForItem(item,stages);const group=stage?.groups.find(group=>group.itemIds.includes(item.id));
 return stage?{view:'journey',stage:stage.id,group:group?.id,status:'all',page:1}:{view:'catalog',status:'all',page:1};
}
function openAnyItem(itemOrId,options={}){
 const item=typeof itemOrId==='string'?byId.get(itemOrId):itemOrId;if(!item)return;if(item.type==='problem'){const url=studyLinks(item).leetcode;if(url)window.open(url,'_blank','noopener,noreferrer');else toast('This problem has no LeetCode URL in the catalog.');return;}selectedId=item.id;
 const root=byId.get(item.rootTopicId)||item;
 if(!['fullstack','journey','catalog','practice','learn','companies','interview','saved','progress'].includes(route.view)||!matchesView(root)){route=routeForItem(item);}
 if(/company/i.test(item.section||'')&&item.type!=='problem'){const group=currentStage({stage:'companies'}).groups.find(group=>group.id!=='company-guides'&&group.itemIds.includes(item.id));route={view:'journey',stage:'companies',group:group?.id,status:'all',page:1};}
 applyFilters();if(!filtered.some(entry=>entry.id===item.id)){route={...routeForItem(item),q:'',status:'all'};applyFilters();}
 const index=filtered.findIndex(entry=>entry.id===item.id);route.page=index<0?1:Math.floor(index/pageSize)+1;
 const params=new URLSearchParams();for(const key of ['view','stack','stage','group','module','category','questionType','collection','company','q','status','page'])if(route[key])params.set(key,route[key]);history.replaceState(null,'','#'+params);
 learnerProfile?.visit(item.id);render();requestAnimationFrame(()=>[...document.querySelectorAll('#catalog-body tr[data-id]')].find(row=>row.dataset.id===item.id)?.scrollIntoView({behavior:'smooth',block:'nearest'}));
}
function navigateExperience(patch){writeRoute(patch,{reset:true,replace:false});if(patch.view==='leaderboard')void loadLeaderboard();window.scrollTo({top:0,behavior:'smooth'});}
function matchesView(item) {
  if(route.view==='journey'&&route.stage==='patterns'&&!route.group)return patternWorkspace.overviewIds.has(item.id);
  const root=byId.get(item.rootTopicId)||item;
  switch (route.view) {
    case 'fullstack': return root.collections.includes('fullstack')&&selectedStack(route).modules.includes(root.moduleId)&&(!route.group||groupSets.get('fullstack:'+route.group)?.has(root.id));
    case 'journey': return (route.group?groupSets.get(currentStage().id+':'+route.group):stageSets.get(currentStage().id))?.has(root.id);
    case 'catalog': return true;
    case 'practice': return item.type === 'problem';
    case 'learn': return item.type !== 'problem';
    case 'companies': return item.type === 'problem' && item.companies.length > 0;
    case 'interview': return interviewSets.get(route.group)?.has(item.id)||false;
    case 'saved': return progress(item.id).favorite;
    case 'progress': return progress(item.id).solved;
    default: return item.type === 'problem';
  }
}
function applyFilters() {
  const words = String(route.q || '').toLowerCase().trim().split(/\s+/).filter(Boolean);
  filtered = items.filter(item => {
    if (!matchesView(item)) return false;
    if(route.category&&(route.view==='fullstack'&&route.group||route.view==='interview'&&route.module)&&syllabusCategory(item,byId)!==route.category)return false;
    if (route.collection && !item.collections.includes(route.collection)) return false;
    if (route.difficulty && item.difficulty !== route.difficulty) return false;
    if (route.topic && !item.topics.includes(route.topic) && !item.patterns.includes(route.topic) && !(item.sourcePatterns||[]).includes(route.topic)) return false;
    if (route.company && !item.companies.includes(route.company)) return false;
    if(route.period&&route.company&&item.type==='problem'&&!item.companyPeriods?.[route.company]?.includes(route.period))return false;
    if(route.view==='interview')return !route.module||item.moduleId===route.module;
    const state = progress(item.id);
    if(route.status==='solved'&&!state.solved||route.status==='unsolved'&&state.solved||route.status==='review'&&!state.review)return false;
    return words.every(word => (searchIndex.get(item.id)||'').includes(word));
  });
  if(route.view==='journey'&&route.stage==='patterns'){const order=currentGroup()?.positions||patternWorkspace.positions;filtered.sort((a,b)=>(order.get(a.id)??999999)-(order.get(b.id)??999999));}
  else if(route.view==='fullstack'||route.view==='interview'&&route.group==='fullstack'){filtered.sort((a,b)=>(fullstackOrder.get(a.id)??999999)-(fullstackOrder.get(b.id)??999999));}
  else if(route.view==='journey'||route.view==='interview'){filtered.sort((a,b)=>(dependencyPlan?.position[a.id]??999999)-(dependencyPlan?.position[b.id]??999999));}
  else if (route.sort === 'title') filtered.sort((a,b)=>a.title.localeCompare(b.title));
  else if (route.sort === 'recent') filtered.sort((a,b)=>(Date.parse(progress(b.id).solvedAt)||0)-(Date.parse(progress(a.id).solvedAt)||0));
  else if(route.sort==='frequency'||route.sort==='acceptance')filtered.sort((a,b)=>(companyStats(b)[route.sort]??-1)-(companyStats(a)[route.sort]??-1));
  else if((route.view==='journey'||route.view==='fullstack')&&(!route.sort||route.sort==='recommended')){const order=new Map((currentGroup()?.itemIds||currentStage().itemIds).map((id,i)=>[id,i]));filtered.sort((a,b)=>(order.get(a.id)??99999)-(order.get(b.id)??99999));}
  else if (route.sort === 'difficulty') { const order = ['Easy','Beginner','Medium','Intermediate','Hard','Advanced']; filtered.sort((a,b)=>order.indexOf(a.difficulty)-order.indexOf(b.difficulty)); }
  else if (route.collection === 'beginner' || route.view === 'practice' && !route.collection) filtered.sort((a,b)=>(a.beginnerOrder ?? 9999)-(b.beginnerOrder ?? 9999));
  if(route.view==='interview'){
    const checks=learnerProfile.getState().interviewChecks;
    filtered=filtered.flatMap(item=>(interviewBank.byTopic.get(item.id)||[])
      .filter(question=>(!route.questionType||question.type===route.questionType)&&words.every(word=>(question.title+' '+(searchIndex.get(item.id)||'')).toLowerCase().includes(word)))
      .map(question=>({...item,...question,questionType:question.type,type:'interview-question',sourceTitle:item.title})))
      .filter(question=>route.status==='solved'?checks[question.id]?.checked:route.status==='unsolved'?!checks[question.id]?.checked:route.status!=='review');
  }
}
function renderFilters() {
  $('#sort-filter').closest('label').hidden=route.view==='journey'&&route.stage==='patterns';
  const coding=['practice','companies'].includes(route.view)||route.view==='journey'&&['practice','companies'].includes(route.stage)||route.view==='interview'&&['practice','companies'].includes(route.group);
  $('#difficulty-filter').closest('label').hidden=!coding;
  $('#topic-filter').closest('label').hidden=!coding&&route.view!=='catalog';
  $('#collection-filter').closest('label').hidden=!coding;
  $('#company-filter').closest('label').hidden=!coding;
  $('#period-filter').closest('label').hidden=!coding||!route.company;
  $('#sort-filter').closest('label').hidden=true;
  $('#status-filter').closest('label').hidden=false;
  const facetKey=route.view==='interview'?route.view+':'+(route.group||''):route.view==='journey'?route.view+':'+currentStage().id+':'+(route.group||''):route.view;
  if(facetView!==facetKey){
    facetView=facetKey;
    let facets=viewFacets.get(facetKey);
    if(!facets){const base=['saved','progress'].includes(route.view)?items:items.filter(matchesView);facets=getFacets(base);viewFacets.set(facetKey,facets);}
    const options=(values,blank)=>'<option value="">'+blank+'</option>'+values.map(value=>'<option value="'+escape(value)+'">'+escape(value)+'</option>').join('');
    $('#topic-filter').innerHTML=options([...new Set([...facets.topics,...facets.patterns])].sort((a,b)=>a.localeCompare(b)),'Topics & patterns');
    $('#company-filter').innerHTML=options(facets.companies,'All companies');
    $('#difficulty-filter').innerHTML=options(facets.difficulties,'Difficulty');
    $('#collection-filter').innerHTML='<option value="">All collections</option>'+meta.collections.filter(c=>facets.collections.includes(c.id)).map(c=>'<option value="'+escape(c.id)+'">'+escape(c.name)+'</option>').join('');
  }
  for(const [key,id] of [['collection','collection-filter'],['difficulty','difficulty-filter'],['topic','topic-filter'],['company','company-filter']]){if(route[key]&&![...$('#'+id).options].some(option=>option.value===route[key])){const option=document.createElement('option');option.value=route[key];option.textContent=(key==='collection'?collectionName(route[key]):route[key])+' (outside this view)';option.disabled=true;$('#'+id).append(option);}}

  const mapping = {q:'search-input',difficulty:'difficulty-filter',topic:'topic-filter',company:'company-filter',collection:'collection-filter',sort:'sort-filter',status:'status-filter',period:'period-filter'};
  for (const [key,id] of Object.entries(mapping)) { const input=$(`#${id}`); const value=route[key] || (key==='status'?'all':key==='sort'?'recommended':''); if(input.value!==value) input.value=value; }
  $$('.catalog-tab').forEach(button=>{const active=button.dataset.status===route.status;button.classList.toggle('active',active);button.setAttribute('aria-pressed',String(active));});
  const chips = ['collection','company','topic','difficulty','period','platform','q'].filter(key=>route[key]);
  $('#active-filters').hidden = !chips.length;
  $('#active-filters').innerHTML = chips.map(key=>`<button class="filter-chip" data-clear="${key}" aria-label="Remove ${escape(key)} filter">${escape(key==='collection'?collectionName(route[key]):route[key])}${icon('close')}</button>`).join('') + (chips.length ? '<button class="clear-filters" data-clear="all">Clear filters</button>' : '');
}
function renderTable(){
 applyFilters();const totalPages=Math.max(1,Math.ceil(filtered.length/pageSize));route.page=Math.min(totalPages,Math.max(1,route.page));const start=(route.page-1)*pageSize,visible=filtered.slice(start,start+pageSize);
 $('#catalog-count').textContent=number(filtered.length);
 const renderRow=item=>{
  if(item.type==='interview-question')return renderInterviewRow(item);
  const patternView=route.view==='journey'&&route.stage==='patterns',pattern=patternView?patternWorkspace.byItem.get(item.rootTopicId||item.id):null;
  const parentIds=pattern&&item.id===pattern.primaryId?pattern.prerequisites:patternView&&item.type==='problem'&&currentGroup()?[currentGroup().primaryId]:(dependencyPlan.prerequisites[item.id]||[]);
  const state=progress(item.id),children=dependencyPlan.children[item.id]||[],leaves=dependencyPlan.leaves(item.id),done=leaves.filter(id=>progress(id).solved).length,links=studyLinks(item,{interview:route.view==='interview'}),parents=[...new Map(parentIds.map(id=>byId.get(id)).filter(Boolean).map(parent=>{const moduleStart=parent.moduleId&&item.moduleId&&parent.moduleId!==item.moduleId?moduleStarts.get(parent.moduleId):null;return moduleStart?[moduleStart.id,{...moduleStart,title:moduleStart.moduleTitle}]:[parent.id,parent];})).values()];
  const company=item.type!=='problem'&&/company/i.test(item.section||'')?getCompanyProgress(item.companies[0]||item.title,items,progress):null;
  const context=patternView?(item.type==='problem'?[item.difficulty,currentGroup()?.title].filter(Boolean).join(' · '):item.parentTopicId?byId.get(item.parentTopicId)?.title:route.group?'Learn the pattern':'Pattern '+pattern?.step):item.parentTopicId?byId.get(item.parentTopicId)?.title:[item.moduleTitle||item.section,item.submodule].filter(Boolean).join(' · ');
  const patternPractice=patternView&&!route.group&&pattern?'<button type="button" class="pattern-practice-link" data-journey-group="'+escape(pattern.id)+'">'+(pattern.problemIds.length?pattern.problemIds.filter(id=>progress(id).solved).length+' / '+pattern.problemIds.length+' LeetCode solved':'Open pattern')+' <span aria-hidden="true">&rarr;</span></button>':'';
  const title=patternView&&!route.group&&pattern?'<button type="button" class="problem-title pattern-name-link" data-journey-group="'+escape(pattern.id)+'">'+escape(item.title)+'</button>':links.leetcode?'<a class="problem-title topic-leaf" href="'+escape(links.leetcode)+'" target="_blank" rel="noopener noreferrer">'+escape(item.title)+'</a>':company?'<button class="problem-title topic-leaf" data-action="detail" data-id="'+escape(item.id)+'" title="View company questions">'+escape(item.title)+'</button>':'<span class="problem-title topic-leaf">'+escape(item.title)+'</span>';
  return `<tr data-id="${escape(item.id)}" role="row" class="topic-row ${state.solved?'completed':''} ${selectedId===item.id?'focused-topic':''}"><td role="cell" class="check-cell"><label class="topic-check-target"><input class="solve-checkbox" type="checkbox" data-action="solve" data-id="${escape(item.id)}" ${state.solved?'checked':''} aria-label="Mark ${escape(item.title)}${children.length?' and its subtopics':''} learned"></label></td><td role="cell" class="topic-name-cell">${title}${patternPractice}${context?'<span class="topic-context">'+escape(context)+'</span>':''}${children.length?'<span class="subtopic-count">'+done+'/'+leaves.length+' subtopics learned</span>':''}${company?'<span class="subtopic-count">'+company.solved+'/'+company.total+' questions solved</span>':''}</td><td role="cell" class="prerequisite-cell" data-label="Learn first">${parents.length?parents.map(parent=>'<button class="prerequisite-link '+(progress(parent.id).solved?'learned':'')+'" data-prerequisite="'+escape(parent.id)+'" title="Recommended prerequisite">'+(progress(parent.id).solved?'&#10003; ':'')+escape(parent.title)+'</button>').join(''):'<span class="path-start">Start here</span>'}</td><td role="cell" class="resources-cell"><div class="row-actions"><a href="${escape(links.ai)}" data-google-ai data-solution-context="${escape(links.solution||'')}" target="_blank" rel="noopener noreferrer" title="Open Google AI Mode in a popup">Google AI Mode</a><a href="${escape(links.youtube)}" target="_blank" rel="noopener noreferrer">YouTube</a>${links.solution?'<a class="solution-reference-link" href="'+escape(links.solution)+'">Solution</a>':''}${links.leetcode?'<a href="'+escape(links.leetcode)+'" target="_blank" rel="noopener noreferrer" title="Open the original LeetCode problem">LeetCode</a>':''}</div></td></tr>`;
 };
 $('#catalog-body').innerHTML=visible.length?visible.map(item=>renderRow(item)).join(''):'<tr><td colspan="4"><div class="empty-state"><strong>No matching topics</strong>'+searchFallbackLink(route.q,{context:currentSubject(route)?.title||views[route.view]?.name||'Learning'})+'<button class="button button-white" data-empty-reset>Clear filters</button></div></td></tr>';
 for(const input of document.querySelectorAll('#catalog-body input[data-action=solve]')){const leaves=dependencyPlan.leaves(input.dataset.id);input.indeterminate=leaves.length>1&&!input.checked&&leaves.some(id=>progress(id).solved);}
 $('#results-summary').textContent=filtered.length?(start+1)+'-'+Math.min(start+pageSize,filtered.length)+' of '+number(filtered.length)+(route.view==='interview'?' questions':' topics'):'0 '+(route.view==='interview'?'questions':'topics');$('#page-indicator').textContent=route.page+' / '+number(totalPages);$('#previous-page').disabled=route.page<=1;$('#next-page').disabled=route.page>=totalPages;$('#random-button').disabled=!filtered.length;
}
function renderStats() {
  const problems=items.filter(item=>item.type==='problem'), solved=problems.filter(item=>progress(item.id).solved), records=items.map(item=>progress(item.id));
  const done=records.filter(record=>record.solved).length, saved=records.filter(record=>record.favorite).length, reviewed=records.filter(record=>record.review).length;
  $('#nav-total').textContent=number(meta.total);$('#nav-saved').textContent=number(saved);$('#completed-count').textContent=number(done);$('#review-count').textContent=number(reviewed);
  $('#stat-solved').textContent=number(done);$('#stat-total').textContent=`/ ${number(meta.total)}`;
  $('#stat-solved-foot').textContent=`${number(solved.length)} problems / ${number(done-solved.length)} learning items`;
  $('#stat-streak').textContent=number(snapshot.streak);$('#stat-streak-foot').textContent=snapshot.streak?'Keep your momentum going':'Show up for yourself';
  const todayCount=(snapshot.activity[localDate()]||[]).length, goal=snapshot.preferences.dailyGoal;
  $('#stat-today').textContent=number(todayCount);$('#stat-goal').textContent=`/ ${goal} completed`;
  $('#goal-progress').style.width=`${Math.min(100,todayCount/goal*100)}%`;
  const scope=route.view==='journey'?items.filter(item=>(route.group?groupSets.get(currentStage().id+':'+route.group):stageSets.get(currentStage().id)).has(item.id)):items;
  const complete=scope.filter(item=>progress(item.id).solved).length,total=scope.length;
  $('#ring-count').textContent=number(complete);$('#ring-caption').textContent='of '+number(total)+' items completed';$('#insight-heading').textContent=route.view==='journey'?'This step, at a glance':'Your whole journey';$('#progress-ring').style.setProperty('--percent',(total?complete/total*100:0)+'%');
  $('#progress-ring').setAttribute('aria-label',complete+' of '+total+' resources completed');
  $('#difficulty-progress').innerHTML=[['lesson','Lessons'],['concept','Concepts'],['problem','Problems']].map(([type,label])=>{const group=scope.filter(item=>item.type===type),count=group.filter(item=>progress(item.id).solved).length;return group.length?'<div class="difficulty-row"><span>'+label+'</span><div class="difficulty-track"><span style="width:'+(count/group.length*100)+'%"></span></div><span>'+count+' / '+group.length+'</span></div>':'';}).join('');
  $('#progress-caption').textContent=complete?((complete/(total||1)*100).toFixed(1)+'% of these resources completed'):'Learn at your pace. Every step stays connected.';
  const today=new Date(), monday=new Date(today);monday.setDate(today.getDate()-((today.getDay()+6)%7));let weekly=0;
  $('#week-activity').innerHTML=Array.from({length:7},(_,i)=>{const date=new Date(monday);date.setDate(monday.getDate()+i);const key=localDate(date),count=(snapshot.activity[key]||[]).length;weekly+=count;const isToday=key===localDate();return `<div class="activity-day ${count?'active':''} ${isToday?'today':''} ${key>localDate()?'future':''}" aria-label="${escape(date.toLocaleDateString(undefined,{weekday:'long',month:'short',day:'numeric'}))}: ${count} completions"><span class="activity-block" title="${key}: ${count} completed">${count||''}</span><span>${['M','T','W','T','F','S','S'][i]}</span></div>`;}).join('');
  $('#activity-caption').textContent=weekly?`${weekly} completion${weekly===1?'':'s'} this week. Keep it up.`:'Your next step starts today.';
  $('#week-label').textContent=`${monday.toLocaleDateString(undefined,{month:'short',day:'numeric'})} – ${new Date(monday.getFullYear(),monday.getMonth(),monday.getDate()+6).getDate()}`;
  const sync=snapshot.sync;$('#save-state').classList.toggle('error',['error','offline'].includes(sync.status));
  $('#save-state').innerHTML=`<i></i>${escape(!sync.storageAvailable?'Export to keep your progress':sync.status==='syncing'?'Syncing coding progress…':sync.status==='synced'?'Coding progress synced':sync.status==='error'||sync.status==='offline'?'Saved here · sync unavailable':'Saved on this device')}`;
  $('#save-state').title=sync.message||'';$('#storage-caption').textContent=sync.storageAvailable===false?'Storage is unavailable in this browser. Export your progress before closing this page.':snapshot.user?'Coding completions and favorites sync to your account. Learning, notes, and review flags stay on this device.':'Progress saves automatically on this device. Sign in to sync supported coding progress.';
  $('#sync-button-label').textContent=snapshot.user?'Sync progress':'Sign in to sync';$('#sync-button').disabled=sync.status==='syncing';
  $('#profile-name').textContent=snapshot.user?.name||'Your workspace';$('#profile-caption').textContent=snapshot.user?'Your preparation account':'Practice at your own pace';$('#profile-avatar').textContent=(snapshot.user?.name||'You').slice(0,1).toUpperCase();
}
function render() {
  if (!store) return;
  snapshot=store.getState();
  const view={...(views[route.view]||views.journey)};
  if(route.view==='journey'){const stage=currentStage();view.name='Step '+stage.step+' · '+stage.title;view.title='<span class="heading-step">STEP '+stage.step+'</span> '+escape(stage.title);view.description=stage.description;view.table=currentGroup()?.title||stage.title;view.hint=currentGroup()?.description||'Choose a subject below, then learn, practice, and track each item with the same study actions.';}
  if(route.view==='interview')view.table=(interviewGroups.find(group=>group.id===route.group)?.title||'Interview Workspace')+' · Interview questions';
  $('#page-title').innerHTML=view.title;$('#page-description').textContent=view.description;$('#breadcrumb-current').textContent=view.name;
  document.title=`${view.name} · Getpath — Learn, Practice & Prepare`;
  $('#workspace-title').innerHTML=`${escape(view.table)} <span class="count-badge" id="catalog-count">—</span>`;$('#workspace-description').textContent=view.hint;
  $$('[data-view]').forEach(link=>{const active=link.dataset.view===route.view;link.classList.toggle('active',active);if(active)link.setAttribute('aria-current','page');else link.removeAttribute('aria-current');});
  $('#paths-section').hidden=true;renderJourney();renderInterviewWorkspace({route,groups:interviewGroups,bank:interviewBank,profile:learnerProfile.getState(),items});renderStackWorkspace({route,items,stages,getProgress:progress,learningPaths:dependencyPlan});document.querySelectorAll('[data-workspace-link]').forEach(link=>link.classList.toggle('selected',link.dataset.workspaceLink===(route.view==='fullstack'?'fullstack':route.view==='interview'?'interview':'journey')));$('#practice-screen>.page-heading').hidden=route.view==='fullstack';$('.daily-card').hidden=route.view==='journey'&&['starting','foundations','patterns'].includes(currentStage().id);
  const leaderboard=route.view==='leaderboard';$('#workspace').hidden=leaderboard||route.view==='interview'&&!route.group;$('#leaderboard-panel').hidden=!leaderboard;
  renderStats();renderFilters();renderContextCounts();if(leaderboard)renderGlobalProgress();else renderTable();renderCompanyApplication();updateDetailState();experience?.render(route);
  $('#catalog-table thead th:nth-child(2)').textContent=route.view==='interview'?'Interview question':route.view==='journey'&&route.stage==='patterns'?(route.group?'Topic / LeetCode problem':'Pattern ? learning order'):'Topic';
  renderCertificateActions();certificates?.refresh();
}
function renderCertificateActions(){
 if(!certificates)return;
 let host=$('#certificate-actions');if(!host){host=document.createElement('div');host.id='certificate-actions';host.className='certificate-entry-bar';$('#workspace .workspace-heading').after(host);}
 const targets=[];
 if(route.view==='fullstack'){targets.push([selectedStack(route).id,'Phase certificate']);if(route.group?.startsWith('fullstack-module-'))targets.push(['module:'+route.group.replace('fullstack-module-',''),'Subject certificate']);}
 else if(route.view==='journey')targets.push(['subject:'+currentSubject(route).id,'Subject certificate']);
 else if(route.view==='interview'&&route.group)targets.push([route.module?'interview-module:'+route.module:'interview:'+route.group,'Interview certificate']);
 certificates.renderActions(host,targets);
}
function renderCompanyApplication(){
 let host=$('#company-application');if(!host){host=document.createElement('div');host.id='company-application';host.className='company-application-bar';$('#workspace .workspace-heading').after(host);}
 const name=route.company||(route.view==='journey'&&route.stage==='companies'&&route.group!=='company-guides'?currentGroup()?.title:'');
 const company=['journey','companies','interview'].includes(route.view)&&name?ecosystem.records.find(record=>record.kind==='career-link'&&[record.company,...(record.aliases||[])].includes(name)):null;
 host.hidden=!company;if(!company)return;
 const checked=learnerProfile.getState().applications[company.id]?.checked;
 host.innerHTML='<label class="career-applied"><input type="checkbox" data-company-application="'+escape(company.id)+'" '+(checked?'checked':'')+'>Applied to '+escape(company.company)+'</label>';
}
let libraryStats={notes:0,highlights:0,bookmarks:0,minutes:0,streak:0};
let libraryStatsRequest=0;
async function refreshLibraryStats(){const request=++libraryStatsRequest,account=readingAccount(),stats=await libraryStatistics();if(request!==libraryStatsRequest||account!==readingAccount())return;libraryStats=stats;if(store&&learnerProfile)renderGlobalProgress();}
window.addEventListener('getpath-library-change',()=>void refreshLibraryStats());
window.addEventListener('storage',()=>void refreshLibraryStats());
void refreshLibraryStats();
function getGlobalProgress(){const profile=learnerProfile.getState(),directory=ecosystem.records.filter(record=>record.kind==='career-link');return {...progressOverview({items,getProgress:progress,profile,directory,bank:interviewBank,streak:snapshot.streak}),books:{...readingSummary(),...libraryStats},contributions:buildContributions({items,activity:snapshot.activity,profile,directory,bank:interviewBank})};}
window.addEventListener('storage',event=>{if(event.key?.startsWith('getpath.library.reading.v1:'))renderGlobalProgress();});
function renderGlobalProgress(){const host=$('#global-progress');if(host){const summary=getGlobalProgress();host.innerHTML=renderProgressOverview(summary)+renderContributionCalendar(summary.contributions,contributionYear);}}
function renderInterviewRow(question){
 const source=byId.get(question.sourceId),state=learnerProfile.getState().interviewChecks[question.id],links=interviewQuestionLinks(interviewBank.byId.get(question.id),source);
 const resources='<a href="'+escape(links.ai)+'" data-google-ai data-solution-context="'+escape(links.solution||'')+'" target="_blank" rel="noopener noreferrer">Google AI Mode</a><a href="'+escape(links.youtube)+'" target="_blank" rel="noopener noreferrer">YouTube</a>'+(links.leetcode?'<a href="'+escape(links.leetcode)+'" target="_blank" rel="noopener noreferrer">LeetCode</a>':'');
 const solution=links.solution?'<a class="solution-reference-link" href="'+escape(links.solution)+'">Solution</a>':'';
 return '<tr data-id="'+escape(question.id)+'" data-source-id="'+escape(source.id)+'" role="row" class="topic-row '+(state?.checked?'completed':'')+'"><td role="cell" class="check-cell"><label class="topic-check-target"><input class="solve-checkbox" type="checkbox" data-interview-check="'+escape(question.id)+'" '+(state?.checked?'checked':'')+' aria-label="Practiced: '+escape(question.title)+'"></label></td><td role="cell" class="topic-name-cell"><span class="question-kind">'+escape(QUESTION_TYPES[question.questionType])+'</span><span class="problem-title topic-leaf">'+escape(question.title)+'</span><span class="topic-context">'+escape(source.moduleTitle||source.section||'')+'</span></td><td role="cell" class="prerequisite-cell" data-label="Topic"><button class="prerequisite-link '+(progress(source.id).solved?'learned':'')+'" data-prerequisite="'+escape(source.id)+'">'+escape(source.title)+'</button></td><td role="cell" class="resources-cell"><div class="row-actions">'+resources+solution+'</div></td></tr>';
}
function populateFacets() {
  const facets=getFacets(items);
  const options=(values,blank)=>`<option value="">${blank}</option>`+values.map(value=>`<option value="${escape(value)}">${escape(value)}</option>`).join('');
  $('#topic-filter').innerHTML=options(facets.topics,'All topics');$('#company-filter').innerHTML=options(facets.companies,'All companies');
  $('#collection-filter').innerHTML='<option value="">All collections</option>'+meta.collections.map(c=>`<option value="${escape(c.id)}">${escape(c.name)}</option>`).join('');
  $('#beginner-count').textContent=`${items.filter(i=>i.type==='problem'&&i.collections.includes('beginner')).length} starting problems`;
  $('#patterns-count').textContent=`${number(items.filter(i=>i.type==='problem'&&i.collections.includes('patterns')).length)} practice problems`;
  $('#interview-count').textContent=`${number(items.filter(i=>i.collections.includes('interview')).length)} interview essentials`;
}
function updateDetailState() {
  if(!selectedId||!$('#detail-dialog').open)return;
  const state=progress(selectedId), solve=$('#detail-solve'), favorite=$('#detail-favorite'), review=$('#detail-review');
  if(solve){solve.innerHTML=`${icon(state.solved?'check':'circle')}${state.solved?'Completed':'Mark complete'}`;solve.setAttribute('aria-pressed',String(!!state.solved));}
  if(favorite){favorite.innerHTML=`${icon('bookmark')}${state.favorite?'Saved':'Save for later'}`;favorite.setAttribute('aria-pressed',String(!!state.favorite));}
  if(review)review.checked=!!state.review;
  const nextButton=$('#detail-next');if(nextButton){const next=nextJourneyItem();nextButton.hidden=route.view!=='journey';nextButton.disabled=!next||next.id===selectedId;nextButton.textContent=next&&next.id!==selectedId?'Next: '+next.title:'Complete this item to continue';}
  const notes=$('#detail-notes');if(notes&&document.activeElement!==notes&&notes.value!==(state.note||''))notes.value=state.note||'';
}
function resourceLink(url,label) { const href=safeURL(url);return href?`<a class="detail-resource" href="${escape(href)}" target="_blank" rel="noopener noreferrer">${escape(label)}${icon('external')}</a>`:''; }
async function openDetail(id) {
  const item=byId.get(id);if(!item)return;selectedId=id;
  $('#detail-kind').textContent=item.type==='problem'?`CODING PROBLEM · #${item.number}`:item.type==='concept'?'CONCEPT LIBRARY':'YOUR LEARNING LIBRARY';
  const state=progress(id), video=item.video?(safeURL(item.video)||(/^[\w-]{11}$/.test(item.video)?`https://www.youtube.com/watch?v=${item.video}`:'')):'';
  const external=resourceLink(item.url,item.type==='problem'?'Practice on original platform':'Read original article');
  $('#detail-content').innerHTML=`${difficultyBadge(item.difficulty)}<h2 id="detail-title">${escape(item.title)}</h2><div class="detail-tags">${item.topics.map(t=>`<span class="topic-tag">${escape(t)}</span>`).join('')}</div>${item.description?`<p class="detail-description">${escape(item.description)}</p>`:''}<div class="study-action-bar"><button class="button button-white" data-tool="resources" data-item-id="${escape(id)}">${icon('book')}Articles & practice</button><button class="button button-white" data-tool="video" data-item-id="${escape(id)}">${icon('play')}Watch / find videos</button><button class="button button-white" data-tool="ai" data-item-id="${escape(id)}">${icon('bolt')}Ask AI tutor</button><button class="button button-white" data-tool="notebook" data-item-id="${escape(id)}">${icon('code')}Whiteboard</button><button class="button button-white" data-tool="related" data-item-id="${escape(id)}">${icon('layers')}Related practice</button></div><div class="detail-buttons"><button class="button button-green" id="detail-solve" data-action="solve-button" data-id="${escape(id)}"></button><button class="button button-white" id="detail-favorite" data-action="favorite" data-id="${escape(id)}"></button></div><label class="detail-check"><input type="checkbox" class="solve-checkbox" id="detail-review" data-action="review" data-id="${escape(id)}" ${state.review?'checked':''}>I'd like to review this again</label>${item.id===dailyId?'<button class="button button-white daily-completion" data-daily-solve>Record daily challenge completion</button>':''}${external||video?`<div class="detail-section"><h3>Learning & practice resources</h3>${external}${resourceLink(video,'Watch the video')}</div>`:''}<div id="learning-content">${item.type!=='problem'?'<div class="detail-section"><p>Loading learning material…</p></div>':''}</div>${item.patterns.length?`<div class="detail-section"><h3>Problem-solving patterns</h3><div class="topic-tags">${item.patterns.map(p=>`<span class="topic-tag">${escape(p)}</span>`).join('')}</div></div>`:''}${item.companies.length?`<div class="detail-section"><h3>Appears in company collections</h3><p class="small muted">Membership comes from the existing JSON archive, rather than live hiring statistics.</p><div class="detail-tags">${item.companies.map(c=>`<button class="filter-chip" data-detail-company="${escape(c)}">${escape(c)}</button>`).join('')}</div></div>`:''}<div class="detail-section"><h3>Your notes</h3><textarea id="detail-notes" maxlength="20000" placeholder="What clicked? What would you try differently next time?" aria-label="Your private notes for ${escape(item.title)}">${escape(state.note||'')}</textarea><div class="detail-note-caption"><span>Saved automatically on this device</span><span>Included in your export</span></div></div><div class="detail-section"><button class="button button-green" id="detail-next" data-next-item>Continue to the next item</button><p class="small muted">One item. One progress record. Your completion and saved state follow this resource across every collection.</p></div>`;
  if(!$('#detail-dialog').open)$('#detail-dialog').showModal();
  $('#detail-dialog').scrollTop=0;updateDetailState();
  { 
    try { const content=await loadContent(id);if(selectedId!==id)return;$('#learning-content').innerHTML=(item.section==='Getting Started'?'<div class="migration-notice">This is preserved reference material from the previous platform. For the current workspace, use Getting started in the navigation.</div>':'')+renderContent(content,{items,byId}); }
    catch(error) { if(selectedId===id)$('#learning-content').innerHTML=`<div class="detail-section"><p>${escape(error.message)}</p><button class="button button-white" data-retry-content="${escape(id)}">Try loading again</button></div>`; }
  }
}
function configureDaily() {
  const candidates=items.filter(i=>i.type==='problem'&&i.difficulty!=='Hard'),date=localDate();let hash=0;for(const c of date)hash=(hash*31+c.charCodeAt(0))>>>0;
  const item=candidates[hash%candidates.length];dailyId=item.id;$('#daily-title').textContent=item.title;$('#daily-meta').innerHTML=`${difficultyBadge(item.difficulty)}<span>${escape(item.topics[0]||'Practice')}</span>`;$('#daily-button').onclick=()=>openDetail(item.id);
}
async function loadLeaderboard() {
  const user=snapshot.user;lastLeaderboardUser=user?.id||null;
  if(!user){$('#leaderboard-list').innerHTML=empty('Your community is a sign-in away.','Sign in to load the shared leaderboard. Your local practice is already being tracked.','<button class="button button-green" data-sign-in>Sign in to view rankings</button>');return;}
  $('#leaderboard-list').innerHTML=empty('Loading the leaderboard…','Fetching the latest available community progress.');$('#refresh-leaderboard').disabled=true;
  const userId=user.id;
  try {
    const response=await store.fetchLeaderboard();if(store.getState().user?.id!==userId)return;
    const leaders=Array.isArray(response)?response:Array.isArray(response?.leaderboard)?response.leaderboard:null;
    if(!leaders)throw new Error('The leaderboard service returned an unexpected response. Please try again.');
    $('#leaderboard-list').innerHTML=leaders.length?leaders.map((leader,i)=>`<div class="leader-row"><span class="leader-rank">${i+1}</span><span class="avatar">${escape(String(leader.name||'Learner').slice(0,1).toUpperCase())}</span><button class="leader-name" data-community-profile="${escape(leader.userId||'')}" ${leader.userId?'':'disabled'}>${escape(leader.name||'Learner')}${leader.userId===userId?' <span class="resource-label">You</span>':''}</button><div class="leader-stats"><span>${number(leader.solved)} solved</span><span>${number(leader.streak)} day streak</span></div></div>`).join(''):empty('A new chapter for the community.','There are no rankings available from the service yet. Keep practicing and check back later.');
  } catch(error) {if(store.getState().user?.id===userId)$('#leaderboard-list').innerHTML=empty('The leaderboard is taking a break.',error.message||'Unable to reach the service. Your progress remains saved here.','<button class="button button-white" data-retry-leaderboard>Try again</button>');}
  finally{$('#refresh-leaderboard').disabled=false;}
}
function navigate() {
  clearTimeout(searchTimer);route=readRoute();render();
  
  if(route.view==='leaderboard')void loadLeaderboard();
}
function startBasics() {writeRoute({view:'journey',stage:'starting',group:'quantitative-aptitude',status:'unsolved'},{reset:true,replace:false,scroll:true});}
function showDialog(id) { if(!$(id).open)$(id).showModal(); }
async function openLegal(kind) {
  if(!['privacy','terms'].includes(kind))return;
  $('#legal-title').textContent=kind==='privacy'?'Privacy policy':'Terms of use';$('#legal-content').textContent='Loading...';showDialog('#legal-dialog');
  try {const response=await fetch('./'+kind+'.html');if(!response.ok)throw new Error('This document could not load. Please try again.');const doc=new DOMParser().parseFromString(await response.text(),'text/html');
    const safe=node=>{if(node.nodeType===Node.TEXT_NODE)return escape(node.textContent);if(node.nodeType!==Node.ELEMENT_NODE)return '';const tag=node.tagName.toLowerCase();if(['script','style','h1'].includes(tag)||node.classList.contains('footer'))return '';const body=[...node.childNodes].map(safe).join('');if(tag==='a'){const href=safeURL(node.getAttribute('href'));return href?'<a href="'+escape(href)+'" target="_blank" rel="noopener noreferrer">'+body+'</a>':body;}return ['p','h2','h3','strong','em','ul','ol','li','br'].includes(tag)?'<'+(tag==='h2'?'h3':tag)+'>'+body+(tag==='br'?'':'</'+(tag==='h2'?'h3':tag)+'>'):body;};
    $('#legal-content').innerHTML=[...(doc.querySelector('#legal-document') || doc.body).childNodes].map(safe).join('');
  }catch(error){$('#legal-content').textContent=error.message;}
}
function bindEvents() {
  window.addEventListener('hashchange',navigate);window.addEventListener('popstate',navigate);
  document.addEventListener('click',event=>{
    const day=event.target.closest('[data-contribution-date]');if(day){$('#contribution-detail').textContent=day.dataset.contributionLabel;return;}
    const skip=event.target.closest('.skip-link');if(skip){event.preventDefault();$('#main-content').focus();$('#main-content').scrollIntoView({block:'start'});return;}
    const legal=event.target.closest('[data-legal]');if(legal){event.preventDefault();void openLegal(legal.dataset.legal);return;}
    const stageButton=event.target.closest('[data-stage]');if(stageButton){writeRoute({view:'journey',stage:stageButton.dataset.stage},{reset:true,replace:false});return;}
    if(event.target.closest('[data-next-item]')){const next=nextJourneyItem();if(next)openAnyItem(next);return;}
    const groupButton=event.target.closest('[data-journey-group]');if(groupButton){selectJourneyGroup(groupButton.dataset.journeyGroup);return;}
    const copy=event.target.closest('[data-copy-code]');if(copy){const code=copy.nextElementSibling?.textContent||'';if(navigator.clipboard?.writeText)void navigator.clipboard.writeText(code).then(()=>toast('Code copied.')).catch(()=>toast('Select the code to copy it; clipboard access is unavailable.'));else toast('Select the code to copy it; clipboard access is unavailable.');return;}
    if(event.target.closest('[data-daily-solve]')){const item=byId.get(selectedId||dailyId);if(item)void community.markDailySolved(item);return;}
    const close=event.target.closest('[data-close]');if(close)$('#'+close.dataset.close).close();
    const immediate=event.target.closest('[data-open-action]');if(immediate){openAnyItem(immediate.dataset.id,{action:immediate.dataset.openAction});return;}
    const prerequisite=event.target.closest('[data-prerequisite]');if(prerequisite){openAnyItem(prerequisite.dataset.prerequisite);return;}
    const action=event.target.closest('[data-action]');if(action&&store){const id=action.dataset.id;try{if(action.dataset.action==='detail')openAnyItem(id);if(action.dataset.action==='favorite'){store.toggleFavorite(id);toast(progress(id).favorite?'Saved for later':'Removed from saved');}if(action.dataset.action==='solve-button')store.toggleSolved(id);}catch(error){toast(error.message);}}
    const status=event.target.closest('[data-status]');if(status)writeRoute({status:status.dataset.status});
    const topic=event.target.closest('[data-topic]');if(topic)writeRoute({topic:topic.dataset.topic});
    const clear=event.target.closest('[data-clear]');if(clear){const fields=clear.dataset.clear==='all'?{q:'',difficulty:'',topic:'',company:'',collection:'',period:'',module:'',category:'',questionType:'',status:'all'}:{[clear.dataset.clear]:''};writeRoute(fields);}
    const path=event.target.closest('[data-path]');if(path){if(path.dataset.path==='beginner')startBasics();if(path.dataset.path==='patterns')writeRoute({view:'journey',stage:'patterns'},{reset:true,replace:false,scroll:true});if(path.dataset.path==='interview')writeRoute({view:'journey',stage:'practice',group:'interview-essentials'},{reset:true,replace:false,scroll:true});}
    const company=event.target.closest('[data-detail-company]');if(company){$('#detail-dialog').close();writeRoute({view:'companies',company:company.dataset.detailCompany},{reset:true,replace:false,scroll:true});}
    const related=event.target.closest('[data-open-item]');if(related)openAnyItem(related.dataset.openItem);
    if(event.target.closest('[data-sign-in]'))void openAccount(store);
    if(event.target.closest('[data-retry-leaderboard]'))void loadLeaderboard();
    const retry=event.target.closest('[data-retry-content]');if(retry)void openDetail(retry.dataset.retryContent);
    if(event.target.closest('[data-empty-reset]')){if(['saved','progress'].includes(route.view))writeRoute({view:'practice'},{reset:true,replace:false,scroll:true});else writeRoute({q:'',difficulty:'',topic:'',company:'',collection:'',period:'',module:'',questionType:'',status:'all'});}
  });
  document.addEventListener('change',event=>{const input=event.target;if(input.id==='contribution-year'){contributionYear=Number(input.value);renderGlobalProgress();return;}if(input.matches('[data-company-application]')){learnerProfile.setApplied(input.dataset.companyApplication,input.checked);return;}if(input.matches('[data-interview-check]')){learnerProfile.setInterviewChecked(input.dataset.interviewCheck,input.checked);return;}if(input.matches('input[data-action="solve"]')){store.setSolved(input.dataset.id,input.checked);if(input.checked)toast('One more step forward. Progress saved.');}if(input.matches('input[data-action="review"]'))store.setReview(input.dataset.id,input.checked);});
  document.addEventListener('input',event=>{if(event.target.id==='detail-notes'&&selectedId)store.setNote(selectedId,event.target.value);});
  $('#search-input').addEventListener('keydown',event=>{if(event.key==='Enter'&&!event.isComposing&&!event.repeat){event.preventDefault();const q=event.target.value.trim();writeRoute({q});onMissingSearch(q,filtered.length>0,{context:currentSubject(route)?.title||views[route.view]?.name||'Learning'});}});
  $('#search-input').addEventListener('input',()=>{clearTimeout(searchTimer);searchTimer=setTimeout(()=>writeRoute({q:$('#search-input').value}),160);});
  for(const [id,key] of [['difficulty-filter','difficulty'],['topic-filter','topic'],['company-filter','company'],['collection-filter','collection'],['status-filter','status'],['sort-filter','sort'],['period-filter','period']])$(`#${id}`).addEventListener('change',event=>writeRoute({[key]:event.target.value}));
  $('#more-filters-button').onclick=()=>{const show=$('#extra-filters').hidden;$('#extra-filters').hidden=!show;$('#more-filters-button').setAttribute('aria-expanded',String(show));};
  $('#previous-page').onclick=()=>writeRoute({page:route.page-1});$('#next-page').onclick=()=>writeRoute({page:route.page+1});
  $('#page-size').onchange=event=>{pageSize=Number(event.target.value);writeRoute({page:1});};
  $('#journey-group-filter').onchange=event=>selectJourneyGroup(event.target.value);$('#next-lesson-button').onclick=()=>{const next=nextJourneyItem();if(next)openAnyItem(next);};$('#help-start').onclick=()=>{$('#help-dialog').close();startBasics();};
  $('#help-button').onclick=()=>showDialog('#help-dialog');$('#account-button').onclick=()=>openAccount(store);
  $('#sync-button').onclick=async()=>{if(!snapshot.user){await openAccount(store);return;}await store.sync();toast(store.getState().sync.message);};
  $('#goal-button').onclick=()=>{$('#goal-input').value=snapshot.preferences.dailyGoal;showDialog('#goal-dialog');};
  $('#goal-form').onsubmit=event=>{event.preventDefault();store.setGoal($('#goal-input').value);$('#goal-dialog').close();toast('Daily goal updated. Make it your own.');};
  $('#export-button').onclick=async()=>{const blob=new Blob([JSON.stringify({...store.exportProgress(),learnerContext:learnerProfile?.exportState(),practiceWorkspace:topicWorkspace?.exportData(),readingLibrary:exportReading(),libraryNotebook:await exportLibraryNotebook()},null,2)],{type:'application/json'}),url=URL.createObjectURL(blob),link=document.createElement('a');link.href=url;link.download=`getpath-progress-${localDate()}.json`;link.click();setTimeout(()=>URL.revokeObjectURL(url),1000);toast('Progress exported, including notes and review flags.');};
  $('#import-button').onclick=()=>$('#import-file').click();$('#import-file').onchange=async event=>{const file=event.target.files[0];if(!file)return;try{if(file.size>64*1024*1024)throw new Error('Choose a progress file smaller than 64 MB.');const imported=JSON.parse(await file.text());const count=store.importProgress(imported);if(imported.learnerContext)learnerProfile.importState(imported.learnerContext);if(imported.practiceWorkspace)topicWorkspace.importData(imported.practiceWorkspace);if(imported.readingLibrary)importReading(imported.readingLibrary);if(imported.libraryNotebook)await importLibraryNotebook(imported.libraryNotebook);toast(`Imported progress for ${count} items.`);}catch(error){toast(error instanceof SyntaxError?'This file is not valid JSON. Choose a Getpath progress export.':error.message);}event.target.value='';};
  $('#random-button').onclick=()=>{const choices=filtered.filter(item=>!progress(item.id).solved);if(choices.length)openAnyItem(choices[Math.floor(Math.random()*choices.length)]);};
  $('#refresh-leaderboard').onclick=()=>void loadLeaderboard();
  $$('dialog').forEach(dialog=>dialog.addEventListener('click',event=>{if(event.target===dialog){const rect=dialog.getBoundingClientRect();if(event.clientX<rect.left||event.clientX>rect.right||event.clientY<rect.top||event.clientY>rect.bottom)dialog.close();}}));
  $('#detail-dialog').addEventListener('close',()=>{selectedId=null;});
  document.addEventListener('keydown',event=>{const typing=event.target.matches('input,textarea,select,[contenteditable]');if(!typing&&event.key==='?'&&!$('dialog[open]')){event.preventDefault();showDialog('#help-dialog');}});
}
async function boot() {
  hydrateIcons();
  try {
    const [catalog, supplemental] = await Promise.all([
      loadCatalog(),
      loadEcosystem().catch(error => {
        console.warn('Supplemental search resources could not load.', error);
        return {
          manifest: {version: 1, datasets: [], indexUrl: './search-documents.json'},
          records: [], byId: new Map(), datasets: [],
          getRecords: () => [], unavailable: true
        };
      })
    ]);
    ecosystem=supplemental;items=catalog.items;const solutionRefs=new Map(ecosystem.records.filter(record=>record.itemId&&record.solutionPath).map(record=>[record.itemId,record.solutionPath]));for(const item of items)if(solutionRefs.has(item.id))item.solutionPath=solutionRefs.get(item.id);meta=catalog.meta;byId=new Map(items.map(item=>[item.id,item]));topicTree=catalog.topicTree;for(const item of items)if(item.moduleId&&!item.rootTopicId&&!item.kind&&!moduleStarts.has(item.moduleId))moduleStarts.set(item.moduleId,item);const originalItems=items.filter(item=>!item.rootTopicId);stages=buildJourney(originalItems);
    const patternPlan=buildDependencyPlan(originalItems,stages);
    dependencyPlan=buildLearningPaths(items,stages,topicTree,patternPlan);
    const patternStage=stages.find(stage=>stage.id==='patterns');
    patternWorkspace=buildPatternWorkspace(items,patternStage,catalog.patternSyllabus,patternPlan,dependencyPlan,catalog.patternReferences);
    patternStage.groups=patternWorkspace.groups;
    patternStage.description='Follow the patterns in learning order. Learn each technique, then solve its linked LeetCode problems.';
    for(const stage of stages){stageSets.set(stage.id,new Set(stage.itemIds));for(const group of stage.groups)groupSets.set(stage.id+':'+group.id,new Set(group.itemIds));}
    interviewBank=buildInterviewBank(items);fullstackOrder=buildFullStackOrder(items,dependencyPlan.flatten);interviewGroups=buildInterviewGroups(items,stages);interviewSets=new Map(interviewGroups.map(group=>[group.id,new Set(group.itemIds)]));
    for(const item of items)searchIndex.set(item.id,`${item.number||''} ${item.title} ${item.type} ${item.topics.join(' ')} ${item.patterns.join(' ')} ${(item.sourcePatterns||[]).join(' ')} ${item.companies.join(' ')} ${item.description||''}`.toLowerCase());
    for(const [id,children] of Object.entries(dependencyPlan.children)){const rootId=topicTree.roots[id]||id;searchIndex.set(rootId,(searchIndex.get(rootId)||'')+' '+children.map(child=>byId.get(child).title.toLowerCase()).join(' '));}
    store=createStore(items);learnerProfile=createLearnerProfile(store);learnerProfile.subscribe(()=>{if(route.view==='interview')render();else if(route.view==='leaderboard')renderGlobalProgress();else renderCompanyApplication();});snapshot=store.getState();route=readRoute();populateFacets();bindEvents();configureDaily();
    store.subscribe(state=>{const previous=snapshot?.user?.id;if(previous!==state.user?.id){libraryStats={notes:0,highlights:0,bookmarks:0,minutes:0,streak:0};void refreshLibraryStats();}if(previous!==state.user?.id&&$('#detail-dialog').open)$('#detail-dialog').close();snapshot=state;if(document.activeElement?.matches('[data-inline-note]')){renderStats();renderContextCounts();inlineTopic?.update();}else render();if(route.view==='leaderboard'&&(previous!==state.user?.id||lastLeaderboardUser===undefined))void loadLeaderboard();});
    studyTools=mountTools({teachingOnly:true,items,getCurrentItem:()=>byId.get(selectedId),getCurrentCompany:()=>route.company,getProgress:progress,onOpenItem:openAnyItem,onNotes:item=>openAnyItem(item,{action:'revision'}),onToast:toast});
    certificates=mountCertificates({items,stages,learningPaths:dependencyPlan,interviewGroups,bank:interviewBank,getProgress:progress,getInterviewCheck:id=>!!learnerProfile.getState().interviewChecks[id]?.checked,getUser:()=>store.getState().user,onSignIn:()=>openAccount(store),onToast:toast});themeController=mountTheme({onToast:toast});community=mountCommunity({store,items,onToast:toast,onOpenItem:openAnyItem,onSignIn:()=>openAccount(store)});
    const aiPopup=mountGoogleAIPopup({onToast:toast});onMissingSearch=createSearchFallback(aiPopup.open);
    career=mountCareer({onMissingSearch,items,ecosystem,learnerProfile,getProfile:()=>learnerProfile.getState(),getProgress:progress,store,onToast:toast,onPrepare:selection=>{if(selection.company)learnerProfile.setTargetCompany(selection.company);const role=ecosystem.records.find(record=>record.kind==='role-skill'&&(record.id===selection.record?.id||record.role===selection.role||record.title===selection.role));if(role)learnerProfile.setTargetRole(role.id);const company=selection.company||selection.record?.company;if(company)navigateExperience({view:'journey',stage:'companies',company});else navigateExperience({view:'profile'});}});
    experience=mountExperience({onMissingSearch,items,learningPaths:dependencyPlan,store,learnerProfile,getGlobalProgress,ecosystem,stages,onOpenItem:openAnyItem,onNavigate:navigateExperience,career,studyTools,onAccount:()=>openAccount(store),onHelp:()=>showDialog('#help-dialog'),onCertificate:course=>certificates(course),onTheme:()=>themeController.toggleTheme(),onToast:toast});

    topicWorkspace=mountWorkspace({items,store,learnerProfile,studyTools,onToast:toast,getNextItem:()=>experience.getNextAction()?.item,onNextItem:()=>{const next=experience.getNextAction();if(next)openAnyItem(next.item,{action:next.action});},onSearch:query=>{const search=$('#global-search');search.value=query;experience.focusSearch();}});

    mountCompletionIndicators({store,profile:learnerProfile});
    navigate();document.documentElement.dataset.ready='true';
    if(ecosystem.unavailable)toast('Some search resources could not load. Refresh to try again.');
    setInterval(()=>{snapshot=store.getState();configureDaily();renderStats();},60000);
  } catch(error) {
    $('#catalog-body').innerHTML=`<tr><td colspan="7">${empty('Your workspace could not load.',error.message,'<button class="button button-green" id="retry-boot">Try again</button>')}</td></tr>`;$('#results-summary').textContent='Catalog unavailable';$('#retry-boot').onclick=()=>location.reload();
    document.documentElement.dataset.error='true';$('#practice-screen').hidden=false;$('#home-screen').hidden=true;$('#journey-section').hidden=true;
  }
}
mountTorch();
void boot();
