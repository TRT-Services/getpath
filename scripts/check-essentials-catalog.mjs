import {readFile} from 'node:fs/promises';
import {loadEssentialsNotes,essentialsNote} from './essentials-catalog.mjs';
import {buildPythonItems} from '../dsa/app/python.js';
const read=async name=>JSON.parse(await readFile(new URL('../dsa/data/'+name,import.meta.url),'utf8'));
const [legacy,fullstack,tree,python,notes]=await Promise.all([read('catalog.json'),read('fullstack.json'),read('topic-tree.json'),read('python-syllabus.json'),loadEssentialsNotes()]);
const items=[...legacy.items,...fullstack.items,...tree.items,...buildPythonItems(python)].filter(item=>item.type!=='problem'&&!['project','interview'].includes(item.kind)&&item.section!=='Company-Wise Preparation');
const missing=items.filter(item=>!essentialsNote(item,notes));
console.log(JSON.stringify({topics:items.length,covered:items.length-missing.length,missing:missing.length,groups:Object.entries(Object.groupBy(missing,item=>item.collections.includes('fullstack')?'Full Stack subtopics':item.section)).map(([scope,rows])=>({scope,count:rows.length}))}));
const selected=process.argv[2];if(selected)for(const item of missing.filter(item=>selected==='all'||(selected==='fullstack'?item.collections.includes('fullstack'):item.section===selected)))console.log(item.id+' | '+item.title);
