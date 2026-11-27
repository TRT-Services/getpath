/** Learning Progression from the supplied README, in its exact phase order. */
import {syllabusCategories,syllabusCategory} from './syllabus-categories.js';
export const TECH_STACKS=[
 {id:'phase-0',title:'Phase 0 · Design Thinking + Figma + UX',modules:['00']},
 {id:'phase-1',title:'Phase 1 · Web Fundamentals (HTML, CSS, JS, TS)',modules:['01','02','03','04','05']},
 {id:'phase-2',title:'Phase 2 · Frontend Engineering (React, Next.js)',modules:['06','07']},
 {id:'phase-3',title:'Phase 3 · Backend Foundations (Node, Express, MongoDB)',modules:['08','09','10']},
 {id:'phase-4',title:'Phase 4 · Java Mastery + DSA',modules:['11','12','13']},
 {id:'phase-5',title:'Phase 5 · Database Engineering (SQL, JDBC, Hibernate)',modules:['14','15']},
 {id:'phase-6',title:'Phase 6 · Spring Ecosystem',modules:['16','17','18','19','20','21']},
 {id:'phase-7',title:'Phase 7 · Real-Time & Messaging (WebSocket, Kafka, Redis)',modules:['23','24','25','26','27']},
 {id:'phase-8',title:'Phase 8 · Design Patterns + System Design',modules:['28','29','33']},
 {id:'phase-9',title:'Phase 9 · Architecture & Microservices',modules:['30','31','32','34','35','36']},
 {id:'phase-10',title:'Phase 10 · Quality Engineering',modules:['22','42','43']},
 {id:'phase-11',title:'Phase 11 · DevOps & Cloud',modules:['37','38','39','40','41']},
 {id:'phase-12',title:'Phase 12 · AI-Powered Applications',modules:['44']},
 {id:'phase-13',title:'Phase 13 · Agile, Communication, Career',modules:['45','46','47']},
 {id:'phase-14',title:'Phase 14 · Advanced (Reactive, SRE, Multi-Tenancy, Platform)',modules:Array.from({length:19},(_,index)=>String(index+48))}
];
const legacyPhase={frontend:0,node:3,java:4,dsa:4,data:5,architecture:9,quality:10,cloud:11,ai:12,career:13};
const escape=value=>String(value??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
export function selectedStack(route){
 const chosen=TECH_STACKS.find(stack=>stack.id===route.stack),module=route.group?.replace('fullstack-module-','');
 if(chosen&&(!module||chosen.modules.includes(module)))return chosen;
 return TECH_STACKS.find(stack=>module&&stack.modules.includes(module))||TECH_STACKS[legacyPhase[route.stack]??0];
}
export function buildFullStackOrder(items,flatten=ids=>ids){
 const rank=new Map(TECH_STACKS.flatMap(stack=>stack.modules).map((id,index)=>[id,index]));
 const roots=items.filter(item=>item.collections.includes('fullstack')&&!item.rootTopicId).sort((a,b)=>rank.get(a.moduleId)-rank.get(b.moduleId)||a.order-b.order);
 return new Map(flatten(roots.map(item=>item.id)).map((id,index)=>[id,index]));
}
export function renderStackWorkspace({route,items,stages,getProgress,learningPaths}){
 const host=document.querySelector('#fullstack-workspace');host.hidden=route.view!=='fullstack';if(host.hidden)return;
 const stack=selectedStack(route),groups=stages.find(stage=>stage.id==='fullstack').groups.filter(group=>stack.modules.includes(group.id.replace('fullstack-module-',''))),selected=groups.find(group=>group.id===route.group),ids=[...new Set((selected?selected.itemIds:groups.flatMap(group=>group.itemIds)).flatMap(id=>learningPaths.leaves(id)))],done=ids.filter(id=>getProgress(id).solved).length;
 const index=TECH_STACKS.indexOf(stack),previous=TECH_STACKS[index-1];
 const categories=selected?syllabusCategories(items,selected.id.replace('fullstack-module-','')):[],byId=new Map(items.map(item=>[item.id,item]));
 const categoryControl=categories.length?'<label>Category<select id="stack-category-select"><option value="">All categories in learning order</option>'+categories.map(category=>{const members=ids.filter(id=>syllabusCategory(byId.get(id),byId)===category.id);return '<option value="'+category.id+'" '+(route.category===category.id?'selected':'')+'>'+escape(category.title)+' · '+members.filter(id=>getProgress(id).solved).length+'/'+members.length+'</option>';}).join('')+'</select></label>':'';
 host.innerHTML='<div class="compact-stack-selects"><label>Technology stack<select id="stack-select">'+TECH_STACKS.map(entry=>'<option value="'+entry.id+'" '+(entry.id===stack.id?'selected':'')+'>'+escape(entry.title)+'</option>').join('')+'</select></label><label>Syllabus<select id="stack-module-select"><option value="">All modules in this phase</option>'+groups.map(group=>'<option value="'+group.id+'" '+(group.id===route.group?'selected':'')+'>'+escape(group.title)+'</option>').join('')+'</select></label>'+categoryControl+'<span class="compact-count">'+done+' / '+ids.length+' learned</span></div><nav class="phase-navigation" aria-label="Learning sequence">'+(previous?'<a href="#view=fullstack&stack='+previous.id+'">Previous: '+escape(previous.title)+'</a>':'<span>Start here · Phase 0</span>')+(TECH_STACKS[index+1]?'<a href="#view=fullstack&stack='+TECH_STACKS[index+1].id+'">Next phase &rarr;</a>':'')+'</nav>';
 const category=host.querySelector('#stack-category-select');if(category)category.onchange=event=>{location.hash='view=fullstack&stack='+stack.id+'&group='+selected.id+(event.target.value?'&category='+encodeURIComponent(event.target.value):'');};
 host.querySelector('#stack-select').onchange=event=>{location.hash='view=fullstack&stack='+event.target.value;};host.querySelector('#stack-module-select').onchange=event=>{location.hash='view=fullstack&stack='+stack.id+'&group='+event.target.value;};
}
