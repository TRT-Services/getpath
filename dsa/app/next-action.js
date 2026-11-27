/** A transparent preparation indicator and one explainable next action. */
const unique=values=>[...new Set(values)];
const completed=(id,progress)=>progress(id)?.solved===true;
export function buildPreparationPlan(items,profile={},ecosystem={},stages=[]){
  const byId=new Map(items.map(item=>[item.id,item]));
  const records=ecosystem.records||[];
  const role=records.find(record=>record.id===profile.targetRole)||null;
  const stage=id=>stages.find(entry=>entry.id===id);
  const group=(id,key)=>stage(id)?.groups.find(entry=>entry.id===key)?.itemIds||[];
  const language=/\bjava\b/i.test((role?.title||'')+' '+(role?.skills||[]).join(' '))?'java':'cpp';
  const take=(ids,count)=>ids.filter(id=>byId.has(id)).slice(0,count);
  const candidates=[
    ...take(group('starting','quantitative-aptitude'),8),...take(group('starting','reasoning'),3),...take(group('starting','english'),2),
    ...take(group('starting',language),10),...take(stage('foundations')?.primaryItemIds||[],16),
    ...take(stage('patterns')?.primaryItemIds||[],10),...take(group('practice','beginner-problems'),15),
    ...take(group('practice','interview-essentials'),10)
  ];
  if(role){const frontend=/frontend|full.stack/i.test(role.title||''),backend=/backend|full.stack/i.test(role.title||'');const moduleIds=frontend?['02','03','04','05','06','07']:backend?['10','12','16','18','19','20']:[];for(const moduleId of moduleIds)candidates.push(...items.filter(item=>item.collections.includes('fullstack')&&item.moduleId===moduleId&&!item.kind).slice(0,5).map(item=>item.id));}
  if(Array.isArray(role?.itemIds))candidates.push(...role.itemIds.filter(id=>byId.has(id)));
  if(profile.targetCompany)candidates.push(...items.filter(item=>item.companies.includes(profile.targetCompany)).sort((a,b)=>(a.type==='problem')-(b.type==='problem')).slice(0,10).map(item=>item.id));
  return {id:'starter-plan-v1',title:role?role.title+' preparation':'General placement preparation',language,role,itemIds:unique(candidates),description:'An authored starter sequence drawn from your existing aptitude, language, DSA, pattern, coding, and interview resources. Every other resource stays available.'};
}
export function getReadiness(plan,profile={},getProgress=()=>({})){
  const done=plan.itemIds.filter(id=>completed(id,getProgress)).length,total=plan.itemIds.length;
  const latest=new Map();for(const assessment of profile.assessments||[])if(Number.isFinite(assessment.total)&&assessment.total>0&&(!latest.has(assessment.itemId)||Date.parse(assessment.at||0)>=Date.parse(latest.get(assessment.itemId).at||0)))latest.set(assessment.itemId,assessment);
  const checks=[...latest.values()].filter(check=>plan.itemIds.includes(check.itemId));
  const assessment=checks.length?checks.reduce((sum,check)=>sum+Math.min(1,Math.max(0,check.score/check.total)),0)/checks.length:0;
  const resumeValues=Object.values(profile.resume||{}),resume=resumeValues.length?resumeValues.filter(Boolean).length/resumeValues.length:0;
  const completion=total?done/total:0;
  return {score:Math.round((completion*.9+resume*.1)*100),done,total,completion,assessment,resume,checks:checks.length,explanation:'90% starter-plan completion + 10% self-reported resume checklist. Historical quiz records remain available in exported progress. This preparation indicator does not predict hiring outcomes.'};
}
export function recommendNextAction({items,plan,profile={},getProgress=()=>({})}){
  const byId=new Map(items.map(item=>[item.id,item])),latest=new Map();
  for(const check of profile.assessments||[])if(!latest.has(check.itemId)||Date.parse(check.at||0)>=Date.parse(latest.get(check.itemId).at||0))latest.set(check.itemId,check);
  const weak=[...latest.values()].filter(check=>byId.has(check.itemId)&&check.total>0&&check.score/check.total<.7).sort((a,b)=>Date.parse(b.at)-Date.parse(a.at))[0];
  if(weak){const item=byId.get(weak.itemId);return {item,action:'revision',label:'Strengthen '+item.title,reason:'Your latest practice check scored '+weak.score+'/'+weak.total+'. Revisit the explanation and practice its example.',kind:'weak-area'};}
  const recent=(profile.recent||[]).find(entry=>byId.has(entry.itemId)&&!completed(entry.itemId,getProgress));
  if(recent){const item=byId.get(recent.itemId);return {item,action:recent.action||'learn',label:'Continue '+item.title,reason:'Pick up where you left off. Your notes and progress are ready.',kind:'continue'};}
  const next=plan.itemIds.find(id=>byId.has(id)&&!completed(id,getProgress));
  if(next){const item=byId.get(next);return {item,action:item.type==='problem'?'solve':'learn',label:(item.type==='problem'?'Practice ':'Learn ')+item.title,reason:profile.targetCompany?'The next step in your preparation plan for '+profile.targetCompany+'.':'The next manageable step in your placement-preparation plan.',kind:'plan'};}
  const review=items.find(item=>getProgress(item.id).review)||byId.get(plan.itemIds[0]);
  return review?{item:review,action:'revision',label:'Revise '+review.title,reason:'Your starter plan is complete. Keep your understanding fresh with a short revision.',kind:'revision'}:null;
}
