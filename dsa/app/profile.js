/** Per-account learning context. Content completion remains in the shared store. */
const KEY='dsarchive.learner.v1:';
const clone=value=>JSON.parse(JSON.stringify(value));
const blank=()=>({version:1,targetRole:'',targetCompany:'',recent:[],assessments:[],resume:{summary:false,education:false,skills:false,projects:false,proofread:false},skills:{},applications:{},interviewChecks:{},updatedAt:0});
// Timestamped false records preserve unchecking across tabs and backup imports.
function mergeChecks(left,right,prefix){
 const merged={};
 for(const source of [left,right])if(source&&typeof source==='object'&&!Array.isArray(source))for(const [id,record]of Object.entries(source)){
  if(!id.startsWith(prefix)||id.length>1000||!record||typeof record.checked!=='boolean'||!Number.isFinite(record.updatedAt)||record.updatedAt<0)continue;
  const old=merged[id];if(!old||record.updatedAt>old.updatedAt||record.updatedAt===old.updatedAt&&!record.checked)merged[id]={checked:record.checked,updatedAt:record.updatedAt};
 }
 return merged;
}
export function createLearnerProfile(store,options={}){
  let storage;try{storage=Object.hasOwn(options,'storage')?options.storage:globalThis.localStorage;}catch{}const eventTarget=options.eventTarget??globalThis.window;
  let storageAvailable=!!storage;
  const listeners=new Set(),memory=new Map();let currentId=store.getState().user?.id||'guest';
  const owner=()=>store.getState().user?.id||'guest';
  const read=()=>{const id=owner(),key=KEY+encodeURIComponent(id);let saved=memory.get(key);try{const raw=storage?.getItem(key);if(raw){const persisted=JSON.parse(raw);const base=!saved||(persisted.updatedAt||0)>(saved.updatedAt||0)?persisted:saved;saved={...base,applications:mergeChecks(saved?.applications,persisted.applications,'career-link:'),interviewChecks:mergeChecks(saved?.interviewChecks,persisted.interviewChecks,'interview:')};}}catch{storageAvailable=false;}const state={...blank(),...(saved&&typeof saved==='object'?saved:{})};state.recent=Array.isArray(state.recent)?state.recent.filter(entry=>entry&&typeof entry.itemId==='string').slice(0,12):[];state.assessments=Array.isArray(state.assessments)?state.assessments.filter(entry=>entry&&typeof entry.itemId==='string'&&Number.isFinite(entry.score)&&Number.isFinite(entry.total)&&entry.total>0).slice(-100):[];state.resume={...blank().resume,...(state.resume||{})};state.skills=state.skills&&typeof state.skills==='object'?state.skills:{};state.applications=mergeChecks(null,state.applications,'career-link:');state.interviewChecks=mergeChecks(null,state.interviewChecks,'interview:');return state;};
  const emit=()=>{const state=read();for(const listener of listeners)listener(clone(state));eventTarget?.dispatchEvent(new CustomEvent('dsarchive:learner-profile',{detail:{userId:owner(),state:clone(state)}}));};
  const update=change=>{const state=read();change(state);state.updatedAt=Math.max(Date.now(),(Number(state.updatedAt)||0)+1);const key=KEY+encodeURIComponent(owner());memory.set(key,clone(state));try{storage?.setItem(key,JSON.stringify(state));storageAvailable=!!storage;}catch{storageAvailable=false;}emit();return clone(state);};
  const unsubscribe=store.subscribe(()=>{const id=owner();if(currentId!==id){currentId=id;emit();}});
  const onStorage=event=>{
    const key=KEY+encodeURIComponent(owner());if(event.key!==key&&event.key!==null)return;
    // Reconcile simultaneous writes from different tabs, including explicit unchecks.
    const state=read();memory.set(key,clone(state));
    try{const persisted=JSON.parse(storage?.getItem(key)||'null');if(persisted){const same=(left,right)=>{const ids=new Set([...Object.keys(left||{}),...Object.keys(right||{})]);return [...ids].every(id=>left?.[id]?.checked===right?.[id]?.checked&&left?.[id]?.updatedAt===right?.[id]?.updatedAt);};if(!same(state.applications,persisted.applications)||!same(state.interviewChecks,persisted.interviewChecks)){state.updatedAt=Math.max(Date.now(),state.updatedAt+1);memory.set(key,clone(state));storage?.setItem(key,JSON.stringify(state));}}}catch{}
    emit();
  };eventTarget?.addEventListener('storage',onStorage);
  return {
    getPersistenceStatus:()=>({storageAvailable}),
    getState:()=>clone(read()),subscribe(listener){listeners.add(listener);return()=>listeners.delete(listener);},
    setTargetRole(id){return update(state=>state.targetRole=String(id||''));},setTargetCompany(name){return update(state=>state.targetCompany=String(name||''));},
    visit(itemId,action='learn'){return update(state=>{state.recent=[{itemId:String(itemId),action:String(action),at:new Date().toISOString()},...state.recent.filter(entry=>entry.itemId!==itemId)].slice(0,12);});},
    saveAssessment(result){if(!result||typeof result.itemId!=='string'||!Number.isFinite(Number(result.score))||(!Number.isFinite(Number(result.total))||!(Number(result.total)>0)))throw new Error('Assessment results need an item, score, and total.');return update(state=>state.assessments.push({itemId:result.itemId,kind:String(result.kind||'quiz'),score:Math.max(0,Math.min(Number(result.total),Number(result.score))),total:Number(result.total),at:new Date().toISOString()}));},
    setResume(key,value){if(!Object.hasOwn(blank().resume,key))return;return update(state=>state.resume[key]=!!value);},
    setSkill(skill,value){return update(state=>{const key=String(skill).slice(0,100);if(key!=='__proto__'&&key!=='constructor')state.skills[key]=!!value;});},
    setApplied(id,checked){if(typeof id!=='string'||!id.startsWith('career-link:')||id.length>1000)throw new Error('Choose a company from the directory.');return update(state=>{state.applications[id]={checked:!!checked,updatedAt:Math.max(Date.now(),state.updatedAt+1)};});},
    setInterviewChecked(id,checked){if(typeof id!=='string'||!id.startsWith('interview:')||id.length>1000)throw new Error('Choose an interview question.');return update(state=>{state.interviewChecks[id]={checked:!!checked,updatedAt:Math.max(Date.now(),state.updatedAt+1)};});},
    exportState:()=>({app:'DSArchive learner context',version:1,profile:clone(read())}),
    importState(raw){if(raw?.app!=='DSArchive learner context'||raw.version!==1||!raw.profile||typeof raw.profile!=='object')throw new Error('This is not a DSArchive learner context export.');const incoming=raw.profile;return update(state=>{state.applications=mergeChecks(state.applications,incoming.applications,'career-link:');state.interviewChecks=mergeChecks(state.interviewChecks,incoming.interviewChecks,'interview:');for(const key of ['targetRole','targetCompany'])if(typeof incoming[key]==='string')state[key]=incoming[key];for(const key of Object.keys(state.resume))if(typeof incoming.resume?.[key]==='boolean')state.resume[key]=incoming.resume[key];if(incoming.skills&&typeof incoming.skills==='object'&&!Array.isArray(incoming.skills)){for(const [skill,value]of Object.entries(incoming.skills))if(skill!=='__proto__'&&skill!=='constructor'&&typeof value==='boolean')state.skills[skill.slice(0,100)]=value;}if(Array.isArray(incoming.recent)){state.recent=[...incoming.recent.filter(entry=>entry&&typeof entry.itemId==='string'&&typeof entry.at==='string'&&Number.isFinite(Date.parse(entry.at))),...state.recent].sort((a,b)=>Date.parse(b.at)-Date.parse(a.at)).filter((entry,index,array)=>array.findIndex(value=>value.itemId===entry.itemId)===index).slice(0,12);}if(Array.isArray(incoming.assessments))state.assessments.push(...incoming.assessments.filter(entry=>entry&&typeof entry.itemId==='string'&&Number.isFinite(entry.score)&&Number.isFinite(entry.total)&&entry.total>0).slice(-100));});},
    destroy(){unsubscribe();eventTarget?.removeEventListener('storage',onStorage);listeners.clear();}
  };
}
