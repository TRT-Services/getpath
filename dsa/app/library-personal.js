import {getBookProgress,readingSummary} from './library-state.js';
import {listLibraryEntries,libraryStatistics} from './library-vault.js';
import {openNotebook,createCollection,saveBookToShelf} from './library-notebook.js';
import {element,button} from './library-ui.js';
export function mountPersonalShelf(books){
 const root=document.querySelector('#library-personal-books');if(!root)return;
 document.querySelector('[data-open-notebook]').onclick=()=>void openNotebook();document.querySelector('[data-library-collection]').onclick=()=>void createCollection();
 const shelf=document.querySelector('#library-bookshelf'),filter=document.querySelector('#library-shelf-filter');filter.append(new Option('Saved books','saved'));let entries=[],generation=0;
 for(const book of books){const card=shelf.querySelector('[data-book="'+book.id+'"]');card?.querySelector('.book-details').append(button('Save book',()=>void saveBookToShelf(book),'book-save'));}
 const filterShelf=()=>{for(const card of shelf.querySelectorAll('[data-book]')){const saved=entries.find(entry=>entry.kind==='shelf'&&entry.bookId===card.dataset.book);card.hidden=filter.value==='saved'?!saved:filter.value.startsWith('collection:')?saved?.folder!==filter.value.slice(11):filter.value!=='all'&&card.dataset.readingState!==filter.value;}for(const section of shelf.querySelectorAll('.book-shelf'))section.hidden=!section.querySelector('[data-book]:not([hidden])');for(const workspace of shelf.querySelectorAll('.workspace-books'))workspace.hidden=![...workspace.querySelectorAll('.book-shelf')].some(section=>!section.hidden);};filter.addEventListener('change',filterShelf);
 async function update(){
  const token=++generation,[rows,stats]=await Promise.all([listLibraryEntries(),libraryStatistics()]);if(token!==generation)return;entries=rows;const summary=readingSummary();
  document.querySelector('#library-reading-summary').textContent=summary.started?summary.started+' books opened · '+summary.completed+' finished · Your bookmarks stay with you.':'Choose a book below. Your reading place and notes will be kept here.';
  document.querySelector('#library-study-statistics').textContent=stats.minutes+' min read · '+stats.streak+' day reading streak · '+stats.notes+' notes · '+stats.highlights+' highlights';
  const started=books.filter(book=>getBookProgress(book.id).updatedAt&&!getBookProgress(book.id).completed).sort((a,b)=>getBookProgress(b.id).updatedAt.localeCompare(getBookProgress(a.id).updatedAt));
  const saved=books.filter(book=>entries.some(entry=>entry.kind==='shelf'&&entry.bookId===book.id));
  const suggested=['fullstack','problems','interview'].map(workspace=>books.find(book=>book.workspace===workspace&&!getBookProgress(book.id).completed)).filter(Boolean);
  const choices=[...new Map([...started,...saved,...suggested].map(book=>[book.id,book])).values()].slice(0,4);root.replaceChildren();
  for(const book of choices){const progress=getBookProgress(book.id),link=element('a','','personal-book');link.href='/learn/read/?book='+book.id+(progress.updatedAt?'':'&open=cover');const spine=element('span','G','personal-book-spine'),copy=element('span');copy.append(element('small',progress.updatedAt?'CONTINUE READING':saved.includes(book)?'SAVED ON YOUR SHELF':'NEXT IN YOUR SYLLABUS'),element('strong',book.title),element('span',progress.updatedAt?'Chapter '+(progress.chapter+1)+' of '+book.chapters.length:book.chapters.length+' chapters'));link.append(spine,copy);root.append(link);}
  for(const book of books){const card=shelf.querySelector('[data-book="'+book.id+'"]');if(!card)continue;const progress=getBookProgress(book.id);for(const link of card.querySelectorAll('.book-cover,[data-book-open]'))link.href='/learn/read/?book='+book.id+(progress.updatedAt?'':'&open=cover');const saved=entries.some(entry=>entry.kind==='shelf'&&entry.bookId===book.id),control=card.querySelector('.book-save');control.textContent=saved?'Saved to shelf':'Save book';control.setAttribute('aria-pressed',String(saved));}
  const value=filter.value;filter.querySelectorAll('[data-collection-option]').forEach(option=>option.remove());for(const folder of [...new Set(entries.filter(entry=>entry.kind==='collection'||entry.kind==='shelf').map(entry=>entry.folder).filter(Boolean))]){const option=new Option(folder,'collection:'+folder);option.dataset.collectionOption='';filter.append(option);}filter.value=value||'all';filterShelf();
 }
 for(const event of ['storage','pageshow','library-reading-change','getpath-library-change'])window.addEventListener(event,()=>void update());void update();
 if(new URLSearchParams(location.search).has('notebook'))void openNotebook();
}
