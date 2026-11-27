// Full chapter text is fetched only when search starts, never for the landing page.
export async function withLibrarySearchText(sources,{fetcher=fetch}={}){
 if(!sources.some(record=>record.datasetId==='learning-library'&&record.kind==='library-article'))return sources;
 const controller=new AbortController(),timer=setTimeout(()=>controller.abort(),8000);
 try{
  const response=await fetcher('/learn/library-index.json',{signal:controller.signal,credentials:'omit'});
  if(!response.ok)throw new Error('Library text unavailable.');
  const data=await response.json();if(!Array.isArray(data.records))throw new Error('Invalid library text.');
  const textById=new Map(data.records.filter(record=>typeof record.id==='string'&&typeof record.searchText==='string').map(record=>[record.id,record.searchText]));
  return sources.map(record=>{
   if(record.datasetId!=='learning-library')return record;
   const text=textById.get(record.itemId||record.id.replace(/^library:/,''));
   return text?{...record,searchText:[record.searchText,text].filter(Boolean).join(' ')}:record;
  });
 }catch{return sources;}finally{clearTimeout(timer);}
}
