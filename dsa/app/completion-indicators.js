/** Cloud confirmation is per checkbox; local-only learning never claims cloud sync. */
export function completionSaveState(info={}){
 if(!info.touched)return {state:'idle',label:'',description:''};
 if(info.cloudSupported&&info.signedIn&&info.confirmed)return {state:'synced',label:'Synced',description:'This completion is confirmed by your account sync.'};
 if(info.storageAvailable===false)return {state:'unsaved',label:'Not saved',description:'This change is only in this tab. Browser storage is unavailable; export your progress before closing.'};
 if(!info.cloudSupported)return {state:'local',label:'On device',description:'Saved on this device. This type of progress is not supported by the current cloud API.'};
 if(!info.signedIn)return {state:'pending',label:'On device',description:'Saved on this device. Sign in to sync this coding completion.'};
 return {state:'pending',label:['error','offline'].includes(info.status)?'Retry sync':info.status==='syncing'?'Syncing':'Pending',description:'Saved on this device, awaiting cloud confirmation. Use Sync progress to retry if needed.'};
}

export function mountCompletionIndicators({store,profile,root=document}){
 let frame=null,sequence=0;
 const selector='input[data-action="solve"],input[data-search-complete],input[data-interview-check],input[data-career-applied],input[data-company-application]';
 function refresh(){
  const inputs=[...root.querySelectorAll(selector)],profileState=inputs.some(input=>input.matches('[data-interview-check],[data-career-applied],[data-company-application]'))?profile.getState():null;
  for(const input of inputs){
   const id=input.dataset.id||input.dataset.searchComplete,profileId=input.dataset.interviewCheck||input.dataset.careerApplied||input.dataset.companyApplication;
   const record=profileId?(input.dataset.interviewCheck?profileState.interviewChecks?.[profileId]:profileState.applications?.[profileId]):null;
   const info=profileId?{touched:!!record?.updatedAt,cloudSupported:false,storageAvailable:profile.getPersistenceStatus().storageAvailable}:store.getCompletionSync(id);
   const display=completionSaveState(info),container=input.closest('.topic-row,.platform-search-result,.career-company-card')||input.parentElement;
   input.classList.add('completion-checkbox');input.dataset.saveState=display.state;container.dataset.saveState=display.state;
   if(!display.label){if(input.dataset.saveHintId){document.getElementById(input.dataset.saveHintId)?.remove();input.removeAttribute('aria-describedby');delete input.dataset.saveHintId;}input.removeAttribute('aria-description');input.removeAttribute('title');continue;}
   let hint=input.dataset.saveHintId?document.getElementById(input.dataset.saveHintId):null;
   if(!hint){
    hint=document.createElement('span');hint.id='completion-state-'+(++sequence);hint.className='completion-save-caption';input.dataset.saveHintId=hint.id;
    const host=input.closest('.check-cell')||container.querySelector('.platform-result-copy')||input.parentElement;host.append(hint);
    input.setAttribute('aria-describedby',((input.getAttribute('aria-describedby')||'')+' '+hint.id).trim());
   }
   if(hint.textContent!==display.label)hint.textContent=display.label;
   hint.dataset.saveState=display.state;hint.title=display.description;input.title=display.description;input.setAttribute('aria-description',display.description);
  }
 }
 const schedule=()=>{if(frame===null)frame=requestAnimationFrame(()=>{frame=null;refresh();});};
 const observer=new MutationObserver(schedule);observer.observe(root.body||root,{childList:true,subtree:true});
 const unsubscribeStore=store.subscribe(schedule),unsubscribeProfile=profile.subscribe(schedule);refresh();
 return {refresh,destroy(){observer.disconnect();if(frame!==null)cancelAnimationFrame(frame);unsubscribeStore();unsubscribeProfile();}};
}
