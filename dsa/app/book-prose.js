/** Keep reading chapters separate from the workspace's task and checklist presentation. */
export function prepareBookProse(article){
 const omit=/^(try (?:it|a variation)|your turn|practical (?:checklist|milestone)|practice prompts|topics in (?:this chapter|learning order)|continue in syllabus order|study these subjects in order)$/i;
 const titles=new Map([
  ['understand the idea','The concept'],['why this approach works','Analysis'],['why it matters','Context'],
  ['what you will learn','Overview'],['module overview','Overview'],['practical scenario','Example context'],
  ['implementation steps','Method'],['module example','Example'],['how the example works','Explanation'],
  ['learn through a worked example','Worked example'],['learn first','Prerequisites'],
  ['common mistake','Notes'],['common mistakes','Notes'],['boundary checks and common mistakes','Edge cases'],
  ['continue with the module example','Related chapter'],['review the subject','Related chapter'],
  ['practical exercise','Example'],['learn from a worked solution','Solution references']
 ]);
 for(const section of [...article.querySelectorAll('section')]){
  const heading=section.querySelector(':scope > h2,:scope > h3');if(!heading)continue;
  const title=heading.textContent.trim();
  if(omit.test(title)){section.remove();continue;}
  if(titles.has(title.toLowerCase()))heading.textContent=titles.get(title.toLowerCase());
 }
 // Topic checklists remain in the workspace and in the directly accessible syllabus guides.
 for(const list of article.querySelectorAll('.public-topics')){
  const section=list.closest('section');if(section)section.remove();else list.remove();
 }
 for(const paragraph of article.querySelectorAll('p')){
  const text=paragraph.textContent.trim();
  if(/^(Try the task\.|Use Google AI Mode|Work through a chapter, explain|This is a topic note\.|Use the original input contract linked below|Read the implementation together with the original problem constraints)/.test(text))paragraph.remove();
 }
 return article;
}
