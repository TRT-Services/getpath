/** New Python subjects extend the catalog without altering any legacy ID. */
const slug=value=>String(value).toLowerCase().replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,'');
export function buildPythonItems(syllabus){
 if(!syllabus||syllabus.version!==1||!Array.isArray(syllabus.modules))throw new Error('The Python syllabus has an invalid format.');
 const ids=new Set();let position=0;
 return syllabus.modules.flatMap((module,moduleIndex)=>{
  if(!module.id||!module.title||!Array.isArray(module.topics)||!module.topics.length)throw new Error('A Python module is incomplete.');
  return module.topics.map(title=>{
   if(typeof title!=='string'||!title.trim())throw new Error('A Python topic is incomplete.');
   const id='python:'+module.id+':'+slug(title);if(ids.has(id))throw new Error('Duplicate Python topic: '+id);ids.add(id);
   const order=position++;
   return {id,title,type:'lesson',language:'Python',section:'Python programming',module:module.title,moduleTitle:module.title,moduleId:'python-'+module.id,
    topics:['Python',module.title],patterns:[],companies:[],collections:['python'],platforms:[],legacyIds:{},
    difficulty:moduleIndex<12?'Beginner':moduleIndex<17?'Intermediate':'Advanced',order,
    sourceLabel:syllabus.sourceLabel||'Getpath authored Python syllabus',description:title+' · Python · '+module.title,
    sourceOrder:[{source:'python-syllabus',sectionId:'python',moduleId:module.id,position:order}]};
  });
 });
}
