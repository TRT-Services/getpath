import {createSearchIndex,searchAll} from './search.js';
import {withLibrarySearchText} from './library-search-text.js';
let index,base=[],privateRecords=[],ready=Promise.resolve();
const personalize=records=>{index.entries=[...base,...createSearchIndex([],records).entries];index.size=index.entries.length;};
self.onmessage=async({data})=>{
 try{
  if(data.type==='init'){privateRecords=data.privateRecords||[];ready=withLibrarySearchText(data.sources).then(sources=>{index=createSearchIndex(data.items,sources);base=index.entries;personalize(privateRecords);});await ready;return;}
  if(data.type==='private'){privateRecords=data.records;if(index)personalize(privateRecords);return;}
  if(data.type==='search'){await ready;self.postMessage({id:data.id,result:{all:searchAll(index,data.query,{limit:500}),books:searchAll(index,data.query,{limit:3,kinds:'book'})}});}
 }catch(error){self.postMessage({id:data.id,error:error.message});}
};
