import {listLibraryEntries,saveLibraryEntry,deleteLibraryEntry,exportLibraryNotebook,importLibraryNotebook,downloadNotebook} from './library-vault.js';
import {element,button,readingDialog,announceReading} from './library-ui.js';
import {writeNote,passageRange} from './library-annotations.js';

export function notebookDestination(record){return record.bookId?'/learn/read/?'+new URLSearchParams({book:record.bookId,chapter:String((record.chapter||0)+1),annotation:record.id}):'/learn/?notebook='+encodeURIComponent(record.id);}
export async function openNotebook(controller){
 const {dialog,body}=readingDialog('Your notebook',{wide:true}),tools=element('div','','notebook-toolbar');
 const search=element('input');search.type='search';search.placeholder='Search notes, highlights, tags…';search.setAttribute('aria-label','Search notebook');
 const filter=element('select');filter.setAttribute('aria-label','Notebook collection');filter.append(new Option('All collections',''));
 const scope=element('select');scope.setAttribute('aria-label','Notebook scope');scope.append(new Option('All books','all'));if(controller)scope.append(new Option('This book','book'));
 const list=element('div','','notebook-entries'),status=element('p','','public-note');status.setAttribute('role','status');
 const importFile=element('input');importFile.type='file';importFile.accept='.json,application/json';importFile.hidden=true;
 tools.append(search,filter,scope,button('New note',()=>{dialog.close();void writeNote(controller);}),button('Export',async()=>downloadNotebook(await exportLibraryNotebook())),button('Import',()=>importFile.click()));
 if(navigator.share)tools.append(button('Share notes',async()=>{try{const file=new File([JSON.stringify(await exportLibraryNotebook(),null,2)],'getpath-notebook.json',{type:'application/json'});if(navigator.canShare?.({files:[file]}))await navigator.share({files:[file],title:'Getpath notebook'});else status.textContent='Use Export to share this notebook as a file.';}catch(error){if(error.name!=='AbortError')status.textContent='Sharing is unavailable. Use Export instead.';}}));
 body.append(element('p','Private to this browser profile and Getpath account. Export a copy to move devices.','public-note'),tools,status,list,importFile);
 let records=[],generation=0;
 function render(){
  const words=search.value.toLowerCase().split(/\s+/).filter(Boolean),visible=records.filter(record=>['note','highlight','bookmark','ink'].includes(record.kind)&&(!filter.value||record.folder===filter.value)&&(scope.value!=='book'||record.bookId===controller?.book.id)&&words.every(word=>[record.text,record.quote,record.title,record.folder,...record.tags||[]].join(' ').toLowerCase().includes(word)));
  list.replaceChildren();status.textContent=visible.length+' notebook entries';
  for(const record of visible.slice(0,100)){
   const entry=element('article','','notebook-entry'),title=element('h3',record.title||'Library note'),meta=element('p',[record.kind,record.folder,...record.tags||[]].filter(Boolean).join(' · '),'public-note');entry.append(meta,title);
   if(record.quote)entry.append(element('blockquote',record.quote));if(record.text)entry.append(element('p',record.text));
   const actions=element('div','','notebook-actions');
   if(record.bookId){const link=element('a','Open passage');link.href=notebookDestination(record);if(controller?.book.id===record.bookId)link.onclick=async event=>{event.preventDefault();dialog.close();await controller.show(record.chapter,{push:true});controller.goToRatio(record.ratio||0);const range=passageRange(controller.flow,record.anchor);if(range)controller.goTo(range.startContainer.parentElement);};actions.append(link);}
   if(record.kind==='note')actions.append(button('Edit',()=>{dialog.close();void writeNote(controller,record.anchor,record);}));
   actions.append(button('Remove',async()=>{await deleteLibraryEntry(record.id);status.replaceChildren(document.createTextNode('Entry removed. '),button('Undo',async()=>{await saveLibraryEntry({...record,deleted:false});await load();}));entry.remove();}));entry.append(actions);list.append(entry);
  }
  if(!visible.length)list.append(element('p','Select a passage in a book to highlight it, or add a note here.','notebook-empty'));
  if(visible.length>100)list.append(element('p','Showing the first 100 entries. Narrow your search to find more.','public-note'));
 }
 async function load(){const token=++generation,rows=await listLibraryEntries();if(token!==generation||!dialog.open)return;records=rows;const selected=filter.value;filter.replaceChildren(new Option('All collections',''));for(const name of [...new Set(rows.map(record=>record.folder).filter(Boolean))].sort())filter.append(new Option(name,name));filter.value=selected;render();}
 search.oninput=render;filter.onchange=render;scope.onchange=render;
 importFile.onchange=async()=>{try{const file=importFile.files[0];if(!file)return;if(file.size>20*1024*1024)throw new Error('Notebook files must be under 20 MB.');const result=await importLibraryNotebook(JSON.parse(await file.text()));await load();status.textContent=result.count+' entries imported'+(result.persisted?' on this device.':' for this visit. Export them before leaving.');}catch(error){status.textContent=error.message;}finally{importFile.value='';}};
 await load();search.focus();
}

export async function createCollection(){
 const {dialog,body}=readingDialog('A new collection'),form=element('form'),label=element('label','Collection name'),input=element('input');input.required=true;input.maxLength=100;input.placeholder='e.g. My Java interview shelf';label.append(input);const submit=button('Create collection');submit.type='submit';form.append(label,submit);body.append(form);
 form.onsubmit=async event=>{event.preventDefault();if(!input.value.trim())return;const result=await saveLibraryEntry({kind:'collection',title:input.value.trim(),folder:input.value.trim()});announceReading(result.persisted?'Collection created':'Collection kept for this visit');dialog.close();};
}
export async function saveBookToShelf(book){
 const entries=await listLibraryEntries(),collections=entries.filter(record=>record.kind==='collection'),existing=entries.find(record=>record.kind==='shelf'&&record.bookId===book.id);
 const {dialog,body}=readingDialog('Save '+book.title),form=element('form'),label=element('label','Collection'),select=element('select');select.append(new Option('Saved books','Saved books'));for(const item of collections)select.append(new Option(item.title,item.title));select.value=existing?.folder||'Saved books';label.append(select);const submit=button('Save to shelf');submit.type='submit';form.append(label,submit);if(existing)form.append(button('Remove from shelf',async()=>{await deleteLibraryEntry(existing.id);dialog.close();}));body.append(form);
 form.onsubmit=async event=>{event.preventDefault();const result=await saveLibraryEntry({id:existing?.id||'shelf:'+book.id,kind:'shelf',bookId:book.id,title:book.title,folder:select.value});announceReading(result.persisted?'Book saved to your shelf':'Book saved for this visit');dialog.close();};
}
