import {mountPageCurl} from './library-curl.js';
import {mountReaderExperience} from './library-experience.js';
import {prepareBookProse} from './book-prose.js';
import {getBookProgress,saveBookProgress,readingAccount} from './library-state.js';

export async function mountReadingBook(loadBooks){
 const reader=document.querySelector('#book-reader');if(!reader)return;
 const paper=reader.querySelector('#book-page'),status=reader.querySelector('#book-status');
 const previous=reader.querySelector('[data-book-previous]'),next=reader.querySelector('[data-book-next]'),finish=reader.querySelector('[data-book-finish]'),picker=reader.querySelector('#book-page-picker');
 const flow=document.createElement('div');flow.className='book-flow';paper.append(flow);
 let book,chapter=0,spread=0,spreads=1,columns=1,step=0,loading=false,loaded=false,turning=false,request=0,account=readingAccount(),resizeTimer,curl;
 const chapterCache=new Map();
 const readChapter=async index=>{const url=chapterURL(book.chapters[index].path),key=url.href;if(chapterCache.has(key))return chapterCache.get(key);const response=await fetch(url);if(!response.ok)throw new Error('The chapter could not load.');const html=await response.text();chapterCache.set(key,html);while(chapterCache.size>5)chapterCache.delete(chapterCache.keys().next().value);return html;};
 const locationRatio=()=>spreads>1?spread/(spreads-1):0;
 const save=()=>{
  if(!loaded||loading||readingAccount()!==account)return;
  const stored=saveBookProgress(book.id,{chapter,ratio:locationRatio(),title:book.title});
  status.textContent=stored?'Bookmarked on this device':'Bookmark kept for this visit';
 };
 const chapterURL=path=>{
  const url=new URL(path,location.origin);
  if(url.origin!==location.origin||!url.pathname.startsWith('/learn/')||url.pathname==='/learn/read/')throw new Error('Invalid chapter link.');
  return url;
 };
 function controls(){
  previous.disabled=chapter===0&&spread===0;
  const last=chapter===book.chapters.length-1&&spread===spreads-1;
  next.hidden=last;finish.hidden=!last;
  const first=spread*columns+1;
  reader.querySelector('#book-position').textContent='Page '+first+(columns===2?'–'+(first+1):'')+' · Chapter '+(chapter+1)+'/'+book.chapters.length;
  reader.querySelector('#book-reading-progress').value=chapter+(spread+1)/spreads;
  reader.querySelector('#book-reading-progress').max=book.chapters.length;
  paper.dataset.leftPage=String(first);paper.dataset.rightPage=String(first+1);
  flow.style.transform='translateX('+(-spread*step)+'px)';
  // Off-screen pages are not focusable, while the current page keeps its ordinary links and buttons.
  const viewport=paper.getBoundingClientRect();
  for(const element of flow.querySelectorAll('a,button,input,select,pre[tabindex]')){
   const box=element.getBoundingClientRect(),visible=box.right>viewport.left+20&&box.left<viewport.right-20;
   element.tabIndex=visible?0:-1;
  }
  document.dispatchEvent(new CustomEvent('library-page-change'));
 }
 function paginate(ratio=locationRatio()){
  if(!book||!loaded)return;
  flow.style.transform='none';
  const box=getComputedStyle(paper),top=paper.getBoundingClientRect().top+scrollY;
  paper.style.setProperty('--book-page-height',Math.max(280,Math.min(800,innerHeight-top-96-parseFloat(box.paddingTop)-parseFloat(box.paddingBottom)))+'px');
  const style=getComputedStyle(flow),gap=parseFloat(style.columnGap)||48;
  columns=parseInt(style.columnCount)||1;step=flow.clientWidth+gap;
  spreads=Math.max(1,Math.ceil((flow.scrollWidth+gap-2)/step));
  spread=Math.max(0,Math.min(spreads-1,Math.round(ratio*(spreads-1))));controls();
 }
 function address(push){
  const url='/learn/read/?'+new URLSearchParams({book:book.id,chapter:String(chapter+1)});
  history[push?'pushState':'replaceState']({book:book.id,chapter},'',url);
 }
 async function show(index,{restore=false,push=true,last=false}={}){
  save();loading=true;loaded=false;const token=++request;
  const target=Math.max(0,Math.min(book.chapters.length-1,Math.floor(index)||0));
  status.textContent='Opening chapter…';paper.setAttribute('aria-busy','true');
  try{
   const entry=book.chapters[target],url=chapterURL(entry.path);
   const doc=new DOMParser().parseFromString(await readChapter(target),'text/html'),main=doc.querySelector('.public-main');
   if(!main)throw new Error('This chapter has no reading content.');
   if(token!==request)return;
   const fragment=document.createDocumentFragment(),heading=document.createElement('h2');heading.className='book-chapter-title';heading.textContent=main.querySelector('h1')?.textContent||entry.title;fragment.append(heading);
   const article=main.querySelector('article');
   if(!article)throw new Error('This chapter has no article.');
   prepareBookProse(article);
   for(const child of article.childNodes)fragment.append(document.importNode(child,true));
   for(const unsafe of fragment.querySelectorAll('script,iframe,form'))unsafe.remove();
   for(const link of fragment.querySelectorAll('a[href]'))link.href=new URL(link.getAttribute('href'),url).href;
   flow.replaceChildren(fragment);chapter=target;picker.value=String(chapter);
   reader.querySelector('#book-title').textContent=book.title;
   document.title=entry.title+' · Getpath Library';
   document.dispatchEvent(new CustomEvent('library-chapter-loaded'));
   loading=false;loaded=true;paginate(last?1:restore?getBookProgress(book.id).ratio:0);address(push);save();
   paper.setAttribute('aria-busy','false');
   reader.querySelector('[data-reader-retry]')?.remove();
   for(let offset=1;offset<=3;offset++)if(target+offset<book.chapters.length)void readChapter(target+offset).catch(()=>{});
   // Images in a source chapter may change pagination after loading.
   for(const image of flow.querySelectorAll('img'))image.addEventListener('load',()=>paginate(),{once:true});
  }catch(error){
   if(token!==request)return;
   loading=false;paper.setAttribute('aria-busy','false');status.textContent=error.message+' Your previous bookmark is retained.';
   reader.querySelector('[data-reader-retry]')?.remove();
   const retry=document.createElement('button');retry.type='button';retry.dataset.readerRetry='';retry.textContent='Retry chapter';retry.onclick=()=>{retry.remove();void show(target,{restore,push:false,last});};status.after(retry);
  }
 }
 const canTurn=direction=>loaded&&!loading&&!(direction<0&&chapter===0&&spread===0)&&!(direction>0&&chapter===book.chapters.length-1&&spread===spreads-1);
 async function commitTurn(direction){
  if(!canTurn(direction))return;save();
  if(direction>0&&spread===spreads-1)await show(chapter+1);
  else if(direction<0&&spread===0)await show(chapter-1,{last:true});
  else{spread+=direction;controls();save();}
 }
 const turn=direction=>curl?.turn(direction);

 try{
  const books=await loadBooks(),params=new URLSearchParams(location.search);book=books.find(entry=>entry.id===params.get('book'));
  if(!book)throw new Error('Pick a book from the library to start reading.');
  for(const [index,entry]of book.chapters.entries()){const option=document.createElement('option');option.value=index;option.textContent=(index+1)+'. '+entry.title;picker.append(option);}
  const saved=getBookProgress(book.id),explicit=params.has('chapter'),target=explicit?Number(params.get('chapter'))-1:saved.chapter;
  await show(target,{restore:!explicit||target===saved.chapter,push:false});
  curl=mountPageCurl({paper,flow,canTurn,commit:commitTurn,columns:()=>columns,disabled:()=>!!reader.dataset.inkMode||!!document.querySelector('dialog[open]')});
  const controller={reader,paper,flow,book,books,status,entryParams:params,get state(){return {chapter,spread,spreads,columns,ratio:locationRatio(),loaded};},show,turn,save,
   goTo(element){const left=element.getBoundingClientRect().left-flow.getBoundingClientRect().left;spread=Math.max(0,Math.min(spreads-1,Math.floor(left/step)));controls();save();},
   goToRatio(ratio){spread=Math.max(0,Math.min(spreads-1,Math.round(ratio*(spreads-1))));controls();save();},
   refresh(){paginate();save();}};
  await mountReaderExperience(controller);
  previous.onclick=()=>void turn(-1);next.onclick=()=>void turn(1);
  picker.onchange=()=>void show(Number(picker.value));
  reader.querySelector('[data-return-book]').onclick=save;
  finish.onclick=()=>{if(!loaded||loading||chapter!==book.chapters.length-1||spread!==spreads-1)return;saveBookProgress(book.id,{chapter,ratio:1,completed:true,title:book.title});location.href='/learn/?finished='+encodeURIComponent(book.id)+'#library-bookshelf';};
  document.addEventListener('keydown',event=>{
   if(event.repeat||reader.dataset.inkMode||document.querySelector('dialog[open]')||event.altKey||event.ctrlKey||event.metaKey||event.shiftKey||event.target.closest?.('input,textarea,select,button,a,pre,[contenteditable=true]'))return;
   if(event.key==='ArrowRight'||event.key==='ArrowLeft'){event.preventDefault();void turn(event.key==='ArrowRight'?1:-1);}
  });
  flow.addEventListener('click',event=>{
   const link=event.target.closest('a[href]');if(!link||event.metaKey||event.ctrlKey||event.shiftKey||event.altKey||link.hasAttribute('data-google-ai'))return;
   const target=new URL(link.href);if(target.origin!==location.origin)return;
   const index=book.chapters.findIndex(entry=>chapterURL(entry.path).pathname===target.pathname);
   if(index===chapter&&target.hash){const element=flow.querySelector('[id="'+CSS.escape(decodeURIComponent(target.hash.slice(1)))+'"]');if(element){event.preventDefault();const left=element.getBoundingClientRect().left-flow.getBoundingClientRect().left;spread=Math.max(0,Math.min(spreads-1,Math.floor(left/step)));controls();save();}return;}
   if(index>=0){event.preventDefault();void show(index);}
  });
  const reflow=()=>{curl?.cancel();const ratio=locationRatio();clearTimeout(resizeTimer);resizeTimer=setTimeout(()=>{paginate(ratio);save();void curl?.prepare();},120);};
  window.addEventListener('resize',reflow);document.addEventListener('library-type-change',reflow);
  window.addEventListener('pagehide',save);
  window.addEventListener('popstate',()=>{const params=new URLSearchParams(location.search);if(params.get('book')===book.id)void show(Number(params.get('chapter')||1)-1,{push:false});});
  window.addEventListener('storage',()=>{if(readingAccount()!==account){loaded=false;account=readingAccount();void show(getBookProgress(book.id).chapter,{restore:true,push:false});}});
 }catch(error){status.textContent=error.message;previous.disabled=true;next.hidden=true;finish.hidden=true;}
}
