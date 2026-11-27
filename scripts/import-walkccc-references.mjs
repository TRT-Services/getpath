import{readFile,writeFile}from'node:fs/promises';
import{resolve}from'node:path';
import{selectedZipEntries}from'./source-zip.mjs';
const root=resolve(import.meta.dirname,'..'),json=async path=>JSON.parse(await readFile(resolve(root,path),'utf8'));
const tree=await json('docs/walkccc-tree.json'),data=await json('content/leetcode-references.json'),catalog=await json('dsa/data/catalog.json');
const records=new Map(data.records.map(record=>[record.id,record]));
const archive=await readFile(resolve(root,'docs/source-cache/walkccc-'+tree.sha+'.zip'));
const entries=selectedZipEntries(archive,path=>/\/(?:LICENSE|solutions\/\d+\.[^/]+\/\d+\.(?:java|cpp|py|sql|ts))$/.test(path));
const sources=new Map();let added=0;
for(const entry of entries){const match=entry.path.match(/solutions\/(\d+)\.([^/]+)\/(\d+)\.(\w+)$/);if(match&&match[1]===match[3]){const id='leetcode:'+Number(match[1]);if(!sources.has(id))sources.set(id,[]);sources.get(id).push({...entry,title:match[2].trim(),language:match[4]});}}
const norm=text=>text.toLowerCase().replace(/[^a-z0-9]/g,'');const mismatches=[];
for(const item of catalog.items.filter(item=>item.type==='problem')){
 if(records.has(item.id)&&records.get(item.id).language!=='cpp')continue;
 const candidates=sources.get(item.id)||[];
 const source=['java','cpp','py','sql','ts'].map(language=>candidates.find(source=>source.language===language&&source.text.trim().length>30)).find(Boolean);
 if(!source)continue;
 if(norm(source.title)!==norm(item.title)){mismatches.push({id:item.id,title:item.title,source:source.title});continue;}
 const sourcePath=source.path.slice(source.path.indexOf('/solutions/')+1);
 const sourceURL='https://github.com/walkccc/LeetCode/blob/'+tree.sha+'/'+sourcePath.split('/').map(encodeURIComponent).join('/');
 const comments=[...source.text.matchAll(/^\s*\/\/\s*(.+)/gm)].map(match=>match[1]);
 records.set(item.id,{id:item.id,title:item.title,url:item.url,language:({py:'python',ts:'typescript'}[source.language]||source.language),code:source.text.trim(),approach:'Reference implementation',explanation:comments.length?comments.map(comment=>'- '+comment).join('\n'):'Read the implementation together with the original problem constraints. The source reference is linked below.',source:{author:'Peng-Yu Chen (walkccc)',repository:'https://github.com/walkccc/LeetCode',commit:tree.sha,url:sourceURL,license:'MIT',licenseURL:'/dsa/licenses/walkccc-MIT.txt',changes:'Implementation reproduced with attribution; formatting of this page is by Getpath.'},verification:'reference'});added++;
}
await writeFile(resolve(root,'dsa/licenses/walkccc-MIT.txt'),entries.find(entry=>entry.path.endsWith('/LICENSE')).text);
await writeFile(resolve(root,'content/leetcode-references.json'),JSON.stringify({...data,records:[...records.values()].sort((a,b)=>Number(a.id.split(':')[1])-Number(b.id.split(':')[1]))}));
const missing=catalog.items.filter(item=>item.type==='problem'&&!records.has(item.id)).map(item=>({id:item.id,title:item.title,url:item.url}));
const languages=Object.fromEntries([...new Set([...records.values()].map(record=>record.language))].map(language=>[language,[...records.values()].filter(record=>record.language===language).length]));
await writeFile(resolve(root,'docs/solution-reference-coverage.json'),JSON.stringify({total:3920,implemented:records.size,languages,missing,mismatches},null,2)+'\n');
console.log(JSON.stringify({added,total:records.size,languages,missing,mismatches}));
