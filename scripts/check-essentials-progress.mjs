import {readFile} from 'node:fs/promises';
import {loadEssentialsNotes,fullstackNote} from './essentials-catalog.mjs';
const notes=await loadEssentialsNotes(),full=JSON.parse(await readFile(new URL('../dsa/data/fullstack.json',import.meta.url),'utf8')).items.filter(item=>!item.kind);
const missing=full.filter(item=>!fullstackNote(item,notes));
console.log(JSON.stringify({authoredNotes:notes.size,fullstackTopics:full.length,covered:full.length-missing.length,missing:missing.length}));
const [from,to]=process.argv.slice(2).map(Number);
if(Number.isFinite(from))for(const moduleId of [...new Set(missing.map(item=>item.moduleId))].filter(id=>Number(id)>=from&&Number(id)<=(Number.isFinite(to)?to:from))){
 console.log('\n@'+moduleId+' '+full.find(item=>item.moduleId===moduleId).moduleTitle);
 for(const item of missing.filter(item=>item.moduleId===moduleId))console.log(item.submoduleId+' '+item.title);
}
