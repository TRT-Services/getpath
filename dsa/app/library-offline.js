import {element,button,readingDialog} from './library-ui.js';
import {saveLibraryEntry,deleteLibraryEntry} from './library-vault.js';
const PREFIX='getpath-book-v1-';let registration;
export async function registerLibraryOffline(){
 if(!('serviceWorker'in navigator)||!isSecureContext)return null;
 try{registration||=navigator.serviceWorker.register('/learn/sw.js',{scope:'/learn/'});return await registration;}catch{registration=null;return null;}
}
export function publicBookURL(path){const url=new URL(path,location.origin);if(url.origin!==location.origin||!url.pathname.startsWith('/learn/')||url.pathname.includes('..')||url.search)throw new Error('Invalid offline chapter.');return url.href;}
export async function downloadBook(book,{signal,onProgress=()=>{}}={}){
 if(!/^[a-z0-9-]{1,100}$/.test(book.id))throw new Error('Invalid book identifier.');
 if(!await registerLibraryOffline())throw new Error('Offline books need HTTPS and browser storage.');
 await navigator.serviceWorker.ready;
 const cache=await caches.open(PREFIX+book.id),urls=[...new Set(book.chapters.map(chapter=>publicBookURL(chapter.path)))];let next=0,complete=0,bytes=0;
 await Promise.all(Array.from({length:3},async()=>{while(next<urls.length){signal?.throwIfAborted();const url=urls[next++];let response=await cache.match(url);if(!response){response=await fetch(url,{signal,credentials:'omit'});if(!response.ok||!response.headers.get('content-type')?.includes('text/html'))throw new Error('A chapter could not download. Retry to resume.');bytes+=Number(response.headers.get('content-length'))||0;await cache.put(url,response);}onProgress(++complete,urls.length);}}));
 await saveLibraryEntry({id:'download:'+book.id,kind:'download',bookId:book.id,title:book.title,text:complete+' chapters downloaded',chapters:complete,bytes});return {complete,bytes};
}
export async function offlineBookDialog(book){
 const {dialog,body}=readingDialog('Keep this book offline'),status=element('p'),progress=element('progress');progress.max=book.chapters.length;progress.value=0;progress.setAttribute('aria-label','Book download');
 let available=0;try{if(await caches.has(PREFIX+book.id))available=(await (await caches.open(PREFIX+book.id)).keys()).length;}catch{}
 status.textContent=available+' of '+book.chapters.length+' chapters on this device.';status.setAttribute('role','status');body.append(element('h3',book.title),element('p','Text and code are downloaded to this browser. Google AI Mode, YouTube, and external links still need internet.','public-note'),status,progress);
 const controls=element('div','','notebook-actions'),start=button(available?'Resume / update download':'Download book'),cancel=button('Cancel download'),remove=button('Remove offline copy');cancel.hidden=true;let abort;
 start.onclick=async()=>{start.disabled=true;remove.disabled=true;cancel.hidden=false;abort=new AbortController();try{await downloadBook(book,{signal:abort.signal,onProgress:(done,total)=>{progress.value=done;status.textContent=done+' / '+total+' chapters downloaded';}});status.textContent='Book ready offline on this device.';}catch(error){status.textContent=error.name==='AbortError'?'Download paused. Select Resume to continue.':error.name==='QuotaExceededError'?'Browser storage is full. Remove an offline book, then resume.':error.message;}finally{start.disabled=false;remove.disabled=false;cancel.hidden=true;start.textContent='Resume / update download';}};
 cancel.onclick=()=>abort?.abort();remove.onclick=async()=>{await caches.delete(PREFIX+book.id);await deleteLibraryEntry('download:'+book.id);status.textContent='Offline copy removed. Your notes and reading position are kept.';progress.value=0;};controls.append(start,cancel,remove);body.append(controls);dialog.addEventListener('close',()=>abort?.abort());
}
