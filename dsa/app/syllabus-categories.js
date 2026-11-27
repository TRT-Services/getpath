/** Use the original syllabus categories without changing topic identities or order. */
export function syllabusCategory(item,byId){
 const root=byId?.get(item?.rootTopicId)||item;
 return root?.submoduleId||root?.kind||'';
}
export function syllabusCategories(items,moduleId){
 const groups=new Map();
 for(const item of items.filter(item=>item.moduleId===moduleId&&!item.rootTopicId).sort((a,b)=>a.order-b.order)){
  const id=syllabusCategory(item),title=item.submodule||(item.kind==='project'?'Module project':item.kind==='interview'?'Original interview practice':'Topics');
  if(id&&!groups.has(id))groups.set(id,{id,title});
 }
 return [...groups.values()];
}
