import {loadSolutionContext,safeSolutionReference,solutionAIURL} from './solution-context.js';
﻿/** Open Google AI Mode from a direct user click, leaving Getpath's route and scroll intact. */
export function mountGoogleAIPopup({onToast=()=>{},windowObject=window,eventTarget=document,contextLoader=loadSolutionContext}={}){
 function open(value,{solutionReference=''}={}){
  let url;try{url=new URL(value);if(url.protocol!=='https:'||url.hostname!=='www.google.com'||url.pathname!=='/aimode')return false;}catch{return false;}
  const screen=windowObject.screen||{},availableWidth=screen.availWidth||windowObject.innerWidth||1024,availableHeight=screen.availHeight||windowObject.innerHeight||768;
  const width=Math.min(960,Math.max(280,availableWidth-40)),height=Math.min(900,Math.max(320,availableHeight-60));
  const left=Math.round((screen.availLeft||0)+(availableWidth-width)/2),top=Math.round((screen.availTop||0)+(availableHeight-height)/2);
  let popup;
  try{
   // Open a blank window synchronously so a blocker can be detected. Sever its
   // opener before Google navigation; noopener in window.open would return null
   // even when opening succeeds and cannot reliably identify blocked popups.
   popup=windowObject.open('about:blank','_blank',`popup=yes,width=${width},height=${height},left=${left},top=${top},resizable=yes,scrollbars=yes`);
   if(!popup){onToast('Allow popups for Getpath, then select Google AI Mode again.');return false;}
   popup.opener=null;
   if(solutionReference){
    const reference=safeSolutionReference(solutionReference,windowObject.location?.origin||'');
    if(reference){
     try{const message=popup.document.createElement('p');message.textContent='Preparing the Getpath solution for Google AI Mode…';popup.document.body.append(message);}catch{}
     void contextLoader(reference,{origin:windowObject.location.origin}).then(context=>{if(popup.closed)return;const result=solutionAIURL(url.href,context);popup.location.replace(result.url);if(result.excerpt)onToast('Opened Google AI with a solution excerpt and its full reference link.');}).catch(()=>{if(popup.closed)return;try{popup.location.replace(url.href);}catch{}onToast('The solution context could not load. Google AI opened with the problem request.');});
    }else popup.location.replace(url.href);
   }else popup.location.replace(url.href);
   popup.focus();
   return true;
  }catch{try{popup?.close();}catch{}onToast('The Google AI popup could not open. Allow popups and try again.');return false;}
 }
 const click=event=>{const link=event.target.closest?.('a[data-google-ai],a[href^="https://www.google.com/aimode?"]');if(!link)return;event.preventDefault();open(link.href,{solutionReference:link.dataset?.solutionContext||''});};
 const prefetch=event=>{const link=event.target.closest?.('a[data-solution-context][data-google-ai]');if(link?.dataset.solutionContext)void contextLoader(link.dataset.solutionContext,{origin:windowObject.location?.origin}).catch(()=>{});};
 eventTarget.addEventListener('pointerover',prefetch);eventTarget.addEventListener('focusin',prefetch);
 eventTarget.addEventListener('click',click);
 return {open,destroy(){eventTarget.removeEventListener('click',click);eventTarget.removeEventListener('pointerover',prefetch);eventTarget.removeEventListener('focusin',prefetch);}};
}
