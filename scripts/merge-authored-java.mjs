import{readFile,writeFile}from'node:fs/promises';
import{resolve}from'node:path';
const root=resolve(import.meta.dirname,'..'),json=async path=>JSON.parse(await readFile(resolve(root,path),'utf8'));
const data=await json('content/leetcode-references.json'),catalog=await json('dsa/data/catalog.json'),lessons=await json('content/java/lessons.json');
const verified=await json('docs/authored-java-verification.json');
if(verified.status!=='passed')throw new Error('Run check-authored-java.mjs before merging implementations.');
const records=new Map(data.records.map(record=>[record.id,record]));
for(const[number,lesson]of Object.entries(lessons)){
 const id='leetcode:'+number,item=catalog.items.find(item=>item.id===id);
 if(!item||!verified.problems.includes(id))throw new Error('Missing source or verification for '+id);
 const code=(await readFile(resolve(root,'content/java/'+number+'.java'),'utf8')).trim();
 records.set(id,{id,title:item.title,url:item.url,language:'java',...lesson,code,verification:'local-tests',signature:'Reference implementation; use the method name required by the original judge.'});
}
const problems=catalog.items.filter(item=>item.type==='problem'),missing=problems.filter(item=>!records.has(item.id));
const languages=Object.fromEntries([...new Set([...records.values()].map(record=>record.language))].map(language=>[language,[...records.values()].filter(record=>record.language===language).length]));
if(records.size!==3920||missing.length)throw new Error('Incomplete solution coverage: '+missing.map(item=>item.id).join(', '));
await writeFile(resolve(root,'content/leetcode-references.json'),JSON.stringify({...data,records:[...records.values()].sort((a,b)=>Number(a.id.split(':')[1])-Number(b.id.split(':')[1]))}));
await writeFile(resolve(root,'docs/solution-reference-coverage.json'),JSON.stringify({total:3920,implemented:records.size,languages,missing:[],locallyTested:verified.problems,judgeSubmitted:false},null,2)+'\n');
console.log(JSON.stringify({total:3920,implemented:records.size,languages,missing:0}));
