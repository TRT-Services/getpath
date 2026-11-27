/** Local concept relationships provide related-subject discovery without an AI service. */
export const knowledgeConcepts=[
 ['identity','Identity and access',['authentication','authorization','jwt','oauth','oauth2','openid','sso','rbac','spring security','identity management','token management','access control','session security'],['web','security','architecture']],
 ['web','Web applications',['http','https','rest','api','browser','frontend','backend','request response','web development','full stack'],['identity','architecture','data']],
 ['architecture','Service architecture',['system design','microservices','spring boot','distributed systems','service discovery','load balancing','api gateway','architecture'],['messaging','reliability','data','identity']],
 ['messaging','Messaging and events',['kafka','rabbitmq','message broker','event driven','pub sub','queue','event streaming','messaging'],['architecture','reliability']],
 ['security','Application security',['security','encryption','cryptography','xss','csrf','sql injection','secrets','owasp','vulnerability'],['identity','web']],
 ['reliability','Reliable systems',['idempotency','retry','circuit breaker','observability','monitoring','logging','fault tolerance','availability','resilience'],['architecture','messaging']],
 ['data','Data and persistence',['database','sql','postgresql','mysql','mongodb','redis','indexing','query','transaction','acid','persistence','data modeling'],['architecture','web']],
 ['algorithms','Problem solving',['algorithm','dsa','data structure','problem solving','complexity','big o','leetcode'],['arrays','graphs','dynamic','sorting']],
 ['arrays','Sequences and lookup',['array','arrays','two pointers','sliding window','prefix sum','hash map','hash table','string','substring'],['algorithms','sorting']],
 ['graphs','Graphs and trees',['graph','tree','binary tree','bfs','dfs','breadth first','depth first','shortest path','union find','disjoint set'],['algorithms','dynamic']],
 ['dynamic','Dynamic programming',['dynamic programming','memoization','tabulation','knapsack','subsequence','backtracking','recursion'],['algorithms','graphs']],
 ['sorting','Searching and ordering',['binary search','sorting','quicksort','merge sort','heap','priority queue','ordered set'],['algorithms','arrays']],
 ['java','Java engineering',['java','jvm','spring','spring boot','collections framework','hibernate','jpa','maven','gradle'],['architecture','identity','patterns']],
 ['python','Python',['python','pandas','numpy','list comprehension','generator','decorator','asyncio'],['algorithms','data']],
 ['javascript','JavaScript applications',['javascript','typescript','react','vue','angular','node js','nodejs','promise','closure','event loop'],['web','identity']],
 ['patterns','Software design',['design pattern','creational','structural','behavioral','factory method','singleton','builder','observer','strategy','solid','oop'],['architecture','java']],
 ['delivery','Delivery and infrastructure',['docker','kubernetes','ci cd','gitops','deployment','terraform','devops','cloud','aws','azure'],['reliability','architecture']],
 ['mathematics','Quantitative reasoning',['aptitude','percentage','ratio','probability','permutation','combination','algebra','number theory','arithmetic','numerical'],['algorithms','dynamic']],
 ['design','Product design',['figma','ux','ui','design thinking','wireframe','prototype','accessibility','usability','typography'],['web']],
 ['career','Career preparation',['interview','resume','career','company','application','job','behavioral interview','salary','portfolio'],['projects']],
 ['projects','Applied projects',['project','assignment','capstone','case study','hands on','practical exercise','mock test','assessment'],['career','web','architecture']]
];
export const normalizeKnowledge=value=>String(value||'').toLowerCase().normalize('NFKD').replace(/[\u0300-\u036f]/g,'').replace(/c\+\+/g,' cpp ').replace(/oauth\s*2/g,'oauth2').replace(/[^a-z0-9]+/g,' ').trim();
const concepts=knowledgeConcepts.map(([id,label,terms,related])=>({id,label,terms:terms.map(normalizeKnowledge),related}));
export function conceptVector(text){
 const normalized=' '+normalizeKnowledge(text)+' ',weights=new Map();
 for(const concept of concepts){const hits=concept.terms.filter(term=>normalized.includes(' '+term+' ')).length;if(hits)weights.set(concept.id,Math.min(3,1+Math.log2(hits)));}
 return weights;
}
export function relatedConcepts(query){
 const direct=conceptVector(query),expanded=new Map(direct);
 for(const[id,weight]of direct){for(const related of concepts.find(concept=>concept.id===id).related)if(!direct.has(related))expanded.set(related,Math.max(expanded.get(related)||0,weight*.28));}
 return expanded;
}
export function semanticSimilarity(query,document){
 let dot=0,qn=0,dn=0;for(const[key,value]of query){qn+=value*value;dot+=value*(document.get(key)||0);}for(const value of document.values())dn+=value*value;return qn&&dn?dot/Math.sqrt(qn*dn):0;
}
const cache=new WeakMap();
export function searchKnowledge(records,query,{limit=100,kind=''}={}){
 let index=cache.get(records);if(!index){index=records.map(record=>{const title=normalizeKnowledge(record.title),text=normalizeKnowledge([record.title,record.subject,record.description,record.keywords,record.searchText,record.text,record.quote,(record.tags||[]).join(' ')].join(' '));return {record,title,text,vector:conceptVector([record.title,record.subject,record.keywords].join(' '))};});cache.set(records,index);}
 const normalized=normalizeKnowledge(query),tokens=normalized.split(' ').filter(Boolean),vector=relatedConcepts(query),results=[];
 for(const entry of index){
  const record=entry.record;if(kind&&record.kind!==kind&&record.status!==kind)continue;
  const hits=tokens.filter(token=>entry.text.includes(token)).length,exact=tokens.length>0&&hits===tokens.length,similarity=semanticSimilarity(vector,entry.vector);
  const numeric=/^\d+$/.test(normalized)&&record.id==='leetcode:'+Number(normalized);
  if(tokens.length&&!exact&&!numeric&&similarity<.32)continue;
  const score=(numeric?10000:0)+(entry.title===normalized&&normalized?5000:0)+(exact?1000:0)+tokens.reduce((sum,token)=>sum+(entry.title.includes(token)?55:0),0)+similarity*180;
  const concept=concepts.find(concept=>vector.has(concept.id)&&entry.vector.has(concept.id));
  results.push({record,score,related:!exact&&!!tokens.length,reason:!exact&&concept?concept.label:''});
 }
 results.sort((a,b)=>b.score-a.score||(a.record.order||0)-(b.record.order||0));return results.slice(0,limit);
}
