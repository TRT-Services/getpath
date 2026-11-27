/** Official career directories and supplied jobs, connected to actual preparation. */
import {searchCareers} from './career-search.js';
import {searchFallbackLink,searchAIURL} from './search-fallback.js';
import {getCompanyProgress} from './company-progress.js';
const node = (tag, className, text) => { const element=document.createElement(tag);if(className)element.className=className;if(text!==undefined)element.textContent=text;return element; };
const safeURL = value => {try{const url=new URL(String(value));return ['https:','http:'].includes(url.protocol)?url.href:'';}catch{return '';}};
const words = value => Array.isArray(value)?value:typeof value==='string'?value.split(/[,;\n]+/):value&&typeof value==='object'?Object.entries(value).filter(([,checked])=>checked===true).map(([skill])=>skill):[];
const text = value => typeof value==='string'?value:String(value?.name || value?.title || value?.skill || '');
const key = value => text(value).toLowerCase().replace(/[^a-z0-9+]+/g,'');
const unique = values => [...new Map(values.filter(Boolean).map(value=>[key(value),text(value)])).values()];
const getRecords = (ecosystem, kind) => {
  if(typeof ecosystem?.getRecords==='function')return ecosystem.getRecords(kind)||[];
  if(Array.isArray(ecosystem))return ecosystem.filter(record=>record.kind===kind);
  if(Array.isArray(ecosystem?.records))return ecosystem.records.filter(record=>record.kind===kind);
  return Array.isArray(ecosystem?.[kind])?ecosystem[kind]:[];
};
const dateLabel = value => {if(!value)return 'Review date not supplied';const date=new Date(value.length===10?value+'T12:00:00':value);return Number.isNaN(date.getTime())?'Review date not supplied':date.toLocaleDateString(undefined,{day:'numeric',month:'short',year:'numeric'});};
const alias = value => ({js:'javascript',reactjs:'react',nodejs:'node',typescript:'typescript',ts:'typescript',cpp:'c++',springframework:'spring',springboot:'springboot',postgres:'postgresql'}[key(value)] || key(value));

/** Explicitly measures named skill coverage, never hiring or interview probability. */
export function skillCoverage(requiredSkills, knownSkills) {
  const required=[...new Map(words(requiredSkills).filter(Boolean).map(skill=>[alias(skill),text(skill)])).values()],known=new Set(words(knownSkills).map(alias));
  const matched=required.filter(skill=>known.has(alias(skill))),missing=required.filter(skill=>!known.has(alias(skill)));
  return {matched,missing,total:required.length,done:matched.length,percent:required.length?Math.round(matched.length/required.length*100):null};
}

export function mountCareer({onMissingSearch=()=>false,items=[],ecosystem,getProfile=()=>({}),getProgress,store,learnerProfile,onPrepare=()=>{},onToast=()=>{}}={}) {
  const byId=new Map(items.map(item=>[item.id,item]));
  const directory=getRecords(ecosystem,'career-link');
  const roles=getRecords(ecosystem,'role-skill');
  const jobs=[...new Map([...getRecords(ecosystem,'job'),...getRecords(ecosystem,'job-opening'),...getRecords(ecosystem,'jobs')].filter(record=>record && record.id && ['job','job-opening'].includes(record.kind)).map(record=>[record.id,record])).values()];
  const dialog=node('dialog','career-dialog');dialog.id='career-dialog';dialog.setAttribute('aria-labelledby','career-dialog-title');document.body.append(dialog);
  let activeRecord=null,destroyed=false,activeSearchQuery='',refreshSearch=null;
  const profile=()=>getProfile()||{};
  const knownSkills=()=>words(profile().skills || profile().knownSkills || []);
  const progress=id=>getProgress?.(id)||store?.getItem?.(id)||{};
  const applied=id=>!!profile().applications?.[id]?.checked;
  const appliedCount=()=>directory.filter(record=>applied(record.id)).length;
  const refreshApplications=()=>{for(const input of document.querySelectorAll('[data-career-applied]'))input.checked=applied(input.dataset.careerApplied);for(const count of document.querySelectorAll('[data-applied-count]'))count.textContent=appliedCount().toLocaleString();};
  const applicationCheck=record=>{const label=node('label','career-applied');const input=node('input');input.type='checkbox';input.dataset.careerApplied=record.id;input.checked=applied(record.id);input.setAttribute('aria-label','Applied to '+record.company);input.disabled=!learnerProfile;input.addEventListener('change',()=>{learnerProfile?.setApplied(record.id,input.checked);refreshApplications();});label.append(input,node('span','','Applied'));return label;};
  const companyProgress=record=>getCompanyProgress(record.company,items,progress,{aliases:record.aliases||[]});
  const updateCompanyProgress=(element,record)=>{
    const summary=companyProgress(record),total=summary.membershipTotal,solved=summary.membershipSolved;
    element.replaceChildren();element.append(node('strong','',total?`${solved.toLocaleString()} / ${total.toLocaleString()} practice questions solved`:'No company-tagged questions in the archive'));
    if(total){const meter=node('progress');meter.max=total;meter.value=solved;meter.setAttribute('aria-label',`${record.company} question completion`);element.append(meter,node('span','',`${(total-solved).toLocaleString()} remaining · Shared with every practice view`));}
  };
  const progressPanel=record=>{const panel=node('div','career-company-progress');panel.dataset.careerCompanyProgress=record.id;updateCompanyProgress(panel,record);return panel;};
  const refreshProgress=()=>{for(const element of document.querySelectorAll('[data-career-company-progress]')){const record=directory.find(row=>row.id===element.dataset.careerCompanyProgress);if(record)updateCompanyProgress(element,record);}};
  const anchor=(url,label,className='button button-white')=>{const href=safeURL(url);if(!href)return null;const link=node('a',className,label);link.href=href;link.target='_blank';link.rel='noopener noreferrer';return link;};
  const button=(label,handler,className='button button-white')=>{const element=node('button',className,label);element.type='button';element.addEventListener('click',handler);return element;};
  const companyItems=record=>{
    const names=new Set([record.company,...(record.aliases||[])].filter(Boolean).map(key));
    return items.filter(item=>(item.companies||[]).some(company=>names.has(key(company))));
  };
  const relatedItems=record=>{
    if(record.kind==='career-link')return companyItems(record);
    const ids=new Set(record.itemIds||[]);return [...ids].map(id=>byId.get(id)).filter(Boolean);
  };
  const prepare=record=>{
    const related=relatedItems(record);
    const selection={company:record.company || '',role:record.role || '',skills:words(record.requiredSkills || record.skills || []),itemIds:related.map(item=>item.id),record};
    dialog.close();onPrepare(selection);
    if(!related.length && !selection.skills.length)onToast('Choose a role track to focus your preparation alongside the official company directory.');
  };
  function coveragePanel(required,sourceLabel) {
    const coverage=skillCoverage(required,knownSkills());
    const panel=node('section','career-coverage');
    panel.append(node('h3','',sourceLabel));
    if(coverage.percent===null){panel.append(node('p','','Role-specific skills were not supplied. Open the employer’s source to check the requirements, then compare them with your profile.'));return panel;}
    const summary=node('div','career-coverage-summary');summary.append(node('strong','',`${coverage.done} / ${coverage.total}`),node('span','','listed skills in your profile'));panel.append(summary);
    const progress=node('progress');progress.max=coverage.total;progress.value=coverage.done;progress.setAttribute('aria-label','Listed skills represented in your profile');panel.append(progress);
    const chips=node('div','career-skill-list');for(const skill of coverage.matched)chips.append(node('span','career-skill matched',skill));for(const skill of coverage.missing)chips.append(node('span','career-skill missing',skill));panel.append(chips,node('p','career-note','Based on skills you recorded in your profile. This compares the supplied skill list; it does not predict hiring outcomes.'));
    if(coverage.missing.length)panel.append(button('Prepare missing skills',()=>{dialog.close();onPrepare({company:activeRecord?.company||'',role:activeRecord?.role||'',skills:coverage.missing,itemIds:[],record:activeRecord});},'button button-green'));
    return panel;
  }
  function open(recordOrId) {
    if(destroyed)return;
    const record=typeof recordOrId==='string'?[...directory,...roles,...jobs].find(item=>item.id===recordOrId):recordOrId;
    if(!record)return;
    activeRecord=record;dialog.replaceChildren();
    const header=node('header','career-dialog-header');const title=node('h2','',record.company || record.role || record.title || 'Career resource');title.id='career-dialog-title';header.append(title,button('×',()=>dialog.close(),'icon-button'));header.lastChild.setAttribute('aria-label','Close career details');dialog.append(header);
    dialog.append(node('p','career-description',record.description || 'Connect the source requirements with your preparation.'));
    const company=record.kind==='career-link';
    if(company){
      const source=node('div','career-source');source.append(node('span','career-verified',record.careerPage?'Official career destination':'Career search'),node('span','',record.lastVerified?`Source checked ${dateLabel(record.lastVerified)}`:'Official destination not yet verified'));dialog.append(source,applicationCheck(record));
      const official=anchor(record.careerPage || record.careerSearch || record.url,record.careerPage?'Explore official roles':'Find careers on Google','button button-green');if(official)dialog.append(official);
      for(const [label,value] of [['Eligibility',record.eligibility],['Hiring pattern',record.hiringPattern],['Interview process',record.interviewProcess]])if(value){dialog.append(node('h3','career-section-title',label),node('p','career-description',typeof value==='string'?value:JSON.stringify(value)));}
      if(record.verificationNote)dialog.append(node('p','career-note',record.verificationNote));
      const related=companyItems(record),guides=related.filter(item=>item.type!=='problem');dialog.append(node('h3','career-section-title','Your company question progress'),progressPanel(record));
      if(guides.length)dialog.append(node('p','career-description',`${guides.length.toLocaleString()} source learning guides also mention this company. Guide completion stays separate from question totals.`));
      if(related.length)dialog.append(button('Prepare for this company',()=>prepare(record),'button button-white'));
    } else {
      const meta=node('div','career-job-meta');for(const value of [record.company,record.location,record.package || record.compensation])if(value)meta.append(node('span','',typeof value==='string'?value:JSON.stringify(value)));if(meta.childNodes.length)dialog.append(meta);
      dialog.append(coveragePanel(record.requiredSkills || record.skills || [],record.kind==='role-skill'?'Getpath preparation guide':'Skills supplied with this job'));
      if(record.kind==='role-skill'){dialog.append(node('p','career-note',record.sourceLabel || 'Getpath authored preparation guidance; employer requirements depend on the individual role.'),button('Prepare this role',()=>prepare(record),'button button-green'));}
      else{const apply=anchor(record.applyUrl || record.apply || record.url || record.action?.url,'Open application source','button button-green');if(apply)dialog.append(apply);dialog.append(node('p','career-note',`${record.sourceLabel || 'Source supplied with this listing'}${record.lastVerified?' · Reviewed '+dateLabel(record.lastVerified):''}`));}
    }
    if(!dialog.open)dialog.showModal();dialog.scrollTop=0;return dialog;
  }
  const companyCard=record=>{
    const card=node('article','career-company-card');const top=node('div','career-company-top');const mark=node('span','career-company-mark',String(record.company||'?').split(/\s+/).slice(0,2).map(word=>word[0]).join('').toUpperCase());mark.setAttribute('aria-hidden','true');const heading=node('div');heading.append(button(record.company,()=>open(record),'career-company-name'),node('span','career-small',record.careerPage?new URL(record.careerPage).hostname:'Career search · '+record.company));top.append(mark,heading);card.append(top);
    card.append(progressPanel(record),applicationCheck(record));
    const actions=node('div','career-card-actions');const link=anchor(record.careerPage||record.careerSearch||record.url,record.careerPage?'Official roles':'Find careers on Google');if(link)actions.append(link);actions.append(button('Practice questions',()=>prepare(record),'career-text-button'));const ai=anchor(searchAIURL(record.company+' '+activeSearchQuery,{careers:true}),'Google AI Mode');if(ai){ai.dataset.googleAi='';actions.append(ai);}card.append(actions);return card;
  };
  const jobCard=record=>{
    const card=node('article','career-job-card');const head=node('div');head.append(node('span','career-small',record.company || 'Provided job listing'),button(record.role || record.title || 'View role',()=>open(record),'career-company-name'));card.append(head);
    const meta=node('div','career-job-meta');meta.append(node('span','',record.location || 'Location not supplied'),node('span','',record.package || record.compensation || 'Compensation not supplied'));card.append(meta);
    const skillList=node('div','career-skill-list');for(const skill of words(record.requiredSkills||record.skills||[]).slice(0,6))skillList.append(node('span','career-skill',text(skill)));card.append(skillList);
    const actions=node('div','career-card-actions');actions.append(button('Compare skills',()=>open(record),'button button-white'));const apply=anchor(record.applyUrl||record.apply||record.url||record.action?.url,'Open application source','button button-green');if(apply)actions.append(apply);card.append(actions,node('p','career-source-date',record.verificationStatus || 'Verification status not supplied'));return card;
  };
  function render(container,{query=''}={}) {
    if(destroyed||!container)return;
    container.replaceChildren();container.classList.add('career-view');
    const searchRow=node('form','career-search-row');searchRow.setAttribute('role','search');
    const searchLabel=node('label','sr-only','Search companies, roles, skills or locations');searchLabel.htmlFor='career-directory-search';
    const search=node('input','career-search');search.type='search';search.id='career-directory-search';search.placeholder='Company, role, skill or location';search.value=query;search.autocomplete='off';
    const submit=node('button','button button-green','Search');submit.type='submit';const count=node('p','career-count');count.setAttribute('role','status');searchRow.append(searchLabel,search,submit);
    const filters=node('div','career-search-filters');
    const selectFilter=(id,label,options)=>{const wrap=node('label','',label),select=node('select');select.id=id;for(const [value,title] of options){const option=node('option','',title);option.value=value;select.append(option);}wrap.append(select);filters.append(wrap);return select;};
    const application=selectFilter('career-application-filter','Applications',[['all','All companies'],['not-applied','Not applied'],['applied','Applied']]);
    const source=selectFilter('career-source-filter','Links',[['all','All sources'],['official','Official career sites'],['search','Career search links']]);
    const appliedSummary=node('p','career-applied-summary');const appliedTotal=node('strong');appliedTotal.dataset.appliedCount='';appliedTotal.textContent=appliedCount().toLocaleString();appliedSummary.append(appliedTotal,document.createTextNode(' companies applied · saved on this device'));
    const hint=node('p','career-search-hint','Try Amazon, "full stack", company:Meta, skill:Java, applied:no, or -Amazon.');
    const live=node('div','career-live-search');const results=node('div','career-results');container.append(searchRow,filters,hint,appliedSummary,live,count,results);
    let page=1,totalMatches=0;const pageSize=24;
    const update=()=>{
      activeSearchQuery=search.value.trim();
      const options={application:application.value,source:source.value,isApplied:applied};
      const companyMatches=searchCareers(directory,activeSearchQuery,options);
      const includeGuides=application.value==='all'&&source.value==='all';
      const jobMatches=includeGuides?searchCareers(jobs,activeSearchQuery):[],roleMatches=activeSearchQuery&&includeGuides?searchCareers(roles,activeSearchQuery):[];
      totalMatches=companyMatches.length+jobMatches.length+roleMatches.length;
      page=Math.min(page,Math.max(1,Math.ceil(companyMatches.length/pageSize)));results.replaceChildren();
      count.textContent=companyMatches.length+' '+(companyMatches.length===1?'company':'companies')+(roleMatches.length?' · '+roleMatches.length+' preparation tracks':'')+(jobs.length?' · '+jobMatches.length+' supplied roles':'');
      live.innerHTML=searchFallbackLink(activeSearchQuery,{careers:true});
      if(roleMatches.length){const section=node('section','career-section');section.append(node('h3','','Matching preparation tracks'));const list=node('div','career-job-list');for(const role of roleMatches){const card=node('article','career-job-card');card.append(node('span','career-small','Getpath preparation guidance'),button(role.role||role.title,()=>open(role),'career-company-name'));const skills=node('div','career-skill-list');for(const skill of words(role.skills||[]))skills.append(node('span','career-skill',text(skill)));card.append(skills,button('View preparation guide',()=>open(role),'button button-white'));list.append(card);}section.append(list);results.append(section);}
      if(jobMatches.length){const section=node('section','career-section');section.append(node('h3','','Supplied job listings'));const list=node('div','career-job-list');for(const job of jobMatches)list.append(jobCard(job));section.append(list);results.append(section);}
      const section=node('section','career-section');
      const grid=node('div','career-company-grid');for(const company of companyMatches.slice((page-1)*pageSize,page*pageSize))grid.append(companyCard(company));section.append(grid);
      if(companyMatches.length>pageSize){const pages=Math.ceil(companyMatches.length/pageSize),nav=node('nav','career-pagination');nav.setAttribute('aria-label','Company pages');const previous=button('Previous',()=>{page--;update();},'button button-white'),next=button('Next',()=>{page++;update();},'button button-white');previous.disabled=page===1;next.disabled=page===pages;nav.append(previous,node('span','',`Page ${page} / ${pages}`),next);section.append(nav);}
      if(!totalMatches){const empty=node('div','career-empty');empty.append(node('h3','','No matches in this directory'),node('p','','Press Search to continue in Google AI Mode, or clear your filters.'),button('Clear filters',()=>{search.value='';application.value='all';source.value='all';page=1;update();},'button button-white'));section.append(empty);}
      results.append(section);
    };
    search.addEventListener('input',()=>{page=1;update();});
    for(const select of [application,source])select.addEventListener('change',()=>{page=1;update();});
    searchRow.addEventListener('submit',event=>{event.preventDefault();update();onMissingSearch(activeSearchQuery,totalMatches>0,{careers:true});});
    refreshSearch=()=>{if(container.isConnected&&application.value!=='all')update();};update();
    const rolePanel=node('section','career-role-panel');const roleCopy=node('div');roleCopy.append(node('h3','','Preparation role'),node('p','','Choose a track to practice the relevant skills.'));
    const roleForm=node('div','career-role-form'),label=node('label','sr-only','Preparation role');label.htmlFor='career-role-select';const select=node('select');select.id='career-role-select';const empty=node('option','','Choose a preparation role');empty.value='';select.append(empty);
    for(const role of roles){const option=node('option','',role.role||role.title);option.value=role.id;select.append(option);}
    const desired=profile().targetRole||profile().role,selected=roles.find(role=>[role.id,role.role,role.title].some(value=>key(value)===key(desired)));if(selected)select.value=selected.id;
    roleForm.append(label,select,button('View preparation guide',()=>{const role=roles.find(item=>item.id===select.value);if(role)open(role);else{select.focus();onToast('Choose a preparation role.');}},'button button-white'));rolePanel.append(roleCopy,roleForm);container.append(rolePanel);
  }
  dialog.addEventListener('click',event=>{if(event.target===dialog){const box=dialog.getBoundingClientRect();if(event.clientX<box.left||event.clientX>box.right||event.clientY<box.top||event.clientY>box.bottom)dialog.close();}});
  const unsubscribe=store?.subscribe?.(()=>{refreshProgress();refreshApplications();});
  const unsubscribeProfile=learnerProfile?.subscribe(()=>{refreshApplications();refreshSearch?.();});
  return {render,open,refresh:refreshProgress,destroy(){destroyed=true;unsubscribe?.();unsubscribeProfile?.();dialog.remove();}};
}
