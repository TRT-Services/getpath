// Build the large catalog index only when search is used, outside the UI thread.
import {withLibrarySearchText} from './library-search-text.js';
export function createPlatformSearch({items,sources,workerFactory=()=>new Worker(new URL('./platform-search-worker.js',import.meta.url),{type:'module'})}){
 let worker,failed=false,sequence=0,revision=0,privateRecords=[],fallbackReady;
 const pending=new Map(),cache=new Map();
 function stop(error){worker?.terminate();worker=undefined;failed=true;for(const request of pending.values()){clearTimeout(request.timer);request.reject(error);}pending.clear();}
 function start(){
  if(worker||failed)return;
  try{
   worker=workerFactory();
   worker.onmessage=({data})=>{if(data.error&&!data.id){stop(new Error(data.error));return;}const request=pending.get(data.id);if(!request)return;clearTimeout(request.timer);pending.delete(data.id);data.error?request.reject(new Error(data.error)):request.resolve(data.result);};
   worker.onerror=()=>stop(new Error('Search worker could not start.'));
   worker.postMessage({type:'init',items,sources,privateRecords});
  }catch(error){stop(error);}
 }
 async function localSearch(query){
  const {createSearchIndex,searchAll}=await import('./search.js');
  fallbackReady||=(async()=>{const fullSources=await withLibrarySearchText(sources);await new Promise(resolve=>setTimeout(resolve,0));const index=createSearchIndex(items,fullSources);index.base=index.entries;return index;})();
  const fallback=await fallbackReady;
  fallback.entries=[...fallback.base,...createSearchIndex([],privateRecords).entries];
  return {all:searchAll(fallback,query,{limit:500}),books:searchAll(fallback,query,{limit:3,kinds:'book'})};
 }
 function search(query){
  query=String(query||'').trim();if(!query)return Promise.resolve({all:[],books:[]});
  const key=query.toLowerCase(),version=revision;if(cache.has(key))return cache.get(key);start();
  const task=(worker?new Promise((resolve,reject)=>{const id=++sequence,timer=setTimeout(()=>{pending.delete(id);reject(new Error('Search took too long.'));},20000);pending.set(id,{resolve,reject,timer});worker.postMessage({type:'search',id,query});}).catch(()=>localSearch(query)):localSearch(query))
   .then(result=>version===revision?result:search(query)).catch(error=>{cache.delete(key);throw error;});
  cache.set(key,task);while(cache.size>20)cache.delete(cache.keys().next().value);return task;
 }
 return {search,warm:start,setPrivate(records){privateRecords=records;revision++;cache.clear();worker?.postMessage({type:'private',records});},destroy(){stop(new Error('Search closed.'));cache.clear();}};
}
