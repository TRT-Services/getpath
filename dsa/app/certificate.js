import {buildCertificateMilestones,certificateCompletion,certificateCandidate,issueCertificate} from './certificate-model.js';
export {CERTIFICATE_COURSES,courseCompletion} from './certificate-model.js';
const escape=value=>String(value??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const dateLabel=value=>new Date(value).toLocaleDateString(undefined,{year:'numeric',month:'long',day:'numeric'});
const keyFor=id=>'dsarchive.workspace.certificates.v2:'+encodeURIComponent(id);

export function mountCertificates({items=[],stages=[],learningPaths,interviewGroups=[],bank,getProgress=()=>({}),getInterviewCheck=()=>false,getUser=()=>null,onSignIn=()=>{},onToast=()=>{},storage}={}){
 if(storage===undefined)try{storage=globalThis.localStorage;}catch{storage=null;}
 document.querySelector('#certificate-dialog')?.remove();
 const definitions=buildCertificateMilestones({items,stages,learningPaths,interviewGroups,bank}),byId=new Map(definitions.map(entry=>[entry.id,entry]));
 const dialog=document.createElement('dialog');dialog.id='certificate-dialog';dialog.className='certificate-dialog';dialog.setAttribute('aria-labelledby','certificate-title');document.body.append(dialog);
 const memory=new Map();let selected='subject:fullstack',openedOwner=null,printTitle=null;
 const completion=id=>certificateCompletion(byId.get(id),getProgress,getInterviewCheck);
 function records(owner){
  let saved={};try{const value=JSON.parse(storage.getItem(keyFor(owner))||'{}');if(value&&typeof value==='object'&&!Array.isArray(value))saved=value;}catch{/* In-memory certificates still print. */}
  return {...saved,...memory.get(owner)};
 }
 function currentRecord(){
  const user=getUser(),candidate=certificateCandidate(user),milestone=byId.get(selected),status=completion(selected);
  if(!candidate||!milestone||!status.complete)return null;
  const saved=records(candidate.id),record=issueCertificate({milestone,completion:status,user,previous:saved[selected]});
  if(JSON.stringify(saved[selected])!==JSON.stringify(record)){
   saved[selected]=record;memory.set(candidate.id,saved);
   try{storage.setItem(keyFor(candidate.id),JSON.stringify(saved));}catch{onToast('Certificate ready for this session. Save it as a PDF to keep a copy.');}
  }
  return record;
 }
 function sheet(record){
  return '<article class="certificate-sheet" aria-label="Completion certificate"><div class="certificate-top"><img src="./assets/getpath-mark.svg" alt="" width="36" height="36"><span>Getpath</span><small>Powered by <strong>Tecresearch</strong></small></div><div class="certificate-award"><span class="certificate-kicker">A MILESTONE IN YOUR LEARNING JOURNEY</span><h3>Certificate of Completion</h3><p>Presented to</p><strong class="certificate-candidate">'+escape(record.name)+'</strong><p>for completing the '+(record.mode==='interview'?'interview practice syllabus':'learning syllabus')+' in</p><h4>'+escape(record.title)+'</h4></div><div class="certificate-bottom"><div><span>ISSUED ON</span><strong>'+escape(dateLabel(record.date))+'</strong></div><div class="certificate-seal" aria-hidden="true">✓</div><div><span>COMPLETED</span><strong>'+record.total.toLocaleString()+' '+(record.mode==='interview'?'questions':'topics')+'</strong></div></div><footer><span>Certificate ID: '+escape(record.id)+'</span><span>Based on tracked completion · learning.tecresearch.me</span></footer></article>';
 }
 function render(){
  const milestone=byId.get(selected),status=completion(selected),candidate=certificateCandidate(getUser()),record=currentRecord(),groups=[...new Set(definitions.map(entry=>entry.group))];
  dialog.innerHTML='<header class="certificate-controls certificate-heading"><div><span class="eyebrow">YOUR LEARNING MILESTONES</span><h2 id="certificate-title">Completion certificates</h2></div><button class="icon-button" data-cert-close aria-label="Close certificates">&#10005;</button></header><div class="certificate-controls"><label class="form-label" for="certificate-course">Phase or subject</label><select id="certificate-course">'+groups.map(group=>'<optgroup label="'+escape(group)+'">'+definitions.filter(entry=>entry.group===group).map(entry=>'<option value="'+escape(entry.id)+'" '+(entry.id===selected?'selected':'')+'>'+escape(entry.title)+'</option>').join('')+'</optgroup>').join('')+'</select><div class="certificate-progress"><strong>'+status.done.toLocaleString()+' / '+status.total.toLocaleString()+' '+(milestone.mode==='interview'?'questions practiced':'topics completed')+'</strong><span>'+Math.floor(status.total?status.done/status.total*100:0)+'%</span><progress max="'+(status.total||1)+'" value="'+status.done+'" aria-label="Syllabus completion"></progress></div>'+
   (!candidate?'<div class="certificate-notice"><p>Sign in to generate a certificate with your account name.</p><button class="button button-green" data-cert-sign-in>Sign in for certificate</button></div>':'<p class="certificate-account">Candidate: <strong>'+escape(candidate.name)+'</strong><span>From your signed-in account</span></p>')+
   (!status.complete?'<p class="certificate-notice">'+(status.total?'Complete the remaining '+(status.total-status.done).toLocaleString()+' '+(milestone.mode==='interview'?'questions':'topics')+' to unlock this certificate.':'This syllabus has no certificate requirements yet.')+'</p>':'')+'</div>'+
   (record?'<div class="certificate-controls certificate-downloads"><button class="button button-green" data-cert-print>Print / Save as PDF</button><span>Choose “Save as PDF” in the print dialog.</span></div>'+sheet(record):'');
 }
 function openCertificate(id='subject:fullstack'){
  selected=byId.has(id)?id:'subject:fullstack';openedOwner=certificateCandidate(getUser())?.id||null;
  render();if(!dialog.open)dialog.showModal();return dialog;
 }
 function clearPrint(){document.querySelector('#certificate-print')?.remove();delete document.body.dataset.certificatePrint;if(printTitle!==null){document.title=printTitle;printTitle=null;}}
 function preparePrint(){
  clearPrint();if(!dialog.open)return;
  const record=currentRecord();if(!record||record.ownerId!==openedOwner){render();return;}
  const page=document.createElement('div');page.id='certificate-print';page.innerHTML=sheet(record);document.body.append(page);document.body.dataset.certificatePrint='true';printTitle=document.title;document.title='Getpath - '+record.title+' - '+record.name;
 }
 function refresh(){
  if(!dialog.open)return;
  if((certificateCandidate(getUser())?.id||null)!==openedOwner){clearPrint();dialog.close();return;}
  render();
 }
 dialog.addEventListener('change',event=>{if(event.target.id==='certificate-course'){selected=event.target.value;render();}});
 dialog.addEventListener('click',event=>{
  if(event.target.closest('[data-cert-close]'))dialog.close();
  if(event.target===dialog){const box=dialog.getBoundingClientRect();if(event.clientX<box.left||event.clientX>box.right||event.clientY<box.top||event.clientY>box.bottom)dialog.close();}
  if(event.target.closest('[data-cert-sign-in]')){
   const id=selected;dialog.close();const account=onSignIn();account?.addEventListener('close',()=>{if(certificateCandidate(getUser()))openCertificate(id);},{once:true});
  }
  if(event.target.closest('[data-cert-print]')){
   if(!currentRecord()||certificateCandidate(getUser())?.id!==openedOwner){refresh();return;}
   preparePrint();window.print();clearPrint();
  }
 });
 dialog.addEventListener('close',clearPrint);
 const delegated=event=>{const button=event.target.closest('[data-certificate]');if(button){event.preventDefault();openCertificate(button.dataset.certificate||undefined);}};
 const changed=event=>{if(['dsa_user','dsa_token',null].includes(event.key)){clearPrint();dialog.close();}else if(dialog.open)refresh();};
 document.addEventListener('click',delegated);window.addEventListener('storage',changed);window.addEventListener('beforeprint',preparePrint);window.addEventListener('afterprint',clearPrint);
 openCertificate.refresh=refresh;
 openCertificate.renderActions=(host,targets)=>{
  host.hidden=!targets.length;host.innerHTML=targets.filter(([id])=>byId.has(id)).map(([id,label])=>{const status=completion(id);return '<button class="certificate-entry" data-certificate="'+escape(id)+'" title="'+escape(byId.get(id).title)+'">'+escape(label)+'<small>'+(status.complete?'Ready · '+(certificateCandidate(getUser())?'View certificate':'Sign in to issue'):status.done.toLocaleString()+' / '+status.total.toLocaleString()+' completed')+'</small></button>';}).join('');
 };
 openCertificate.destroy=()=>{clearPrint();dialog.remove();document.removeEventListener('click',delegated);window.removeEventListener('storage',changed);window.removeEventListener('beforeprint',preparePrint);window.removeEventListener('afterprint',clearPrint);};
 return openCertificate;
}
