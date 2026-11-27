import {readFile,readdir} from 'node:fs/promises';
const base=new URL('../content/essentials/',import.meta.url);
export function parseEssentials(text,file='notes'){
 const rows=[];let scope='';
 for(const [index,line]of text.replace(/\r/g,'').split('\n').entries()){
  if(!line.trim()||line.startsWith('#'))continue;
  if(line.startsWith('@')&&!line.includes('|')){scope=line.slice(1).trim();continue;}
  const separator=line.indexOf('|');
  if(!scope||separator<1)throw new Error(file+':'+(index+1)+' invalid note');
  const title=line.slice(0,separator).trim(),body=line.slice(separator+1).trim();
  if(body.length<45)throw new Error(file+':'+(index+1)+' missing substantive note');
  rows.push({key:scope+'|'+title.toLowerCase(),scope,title,body,sourceFile:file});
 }return rows;
}
export async function loadEssentialsNotes(){
 const notes=new Map();
 for(const file of (await readdir(base)).filter(name=>name.endsWith('.txt')).sort()){
  for(const row of parseEssentials(await readFile(new URL(file,base),'utf8'),file)){
   if(notes.has(row.key))throw new Error('Duplicate concise note: '+row.key);notes.set(row.key,row);
  }
 }return notes;
}
export function fullstackNote(item,notes){return notes.get(item.submoduleId+'|'+item.title.toLowerCase())||notes.get(item.moduleId+'|'+item.title.toLowerCase());}
export function essentialsNote(item,notes){
 const title=item.title.toLowerCase();
 return notes.get(item.id+'|'+title)||notes.get(item.parentTopicId+'|'+title)||fullstackNote(item,notes)||(item.type==='concept'&&notes.get('concepts|'+title))||notes.get(item.section+'|'+title)||notes.get('shared|'+title);
}
