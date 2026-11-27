import {TECH_STACKS} from './stack-workspace.js';
import {SUBJECTS,subjectIds} from './subjects.js';

export const CERTIFICATE_COURSES=Object.freeze({'learn-dsa':'Foundations & Career Preparation','learn-patterns':'DSA Pattern Learning'});
const unique=values=>[...new Set(values)];
/** Milestones use complete canonical syllabuses, never the current table filter. */
export function buildCertificateMilestones({items,stages=[],learningPaths,interviewGroups=[],bank}={}){
 const definitions=[],leaves=ids=>unique(ids.flatMap(id=>learningPaths?.leaves(id)||[id]));
 const add=(id,title,group,itemIds,mode='learning')=>definitions.push({id,title,group,itemIds:unique(itemIds),mode});
 const moduleItems=id=>items.filter(item=>item.moduleId===id&&item.collections?.includes('fullstack')&&!item.rootTopicId);
 for(const phase of TECH_STACKS)add(phase.id,phase.title,'Full Stack phases',leaves(phase.modules.flatMap(id=>moduleItems(id).map(item=>item.id))));
 for(const phase of TECH_STACKS)for(const id of phase.modules){const roots=moduleItems(id);if(roots.length)add('module:'+id,roots[0].moduleTitle,'Full Stack subjects',leaves(roots.map(item=>item.id)));}
 for(const subject of SUBJECTS.filter(subject=>subject.id!=='interview'))add('subject:'+subject.id,subject.title,'Learning subjects',leaves(subjectIds(subject,stages)));
 if(bank){
  for(const group of interviewGroups)add('interview:'+group.id,group.title+' · Interview practice','Interview subjects',group.itemIds.flatMap(id=>(bank.byTopic.get(id)||[]).map(question=>question.id)),'interview');
  for(const phase of TECH_STACKS)for(const id of phase.modules){const scope=items.filter(item=>item.moduleId===id&&item.collections?.includes('fullstack'));if(scope.length)add('interview-module:'+id,scope[0].moduleTitle+' · Interview practice','Interview modules',scope.flatMap(item=>(bank.byTopic.get(item.id)||[]).map(question=>question.id)),'interview');}
 }
 for(const [id,title]of Object.entries(CERTIFICATE_COURSES))add(id,title,'Original courses',leaves(items.filter(item=>item.type!=='problem'&&item.collections?.includes(id)).map(item=>item.id)));
 return definitions;
}
export function certificateCompletion(milestone,getProgress,getInterviewCheck=()=>false){
 const ids=unique(milestone?.itemIds||[]),remaining=ids.filter(id=>milestone.mode==='interview'?!getInterviewCheck(id):!getProgress(id)?.solved);
 return {total:ids.length,done:ids.length-remaining.length,remaining,complete:ids.length>0&&!remaining.length};
}
/** Compatibility with callers using the two original course collections. */
export function courseCompletion(items,getProgress,collection){
 const course=items.filter(item=>item.type!=='problem'&&item.collections?.includes(collection)),remaining=course.filter(item=>!getProgress(item.id)?.solved);
 return {collection,total:course.length,done:course.length-remaining.length,remaining,complete:course.length>0&&!remaining.length};
}
export function certificateCandidate(user){return user&&typeof user.id==='string'&&user.id.trim()&&typeof user.name==='string'&&user.name.trim()?{id:user.id,name:user.name.trim()}:null;}
// Content revision identifier for syllabus changes; not a digital signature.
export function certificateRevision(milestone){let hash=2166136261;for(const char of JSON.stringify([milestone.mode,...unique(milestone.itemIds).sort()])){hash^=char.charCodeAt(0);hash=Math.imul(hash,16777619);}return(hash>>>0).toString(36);}
export function issueCertificate({milestone,completion,user,previous,now=new Date().toISOString(),makeId=()=>globalThis.crypto.randomUUID()}){
 const candidate=certificateCandidate(user);if(!candidate)throw new Error('Sign in to generate your certificate.');
 if(!milestone||!completion.complete||!completion.total||completion.total!==unique(milestone.itemIds).length||completion.done!==completion.total)throw new Error('Complete every item in this syllabus first.');
 const revision=certificateRevision(milestone),reusable=previous?.ownerId===candidate.id&&previous.milestoneId===milestone.id&&previous.revision===revision&&typeof previous.id==='string'&&Number.isFinite(Date.parse(previous.date));
 return {id:reusable?previous.id:'GETPATH-'+makeId(),ownerId:candidate.id,name:candidate.name,date:reusable?previous.date:now,milestoneId:milestone.id,title:milestone.title,total:completion.total,mode:milestone.mode,revision,source:'tracked-completion'};
}
