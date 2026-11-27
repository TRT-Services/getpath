import {listLibraryEntries} from './library-vault.js';
import {notebookDestination} from './library-notebook.js';
const normalize = value => String(value || '').toLowerCase().normalize('NFKD').replace(/[\u0300-\u036f]/g, '').replace(/c\+\+/g, ' cpp ').replace(/c#/g, ' csharp ').replace(/[^a-z0-9]+/g, ' ').trim();
export const libraryStatus = {
  guide: 'Guide', article: 'Article', solution: 'Worked solution', 'worked-example': 'Worked example',
  essentials: 'Syllabus essentials', textbook: 'Foundation chapter', chapter: 'Chapter lab', notes: 'Short learning note', outline: 'Syllabus entry', 'problem-reference': 'Original problem · solution not yet published'
};
export function searchLibrary(records, query, { kind = '', item = '' } = {}) {
  const words = normalize(query).split(' ').filter(Boolean);
  const readable = new Set(['guide', 'article', 'solution', 'worked-example', 'chapter', 'textbook', 'essentials']);
  return records.filter(record => !kind || (kind === 'readable' ? readable.has(record.status) : record.status === kind))
    .map(record => {
      const title = normalize(record.title), text = normalize([record.title, record.subject, record.description, record.keywords, record.searchText].join(' '));
      const match = record.id === item || words.every(word => text.includes(word));
      const score = (record.id === item ? 10000 : 0) + (/^\d+$/.test(query.trim()) && record.id === 'leetcode:' + Number(query.trim()) ? 5000 : 0) + (title === normalize(query) && query ? 1000 : 0) + words.reduce((sum, word) => sum + (title.includes(word) ? 20 : 1), 0) + (readable.has(record.status) ? 10 : 0);
      return { record, match, score };
    }).filter(result => result.match).sort((a, b) => b.score - a.score || a.record.order - b.record.order).map(result => result.record);
}
export function mountLibrarySearch({openAI=()=>false}={}) {
 const root=document.querySelector('#library-search-app');if(!root)return;
 const form=root.querySelector('form'),query=form.querySelector('[name=q]'),kind=form.querySelector('[name=kind]'),status=root.querySelector('#library-search-status'),results=root.querySelector('#library-search-results'),more=root.querySelector('#library-more');
 const params=new URLSearchParams(location.search);query.value=(params.get('q')||'').slice(0,200);kind.value=params.get('kind')||'';
 for(const [value,label]of [['book','Books'],['note','My notes'],['highlight','My highlights'],['bookmark','My bookmarks'],['career-link','Careers'],['learning-path','Learning paths']])if(![...kind.options].some(option=>option.value===value))kind.append(new Option(label,value));
 let worker,serial=0,limit=30,total=0,incomplete=false,matches=[],timer,readyQuery='',pending=new Map();
 const googleURL=()=> 'https://www.google.com/aimode?'+new URLSearchParams({q:query.value.trim()});
 function render(){
  results.replaceChildren();status.textContent=total?total.toLocaleString()+' results · '+Math.min(limit,matches.length)+' shown'+(total>300?' · Refine your search for more':''):'No matching result in Getpath.';
  for(const {record,related,reason}of matches.slice(0,limit)){
   const article=document.createElement('article');article.className='library-result';const meta=document.createElement('p');meta.className='public-note';meta.textContent=(libraryStatus[record.status]||record.status||'Resource')+' · '+(record.subject||'Your notebook')+(related?' · Related: '+reason:'');
   const heading=document.createElement('h2'),link=document.createElement('a');link.textContent=record.title;let url;try{url=new URL(record.readerPath||record.path,location.origin);}catch{continue;}if(url.origin!==location.origin&&!(record.external&&url.protocol==='https:'&&url.hostname==='leetcode.com'))continue;link.href=url.href;if(record.external){link.target='_blank';link.rel='noopener noreferrer';}heading.append(link);const description=document.createElement('p');description.textContent=record.description||record.quote||record.text||'';article.append(meta,heading,description);results.append(article);
  }
  if(!total&&query.value.trim()){const link=document.createElement('a');link.href=googleURL();link.dataset.googleAi='';link.className='public-cta';link.textContent='Search Google AI Mode ↗';results.append(link);}
  if(incomplete)status.textContent+=' · Offline / limited index: books and your notebook';
  more.hidden=limit>=matches.length;
 }
 async function update(submitted=false){
  const id=++serial;limit=30;params.delete('item');params.set('q',query.value.trim());if(kind.value)params.set('kind',kind.value);else params.delete('kind');history.replaceState(null,'',location.pathname+'?'+params);
  if(submitted&&readyQuery===query.value.trim()+'|'+kind.value&&total===0&&!incomplete&&query.value.trim()){openAI(googleURL());return;}
  status.textContent='Searching books, topics and your notebook…';
  try{
   const privateRecords=(await listLibraryEntries()).filter(record=>['note','highlight','bookmark'].includes(record.kind)).map(record=>({...record,id:'personal:'+record.id,status:record.kind,subject:record.folder||'Your notebook',path:notebookDestination(record),description:record.text||record.quote||'',title:record.title||'Library note'}));
   if(id!==serial)return;
   const response=await new Promise((resolve,reject)=>{pending.set(id,{resolve,reject});worker.postMessage({id,query:query.value,kind:kind.value,privateRecords});});
   if(id!==serial)return;matches=response.results;total=response.total;incomplete=!!response.incomplete;readyQuery=query.value.trim()+'|'+kind.value;render();if(submitted&&!total&&!incomplete&&query.value.trim())openAI(googleURL());
  }catch{if(id===serial)status.textContent='Search could not load. Reconnect and search again, or browse the library below.';}
 }
 try{worker=new Worker('/dsa/app/library-search-worker.js',{type:'module'});worker.onmessage=event=>{const waiting=pending.get(event.data.id);pending.delete(event.data.id);if(event.data.error)waiting?.reject(new Error(event.data.error));else waiting?.resolve(event.data);};worker.onerror=()=>{for(const waiting of pending.values())waiting.reject(new Error('Search unavailable'));pending.clear();};}catch{status.textContent='Search is unavailable in this browser. Browse the library directory below.';return;}
 form.onsubmit=event=>{event.preventDefault();clearTimeout(timer);void update(true);};query.oninput=()=>{clearTimeout(timer);timer=setTimeout(()=>void update(),180);};kind.onchange=()=>void update();more.onclick=()=>{limit+=30;render();};window.addEventListener('getpath-library-change',()=>void update());window.addEventListener('pagehide',()=>worker.terminate());void update();
}
