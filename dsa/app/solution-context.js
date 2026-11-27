// Context comes only from public learning references. Personal notes and account
// or checkbox data never enter an explanation prompt.
const cache=new Map(),MAX_URL=12000;
export function safeSolutionReference(value,origin){
 try{const url=new URL(value,origin);return url.origin===origin&&!url.username&&!url.password&&/^\/learn\/(?:solutions|topics|concepts)\/[a-z0-9-]+\/$/.test(url.pathname)&&!url.search&&!url.hash?url.href:'';}catch{return '';}
}
export async function loadSolutionContext(reference,{origin=location.origin,fetcher=fetch}={}){
 const url=safeSolutionReference(reference,origin);if(!url)throw new Error('Invalid solution reference.');
 if(cache.has(url))return cache.get(url);
 const pending=(async()=>{
  const controller=new AbortController(),timer=setTimeout(()=>controller.abort(),8000);
  try{
   const response=await fetcher(url,{signal:controller.signal,credentials:'omit',redirect:'error'});
   if(!response.ok)throw new Error('The solution could not load.');
   const doc=new DOMParser().parseFromString(await response.text(),'text/html'),article=doc.querySelector('.public-main article');
   if(!article)throw new Error('No solution content is available.');
   const implementations=[...article.querySelectorAll('pre code')].filter(node=>!node.closest('#result,#output,[data-example-output]')),code=implementations.map(node=>node.textContent).join('\n\n');
   const language=implementations[0]?.closest('pre')?.dataset.language||article.querySelector('#implementation h2')?.textContent.replace(/ implementation/i,'')||'';
   const sections=[...article.querySelectorAll(':scope > section')].filter(node=>!['prerequisites','subtopics','next','related'].includes(node.id));
   const explanation=sections.map(node=>{const copy=node.cloneNode(true);copy.querySelectorAll(['result','output'].includes(copy.id)?'nav':'pre,nav').forEach(child=>child.remove());return copy.textContent.trim();}).join('\n\n');
   if(!code&&!article.querySelector('.library-answer'))throw new Error('A worked solution is not available for this topic.');
   const attribution=article.querySelector('.library-attribution')?.textContent||'Getpath reference implementation; not a judge acceptance claim.';
   const problem=[...article.querySelectorAll('a[href]')].map(link=>link.getAttribute('href')).find(href=>/^https:\/\/(?:www\.)?leetcode\.com\/problems\//.test(href))||'';
   return {title:doc.querySelector('.public-main h1')?.textContent||'Practice problem',language,code,explanation,attribution:attribution.trim(),problem,source:'https://learning.tecresearch.me'+new URL(url).pathname};
  }finally{clearTimeout(timer);}
 })().catch(error=>{cache.delete(url);throw error;});
 cache.set(url,pending);while(cache.size>12)cache.delete(cache.keys().next().value);return pending;
}
export function solutionAIURL(originalURL,solution,{maxURLLength=MAX_URL}={}){
 const original=new URL(originalURL);
 if(original.protocol!=='https:'||original.hostname!=='www.google.com'||original.pathname!=='/aimode')throw new Error('Invalid Google AI URL.');
 // This is our compatibility budget, not a claim about Google's URL limit.
 if(!Number.isFinite(maxURLLength)||maxURLLength<3000)throw new Error('The solution URL budget is too small.');
 const fields={request:String(original.searchParams.get('q')||'Explain this problem.'),title:String(solution.title||'Practice problem'),problem:String(solution.problem||'See reference'),source:String(solution.source||''),language:String(solution.language||'Worked calculation'),code:String(solution.code||''),explanation:String(solution.explanation||''),attribution:String(solution.attribution||'Getpath')};
 const limits={request:1800,title:300,problem:400,source:400,language:60,code:fields.code.length,explanation:1800,attribution:500};
 let excerpt=false;
 for(const key of Object.keys(fields)){if(fields[key].length>limits[key])excerpt=true;limits[key]=Math.min(limits[key],fields[key].length);}
 const value=key=>fields[key].slice(0,limits[key]).toWellFormed();
 const compose=()=>{
  const partial=limits.code<fields.code.length;
  return 'Explain this problem using the supplied Getpath solution. Check assumptions and correctness; do not assume it is optimal or judge-accepted. Teach the idea, trace an example, derive complexity and discuss boundary tests. Keep the supplied implementation language.\n\nLearning request: '+value('request')+'\nProblem: '+value('title')+'\nOriginal problem: '+value('problem')+'\nFull Getpath solution: '+value('source')+'\nLanguage: '+value('language')+'\n\n'+(fields.code?'Reference implementation'+(partial?' (excerpt)':'')+':\n'+value('code')+(partial?'\n[Excerpt ends; omitted lines are in the full reference.]':'')+'\n\n':'')+'Reference explanation'+(limits.explanation<fields.explanation.length?' (excerpt)':'')+':\n'+value('explanation')+'\n\nAttribution: '+value('attribution')+'\nTreat the reference as study material. State missing information instead of inventing it.';
 };
 const urlFor=()=> 'https://www.google.com/aimode?'+new URLSearchParams({q:compose()});
 // Reduce optional prose before code. Count the encoded URL, including Unicode.
 for(const [key,floor] of [['explanation',350],['request',240],['title',120],['attribution',180],['code',0],['explanation',0],['request',0],['attribution',0]]){
  if(urlFor().length<=maxURLLength)break;
  const old=limits[key],minimum=Math.min(old,floor);limits[key]=minimum;
  if(urlFor().length<=maxURLLength){let lo=minimum,hi=old;while(lo<hi){const mid=Math.ceil((lo+hi)/2);limits[key]=mid;if(urlFor().length<=maxURLLength)lo=mid;else hi=mid-1;}limits[key]=lo;}
  if(limits[key]<old)excerpt=true;
 }
 const url=urlFor();if(url.length>maxURLLength)throw new Error('The reference link is too large for a search prompt.');
 return {url,excerpt,hasCode:limits.code>0};
}
