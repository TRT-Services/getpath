import{readFile,writeFile,mkdir}from'node:fs/promises';
import{resolve,sep,dirname}from'node:path';
import{selectedZipEntries}from'./source-zip.mjs';
const root=resolve(import.meta.dirname,'..'),json=async path=>JSON.parse(await readFile(resolve(root,path),'utf8'));
const tree=await json('docs/javadev-tree.json'),data=await json('content/leetcode-references.json'),catalog=await json('dsa/data/catalog.json');
const records=new Map(data.records.map(record=>[record.id,record])),items=new Map(catalog.items.filter(item=>item.type==='problem').map(item=>[Number(item.id.split(':')[1]),item]));
const archive=await readFile(resolve(root,'docs/source-cache/javadev-'+tree.sha+'.zip'));
const entries=selectedZipEntries(archive,path=>/\/(?:LICENSE|src\/(?:main|test)\/java\/.+\.(?:java|md))$/.test(path));
const added=[];
const sources=new Map(entries.map(entry=>[entry.path.slice(entry.path.indexOf('/')+1),entry]));
for(const entry of entries){
 const match=entry.path.match(/src\/main\/java\/g\d+_\d+\/s(\d+)_([^/]+)\/Solution\.java$/);
 if(!match)continue;const number=+match[1],item=items.get(number);if(!item||records.get(item.id)?.language==='java')continue;
 const prefix=entry.path.slice(entry.path.indexOf('/')+1).replace(/Solution\.java$/,'');
 const readme=sources.get(prefix+'readme.md')?.text||'';
 const norm=text=>text.toLowerCase().replace(/[^a-z0-9]/g,'');
 if(norm(match[2])!==norm(item.title)&&!readme.toLowerCase().includes(item.title.trim().toLowerCase()))throw new Error('Identity mismatch '+item.id);
 let code=entry.text.replace(/^package .*;\s*/m,'').replace(/^import com_github_leetcode\.[^;]+;\s*/gm,'').trim();
 // Runtime/percentile comments describe a past upstream submission, not a Getpath benchmark.
 code=code.replace(/^\/\/[^\n]*(?:ms |Memory:|Runtime:)[^\n]*\n/gm,'').trim();
 if(!/class Solution/.test(code)||code.length<80)continue;
 const path=prefix+'Solution.java',sourceURL='https://github.com/javadev/LeetCode-in-Java/blob/'+tree.sha+'/'+path;
 const comments=[...code.matchAll(/^\s*\/\/\s*(.+)/gm)].map(match=>match[1]).filter(text=>!text.startsWith('#'));
 records.set(item.id,{id:item.id,title:item.title,url:item.url,language:'java',code,approach:'Java reference implementation',explanation:comments.length?comments.map(comment=>'- '+comment).join('\n'):'Use the original input contract linked below while tracing this implementation. The source and its tests are available in the attribution link.',source:{author:'Valentyn Kolesnikov and contributors',repository:'https://github.com/javadev/LeetCode-in-Java',commit:tree.sha,url:sourceURL,license:'MIT',licenseURL:'/dsa/licenses/javadev-MIT.txt',changes:'Repository package declarations, shared judge-type imports and submission timing comments omitted for the LeetCode editor.'},verification:'reference'});
 added.push({id:item.id,prefix});
}
await writeFile(resolve(root,'dsa/licenses/javadev-MIT.txt'),entries.find(entry=>entry.path.endsWith('/LICENSE')).text);
await writeFile(resolve(root,'content/leetcode-references.json'),JSON.stringify({...data,records:[...records.values()].sort((a,b)=>Number(a.id.split(':')[1])-Number(b.id.split(':')[1]))}));
const missing=[...items.values()].filter(item=>!records.has(item.id)).map(item=>({id:item.id,title:item.title,url:item.url}));
const languages=Object.fromEntries([...new Set([...records.values()].map(record=>record.language))].map(language=>[language,[...records.values()].filter(record=>record.language===language).length]));
await writeFile(resolve(root,'docs/solution-reference-coverage.json'),JSON.stringify({total:3920,implemented:records.size,languages,missing},null,2)+'\n');
await writeFile(resolve(root,'docs/javadev-imports.json'),JSON.stringify({commit:tree.sha,added},null,2));
// Cache only imported implementations, tests, and their shared data structures for local verification.
const cache=resolve(root,'docs/source-cache/javadev');
for(const [path,entry] of sources){
 const selected=added.some(record=>path.startsWith(record.prefix)||path.startsWith(record.prefix.replace('src/main/','src/test/')))||/^src\/(?:main|test)\/java\/com_github_leetcode\//.test(path);
 if(!selected||!path.endsWith('.java'))continue;
 const file=resolve(cache,path);if(!file.startsWith(cache+sep))throw new Error('Invalid cache destination');await mkdir(dirname(file),{recursive:true});await writeFile(file,entry.text);
}
console.log(JSON.stringify({added:added.length,total:records.size,languages,missing}));
