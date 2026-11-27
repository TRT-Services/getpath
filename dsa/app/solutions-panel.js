import {loadContent} from './catalog.js';
import {renderContent} from './reader.js';
const node=(tag,className,text)=>{const element=document.createElement(tag);if(className)element.className=className;if(text!==undefined)element.textContent=text;return element;};
/** Static saved answers only. No model API, backend, iframe or external navigation. */
export function mountSolutions({items,onOpenItem}){
 const byId=new Map(items.map(item=>[item.id,item]));let sequence=0;
 async function open(item,target){
  const run=++sequence;if(!target)onOpenItem(item,{keepOpen:true});
  const root=target||document.querySelector('.inline-topic');if(!root||!target&&root.dataset.itemId!==item.id)return;
  root.querySelector('.inline-ai-answer')?.remove();
  const panel=node('section','inline-ai-answer');panel.setAttribute('aria-label','Worked solution');panel.append(node('h3','','Solution: '+item.title));const status=node('p','inline-topic-muted','Loading saved solution...');status.setAttribute('role','status');panel.append(status);const header=root.querySelector('.inline-topic-header');if(header)header.after(panel);else root.append(panel);panel.scrollIntoView({behavior:'smooth',block:'nearest'});const body=node('div');panel.append(body);
  try{
   const content=await loadContent(item.id);if(run!==sequence||!panel.isConnected)return;
   if(content?.practicalExercises?.length){status.textContent='Getpath worked answers';for(const exercise of content.practicalExercises){body.append(node('h4','',exercise.question));const list=node('ol');for(const step of exercise.steps)list.append(node('li','',step));body.append(list,node('p','worked-answer',exercise.answer));}}
   else if(item.kind==='interview'&&content?.definition){status.textContent='Getpath interview answer';body.innerHTML=renderContent({definition:content.definition,code:content.code});}
   else if(content?.moduleGuide){const guide=content.moduleGuide;status.textContent='Module worked example: '+guide.title;body.innerHTML=renderContent({definition:guide.scenario,algorithm:guide.solutionSteps,code:guide.example});}
   else if(content?.code||content?.algorithm){status.textContent='Saved reference solution';body.innerHTML=renderContent({definition:content.definition,algorithm:content.algorithm,examples:content.examples,code:content.code,complexity:content.complexity});}
   else {status.textContent='A worked solution has not been added for this topic yet.';body.append(node('p','','Your question, notes and completion tracking remain available below.'));}
   body.querySelectorAll('[data-copy-code]').forEach(button=>button.remove());
  }catch{if(run===sequence&&panel.isConnected)status.textContent='The saved solution could not load. Select Solution to retry.';}
 }
 const click=event=>{const trigger=event.target.closest('[data-solution-item]');if(!trigger)return;const item=byId.get(trigger.dataset.solutionItem);if(!item)return;event.preventDefault();void open(item,trigger.closest('.worked-exercise,.inline-question-row,.inline-interview-question'));};document.addEventListener('click',click);
 return {open,destroy(){++sequence;document.removeEventListener('click',click);}};
}
