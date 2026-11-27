import {element,button,readingDialog,announceReading} from './library-ui.js';
import {mountAnnotations,passageRange} from './library-annotations.js';
import {openNotebook} from './library-notebook.js';
import {listLibraryEntries,saveLibraryEntry,deleteLibraryEntry} from './library-vault.js';
import {readingAccount} from './library-state.js';
import {offlineBookDialog} from './library-offline.js';
import {openAppearance} from './library-reader-preferences.js';
import {searchKnowledge} from './knowledge-search.js';

export async function mountReaderExperience(controller){
 const {reader,book,flow}=controller,annotations=mountAnnotations(controller);
 function contents(){
  const {dialog,body}=readingDialog('Contents',{wide:true}),search=element('input'),list=element('ol','','printed-contents'),more=button('More chapters');
  body.append(element('p',book.title,'contents-book-title'));search.type='search';search.placeholder='Find a chapter in this book';search.setAttribute('aria-label','Find a chapter');body.append(search,list,more);let limit=60;
  const render=()=>{list.replaceChildren();const entries=book.chapters.map((entry,index)=>({...entry,index})).filter(entry=>entry.title.toLowerCase().includes(search.value.toLowerCase()));for(const entry of entries.slice(0,limit)){const row=element('li'),link=button('');link.append(element('span',String(entry.index+1).padStart(2,'0'),'contents-number'),element('span',entry.title),element('span','→'));if(entry.index===controller.state.chapter)link.setAttribute('aria-current','page');link.onclick=()=>{dialog.close();void controller.show(entry.index);};row.append(link);list.append(row);}more.hidden=entries.length<=limit;};search.oninput=()=>{limit=60;render();};more.onclick=()=>{limit+=60;render();};render();search.focus();
 }
 function cover(){
  const {dialog,body}=readingDialog(book.title);dialog.classList.add('cover-dialog');const cover=element('div','','entry-hardcover'),open=button('Open book →');
  cover.append(element('p',book.section,'cover-edition'),element('h2',book.title),element('div','','cover-orbit'),element('p','GETPATH · TECRESEARCH','cover-publisher'));body.append(cover,open);
  open.onclick=async()=>{open.disabled=true;cover.classList.add('cover-opening');if(!matchMedia('(prefers-reduced-motion: reduce)').matches)await new Promise(resolve=>setTimeout(resolve,650));dialog.close();contents();};
 }
 async function find(){
  const {dialog,body}=readingDialog('Find in your book',{wide:true}),form=element('form','','reader-find-form'),query=element('input'),scope=element('select'),submit=button('Find');submit.type='submit';query.type='search';query.placeholder='A phrase, formula, code, or topic';query.setAttribute('aria-label','Find in book');scope.setAttribute('aria-label','Search scope');
  for(const [value,title]of[['chapter','This chapter'],['book','This book'],['notes','My notebook'],['all','Entire platform']])scope.append(new Option(title,value));
  form.append(query,scope,submit);const status=element('p','','public-note'),results=element('div','','reader-find-results');status.setAttribute('role','status');body.append(form,status,results);let index;
  form.onsubmit=async event=>{event.preventDefault();const value=query.value.trim();if(!value)return;if(scope.value==='all'){location.href='/learn/search/?q='+encodeURIComponent(value);return;}results.replaceChildren();status.textContent='Searching…';
   try{
    if(scope.value==='chapter'){
     const nodes=[...flow.querySelectorAll('p,h2,h3,li,pre')].filter(node=>node.textContent.toLowerCase().includes(value.toLowerCase())&&!node.querySelector('p,pre'));
     for(const node of nodes.slice(0,60))results.append(button(node.textContent.slice(0,240),()=>{dialog.close();controller.goTo(node);node.classList.add('reader-found');setTimeout(()=>node.classList.remove('reader-found'),4000);}));status.textContent=nodes.length+' matching passages';
    }else if(scope.value==='notes'){
     const rows=await listLibraryEntries({bookId:book.id}),matches=rows.filter(row=>[row.text,row.quote,row.title,...row.tags||[]].join(' ').toLowerCase().includes(value.toLowerCase()));for(const row of matches.slice(0,60))results.append(button(row.quote||row.text||row.title,async()=>{dialog.close();await controller.show(row.chapter||0);controller.goToRatio(row.ratio||0);const range=passageRange(flow,row.anchor);if(range)controller.goTo(range.startContainer.parentElement);}));status.textContent=matches.length+' notebook entries';
    }else{
     index||=await fetch('/learn/library-index.json').then(response=>{if(!response.ok)throw new Error('Book search needs an internet connection.');return response.json();});const paths=new Map(book.chapters.map((chapter,index)=>[chapter.path,index])),records=index.records.filter(record=>paths.has(record.path?.split('#')[0]));const matches=searchKnowledge(records,value,{limit:60});
     for(const {record,related}of matches)results.append(button(record.title+(related?' · Related topic':''),()=>{dialog.close();void controller.show(paths.get(record.path.split('#')[0]));}));status.textContent=matches.length+' matching chapters and topics';
    }
    if(!results.children.length){const link=element('a','Search this across the platform →');link.href='/learn/search/?q='+encodeURIComponent(value);results.append(link);}
   }catch(error){status.textContent=error.message;}
  };query.focus();
 }
 const bookmark=reader.querySelector('[data-book-bookmark]');
 async function updateBookmark(){const state=controller.state,entries=await listLibraryEntries({kind:'bookmark',bookId:book.id});if(state.chapter!==controller.state.chapter)return;const selected=entries.some(entry=>entry.chapter===state.chapter&&Math.abs((entry.ratio||0)-state.ratio)<.001);bookmark.setAttribute('aria-pressed',String(selected));bookmark.textContent=selected?'Bookmarked':'Bookmark';}
 bookmark.onclick=async()=>{const state=controller.state,entries=await listLibraryEntries({kind:'bookmark',bookId:book.id}),existing=entries.find(entry=>entry.chapter===state.chapter&&Math.abs((entry.ratio||0)-state.ratio)<.001);if(existing)await deleteLibraryEntry(existing.id);else{const result=await saveLibraryEntry({kind:'bookmark',bookId:book.id,chapter:state.chapter,ratio:state.ratio,title:book.chapters[state.chapter].title,folder:'Bookmarks'});announceReading(result.persisted?'Page bookmarked on this device':'Bookmark kept for this visit');}await updateBookmark();};
 function related(){
  const {body}=readingDialog('Connected reading'),same=controller.books.filter(entry=>entry.workspace===book.workspace),next=same[same.findIndex(entry=>entry.id===book.id)+1];
  if(next){const link=element('a','Next in your syllabus: '+next.title);link.href='/learn/read/?book='+next.id+'&open=cover';body.append(link);}
  const matches=searchKnowledge(controller.books.filter(entry=>entry.id!==book.id).map(entry=>({...entry,subject:entry.section})),book.title,{limit:6});
  body.append(element('h3','Related books'));
  for(const {record}of matches){const p=element('p'),link=element('a',record.title);link.href='/learn/read/?book='+record.id+'&open=cover';p.append(link);body.append(p);}
  const p=element('p'),link=element('a','Find chapters, practice and interview questions');link.href='/learn/search/?q='+encodeURIComponent(book.title);p.append(link);body.append(p);
 }
 const panels={contents,related,search:find,notebook:()=>openNotebook(controller),ink:annotations.toggleInk,appearance:openAppearance};
 for(const control of reader.querySelectorAll('[data-reader-panel]'))control.onclick=()=>void panels[control.dataset.readerPanel]?.();
 reader.querySelector('[data-book-download]').onclick=()=>void offlineBookDialog(book);
 const focus=reader.querySelector('[data-reader-focus]');focus.onclick=()=>{const active=document.body.classList.toggle('reading-focus');focus.setAttribute('aria-pressed',String(active));document.dispatchEvent(new CustomEvent('library-type-change'));};
 document.addEventListener('keydown',event=>{if(event.key==='Escape'&&document.body.classList.contains('reading-focus')){document.body.classList.remove('reading-focus');focus.setAttribute('aria-pressed','false');controller.refresh();}});
 document.addEventListener('library-page-change',()=>void updateBookmark());window.addEventListener('getpath-library-change',()=>void updateBookmark());void updateBookmark();
 // Count only visible, recently active reading time. One record per tab/day avoids
 // cross-tab write loss; this is local activity, never a fabricated community metric.
 const session=crypto.randomUUID();let lastInteraction=Date.now(),seconds=0,lastTick=Date.now(),day='',activityAccount=readingAccount();
 for(const event of ['pointerdown','keydown','wheel'])document.addEventListener(event,()=>lastInteraction=Date.now(),{passive:true});
 setInterval(()=>{const now=Date.now(),elapsed=Math.min(30,(now-lastTick)/1000);lastTick=now;const current=new Date(),today=current.getFullYear()+'-'+String(current.getMonth()+1).padStart(2,'0')+'-'+String(current.getDate()).padStart(2,'0');if(day!==today||activityAccount!==readingAccount()){seconds=0;day=today;activityAccount=readingAccount();}if(document.hidden||!document.hasFocus()||now-lastInteraction>120000||document.querySelector('.cover-dialog[open]'))return;seconds+=elapsed;void saveLibraryEntry({id:'activity:'+session+':'+day,kind:'activity',bookId:book.id,title:book.title,seconds,day});},30000);
 const params=controller.entryParams,annotation=params.get('annotation');
 const section=params.get('section');
 if(section&&!annotation){const target=flow.querySelector('[id="'+CSS.escape(section)+'"]');if(target)controller.goTo(target);}
 if(annotation){const record=(await listLibraryEntries({bookId:book.id})).find(entry=>entry.id===annotation);if(record){if(record.chapter!==controller.state.chapter)await controller.show(record.chapter,{push:false});controller.goToRatio(record.ratio||0);const range=passageRange(flow,record.anchor);if(range)controller.goTo(range.startContainer.parentElement);}}
 if(params.get('open')==='cover')cover();
}
