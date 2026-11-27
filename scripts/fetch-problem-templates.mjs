import{writeFile}from'node:fs/promises';
const slugs=['once-twice','subarrays-with-xor-at-least-k','determine-if-a-simple-graph-exists','lexicographically-smallest-string-after-reverse-ii','number-of-ways-to-paint-sheets','number-of-zigzag-arrays-iii'];
for(const slug of slugs){
 const response=await fetch('https://leetcode.com/graphql/',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({query:'query($slug:String!){question(titleSlug:$slug){titleSlug metaData codeSnippets{langSlug code}}}',variables:{slug}}),signal:AbortSignal.timeout(20000)});
 if(!response.ok){console.log('Stopped at HTTP '+response.status);break;}
 if(!response.headers.get('content-type')?.includes('json')){console.log('No public JSON template response.');break;}
 const data=await response.json(),template=data.data?.question?.codeSnippets?.find(entry=>entry.langSlug==='java');
 await writeFile(new URL('../docs/source-cache/template-'+slug+'.json',import.meta.url),JSON.stringify(data));
 console.log(slug,JSON.stringify(template||data.errors||'No public template'));
 await new Promise(resolve=>setTimeout(resolve,500));
}
