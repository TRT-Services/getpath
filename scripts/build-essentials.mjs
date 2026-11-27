import {essentialsNote} from './essentials-catalog.mjs';
import {librarySlug} from '../dsa/app/library-paths.js';
import {practiceById} from '../dsa/app/practical-exercises.js';
import {essentialsReferences} from './essentials-references.mjs';
const esc=value=>String(value??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const p=value=>'<p>'+esc(value)+'</p>';
const link=(path,title)=>'<a href="'+esc(path)+'">'+esc(title)+'</a>';
const displayTitles=new Map([
 ['topic:concept:complexity-analysis:complexity-analysis-time','Time complexity'],
 ['topic:concept:complexity-analysis:space','Space complexity'],
 ['concept:welcome-to-dsarchive','Getpath — the learning platform'],
 ['concept:mx-binary-search-matrix','Binary search on matrices'],
 ['concept:ssb-dp-1d-subarray','One-dimensional DP: subarrays and subsequences'],
 ['concept:twqdp-2d-grid','Two-dimensional DP: grids and matrices']
]);

/** Explicit authored notes only. Missing educational items fail the publication build. */
export function buildEssentials({notes,items,plan,phases,subjects,fullModules,guideByModule,details,pages,records,books,add,html}){
 if(!(notes instanceof Map)||!notes.size)throw new Error('The concise syllabus notes are required.');
 const eligible=items.filter(item=>item.type!=='problem'&&!item.id.startsWith('lesson:company-wise:'));
 const itemById=new Map(items.map(item=>[item.id,item]));
 const itemsByAnchor=new Map(items.map(item=>[html.itemAnchor(item),item]));
 const rows=new Map();
 for(const item of eligible){
  const note=essentialsNote(item,notes),exercise=practiceById[item.id],guide=guideByModule.get(item.moduleId);
  let text=note?.body||'',body=note?p(note.body):'',provenance=note?'authored-note':'';
  if(item.kind==='exercise'&&exercise){text=[exercise.question,...exercise.steps,exercise.answer].join(' ');body=p(exercise.question)+'<ol>'+exercise.steps.map(step=>'<li>'+esc(step)+'</li>').join('')+p('Answer: '+exercise.answer);provenance='retained-worked-example';}
  else if(item.kind==='interview'){
   const answer=details[item.id]?.topicPractice?.answer;
   if(answer){text=answer;body=p(answer);provenance='retained-interview-answer';}
  }else if(item.kind==='project'&&guide){
   text=[guide.scenario,...guide.solutionSteps].join(' ');
   body=p(guide.scenario)+'<ol>'+guide.solutionSteps.map(step=>'<li>'+esc(step)+'</li>').join('')+p('The shared module example illustrates this design; it is not a complete production project.');
   provenance='retained-project-guide';
  }
  if(!body||text.length<45)throw new Error('Missing concise syllabus explanation: '+item.id+' ('+item.title+')');
  if(/is a study focus within|^Explain .* in the context/.test(text))throw new Error('Placeholder concise content: '+item.id);
  rows.set(item.id,{item,text,body,provenance,noteKey:note?.key||null,sourceFile:note?.sourceFile||null});
 }
 const groups=[],assigned=new Set();
 const ordered=scope=>scope.sort((a,b)=>(plan.position[a.id]??a.order??0)-(plan.position[b.id]??b.order??0));
 for(const module of fullModules){
  const scope=ordered(eligible.filter(item=>item.collections?.includes('fullstack')&&item.moduleId===module.id));
  groups.push({id:'fullstack-'+module.id,title:module.title,scope,workspace:'fullstack',moduleId:module.id,parent:module.path});
  scope.forEach(item=>assigned.add(item.id));
 }
 for(const subject of subjects.filter(subject=>!['practice','companies'].includes(subject.id))){
  const ids=new Set(subject.ids),scope=ordered(eligible.filter(item=>!assigned.has(item.id)&&ids.has(item.rootTopicId||item.id)));
  const partitions=new Map();
  for(const item of scope){const source=item.kind==='exercise'?(itemById.get(item.parentId)||item):item;const key=source.moduleTitle||source.module||source.section||subject.title;if(!partitions.has(key))partitions.set(key,[]);partitions.get(key).push(item);assigned.add(item.id);}
  for(const [title,members]of partitions)groups.push({id:subject.id+'-'+librarySlug(title),title,scope:members,workspace:'problems',subjectId:subject.id,parent:subject.path});
 }
 const unassigned=eligible.filter(item=>!assigned.has(item.id));
 if(unassigned.length)throw new Error('Concise topics outside learning paths: '+unassigned.map(item=>item.id).join(', '));
 const mappings=[];
 for(const group of groups){
  const path='learn/essentials/'+group.id+'/',guide=guideByModule.get(group.moduleId);
  let currentSection='',body='';
  for(const item of group.scope){
   const row=rows.get(item.id),anchor='topic-'+librarySlug(item.id),title=displayTitles.get(item.id)||item.title;
   const subsection=item.submodule||'';
   if(subsection&&subsection!==currentSection){if(currentSection)body+='</section>';currentSection=subsection;body+='<section class="essentials-section"><h2>'+esc(subsection)+'</h2>';}
   const parent=item.parentTopicId&&itemById.get(item.parentTopicId);
   const record=records.get(item.id),oldPage=pages.get(record.path.split('#')[0].replace(/^\//,''));
   if(!record.solutionPath&&['solution','worked-example','article'].includes(record.status)&&/<pre\b|library-answer/.test(oldPage?.body||''))record.solutionPath=record.path;
   const further=[record.status==='textbook'?link(record.path,'Read in depth'):'',record.solutionPath?link(record.solutionPath,'Worked example'):'' ].filter(Boolean);
   body+='<section class="essentials-entry" id="'+anchor+'">'+(parent?'<p class="essentials-parent">'+esc(displayTitles.get(parent.id)||parent.title)+'</p>':'')+'<h3>'+esc(title)+'</h3>'+row.body+(further.length?'<nav class="essentials-entry-links" aria-label="More about '+esc(title)+'">'+further.join(' ')+'</nav>':'')+'</section>';
   record.essentialsPath='/'+path+'#'+anchor;record.essentialsSearchText=row.text;record.essentialsEdition=1;
   if(record.status!=='textbook'){
    record.previousStatus=record.status;record.originalPath=record.path;record.status='essentials';record.path=record.essentialsPath;record.description=row.text.slice(0,250);
   }
   mappings.push({id:item.id,title:item.title,path:record.essentialsPath,provenance:row.provenance,noteKey:row.noteKey,sourceFile:row.sourceFile,words:row.text.split(/\s+/).length});
  }
  if(currentSection)body+='</section>';
  if(guide?.example)body+='<section class="public-content-section" id="shared-module-example"><h2>Module example</h2>'+p(guide.example.explanation||guide.scenario)+html.codeHTML(guide.example)+'</section>';
  body+='<nav class="essentials-references" aria-label="Further reading">'+link('/'+group.parent,'Subject guide and examples')+essentialsReferences(group).map(reference=>link(reference.url,reference.title)).join('')+'</nav>';
  const subject=subjects.find(subject=>subject.id===group.subjectId);
  add({path,title:group.title+' — '+(subject?subject.title+' ':'')+'essentials',description:'Concise explanations in syllabus order, with the key rules, examples and pitfalls for '+group.title+'.',body,resource:true,essentials:true,parent:{path:'learn/essentials/',title:'Syllabus essentials'},route:{view:group.workspace==='fullstack'?'fullstack':'problem-solving'},source:'Getpath original concise study notes · Powered by Tecresearch. Existing module examples and answered exercises are retained and labeled. These notes are a concise edition, not independently reviewed textbook chapters.'});
  group.path='/'+path;
 }
 const editions=[];
 for(const phase of phases){const chapters=groups.filter(group=>phase.modules.includes(group.moduleId)).map(group=>({title:group.title,path:group.path}));if(chapters.length)editions.push({id:'essentials-'+phase.id+'-v1',workspace:'fullstack',section:'Syllabus essentials · In learning order',title:phase.title,description:'The important ideas from every subject in this phase, in the original learning sequence.',edition:1,chapters});}
 for(const subject of subjects.filter(subject=>!['practice','companies'].includes(subject.id))){const chapters=groups.filter(group=>group.subjectId===subject.id).map(group=>({title:group.title,path:group.path}));if(chapters.length)editions.push({id:'essentials-'+subject.id+'-v1',workspace:'problems',section:'Syllabus essentials · In learning order',title:subject.title,description:'Every topic and subtopic, with concise explanations, important rules and examples.',edition:1,chapters});}
 for(const [workspace,title]of [['fullstack','Full Stack interview companion'],['problems','Problem Solving interview companion']]){
  const source=books.filter(book=>book.workspace==='interview'&&(workspace==='fullstack'?book.id.startsWith('interview-fullstack-'):!book.id.startsWith('interview-fullstack-')));
  const chapters=source.map(book=>book.chapters[0]);
  editions.push({id:'essentials-interview-'+workspace+'-v1',workspace:'interview',section:'Interview companions',title,description:'The retained answered interview questions and practical references, grouped in syllabus order.',edition:1,chapters});
 }
 for(const book of editions.filter(book=>book.workspace!=='interview'))book.chapters.forEach((chapter,index)=>{
  const previous=book.chapters[index-1],next=book.chapters[index+1];
  pages.get(chapter.path.slice(1)).body+='<nav class="library-sequence" aria-label="Chapter order">'+(previous?link(previous.path,'Previous: '+previous.title):link('/learn/essentials/','Syllabus essentials'))+(next?link(next.path,'Next: '+next.title):link('/learn/','Back to the library'))+'</nav>';
 });
 add({path:'learn/essentials/',title:'The complete syllabus, explained concisely',description:'Topic-by-topic essentials for Full Stack Engineering and Problem Solving, with the original examples and interview answers.',body:p('Read the main idea, the rule that matters and the pitfall to avoid. The books follow the supplied learning sequence; worked examples and the deeper foundation editions remain available alongside them.')+html.cards(editions.map(book=>({title:book.title,path:book.chapters[0].path.slice(1),description:book.description}))),resource:true,essentials:true,parent:{path:'learn/',title:'Library'},route:{view:'home'}});
 // Add links after the original books were assembled: their chapter indices remain unchanged.
 for(const page of pages.values()){
  page.body=page.body.replace(/<li id="([^"]+)"><strong>[\s\S]*?<\/strong>/g,(match,anchor)=>{
   const item=itemsByAnchor.get(anchor);return item&&rows.has(item.id)?'<li id="'+anchor+'"><strong>'+link(records.get(item.id).path,displayTitles.get(item.id)||item.title)+'</strong>':match;
  });
 }
 books.unshift(...editions);
 return {edition:1,complete:mappings.length===eligible.length,totalEducationalItems:eligible.length,coveredEducationalItems:mappings.length,missing:[],books:editions.length,chapters:groups.length,authoredTopicNotes:mappings.filter(row=>row.provenance==='authored-note').length,retainedWorkedExercises:mappings.filter(row=>row.provenance==='retained-worked-example').length,retainedInterviewAnswers:mappings.filter(row=>row.provenance==='retained-interview-answer').length,retainedProjectGuides:mappings.filter(row=>row.provenance==='retained-project-guide').length,notice:'Complete concise coverage is distinct from deep textbook publication. Company directories and original coding solutions retain separate inventories. Coverage counts explicit authored passages or labeled retained answers, not inferred parent-topic coverage.',records:mappings};
}
