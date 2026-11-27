import {readingAccount} from './library-state.js';

const DATABASE='getpath-library-v1', STORE='records';
const kinds=new Set(['note','highlight','ink','bookmark','shelf','collection','activity','download']);
const memory=new Map(),pending=new Map();let connection;
const keyFor=(owner,id)=>JSON.stringify([owner,id]);
const owner=()=>readingAccount();
const copy=value=>structuredClone(value);
let channel;
try{if(typeof window!=='undefined'&&typeof document!=='undefined'&&typeof BroadcastChannel!=='undefined')channel=new BroadcastChannel('getpath-library-v1');}catch{}
const announce=(account,kind)=>{
 window.dispatchEvent(new CustomEvent('getpath-library-change',{detail:{account,kind}}));
 try{channel?.postMessage({account,kind});}catch{}
};
if(channel)channel.onmessage=event=>{if(event.data?.account===owner())window.dispatchEvent(new CustomEvent('getpath-library-change',{detail:event.data}));};

function open(){
 if(connection)return connection;
 connection=new Promise((resolve,reject)=>{
  if(!globalThis.indexedDB){reject(new Error('Browser storage is unavailable.'));return;}
  const request=indexedDB.open(DATABASE,1);
  request.onupgradeneeded=()=>{const db=request.result;const store=db.createObjectStore(STORE,{keyPath:'key'});store.createIndex('owner','owner');};
  request.onerror=()=>reject(request.error||new Error('The notebook could not open.'));
  request.onblocked=()=>reject(new Error('Close older Getpath tabs to update notebook storage.'));
  request.onsuccess=()=>{const db=request.result;db.onversionchange=()=>{db.close();connection=null;};resolve(db);};
 }).catch(error=>{connection=null;throw error;});
 return connection;
}
function validate(input){
 if(!input||typeof input!=='object'||Array.isArray(input)||!kinds.has(input.kind))throw new Error('Invalid notebook entry.');
 const record=copy(input);
 if(!/^[a-zA-Z0-9:_.-]{1,180}$/.test(record.id||''))throw new Error('Invalid notebook identifier.');
 if(record.bookId&&!/^[a-z0-9-]{1,100}$/.test(record.bookId))throw new Error('Invalid book identifier.');
 if(record.chapter!==undefined&&(!Number.isInteger(record.chapter)||record.chapter<0||record.chapter>10000))throw new Error('Invalid chapter.');
 for(const[name,limit]of[['text',20000],['quote',10000],['title',300],['folder',100]])if(record[name]!==undefined&&(typeof record[name]!=='string'||record[name].length>limit))throw new Error('Invalid '+name+'.');
 if(record.color&&!/^#[0-9a-f]{6}$/i.test(record.color))throw new Error('Invalid ink color.');
 if(record.width!==undefined&&(!Number.isFinite(record.width)||record.width<.5||record.width>40))throw new Error('Invalid pen width.');
 if(record.tags&&(!Array.isArray(record.tags)||record.tags.length>20||record.tags.some(tag=>typeof tag!=='string'||tag.length>50)))throw new Error('Invalid tags.');
 if(record.points&&(!Array.isArray(record.points)||record.points.length>8000||record.points.some(point=>!Array.isArray(point)||point.length<2||point.length>3||point.some(value=>!Number.isFinite(value)||Math.abs(value)>1000))))throw new Error('Invalid ink path.');
 for(const name of ['createdAt','updatedAt'])if(record[name]!==undefined&&(typeof record[name]!=='string'||!Number.isFinite(Date.parse(record[name]))))throw new Error('Invalid entry date.');
 if(record.seconds!==undefined&&(!Number.isFinite(record.seconds)||record.seconds<0||record.seconds>86400))throw new Error('Invalid reading duration.');
 if(record.day!==undefined&&(typeof record.day!=='string'||!/^\d{4}-\d{2}-\d{2}$/.test(record.day)))throw new Error('Invalid reading day.');
 if(record.ratio!==undefined&&(!Number.isFinite(record.ratio)||record.ratio<0||record.ratio>1))throw new Error('Invalid page position.');
 if(record.tool!==undefined&&!['pen','pencil','marker','brush','line','arrow','box','circle'].includes(record.tool))throw new Error('Invalid drawing tool.');
 if(record.anchor){
  if(typeof record.anchor!=='object'||Array.isArray(record.anchor)||JSON.stringify(record.anchor).length>15000)throw new Error('Invalid annotation anchor.');
  for(const name of ['quote','prefix','suffix','block'])if(record.anchor[name]!==undefined&&(typeof record.anchor[name]!=='string'||record.anchor[name].length>10000))throw new Error('Invalid passage anchor.');
  for(const name of ['start','end','segment'])if(record.anchor[name]!==undefined&&(!Number.isInteger(record.anchor[name])||record.anchor[name]<0||record.anchor[name]>10000000))throw new Error('Invalid passage position.');
 }
 if(record.points?.some(point=>point.length===3&&(point[2]<0||point[2]>1)))throw new Error('Invalid pen pressure.');
 if(JSON.stringify(record).length>500000)throw new Error('This annotation is too large.');
 delete record.key;delete record.owner;
 return record;
}
async function persist(records){
 const db=await open();
 await new Promise((resolve,reject)=>{
  const tx=db.transaction(STORE,'readwrite');
  tx.oncomplete=resolve;tx.onerror=()=>reject(tx.error||new Error('Your notebook could not be saved.'));tx.onabort=()=>reject(tx.error||new Error('Notebook save interrupted.'));
  for(const record of records)tx.objectStore(STORE).put(record);
 });
}
export async function listLibraryEntries({kind,bookId,account=owner()}={}){
 try{
  const db=await open();const rows=await new Promise((resolve,reject)=>{const request=db.transaction(STORE).objectStore(STORE).index('owner').getAll(account);request.onsuccess=()=>resolve(request.result);request.onerror=()=>reject(request.error);});
  for(const row of rows)if(!pending.has(row.key))memory.set(row.key,row);
 }catch{/* The current visit's annotations remain available when storage is denied. */}
 return [...memory.values()].filter(record=>record.owner===account&&!record.deleted&&(!kind||record.kind===kind)&&(!bookId||record.bookId===bookId)).map(copy).sort((a,b)=>(b.updatedAt||'').localeCompare(a.updatedAt||''));
}
export async function saveLibraryEntry(input){
 const account=owner(),value=validate({...input,id:input.id||crypto.randomUUID()}),key=keyFor(account,value.id),previous=memory.get(key),now=new Date().toISOString();
 const record={...value,key,owner:account,createdAt:value.createdAt||previous?.createdAt||now,updatedAt:now,version:1};
 memory.set(key,record);pending.set(key,record);
 let persisted=true;
 try{await persist([record]);if(pending.get(key)===record)pending.delete(key);}catch{persisted=false;}
 announce(account,record.kind);return {record:copy(record),persisted};
}
export async function deleteLibraryEntry(id){
 const account=owner();let record=memory.get(keyFor(account,id));
 if(!record)record=(await listLibraryEntries({account})).find(record=>record.id===id);
 if(!record)return {persisted:true};
 if(account!==owner())throw new Error('The signed-in account changed. Reopen your notebook.');
 return saveLibraryEntry({...record,deleted:true});
}
export async function flushLibraryEntries(){
 const records=[...pending.values()];if(!records.length)return true;
 try{await persist(records);for(const record of records)if(pending.get(record.key)===record)pending.delete(record.key);return true;}catch{return false;}
}
export async function exportLibraryNotebook(){
 const records=await listLibraryEntries();return {format:'getpath-library-notebook',version:1,exportedAt:new Date().toISOString(),records:records.map(({owner,key,...record})=>record)};
}
export async function importLibraryNotebook(data){
 if(data?.format!=='getpath-library-notebook'||data.version!==1||!Array.isArray(data.records)||data.records.length>10000)throw new Error('Choose a Getpath notebook export.');
 // Validate everything before changing any existing entry.
 const values=data.records.map(validate);if(new Set(values.map(value=>value.id)).size!==values.length)throw new Error('The notebook contains duplicate identifiers.');
 const account=owner(),now=new Date().toISOString();
 const records=values.map(value=>({...value,owner:account,key:keyFor(account,value.id),version:1,updatedAt:now,createdAt:typeof value.createdAt==='string'?value.createdAt:now}));
 for(const record of records){memory.set(record.key,record);pending.set(record.key,record);}
 let persisted=true;try{await persist(records);for(const record of records)if(pending.get(record.key)===record)pending.delete(record.key);}catch{persisted=false;}
 announce(account,'import');return {count:records.length,persisted};
}
export function downloadNotebook(value,name='getpath-notebook.json'){
 const url=URL.createObjectURL(new Blob([JSON.stringify(value,null,2)],{type:'application/json'}));const link=document.createElement('a');link.href=url;link.download=name;link.click();setTimeout(()=>URL.revokeObjectURL(url),1000);
}
export async function libraryStatistics(){
 const records=await listLibraryEntries(),days=records.filter(record=>record.kind==='activity'&&record.seconds>0).map(record=>record.day).sort();
 const unique=new Set(days),today=new Date();let streak=0;
 const day=date=>date.getFullYear()+'-'+String(date.getMonth()+1).padStart(2,'0')+'-'+String(date.getDate()).padStart(2,'0');
 if(!unique.has(day(today)))today.setDate(today.getDate()-1);
 while(unique.has(day(today))){streak++;today.setDate(today.getDate()-1);}
 return {notes:records.filter(record=>record.kind==='note').length,highlights:records.filter(record=>record.kind==='highlight').length,bookmarks:records.filter(record=>record.kind==='bookmark').length,minutes:Math.floor(records.filter(record=>record.kind==='activity').reduce((sum,record)=>sum+(record.seconds||0),0)/60),streak,days:[...unique]};
}
if(typeof window!=='undefined')window.addEventListener('online',()=>void flushLibraryEntries());
