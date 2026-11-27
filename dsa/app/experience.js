import {renderSearchResult,renderSearchBooks} from './search-presentation.js';
import {listLibraryEntries} from './library-vault.js';
import {readingAccount} from './library-state.js';

import {renderSubjectFolders} from './subject-folders.js';
﻿import {icon} from './icons.js';
import {createPlatformSearch} from './platform-search-client.js';
import {buildPreparationPlan,getReadiness,recommendNextAction} from './next-action.js';
import {buildAIPrompt} from './tools.js';
import {studyLinks} from './learning-path.js';
import {SUBJECTS,PROBLEM_SUBJECTS,WORKSPACES,subjectIds,subjectHref} from './subjects.js';
import {searchFallbackLink} from './search-fallback.js';
import {getCompanyProgress} from './company-progress.js';
import {renderLanding} from './landing-page.js';
import {renderProgressOverview} from './progress-overview.js';
const $=selector=>document.querySelector(selector);
const escape=value=>String(value??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const numeric=value=>Number(value||0).toLocaleString();
const safeURL=value=>{try{const url=new URL(value);return ['https:','http:'].includes(url.protocol)?url.href:'';}catch{return '';}};
const kindLabel=value=>({'role-skill':'Role plan','career-link':'Career page','learning-path':'Learning path','job-preparation':'Job preparation',certification:'Certificate','library-article':'Library article',dataset:'Resource guide',coding:'Coding practice',problem:'Coding problem',action:'Action'}[value]||String(value||'Resource').replaceAll('-',' ').replace(/^./,letter=>letter.toUpperCase()));
const hasContent=value=>value!==null&&value!==undefined&&(typeof value==='string'?value.trim().length>0:typeof value==='object'?Object.values(value).some(hasContent):typeof value==='number'||typeof value==='boolean');
function entityValue(value,depth=0){
 if(!hasContent(value))return '';
 if(depth>10)return '<p>Open the linked source for further detail.</p>';
 if(typeof value==='string'||typeof value==='number'||typeof value==='boolean')return '<p>'+escape(value).replace(/\n/g,'<br>')+'</p>';
 if(Array.isArray(value))return '<ul>'+value.filter(hasContent).map(item=>'<li>'+entityValue(item,depth+1)+'</li>').join('')+'</ul>';
 return Object.entries(value).filter(([,item])=>hasContent(item)).map(([key,item])=>'<div><strong>'+escape(key.replace(/([a-z])([A-Z])/g,'$1 $2').replaceAll('-',' ').replace(/^./,letter=>letter.toUpperCase()))+'</strong>'+entityValue(item,depth+1)+'</div>').join('');
}
const entitySection=(title,value)=>hasContent(value)?'<section class="detail-section entity-guidance"><h3>'+escape(title)+'</h3>'+entityValue(value)+'</section>':'';
const commands=[
 ['certificates','Completion certificates','Certificates PDF print phases subjects syllabus achievements'],
 ['problem-solving','Problem Solving workspace','Aptitude C++ Java DSA patterns company problem bank'],
 ['interview','Interview Workspace','Subject-wise interview topics questions coding aptitude C++ Java full stack'],
 ['fullstack','Full Stack workspace','Technology stack syllabus React Next.js Node.js Spring Boot modules'],['tools','Study tools','Articles videos contextual AI tutor resources'],['notebook','Excalidraw teaching board','Teach draw diagrams whiteboard Excalidraw excel draw notebook'],['leaderboard','Community leaderboard','Rankings student progress community'],['saved','Saved resources','Bookmarks saved problems reading list'],['review','Revision queue','Weak areas review flags repeat practice'],['progress','Completed learning and practice','Personal progress solved completed'],['certificate-dsa','Learning course certificate','Certification original DSA course completion'],['certificate-patterns','Pattern course certificate','Certification patterns completion'],['help','Getting started and shortcuts','Help roadmap step zero onboarding'],['account','Sign in and sync','Account Google login logout cloud'],['theme','Light and dark mode','Theme appearance accessibility'],['resume','Resume preparation checklist','CV resume projects proofread profile'],['roadmap','Step-by-step placement roadmap','Aptitude reasoning English C++ Java DSA patterns coding interviews company preparation']
].map(([command,title,description])=>({id:'command:'+command,kind:'action',title,description,tags:description.split(' '),action:{type:'command',command}}));
export function mountExperience({onMissingSearch=()=>false,items,learningPaths,store,learnerProfile,getGlobalProgress,ecosystem,stages,onOpenItem,onNavigate,career,studyTools,onAccount,onHelp,onCertificate,onTheme,onToast=()=>{}}){
 const byId=new Map(items.map(item=>[item.id,item]));
 const sourceRecords=ecosystem.records||[];
 const searchSources=[...sourceRecords.filter(record=>record.id!=='learning-path:interview'&&['filter','item','career','library'].includes(record.action?.type)),...commands.filter(record=>['roadmap','fullstack','problem-solving','interview','progress','leaderboard','notebook','certificates'].includes(record.action.command))];const searchClient=createPlatformSearch({items,sources:searchSources});let searchRequest=0,suggestionRequest=0;
 let route={view:'home'},matches=[],selected=-1,searchTimer,entity=null,pageResults=[],searchKind='all',searchPage=1,lastQuery='';
 let notebookAccount=readingAccount(),privateRequest=0;
 async function loadNotebookSearch(){
  const request=++privateRequest,account=readingAccount();if(notebookAccount!==account)searchClient.setPrivate([]);notebookAccount=account;
  const rows=await listLibraryEntries();if(request!==privateRequest||account!==readingAccount())return;
  const extra=rows.filter(row=>['note','highlight','bookmark'].includes(row.kind)).map(row=>{const url=row.bookId?'/learn/read/?'+new URLSearchParams({book:row.bookId,chapter:String((row.chapter||0)+1),annotation:row.id}):'/learn/?notebook='+encodeURIComponent(row.id);return {id:'personal:'+row.id,kind:row.kind,title:row.title||'Library note',description:row.text||row.quote||'',tags:row.tags||[],libraryPath:url,action:{type:'library',url}};});
  searchClient.setPrivate(extra);if(route.view==='search')renderSearch();
 }
 let privateLoading=loadNotebookSearch();window.addEventListener('getpath-library-change',()=>{privateLoading=loadNotebookSearch();});window.addEventListener('storage',()=>{privateLoading=loadNotebookSearch();});
 const progress=id=>store.getItem(id);
 const submitSearch=async q=>{await privateLoading;const result=await searchClient.search(q);onMissingSearch(q,result.all.length>0,{careers:/\b(apply|applications?|careers?|jobs?|hiring)\b/i.test(q)});closeSearch();onNavigate({view:'search',q});};
 const companySearchActions=record=>{
  const summary=getCompanyProgress(record.company,items,progress,{aliases:record.aliases||[]}),checked=learnerProfile.getState().applications?.[record.id]?.checked;
  return '<p class="platform-company-summary">'+summary.membershipSolved+' / '+summary.membershipTotal+' questions solved</p><div class="platform-result-actions"><a href="'+escape(safeURL(record.careerPage||record.careerSearch||record.url))+'" target="_blank" rel="noopener noreferrer">'+(record.careerPage?'Official roles':'Find careers on Google')+'</a>'+searchFallbackLink(record.company+' careers',{careers:true})+'<label class="career-applied"><input type="checkbox" data-company-application="'+escape(record.id)+'" '+(checked?'checked':'')+'>Applied</label></div>';
 };
 const roles=sourceRecords.filter(record=>['role','role-skill','role-skills','job-role'].includes(record.kind)||record.datasetId==='role-skills').filter(record=>Array.isArray(record.skills)&&record.skills.length);
 const companies=[...new Set(items.flatMap(item=>item.companies))].sort((a,b)=>a.localeCompare(b));
 const context=()=>{const profile=learnerProfile.getState(),plan=buildPreparationPlan(items,profile,ecosystem,stages);return {profile,plan,readiness:getReadiness(plan,profile,progress),next:recommendNextAction({items,plan,profile,getProgress:progress})};};
 const button=(label,attrs,primary=false)=>`<button class="button ${primary?'button-green':'button-white'}" ${attrs}>${label}</button>`;
 const openItem=(item,action='learn')=>{if(item)onOpenItem(item,{action});};
 function renderHome(){
  $('#home-screen').innerHTML=renderLanding(getGlobalProgress(),new Set(items.filter(item=>item.collections.includes('fullstack')).map(item=>item.moduleId)).size);
 }
 function renderProblemSolving(){
  $('#problem-solving-screen').innerHTML=renderSubjectFolders({items,stages,getProgress:progress,learningPaths});
 }
 function renderProfile(){
  const {profile,plan,readiness}=context(),role=plan.role;
  const groups=[['Coding',item=>item.type==='problem'],['Aptitude',item=>/aptitude|reasoning|english/i.test(item.section||'')],['Interview',item=>item.collections.includes('interview')]];
  const skillNames=Array.isArray(role?.skills)?role.skills:[];
  $('#profile-screen').innerHTML=`<header class="mission-heading"><span class="eyebrow">YOUR DIRECTION. YOUR PROGRESS.</span><h1>A preparation plan that belongs to you.</h1><p>Choose a role and company. Track useful progress, then keep going.</p></header><section class="profile-global-summary" aria-label="All your progress">${renderProgressOverview(getGlobalProgress())}</section><section class="glass-card target-settings"><label>Target role<select id="target-role-select"><option value="">General placement preparation</option>${roles.map(record=>`<option value="${escape(record.id)}" ${profile.targetRole===record.id?'selected':''}>${escape(record.title)}</option>`).join('')}</select></label><label>Target company<select id="target-company-select"><option value="">Any company</option>${companies.map(company=>`<option ${profile.targetCompany===company?'selected':''}>${escape(company)}</option>`).join('')}</select></label></section><section class="glass-card profile-readiness"><div class="profile-readiness-heading"><div><h2>Placement readiness</h2><p>${readiness.done} / ${readiness.total} resources completed in ${escape(plan.title)}</p></div><strong>${readiness.score}%</strong></div><div class="wide-progress"><span style="width:${readiness.score}%"></span></div><p class="score-explanation">${escape(readiness.explanation)} The plan uses existing resources. Other topics remain available in Practice and search.</p></section><div class="profile-progress-grid">${groups.map(([label,match])=>{const scope=plan.itemIds.map(id=>byId.get(id)).filter(item=>item&&match(item)),done=scope.filter(item=>progress(item.id).solved).length;return `<section class="glass-card"><h2>${label} progress</h2><strong>${done}<span> / ${scope.length}</span></strong><div class="wide-progress"><span style="width:${scope.length?done/scope.length*100:0}%"></span></div></section>`;}).join('')}</div><div class="profile-columns"><section class="glass-card profile-section"><h2>Skills progress</h2><p>${role?'Self-check the skills you can explain and demonstrate.':'Choose a target role to focus your skill checklist.'}</p>${skillNames.length?skillNames.map(skill=>`<label class="checklist-row"><input type="checkbox" data-self-skill="${escape(skill)}" ${profile.skills[skill]?'checked':''}><span>${escape(skill)}</span></label>`).join(''):'<button class="plain-link" data-focus-role>Select a role '+icon('arrow')+'</button>'}<p class="discreet-note">Self-reported skills are separate from recorded course completion.</p></section><section class="glass-card profile-section"><h2>Resume status</h2><p>Keep a clear, accurate resume ready for applications.</p>${[['summary','Clear role-focused summary'],['education','Education and contact details'],['skills','Skills backed by evidence'],['projects','Projects with links and outcomes'],['proofread','Proofread and export to PDF']].map(([key,label])=>`<label class="checklist-row"><input type="checkbox" data-resume-check="${key}" ${profile.resume[key]?'checked':''}><span>${label}</span></label>`).join('')}</section></div><section class="glass-card profile-section"><div class="section-heading"><h2>Certifications & course records</h2><span class="discreet-note">Based on your recorded completion</span></div><div class="profile-action-row">${button(icon('trophy')+' View phase & subject certificates','data-certificate=""')}</div></section><section class="glass-card profile-section"><h2>Your workspace</h2><div class="profile-action-row">${button(icon('bookmark')+' Saved items','data-experience-view="saved"')}${button(icon('refresh')+' Revision queue','data-profile-review')}${button(icon('chart')+' Completed work','data-experience-view="progress"')}${button(icon('trophy')+' Leaderboard','data-experience-view="leaderboard"')}${button(icon('download')+' Export backup','data-profile-export')}${button(icon('cloud')+' Account & sync','data-profile-account')}</div></section>`;
 }
 function refresh(){
  if(notebookAccount!==readingAccount()){searchClient.setPrivate([]);privateLoading=loadNotebookSearch();}
  document.querySelectorAll('#search-screen [data-company-application]').forEach(input=>{input.checked=!!learnerProfile.getState().applications?.[input.dataset.companyApplication]?.checked;});
  if(route.view==='home')renderHome();
  if(route.view==='problem-solving')renderProblemSolving();
  if(route.view==='profile'&&!$('#profile-screen select:focus'))renderProfile();
  if(route.view==='search')document.querySelectorAll('[data-search-complete]').forEach(input=>{input.checked=!!progress(input.dataset.searchComplete).solved;});
 }
 const resultGroup=result=>result.kind==='book'?'books':result.id.startsWith('personal:')?'notes':result.kind==='library-article'?'chapters':result.kind==='problem'?'problems':['lesson','concept'].includes(result.kind)?'learning':['company','career-link','career','job','job-opening'].includes(result.kind)?'companies':['role','role-skill','role-skills','job-role'].includes(result.kind)?'roles':result.kind==='project'?'projects':'guides';
 const catalogItem=result=>byId.get(result.itemId||result.action?.itemId||result.id);
 function searchSnippet(result,query){
  const value=String(result.description||result.summary||result.searchText||[result.section,result.module,...(result.topics||[]),...(result.tags||[])].filter(Boolean).join(' · ')||'Open this resource to read the available preparation material.').replace(/\s+/g,' ').trim();
  const words=query.toLowerCase().split(/\s+/).filter(word=>word.length>2),lower=value.toLowerCase();
  const positions=words.map(word=>lower.indexOf(word)).filter(position=>position>=0),start=positions.length?Math.max(0,Math.min(...positions)-65):0;
  return (start?'…':'')+value.slice(start,start+260)+(value.length>start+260?'…':'');
 }
 function resultSource(result){
  const location=[result.sourceLabel,result.section,result.module].filter(Boolean);
  if(location.length)return 'Getpath · '+[...new Set(location)].join(' › ');
  const url=safeURL(result.sourceUrl||result.url||result.careerPage);
  if(url){const parsed=new URL(url);return parsed.hostname.replace(/^www\./,'')+(parsed.pathname==='/'?'':parsed.pathname);}
  return 'Getpath · '+kindLabel(result.kind);
 }
 async function renderSearch(){
  let screen=$('#search-screen');if(!screen){screen=document.createElement('section');screen.id='search-screen';$('#practice-screen').before(screen);}
  const query=String(route.q||'').trim();if(query!==lastQuery){lastQuery=query;searchKind='all';searchPage=1;}
  const request=++searchRequest;
  if(!screen.querySelector('.platform-search-page')||screen.dataset.query!==query){screen.dataset.query=query;screen.hidden=false;screen.innerHTML='<div class="platform-search-page"><p class="platform-search-loading" role="status">Searching topics, books and your notebook…</p></div>';}
  await privateLoading;const result=await searchClient.search(query);if(request!==searchRequest||route.view!=='search'||String(route.q||'').trim()!==query)return;
  const all=result.all,counts={};all.forEach(result=>{const group=resultGroup(result);counts[group]=(counts[group]||0)+1;});
  pageResults=searchKind==='all'?all:all.filter(result=>resultGroup(result)===searchKind);
  const size=25,pages=Math.max(1,Math.ceil(pageResults.length/size));searchPage=Math.min(searchPage,pages);
  const start=(searchPage-1)*size,visible=pageResults.slice(start,start+size),groups=[['all','All'],['learning','Topics'],['problems','Problems'],['books','Books'],['chapters','Library chapters'],['notes','My notebook'],['companies','Companies & careers'],['roles','Roles'],['projects','Projects'],['guides','Other resources']];
  screen.hidden=false;screen.innerHTML=`<div class="platform-search-page"><header class="platform-search-heading"><span class="eyebrow">SEARCH GETPATH</span><h1>${query?'Results for “'+escape(query)+'”':'Find your next topic'}</h1><p>Your entire learning world, in one search.</p><form id="platform-search-form" role="search"><label class="sr-only" for="platform-search-query">Search the whole platform</label><input id="platform-search-query" type="search" value="${escape(query)}" placeholder="Search Getpath" autocomplete="off"><button type="submit">${icon('search')}<span>Search</span></button></form></header>${query?`<nav class="platform-search-kinds" aria-label="Filter search results">${groups.filter(([key])=>key==='all'||counts[key]).map(([key,title])=>`<button type="button" data-platform-search-kind="${key}" aria-pressed="${searchKind===key}" class="${searchKind===key?'active':''}">${title}<span>${key==='all'?all.length:counts[key]}</span></button>`).join('')}</nav><p class="platform-search-count" role="status">${pageResults.length?`${start+1}–${Math.min(start+size,pageResults.length)} of ${all.length===500?'the first ':''}${numeric(pageResults.length)} ${searchKind==='all'?'matching resources':escape(groups.find(([key])=>key===searchKind)?.[1].toLowerCase()||'resources')}`:'No matching resources'}${all.length===500?' · Refine your search for more specific results.':''}</p>${searchKind==='all'&&searchPage===1?renderSearchBooks(result.books.filter(book=>!visible.some(result=>result.id===book.id))):''}<div class="platform-search-list">${visible.map((result,offset)=>renderSearchResult({result,item:catalogItem(result),position:start+offset,query,done:catalogItem(result)?!!progress(catalogItem(result).id).solved:false,kindLabel,companyActions:companySearchActions})).join('')}</div>${pageResults.length?`<nav class="platform-search-pagination" aria-label="Search result pages"><button type="button" data-platform-search-page="${searchPage-1}" ${searchPage===1?'disabled':''}>Previous</button><span>Page ${searchPage} of ${pages}</span><button type="button" data-platform-search-page="${searchPage+1}" ${searchPage===pages?'disabled':''}>Next</button></nav>`:`<div class="platform-search-empty"><h2>No results for “${escape(query)}”</h2><p>No match in Getpath. Continue this search in a Google AI popup.</p>${searchFallbackLink(query,{careers:/\b(apply|careers?|jobs?|hiring)\b/i.test(query)})}<button type="button" data-platform-clear-kind ${searchKind==='all'?'hidden':''}>Show all result types</button></div>`}`:'<div class="platform-search-empty"><p>Try “arrays”, “Java”, “aptitude”, “Amazon” or “backend engineer”.</p></div>'}</div>`;
  document.title=(query?query+' - Search':'Search')+' - Getpath';
 }
 function render(nextRoute){
  route=nextRoute;
  const mission=['home','problem-solving','jobs','profile','search'].includes(route.view);
  $('#practice-screen').hidden=mission;
  for(const id of ['home','problem-solving','jobs','profile'])$('#'+id+'-screen').hidden=route.view!==id;
  if($('#search-screen'))$('#search-screen').hidden=route.view!=='search';
  document.body.classList.toggle('mission-view',mission);
  const navView=route.view==='home'?'home':route.view==='jobs'?'jobs':route.view==='profile'||['saved','progress','leaderboard'].includes(route.view)?'profile':'journey';
  document.querySelectorAll('.sidebar [data-view]').forEach(link=>{const active=link.dataset.view===navView;link.classList.toggle('active',active);if(active)link.setAttribute('aria-current','page');else link.removeAttribute('aria-current');});
  if(route.view==='home'){document.title='Full Stack, DSA, Python & Interview Preparation | Getpath';renderHome();}
  if(route.view==='problem-solving'){document.title='Problem Solving - Getpath';renderProblemSolving();}
  if(route.view==='profile'){document.title='Your Profile - Getpath';renderProfile();}
  if(route.view==='jobs'){document.title='Jobs & Career Preparation - Getpath';career.render($('#jobs-content'),{query:route.q||''});}
  if(route.view==='search')renderSearch();
 }
 function closeSearch(){suggestionRequest++;matches=[];selected=-1;$('#global-search-results').hidden=true;$('#global-search').setAttribute('aria-expanded','false');$('#global-search').removeAttribute('aria-activedescendant');}
 async function showSearch(){
  const query=$('#global-search').value.trim(),request=++suggestionRequest;searchClient.warm();
  if(query){$('#global-search-results').hidden=false;$('#global-search-results').innerHTML='<p class="search-loading" role="status">Searching your learning library…</p>';}
  await privateLoading;const result=await searchClient.search(query);if(request!==suggestionRequest||$('#global-search').value.trim()!==query)return;
  matches=result.all.slice(0,12);selected=-1;
  if(!query)matches=[...commands.filter(record=>['roadmap','fullstack','leaderboard','progress'].includes(record.action.command))];
  $('#global-search-results').innerHTML=`<div class="search-results-header"><span>${query?'SEARCH THE WHOLE PLATFORM':'START WITH AN ACTION'}</span><kbd>Esc to close</kbd></div>${matches.length?matches.map((result,i)=>`<button id="global-result-${i}" class="global-result" role="option" aria-selected="false" data-search-result="${i}"><span class="search-result-icon">${icon(result.kind==='action'?'bolt':['company','career-link','job'].includes(result.kind)?'building':result.kind==='problem'?'code':['role','role-skill','job-role'].includes(result.kind)?'target':'book')}</span><span><strong>${escape(result.title)}</strong><span>${escape(String(result.description||'').slice(0,115))}</span></span><span class="result-kind">${escape(kindLabel(result.kind))}</span>${icon('arrow')}</button>`).join(''):`<div class="search-no-results"><strong>No exact match for ${escape(query)}</strong><p>Press Enter to search Google AI Mode in a popup.</p>${searchFallbackLink(query,{careers:/\b(apply|careers?|jobs?|hiring)\b/i.test(query)})}<button class="button button-white" data-search-all>Explore all resources</button></div>`}<div class="search-results-footer"><button data-search-all>Search all matching learning resources ${icon('arrow')}</button><span>Topics &middot; companies &middot; roles &middot; roadmaps &middot; tools</span></div>`;
  $('#global-search-results').hidden=false;$('#global-search').setAttribute('aria-expanded','true');
 }
 function activateResult(result){
  if(!result)return;closeSearch();
  const action=result.action||{};
  if(action.type==='library'){const url=new URL(action.url,location.origin);if(url.origin===location.origin&&url.pathname.startsWith('/learn/'))location.assign(url.href);return;}
  if(action.type==='command'){const key=action.command;if(key==='tools'||key==='notebook')studyTools.openTool(key==='tools'?'resources':'notebook');else if(key==='account')onAccount();else if(key==='help')onHelp();else if(key==='theme')onTheme();else if(key==='certificates')onCertificate();else if(key.startsWith('certificate-'))onCertificate(key==='certificate-dsa'?'learn-dsa':'learn-patterns');else if(key==='fullstack')onNavigate({view:'fullstack',stack:'frontend'});else if(key==='roadmap')onNavigate({view:'journey',stage:'starting'});else if(key==='review')onNavigate({view:'catalog',status:'review'});else if(key==='resume')onNavigate({view:'profile'});else onNavigate({view:key});return;}
  const itemId=result.itemId||action.itemId||(byId.has(result.id)?result.id:null);if(itemId&&byId.has(itemId)){openItem(byId.get(itemId));return;}
  if(action.type==='career'){onNavigate({view:'jobs',q:action.company||result.company});return;}
  if(action.type==='filter'){const filters={...action};delete filters.type;if(['fullstack','interview'].includes(filters.view)){onNavigate(filters);return;}delete filters.view;const guided=filters.stage==='interview'||stages.some(stage=>stage.id===filters.stage);if(!guided){delete filters.stage;delete filters.group;}onNavigate({view:guided?'journey':'catalog',...filters});return;}
  const full=sourceRecords.find(record=>record.id===result.id)||result;openEntity(full);
 }
 function openEntity(record){
  if(!record)return;
  if(['company','career-link','career','job','job-opening'].includes(record.kind)){career.open(record);return;}
  entity=record;let dialog=$('#entity-workspace');
  if(!dialog){dialog=document.createElement('dialog');dialog.id='entity-workspace';dialog.className='entity-dialog modal';dialog.setAttribute('aria-labelledby','entity-title');document.body.append(dialog);}
  const linked=(record.itemIds||[]).map(id=>byId.get(id)).filter(Boolean),isRole=['role','role-skill','role-skills','job-role'].includes(record.kind)&&Array.isArray(record.skills)&&record.skills.length;
  const links=[];
  for(const candidate of [record.url,record.sourceUrl,record.careerPage,record.link,record.action?.url,...(Array.isArray(record.resources)?record.resources:[]).map(resource=>typeof resource==='string'?resource:resource.url)]){const url=safeURL(candidate);if(url&&!links.includes(url))links.push(url);}
  const resourceIds=[...new Set([...(record.resourceIds||[]),...(record.projectIds||[])])],connected=resourceIds.map(id=>sourceRecords.find(item=>item.id===id)).filter(Boolean);
  const jobDirectory=record.kind==='dataset'&&(record.datasetId==='jobs'||record.content?.vacanciesImported===false);
  let primary;
  if(isRole)primary=button(icon('target')+' Set as my target','data-entity-target',true);
  else if(jobDirectory)primary=button(icon('building')+' Explore official career pages','data-entity-jobs',true);
  else if(record.kind==='resume')primary=button(icon('check')+' Open my resume checklist','data-entity-profile',true);
  else if(record.kind==='flashcard')primary=button(icon('book')+' Review this flashcard','data-entity-reveal',true);
  else if(record.id==='certification:foundations-completion')primary=button(icon('trophy')+' Review my completion certificate','data-entity-certificate="learn-dsa"',true);
  else if(linked.length)primary=button(icon('book')+' Start practice','data-entity-first',true);
  else if(links.length)primary=`<a class="button button-green" href="${escape(links[0])}" target="_blank" rel="noopener noreferrer">Open source resource ${icon('external')}</a>`;
  else primary=button(icon('book')+(record.kind==='project'?' Review project steps':' Read preparation guidance'),'data-entity-content',true);
  const stageContent=Array.isArray(record.stages)&&record.stages.length?'<section class="detail-section entity-guidance"><h3>Your preparation roadmap</h3><ol>'+record.stages.map(stage=>'<li>'+(stages.some(entry=>entry.id===stage.id)?'<button class="plain-link" data-entity-stage="'+escape(stage.id)+'">'+escape((stage.step!==undefined?'Step '+stage.step+': ':'')+stage.title)+'</button>':'<strong>'+escape(stage.title||stage.name||'Learning stage')+'</strong>')+(stage.description?'<p>'+escape(stage.description)+'</p>':'')+'</li>').join('')+'</ol></section>':'';
  const excluded=new Set(['id','kind','type','title','name','description','summary','tags','action','datasetId','sourcePath','searchText','sourceLabel','authored','existingArchive','resourceCheckedOn','itemIds','resourceIds','projectIds','resources','url','sourceUrl','careerPage','link','skills','role','steps','checklist','milestones','requirements','stages','prompt','answer','content','salaryFigures','credentialType','groups']);
  const extras=Object.fromEntries(Object.entries(record).filter(([key,value])=>!excluded.has(key)&&hasContent(value)));
  const substantive=entitySection('Recall prompt',record.prompt)+(hasContent(record.answer)?'<section class="detail-section entity-guidance"><details data-flashcard-answer><summary>Reveal the source explanation</summary>'+entityValue(record.answer)+'</details></section>':'')+entitySection('Preparation checklist',record.checklist)+entitySection('Project milestones',record.milestones)+entitySection('Your next steps',record.steps)+entitySection('Completion requirements',record.requirements)+stageContent+entitySection('Reference notes',record.content)+(record.salaryFigures?.length?entitySection('Compensation source data',record.salaryFigures):'')+entitySection('Additional resource details',extras);
  dialog.innerHTML=`<button class="icon-button modal-close" data-entity-close aria-label="Close resource">${icon('close')}</button><span class="eyebrow">${escape(kindLabel(record.kind))}</span><h2 id="entity-title">${escape(record.title||record.name)}</h2><div class="entity-immediate-actions">${primary}${linked.length?button(icon('code')+' Related practice','data-entity-practice'):''}${button(icon('refresh')+' Preparation roadmap','data-entity-roadmap')}</div><p class="entity-description">${escape(record.description||record.summary||'')}</p>${record.sourceLabel?`<span class="resource-label">${escape(record.sourceLabel)}</span>`:''}${Array.isArray(record.skills)&&record.skills.length?`<section class="detail-section"><h3>${isRole?'Skills to prepare':'Project skills'}</h3><div class="detail-tags">${record.skills.map(skill=>`<button class="filter-chip" data-entity-skill="${escape(skill)}">${escape(skill)}</button>`).join('')}</div></section>`:''}${substantive}${connected.length?`<section class="detail-section"><h3>Connected role resources & projects</h3>${connected.map(resource=>`<button class="connected-item" data-entity-resource="${escape(resource.id)}">${icon(resource.kind==='project'?'code':'book')}<span>${escape(resource.title)}</span>${icon('arrow')}</button>`).join('')}</section>`:''}${linked.length?`<section class="detail-section"><h3>Connected learning resources</h3>${linked.slice(0,12).map(item=>`<button class="connected-item" data-entity-item="${escape(item.id)}">${icon(item.type==='problem'?'code':'book')}<span>${escape(item.title)}</span>${icon('arrow')}</button>`).join('')}</section>`:''}${links.length?`<section class="detail-section"><h3>Source resources</h3>${links.map(url=>`<a class="detail-resource" href="${escape(url)}" target="_blank" rel="noopener noreferrer">${escape(new URL(url).hostname+new URL(url).pathname)}${icon('external')}</a>`).join('')}</section>`:''}`;
  if(!dialog.open)dialog.showModal();
 }
 const click=event=>{
  const result=event.target.closest('[data-search-result]');if(result){activateResult(matches[Number(result.dataset.searchResult)]);return;}
  if(event.target.closest('[data-search-all]')){const q=$('#global-search').value.trim();submitSearch(q);return;}
  const fullResult=event.target.closest('[data-platform-search-result]');if(fullResult){activateResult(pageResults[Number(fullResult.dataset.platformSearchResult)]);return;}
  const searchFilter=event.target.closest('[data-platform-search-kind]');if(searchFilter){searchKind=searchFilter.dataset.platformSearchKind;searchPage=1;renderSearch();return;}
  const searchPagination=event.target.closest('[data-platform-search-page]');if(searchPagination&&!searchPagination.disabled){searchPage=Math.max(1,Number(searchPagination.dataset.platformSearchPage)||1);renderSearch();$('#search-screen').scrollIntoView({block:'start',behavior:'smooth'});return;}
  if(event.target.closest('[data-platform-clear-kind]')){searchKind='all';searchPage=1;renderSearch();return;}
  const view=event.target.closest('[data-experience-view]');if(view){onNavigate({view:view.dataset.experienceView});return;}
  if(event.target.closest('[data-home-next]')){const next=context().next;if(next)openItem(next.item,next.action);return;}
  const resume=event.target.closest('[data-resume-item]');if(resume){openItem(byId.get(resume.dataset.resumeItem),resume.dataset.resumeAction||'learn');return;}
  if(event.target.closest('[data-focus-search]')){$('#global-search').focus();showSearch();return;}
  if(event.target.closest('[data-focus-role]')){$('#target-role-select')?.focus();return;}
  if(event.target.closest('[data-profile-review]')){onNavigate({view:'catalog',status:'review'});return;}
  if(event.target.closest('[data-profile-export]')){$('#export-button').click();return;}
  if(event.target.closest('[data-profile-account]')){onAccount();return;}
  if(event.target.closest('[data-entity-close]')){$('#entity-workspace')?.close();return;}
  const connectedResource=event.target.closest('[data-entity-resource]');if(connectedResource){openEntity(sourceRecords.find(record=>record.id===connectedResource.dataset.entityResource));return;}
  const entityStage=event.target.closest('[data-entity-stage]');if(entityStage){$('#entity-workspace').close();onNavigate({view:'journey',stage:entityStage.dataset.entityStage});return;}
  if(event.target.closest('[data-entity-jobs]')){$('#entity-workspace').close();onNavigate({view:'jobs'});return;}
  if(event.target.closest('[data-entity-profile]')){$('#entity-workspace').close();onNavigate({view:'profile'});return;}
  const entityCertificate=event.target.closest('[data-entity-certificate]');if(entityCertificate){$('#entity-workspace').close();onCertificate(entityCertificate.dataset.entityCertificate);return;}
  if(event.target.closest('[data-entity-reveal]')){const answer=$('#entity-workspace [data-flashcard-answer]');if(answer){answer.open=true;answer.scrollIntoView({block:'nearest',behavior:'smooth'});}return;}
  if(event.target.closest('[data-entity-content]')){$('#entity-workspace .entity-guidance')?.scrollIntoView({block:'start',behavior:'smooth'});return;}
  const item=event.target.closest('[data-entity-item]');if(item){$('#entity-workspace').close();openItem(byId.get(item.dataset.entityItem));return;}
  if(event.target.closest('[data-entity-target]')){learnerProfile.setTargetRole(entity.id);$('#entity-workspace').close();onNavigate({view:'profile'});onToast('Preparation target updated.');return;}
  if(event.target.closest('[data-entity-first]')){const item=byId.get(entity.itemIds?.[0]);$('#entity-workspace').close();openItem(item);return;}
  if(event.target.closest('[data-entity-practice]')){const item=entity.itemIds.map(id=>byId.get(id)).find(item=>item?.type==='problem');$('#entity-workspace').close();if(item)openItem(item,'solve');else onNavigate({view:'catalog',q:entity.title});return;}
  if(event.target.closest('[data-entity-roadmap]')){$('#entity-workspace').close();onNavigate({view:'journey',stage:'starting'});return;}
  const skill=event.target.closest('[data-entity-skill]');if(skill){$('#entity-workspace').close();$('#global-search').value=skill.dataset.entitySkill;$('#global-search').focus();showSearch();return;}
  if(event.target.closest('[data-entity-search]')){$('#entity-workspace').close();$('#global-search').value=entity.title;$('#global-search').focus();showSearch();return;}
  if(!event.target.closest('.global-search-area'))closeSearch();
 };
 const change=event=>{if(event.target.matches('[data-search-complete]')){try{store.setSolved(event.target.dataset.searchComplete,event.target.checked);}catch(error){event.target.checked=!!progress(event.target.dataset.searchComplete).solved;onToast(error.message||'Unable to save completion.');}return;}if(event.target.id==='target-role-select'){learnerProfile.setTargetRole(event.target.value);renderProfile();}if(event.target.id==='target-company-select'){learnerProfile.setTargetCompany(event.target.value);renderProfile();}if(event.target.matches('[data-resume-check]'))learnerProfile.setResume(event.target.dataset.resumeCheck,event.target.checked);if(event.target.matches('[data-self-skill]'))learnerProfile.setSkill(event.target.dataset.selfSkill,event.target.checked);};
 const submit=event=>{if(event.target.id==='platform-search-form'){event.preventDefault();const q=$('#platform-search-query').value.trim();$('#global-search').value=q;submitSearch(q);}};
 const keydown=event=>{
  if((event.ctrlKey||event.metaKey)&&event.key.toLowerCase()==='k'||event.key==='/'&&!event.target.matches('input,textarea,select,[contenteditable]')&&!document.querySelector('dialog[open]')){event.preventDefault();$('#global-search').focus();showSearch();return;}
  if(event.target.id!=='global-search')return;
  if(event.key==='Escape'){closeSearch();event.target.blur();return;}
  if(['ArrowDown','ArrowUp'].includes(event.key)){event.preventDefault();if($('#global-search-results').hidden)showSearch();selected=Math.max(0,Math.min(matches.length-1,selected+(event.key==='ArrowDown'?1:-1)));document.querySelectorAll('.global-result').forEach((option,i)=>{const active=i===selected;option.classList.toggle('selected',active);option.setAttribute('aria-selected',String(active));});if(selected>=0){event.target.setAttribute('aria-activedescendant','global-result-'+selected);$('#global-result-'+selected)?.scrollIntoView({block:'nearest'});}return;}
  if(event.key==='Enter'&&!event.isComposing&&!event.repeat){event.preventDefault();if(selected>=0&&matches[selected])activateResult(matches[selected]);else{const q=event.target.value.trim();submitSearch(q);}}
 };
 $('#global-search').addEventListener('input',()=>{selected=-1;matches=[];clearTimeout(searchTimer);searchTimer=setTimeout(showSearch,100);});$('#global-search').addEventListener('focus',showSearch);
 document.addEventListener('click',click);document.addEventListener('change',change);document.addEventListener('submit',submit);document.addEventListener('keydown',keydown,true);
 const unsubscribeStore=store.subscribe(refresh),unsubscribeProfile=learnerProfile.subscribe(refresh);
 return {render,refresh,openEntity,getNextAction:()=>context().next,getContext:context,focusSearch:()=>{$('#global-search').focus();showSearch();},destroy(){searchClient.destroy();clearTimeout(searchTimer);unsubscribeStore();unsubscribeProfile();document.removeEventListener('click',click);document.removeEventListener('change',change);document.removeEventListener('submit',submit);document.removeEventListener('keydown',keydown,true);}};
}
