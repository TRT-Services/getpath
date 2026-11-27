import {SUBJECTS,subjectIds} from './subjects.js';
import {QUESTION_TYPES} from './interview-questions.js';
import {TECH_STACKS} from './stack-workspace.js';
import {syllabusCategories} from './syllabus-categories.js';
const escape=value=>String(value??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
export function buildInterviewGroups(items,stages){
 const order=['fullstack','aptitude','cpp','java','python','foundations','patterns','practice','companies'];
 return SUBJECTS.filter(subject=>subject.id!=='interview').sort((a,b)=>order.indexOf(a.id)-order.indexOf(b.id)).map(subject=>{
  const roots=new Set(subjectIds(subject,stages));
  return {id:subject.id,title:subject.title,itemIds:items.filter(item=>roots.has(item.rootTopicId||item.id)).map(item=>item.id)};
 }).filter(group=>group.itemIds.length);
}
export function renderInterviewWorkspace({route,groups,bank,profile,items}){
 const host=document.querySelector('#interview-workspace');host.hidden=route.view!=='interview';if(host.hidden)return;
 const checked=id=>!!profile.interviewChecks?.[id]?.checked;
 const counts=group=>{const questions=group.itemIds.flatMap(id=>bank.byTopic.get(id)||[]);return questions.filter(question=>checked(question.id)).length+' / '+questions.length.toLocaleString()+' practiced';};
 const selected=groups.find(group=>group.id===route.group);
 if(!selected){
  host.innerHTML='<header class="simple-home-heading"><div><a class="workspace-back" href="#view=home">All workspaces</a><h1>Interview Workspace</h1></div><span>Practice questions · your complete syllabus</span></header>'+[['Full Stack Engineering',groups.filter(group=>group.id==='fullstack')],['Problem Solving',groups.filter(group=>group.id!=='fullstack')]].map(([title,scope])=>'<section class="interview-track"><h2>'+title+'</h2><ol class="subject-directory">'+scope.map((group,index)=>'<li><a class="subject-entry" href="#view=interview&group='+group.id+'"><span class="subject-number">'+(index+1)+'</span><strong>'+escape(group.title)+'</strong><small>'+counts(group)+'</small><span aria-hidden="true">&rarr;</span></a></li>').join('')+'</ol></section>').join('');return;
 }
 const types=new Set(selected.itemIds.flatMap(id=>(bank.byTopic.get(id)||[]).map(question=>question.type)));
 const categories=selected.id==='fullstack'&&route.module?syllabusCategories(items,route.module):[];
 const categoryControl=categories.length?'<label>Category<select id="interview-category-select"><option value="">All categories</option>'+categories.map(category=>'<option value="'+category.id+'" '+(route.category===category.id?'selected':'')+'>'+escape(category.title)+'</option>').join('')+'</select></label>':'';
 const modules=TECH_STACKS.flatMap(stack=>stack.modules).map(id=>items.find(item=>item.moduleId===id&&!item.rootTopicId)).filter(Boolean);
 host.innerHTML='<div class="interview-subject-bar"><a href="#view=interview">Interview subjects</a><label>Subject<select id="interview-subject-select">'+groups.map(group=>'<option value="'+group.id+'" '+(group.id===selected.id?'selected':'')+'>'+escape(group.title)+'</option>').join('')+'</select></label>'+(selected.id==='fullstack'?'<label>Module<select id="interview-module-select"><option value="">All modules in syllabus order</option>'+modules.map(item=>'<option value="'+item.moduleId+'" '+(route.module===item.moduleId?'selected':'')+'>'+escape(item.moduleTitle)+'</option>').join('')+'</select></label>':'')+categoryControl+'<label>Question type<select id="interview-type-select"><option value="">All question types</option>'+Object.entries(QUESTION_TYPES).filter(([id])=>types.has(id)).map(([id,label])=>'<option value="'+id+'" '+(route.questionType===id?'selected':'')+'>'+label+'</option>').join('')+'</select></label><span>'+counts(selected)+'</span></div>';
 const navigate=patch=>{const params=new URLSearchParams({view:'interview',group:selected.id,...(route.module?{module:route.module}:{}),...(route.questionType?{questionType:route.questionType}:{}),...(route.category?{category:route.category}:{}),...patch});location.hash=params.toString();};
 host.querySelector('#interview-subject-select').onchange=event=>{location.hash='view=interview&group='+event.target.value;};
 host.querySelector('#interview-type-select').onchange=event=>navigate({questionType:event.target.value});
 const category=host.querySelector('#interview-category-select');if(category)category.onchange=event=>navigate({category:event.target.value});
 const module=host.querySelector('#interview-module-select');if(module)module.onchange=event=>navigate({module:event.target.value,category:''});
}
