import {listLibraryEntries,saveLibraryEntry,deleteLibraryEntry} from './library-vault.js';
import {readingAccount} from './library-state.js';
import {element,button,readingDialog,announceReading} from './library-ui.js';

const hash=text=>{let value=2166136261;for(let i=0;i<text.length;i++){value^=text.charCodeAt(i);value=Math.imul(value,16777619);}return (value>>>0).toString(36);};
export function markAnnotationBlocks(flow){
 const seen=new Map();for(const node of flow.querySelectorAll('h2,h3,h4,p,li,pre,blockquote')){
  const key=hash(node.textContent),number=seen.get(key)||0;seen.set(key,number+1);node.dataset.annotationBlock=key+'-'+number;
 }
}
function textNodes(root){
 const nodes=[],walker=document.createTreeWalker(root,NodeFilter.SHOW_TEXT,{acceptNode:node=>node.parentElement.closest('.editor-gutter,.editor-copy')?NodeFilter.FILTER_REJECT:NodeFilter.FILTER_ACCEPT});
 while(walker.nextNode())nodes.push(walker.currentNode);return nodes;
}
export function capturePassage(flow,selection=getSelection()){
 if(!selection?.rangeCount||selection.isCollapsed)return null;const range=selection.getRangeAt(0);
 if(!flow.contains(range.startContainer)||!flow.contains(range.endContainer))return null;
 const selected=range.cloneContents();selected.querySelectorAll('.editor-gutter,.editor-copy').forEach(node=>node.remove());const quote=selected.textContent.trim();if(!quote||quote.length>10000)return null;
 const block=(range.startContainer.nodeType===1?range.startContainer:range.startContainer.parentElement).closest('[data-annotation-block]');
 const nodes=textNodes(flow),text=nodes.map(node=>node.textContent).join(''),prefix=document.createRange();prefix.selectNodeContents(flow);prefix.setEnd(range.startContainer,range.startOffset);const preceding=prefix.cloneContents();preceding.querySelectorAll('.editor-gutter,.editor-copy').forEach(node=>node.remove());const start=preceding.textContent.length;
 const exact=text.indexOf(quote,start);if(exact<0)return null;
 return {quote,start:exact,end:exact+quote.length,prefix:text.slice(Math.max(0,exact-40),exact),suffix:text.slice(exact+quote.length,exact+quote.length+40),block:block?.dataset.annotationBlock||''};
}
export function passageRange(flow,anchor){
 if(!anchor?.quote)return null;const nodes=textNodes(flow),text=nodes.map(node=>node.textContent).join('');let start=-1;
 if(text.slice(anchor.start,anchor.end)===anchor.quote)start=anchor.start;
 if(start<0){let position=0;while((position=text.indexOf(anchor.quote,position))>=0){if((!anchor.prefix||text.slice(Math.max(0,position-anchor.prefix.length),position)===anchor.prefix)&&(!anchor.suffix||text.slice(position+anchor.quote.length,position+anchor.quote.length+anchor.suffix.length)===anchor.suffix)){start=position;break;}position++;}}
 if(start<0)return null;const end=start+anchor.quote.length,range=document.createRange();let offset=0,started=false;
 for(const node of nodes){const next=offset+node.textContent.length;if(!started&&start<next){range.setStart(node,start-offset);started=true;}if(started&&end<=next){range.setEnd(node,end-offset);return range;}offset=next;}return null;
}
export async function writeNote(controller,anchor=null,existing=null){
 const owner=readingAccount(),state=controller?.state,{dialog,body}=readingDialog(existing?'Edit note':'A note for this page');
 const form=element('form'),quote=anchor?.quote||existing?.quote||'';
 if(quote)body.append(element('blockquote',quote));
 const label=element('label','Your note'),text=element('textarea');text.maxLength=20000;text.rows=7;text.required=true;text.value=existing?.text||'';label.append(text);
 const folderLabel=element('label','Collection'),folder=element('input');folder.maxLength=100;folder.value=existing?.folder||'';folder.placeholder='e.g. Interview revision';folderLabel.append(folder);
 const tagsLabel=element('label','Tags, separated by commas'),tags=element('input');tags.maxLength=500;tags.value=(existing?.tags||[]).join(', ');tagsLabel.append(tags);
 const status=element('p','','public-note');status.setAttribute('role','status');const submit=button('Save note');submit.type='submit';form.append(label,folderLabel,tagsLabel,submit,status);body.append(form);
 form.onsubmit=async event=>{event.preventDefault();if(owner!==readingAccount()){status.textContent='Your account changed. Reopen the notebook.';return;}submit.disabled=true;
  try{const result=await saveLibraryEntry({...existing,kind:'note',bookId:existing?.bookId||controller?.book.id,chapter:existing?.chapter??state?.chapter,ratio:existing?.ratio??state?.ratio,title:existing?.title||controller?.book.chapters[state.chapter].title||'Library note',text:text.value.trim(),quote,anchor:anchor||existing?.anchor,folder:folder.value.trim(),tags:tags.value.split(',').map(tag=>tag.trim()).filter(Boolean).slice(0,20)});announceReading(result.persisted?'Note saved on this device':'Note kept for this visit. Export your notebook to keep it.');dialog.close();}catch(error){status.textContent=error.message;submit.disabled=false;}
 };text.focus();
}

export function mountAnnotations(controller){
 const {flow,paper,book,reader}=controller;
 const highlights=element('div','','book-highlight-layer'),notes=element('div','','book-note-layer'),ink=document.createElementNS('http://www.w3.org/2000/svg','svg');ink.classList.add('book-ink-layer');ink.setAttribute('aria-hidden','true');paper.append(highlights,ink,notes);
 const selectionBar=element('div','','passage-tools');selectionBar.hidden=true;selectionBar.setAttribute('role','toolbar');selectionBar.setAttribute('aria-label','Selected passage');document.body.append(selectionBar);
 let selected,records=[],generation=0,drawing,tool='pen',color='#345c80',width=2,undo=[],redo=[],inkBar;
 function blocks(){markAnnotationBlocks(flow);}
 function blockRect(anchor){const node=[...flow.querySelectorAll('[data-annotation-block]')].find(node=>node.dataset.annotationBlock===anchor?.block);if(!node)return null;return node.getClientRects()[anchor.segment||0]||node.getBoundingClientRect();}
 function renderStroke(record){
  const rect=blockRect(record.anchor);if(!rect||!record.points?.length)return;const box=paper.getBoundingClientRect();if(rect.right<box.left||rect.left>box.right)return;
  const points=record.points.map(([x,y,p=.5])=>[rect.left-box.left+x*rect.width,rect.top-box.top+y*rect.height,p]);
  const group=document.createElementNS(ink.namespaceURI,'g');group.setAttribute('fill','none');group.setAttribute('stroke',record.color||'#345c80');group.setAttribute('stroke-linecap','round');group.setAttribute('stroke-linejoin','round');group.setAttribute('opacity',record.tool==='marker'?'.28':record.tool==='pencil'?'.6':'.9');
  const first=points[0],last=points.at(-1),shape=['line','arrow','box','circle'].includes(record.tool),path=document.createElementNS(ink.namespaceURI,'path');
  let d='M '+first[0]+' '+first[1];
  if(record.tool==='box')d+=' H '+last[0]+' V '+last[1]+' H '+first[0]+' Z';
  else if(record.tool==='circle'){const rx=Math.abs(last[0]-first[0])/2,ry=Math.abs(last[1]-first[1])/2,cx=(first[0]+last[0])/2,cy=(first[1]+last[1])/2;d='M '+(cx-rx)+' '+cy+' a '+rx+' '+ry+' 0 1 0 '+(rx*2)+' 0 a '+rx+' '+ry+' 0 1 0 '+(-rx*2)+' 0';}
  else if(shape){d+=' L '+last[0]+' '+last[1];if(record.tool==='arrow'){const angle=Math.atan2(last[1]-first[1],last[0]-first[0]);for(const delta of [-.5,.5])d+=' M '+last[0]+' '+last[1]+' l '+(-14*Math.cos(angle+delta))+' '+(-14*Math.sin(angle+delta));}}
  else d+=points.slice(1).map(point=>' L '+point[0]+' '+point[1]).join('');
  path.setAttribute('d',d);path.setAttribute('stroke-width',String(record.width||2));
  if(record.tool==='brush'||record.tool==='pen'){
   for(let i=1;i<points.length;i++){const segment=document.createElementNS(ink.namespaceURI,'path');segment.setAttribute('d','M '+points[i-1][0]+' '+points[i-1][1]+' L '+points[i][0]+' '+points[i][1]);segment.setAttribute('stroke-width',String((record.width||2)*(.4+points[i][2]*(record.tool==='brush'?2.6:1.2))));group.append(segment);}
  }else group.append(path);ink.append(group);
 }
 function paint(){
  highlights.replaceChildren();ink.replaceChildren();notes.replaceChildren();const box=paper.getBoundingClientRect();ink.setAttribute('viewBox','0 0 '+box.width+' '+box.height);let noteOffset=0;
  for(const record of records.filter(record=>record.chapter===controller.state.chapter)){
   if(record.kind==='highlight'){const range=passageRange(flow,record.anchor);if(!range)continue;for(const rect of range.getClientRects()){if(rect.right<box.left||rect.left>box.right)continue;const mark=element('span');mark.style.cssText='left:'+(rect.left-box.left)+'px;top:'+(rect.top-box.top)+'px;width:'+rect.width+'px;height:'+rect.height+'px;background:'+record.color;highlights.append(mark);}}
   if(record.kind==='ink')renderStroke(record);
   if(record.kind==='note'){
    const range=passageRange(flow,record.anchor),rect=range?.getClientRects()[0];
    if(rect?(rect.right<box.left||rect.left>box.right):Math.abs((record.ratio||0)-controller.state.ratio)>.02)continue;
    const marker=button('✎',()=>void writeNote(controller,record.anchor,record),'book-margin-note');marker.setAttribute('aria-label','Read or edit note: '+(record.text||'').slice(0,100));marker.title=(record.text||'Note').slice(0,140);marker.style.top=Math.max(12,Math.min(box.height-50,(rect?rect.top-box.top:35)+noteOffset*46))+'px';notes.append(marker);noteOffset++;
   }
  }
  if(drawing)renderStroke(drawing);
 }
 async function reload(){const token=++generation,account=readingAccount(),entries=await listLibraryEntries({bookId:book.id});if(token!==generation||account!==readingAccount())return;records=entries;paint();}
 const highlight=async value=>{if(!selected)return;const anchor=selected;selected=null;selectionBar.hidden=true;getSelection()?.removeAllRanges();const result=await saveLibraryEntry({kind:'highlight',bookId:book.id,chapter:controller.state.chapter,ratio:controller.state.ratio,title:book.chapters[controller.state.chapter].title,quote:anchor.quote,anchor,color:value});announceReading(result.persisted?'Passage highlighted':'Highlight kept for this visit. Export to keep it.');};
 for(const [name,value]of[['Gold','#e8cf7b'],['Rose','#dfa6b9'],['Blue','#a7cbe7'],['Green','#b4d0a3']]){const control=button(name,()=>void highlight(value));control.style.setProperty('--swatch',value);selectionBar.append(control);}
 selectionBar.append(button('Note',()=>{const anchor=selected;selectionBar.hidden=true;void writeNote(controller,anchor);}));
 selectionBar.addEventListener('pointerdown',event=>event.preventDefault());
 const select=()=>{if(reader.dataset.inkMode)return;selected=capturePassage(flow);selectionBar.hidden=!selected;if(selected){const rect=getSelection().getRangeAt(0).getBoundingClientRect();selectionBar.style.left=Math.max(8,Math.min(innerWidth-300,rect.left))+'px';selectionBar.style.top=Math.max(8,Math.min(innerHeight-100,rect.bottom+8))+'px';}};
 flow.addEventListener('pointerup',()=>setTimeout(select,20));flow.addEventListener('keyup',select);
 document.addEventListener('pointerdown',event=>{if(!selectionBar.contains(event.target)&&!flow.contains(event.target))selectionBar.hidden=true;});
 async function toggleInk(){
  if(inkBar){inkBar.remove();inkBar=null;delete reader.dataset.inkMode;reader.querySelector('[data-reader-panel=ink]').setAttribute('aria-pressed','false');controller.refresh();return;}
  selected=null;selectionBar.hidden=true;getSelection()?.removeAllRanges();reader.dataset.inkMode='true';reader.querySelector('[data-reader-panel=ink]').setAttribute('aria-pressed','true');
  inkBar=element('div','','book-ink-tools');inkBar.setAttribute('role','toolbar');inkBar.setAttribute('aria-label','Writing tools');
  const select=element('select');select.setAttribute('aria-label','Drawing tool');for(const value of ['pen','pencil','marker','brush','line','arrow','box','circle']){const option=element('option',value[0].toUpperCase()+value.slice(1));option.value=value;select.append(option);}select.value=tool;select.onchange=()=>tool=select.value;
  const colors=element('input');colors.type='color';colors.value=color;colors.setAttribute('aria-label','Ink color');colors.oninput=()=>color=colors.value;
  const size=element('input');size.type='range';size.min=1;size.max=16;size.value=width;size.setAttribute('aria-label','Ink width');size.oninput=()=>width=Number(size.value);
  inkBar.append(select,colors,size,button('Undo',async()=>{const id=undo.pop();if(!id)return;const record=records.find(record=>record.id===id);if(record){redo.push(record);await deleteLibraryEntry(id);}}),button('Redo',async()=>{const record=redo.pop();if(record){await saveLibraryEntry({...record,deleted:false});undo.push(record.id);}}),button('Done',()=>void toggleInk()));reader.querySelector('.book-reader-heading').append(inkBar);controller.refresh();
 }
 const nearest=(x,y)=>{
  const candidates=[...flow.querySelectorAll('[data-annotation-block]')].flatMap(node=>[...node.getClientRects()].map((rect,segment)=>({node,rect,segment}))).filter(({rect})=>rect.width&&rect.height&&rect.right>=paper.getBoundingClientRect().left&&rect.left<=paper.getBoundingClientRect().right);
  return candidates.sort((a,b)=>Math.hypot(x-Math.max(a.rect.left,Math.min(x,a.rect.right)),y-Math.max(a.rect.top,Math.min(y,a.rect.bottom)))-Math.hypot(x-Math.max(b.rect.left,Math.min(x,b.rect.right)),y-Math.max(b.rect.top,Math.min(y,b.rect.bottom))))[0];
 };
 const addPoint=event=>{const rect=blockRect(drawing.anchor);if(!rect)return;drawing.points.push([(event.clientX-rect.left)/rect.width,(event.clientY-rect.top)/rect.height,event.pressure||.5]);if(drawing.points.length>4000)drawing.points=drawing.points.filter((_,i)=>i%2===0);};
 paper.addEventListener('pointerdown',event=>{if(!reader.dataset.inkMode||event.button!==0)return;const anchor=nearest(event.clientX,event.clientY);if(!anchor)return;event.preventDefault();paper.setPointerCapture(event.pointerId);drawing={id:crypto.randomUUID(),kind:'ink',bookId:book.id,chapter:controller.state.chapter,ratio:controller.state.ratio,title:book.chapters[controller.state.chapter].title,color,width,tool,anchor:{block:anchor.node.dataset.annotationBlock,segment:anchor.segment},points:[],pointerId:event.pointerId,account:readingAccount()};addPoint(event);paint();});
 paper.addEventListener('pointermove',event=>{if(!drawing||drawing.pointerId!==event.pointerId)return;event.preventDefault();for(const point of event.getCoalescedEvents?.()||[event])addPoint(point);paint();});
 const stop=async event=>{if(!drawing||drawing.pointerId!==event.pointerId)return;const record=drawing;drawing=null;if(event.type==='pointercancel'||record.account!==readingAccount()){paint();return;}delete record.pointerId;delete record.account;if(record.points.length===1)record.points.push([...record.points[0]]);undo.push(record.id);redo=[];records.push(record);paint();try{const result=await saveLibraryEntry(record);announceReading(result.persisted?'Ink saved on this device':'Ink kept for this visit. Export to keep it.');}catch(error){announceReading(error.message);paint();}};
 paper.addEventListener('pointerup',stop);paper.addEventListener('pointercancel',stop);
 blocks();void reload();document.addEventListener('library-chapter-loaded',()=>{blocks();selectionBar.hidden=true;});document.addEventListener('library-page-change',()=>{selectionBar.hidden=true;paint();});window.addEventListener('getpath-library-change',()=>void reload());window.addEventListener('storage',()=>{drawing=null;void reload();});
 return {toggleInk,paint,selection:()=>selected};
}
