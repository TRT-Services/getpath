import {readFile,writeFile} from 'node:fs/promises';import {fileURLToPath} from 'node:url';import {resolve} from 'node:path';
const root=new URL('../dsa/data/',import.meta.url);const read=async name=>JSON.parse(await readFile(new URL(name,root),'utf8'));const slug=value=>value.toLowerCase().replace(/\+/g,' plus ').replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,'');
const breakdown={
 'types of numbers':['Natural numbers','Whole numbers','Integers','Rational numbers','Irrational numbers','Prime numbers','Composite numbers','Even and odd numbers'],
 'base conversion':['Decimal to binary','Binary to decimal','Decimal to octal','Octal to decimal','Decimal to hexadecimal','Hexadecimal to decimal'],
 'roman numerals':['Roman numeral symbols','Additive notation','Subtractive notation','Roman to decimal conversion','Decimal to Roman conversion'],
 'place value':['Face value','Place value in whole numbers','Place value in decimals'],
 'primitive types':['Boolean type','Character type','Integer types','Floating-point types'],
 'type modifiers':['Signed integers','Unsigned integers','Short integers','Long integers'],
 'auto decltype':['auto type deduction','decltype expressions'],
 'constants':['Constant declarations','Compile-time constants'],
 'mean median mode':['Mean','Median','Mode'],
 'square root cube root':['Square roots','Cube roots'],
 'cp sp mp discount':['Cost price','Selling price','Marked price','Discount'],
 'ci half-yearly quarterly':['Annual compounding','Half-yearly compounding','Quarterly compounding'],
 'third fourth proportional':['Third proportional','Fourth proportional'],
 'active sleeping partner':['Active partner','Sleeping partner'],
 'inlet outlet pipe':['Inlet pipe rates','Outlet pipe rates'],
 'boat upstream downstream':['Upstream speed','Downstream speed'],
 'data types':['Boolean values','Numbers','Strings','Null values','Type conversion'],
 'variables':['Variable declaration','Variable initialization','Variable assignment','Variable scope'],
 'loops':['for loops','while loops','do-while loops','break','continue'],
 'conditionals':['if statements','else clauses','else-if chains','switch statements','Conditional expressions'],
 'crud':['Create operations','Read operations','Update operations','Delete operations'],
 'oop':['Classes','Objects','Encapsulation','Inheritance','Polymorphism','Abstraction'],
 'acid':['Atomicity','Consistency','Isolation','Durability'],
 'solid':['Single responsibility principle','Open-closed principle','Liskov substitution principle','Interface segregation principle','Dependency inversion principle'],
 'css box model':['Content box','Padding','Border','Margin','box-sizing'],
 'box model':['Content box','Padding','Border','Margin','box-sizing'],
 'flexbox':['Flex containers','Flex items','Main and cross axes','flex-direction','justify-content','align-items','flex-wrap','flex-grow','flex-shrink','flex-basis'],
 'promises':['Promise states','Promise resolution','then handlers','catch handlers','finally handlers','Promise.all','Promise.allSettled','Promise.race'],
 'async/await':['async functions','await expressions','Error handling with try/catch','Sequential and concurrent awaits'],
 'http methods':['GET requests','POST requests','PUT requests','PATCH requests','DELETE requests','HEAD requests','OPTIONS requests'],
 'http status codes':['Informational responses','Successful responses','Redirect responses','Client errors','Server errors'],
 'joins':['INNER JOIN','LEFT JOIN','RIGHT JOIN','FULL OUTER JOIN','CROSS JOIN','Self joins'],
 'normalization':['First normal form','Second normal form','Third normal form','Boyce-Codd normal form'],
 'git basics':['git init','git clone','git status','git add','git commit','git log','git diff'],
 'jwt':['JWT header','JWT payload','JWT signature','Token validation','Token expiry'],
 'binary search':['Search boundaries','Midpoint calculation','Search interval update','Termination conditions'],
 'recursion':['Base case','Recursive step','Call stack','Recursion depth'],
 'arrays':['Array indexing','Array traversal','Array insertion','Array deletion','Array bounds'],
 'linked lists':['List nodes','Next pointers','Head and tail','List traversal','Node insertion','Node deletion'],
 'stacks':['Push','Pop','Peek','Empty-stack handling'],
 'queues':['Enqueue','Dequeue','Front and rear','Empty-queue handling']
};
export function splitTopic(title){
 const key=title.trim().toLowerCase();if(breakdown[key])return breakdown[key];
 const match=title.match(/^([^()]+)\(([^()]+)\)$/);if(match&&/[,;]/.test(match[2]))return match[2].split(/[,;]/).map(x=>x.trim()).filter(Boolean);
 if(/\s(?:&|and|vs\.?)\s/i.test(title)&&title.length<90&&!/\?|\b(?:between|difference|relationship|ratio)\b/i.test(title))return title.split(/\s+(?:&|and|vs\.?)\s+/i).map(x=>x.trim()).filter(Boolean);
 return [];
}
export async function buildTopicTree(){
 const [legacy,fullstack,content]=await Promise.all([read('catalog.json'),read('fullstack.json'),read('content.json')]);const originals=[...legacy.items,...fullstack.items],items=[],children={},roots={},known=new Set(originals.map(x=>x.id));
 function expand(parent,labels,rootId,ancestors=[]){
  const normalized=new Set();for(const label of labels){const title=String(label).trim();if(!title||title.length>110||/https?:|www\./i.test(title)||normalized.has(title.toLowerCase())||ancestors.includes(title.toLowerCase()))continue;normalized.add(title.toLowerCase());if(title.toLowerCase()===parent.title.toLowerCase()){expand(parent,splitTopic(title),rootId,[...ancestors,title.toLowerCase()]);continue;}
   const id='topic:'+parent.id+':'+slug(title);if(known.has(id))continue;known.add(id);
   const displayTitle=parent.title.toLowerCase()==='even and odd numbers'?(title.toLowerCase()==='even'?'Even numbers':'Odd numbers'):title;
   const item={...parent,id,title:displayTitle,type:'lesson',kind:'subtopic',description:'',legacyIds:{},url:'',video:'',rootTopicId:rootId,parentTopicId:parent.id,subtopicOrder:items.length,prerequisites:[],sourceLabel:'Topic breakdown of the supplied syllabus'};
   items.push(item);(children[parent.id]||=[]).push(id);roots[id]=rootId;expand(item,splitTopic(title),rootId,[...ancestors,parent.title.toLowerCase()]);
  }
 }
 for(const item of originals){if(item.type==='problem'||item.kind||/company/i.test(item.section||''))continue;const articles=(content[item.id]?.sourceLessons||[]).flatMap(source=>source.articles||[]).filter(title=>typeof title==='string'&&!/https?:|www\./i.test(title));const labels=articles.length?articles:splitTopic(item.title);expand(item,labels,item.id);}
 const result={version:1,items,children,roots,meta:{subtopics:items.length,expandedTopics:Object.keys(children).length}};await writeFile(new URL('topic-tree.json',root),JSON.stringify(result));return result;
}
if(process.argv[1]&&resolve(process.argv[1])===fileURLToPath(import.meta.url)){const data=await buildTopicTree();console.log(JSON.stringify(data.meta));}
