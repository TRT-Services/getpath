/**
 * Pattern study order is read from compiled original source positions. The source
 * has no declared dependency fields. Edges here are recommended study guidance:
 * the previous source topic plus relevant existing foundation explanations.
 */
const unique=values=>[...new Set(values.filter(Boolean))];
const patternOrder=item=>(item.sourceOrder||[]).filter(order=>order.source==='learn-patterns'&&order.sectionId==='dsa-patterns-roadmap').sort((a,b)=>a.position-b.position)[0];
const conceptOrder=item=>(item.sourceOrder||[]).find(order=>order.source==='concepts')?.position??item.order??Number.MAX_SAFE_INTEGER;
const moduleFoundations={
 'Beginner Core Pointer':['concept:array-data-structure','concept:two-pointers'],
 'Beginner Core Prefix':['concept:array-data-structure','concept:prefix-sum'],
 'Beginner Core Hashmap':['concept:hash-map'],
 'Beginner Core Search':['concept:bs-binary-search'],
 'Beginner Core Matrix':['concept:array-data-structure','concept:mtx-matrix-traversal'],
 'Beginner Core Recursive':['concept:recursion'],
 'Beginner Core Tree':['concept:tree-data-structure','concept:recursion'],
 'Beginner Core Graph':['concept:graph-data-structure','concept:gt-dfs','concept:tg-bfs'],
 'Beginner Core Greedy':['concept:greedy'],
 'Beginner Core DP':['concept:oned-dp-1d'],
 'Intermediate Extended String/Hashing':['concept:string-data-structure'],
 'Intermediate Extended Bit/Math':['concept:bit-manipulation'],
 'Intermediate Extended Data Structures':['concept:stack-pattern','concept:queue-pattern','concept:heap-priority-queue'],
 'Intermediate Extended Simulation':['concept:simulation'],
 'Intermediate Extended Graph':['concept:graph-data-structure','concept:tg-bfs'],
 'Advanced DP & Optimization':['concept:oned-dp-1d','concept:two-dp-2d'],
 'Advanced Graph & Flow':['concept:graph-data-structure','concept:gt-dfs','concept:tg-bfs'],
 'Advanced Expert Topics':['concept:complexity-analysis','concept:math'],
};
const foundationPrerequisites={
 'concept:complexity-analysis':['concept:fdm-funda-big-o'],
 'concept:array-data-structure':['concept:fdm-funda-big-o'],
 'concept:string-data-structure':['concept:array-data-structure'],
 'concept:linkedlist-data-structure':['concept:fdm-funda-big-o'],
 'concept:stack-pattern':['concept:array-data-structure'],
 'concept:queue-pattern':['concept:array-data-structure'],
 'concept:heap-priority-queue':['concept:tree-data-structure'],
 'concept:tree-data-structure':['concept:fdm-funda-big-o'],
 'concept:graph-data-structure':['concept:array-data-structure'],
 'concept:bs-binary-search':['concept:array-data-structure','concept:complexity-analysis'],
 'concept:recursion':['concept:fdm-funda-big-o'],
 'concept:backtracking':['concept:recursion'],
 'concept:hash-map':['concept:array-data-structure'],
 'concept:two-pointers':['concept:array-data-structure','concept:string-data-structure'],
 'concept:prefix-sum':['concept:array-data-structure'],
 'concept:gt-dfs':['concept:graph-data-structure','concept:recursion'],
 'concept:tg-bfs':['concept:graph-data-structure','concept:queue-pattern'],
 'concept:oned-dp-1d':['concept:recursion'],
 'concept:two-dp-2d':['concept:oned-dp-1d'],
 'concept:greedy':['concept:complexity-analysis'],
 'concept:mtx-matrix-traversal':['concept:array-data-structure'],
 'concept:bit-manipulation':['concept:fdm-funda-big-o'],
 'concept:math':['concept:fdm-funda-big-o'],
 'concept:simulation':['concept:fdm-funda-big-o'],
};

export function buildDependencyPlan(items,stages=[]){
 const byId=new Map(items.map(item=>[item.id,item])),sourceIndex=new Map(items.map((item,index)=>[item.id,index]));
 const stage=stages.find(entry=>entry.id==='patterns');
 const scope=unique(stage?.itemIds||items.filter(item=>patternOrder(item)||item.type==='concept'&&/^(Core |Extended )/.test(item.section||'')).map(item=>item.id));
 const nodes=new Set(scope.filter(id=>byId.has(id))),prerequisites={},reasons={};
 const add=(id,parent,reason)=>{if(id===parent||!byId.has(id)||!byId.has(parent))return;nodes.add(id);nodes.add(parent);prerequisites[id]=unique([...(prerequisites[id]||[]),parent]);(reasons[id]||={})[parent]||=reason;};
 const sourceLessons=scope.map(id=>byId.get(id)).filter(item=>item&&patternOrder(item)).sort((a,b)=>patternOrder(a).position-patternOrder(b).position);
 sourceLessons.forEach((item,index)=>{if(index)add(item.id,sourceLessons[index-1].id,'Previous topic in the original source sequence; recommended preparation.');const module=item.module||(item.topics||[]).find(topic=>Object.hasOwn(moduleFoundations,topic));for(const id of moduleFoundations[module]||[])add(item.id,id,'Recommended foundation explanation for this source module.');});
 for(const item of sourceLessons){
  const title=item.title.toLowerCase(),parents=[];
  if(/window/.test(title))parents.push('concept:two-pointers');
  if(/fast.*slow|linked list|cycle detection pattern/.test(title))parents.push('concept:linkedlist-data-structure');
  if(/hashmap|frequency|lookup|duplicate detection|grouping|mapping/.test(title))parents.push('concept:hash-map');
  if(/grid dfs|recursive dfs/.test(title))parents.push('concept:recursion');
  if(/grid bfs|multi-source bfs/.test(title))parents.push('concept:queue-pattern');
  for(const parent of parents)add(item.id,parent,'Recommended technique-specific foundation.');
 }
 for(const id of scope){const item=byId.get(id);if(!item||patternOrder(item))continue;const title=item.title||'';let parent;
  if(/^(Two Pointers|Fast & Slow)/i.test(title))parent='concept:two-pointers';
  else if(/^Sliding Window/i.test(title))parent='concept:two-pointers';
  else if(/^Prefix (Sum|XOR)/i.test(title))parent='concept:prefix-sum';
  else if(/^(Hash Map|Frequency Map)/i.test(title))parent='concept:hash-map';
  else if(/^Binary Search/i.test(title))parent='concept:bs-binary-search';
  else if(/^Recursion|^DP oneD|^Dynamic Programming 1D/i.test(title))parent='concept:recursion';
  else if(/^DP twoD|^Dynamic Programming 2D/i.test(title))parent='concept:oned-dp-1d';
  if(parent)add(id,parent,'Recommended introductory concept before this explanation.');
 }
 let size=-1;while(size!==nodes.size){size=nodes.size;for(const id of [...nodes])for(const parent of foundationPrerequisites[id]||[])add(id,parent,'Recommended prerequisite foundation from the existing concept library.');}
 const rank=new Map();
 for(const id of nodes){const item=byId.get(id),source=patternOrder(item),bands=(item.patternBands||[]).map(value=>({core:0,extended:1,advanced:2})[value]).filter(Number.isFinite),band=source?source.moduleIndex<10?0:source.moduleIndex<15?1:2:bands.length?Math.min(...bands):0;rank.set(id,scope.includes(id)?band*1000000+(source?source.position*100:500000+conceptOrder(item)): -1000000+conceptOrder(item));}
 // Pull a required foundation just before the first source topic that needs it.
 // The source-topic predecessor chain keeps module and topic order intact.
 for(let pass=0;pass<nodes.size;pass++){let changed=false;for(const [id,parents]of Object.entries(prerequisites))for(const parent of parents)if(rank.get(parent)>=rank.get(id)){rank.set(parent,rank.get(id)-1);changed=true;}if(!changed)break;}
 const incoming=new Map([...nodes].map(id=>[id,(prerequisites[id]||[]).length])),children=new Map([...nodes].map(id=>[id,[]]));
 for(const [id,parents]of Object.entries(prerequisites))for(const parent of parents)children.get(parent).push(id);
 const compare=(a,b)=>rank.get(a)-rank.get(b)||(sourceIndex.get(a)??0)-(sourceIndex.get(b)??0);
 const ready=[...nodes].filter(id=>incoming.get(id)===0).sort(compare),orderedIds=[];
 while(ready.length){const id=ready.shift();orderedIds.push(id);for(const child of children.get(id)){incoming.set(child,incoming.get(child)-1);if(!incoming.get(child)){ready.push(child);ready.sort(compare);}}}
 if(orderedIds.length!==nodes.size)throw new Error('The recommended preparation dependencies contain a cycle.');
 for(const id of nodes)prerequisites[id]||=[];
 return {orderedIds,prerequisites,position:Object.fromEntries(orderedIds.map((id,index)=>[id,index])),prerequisiteLabels:Object.fromEntries(Object.entries(prerequisites).map(([id,parents])=>[id,Object.fromEntries(parents.map(parent=>[parent,byId.get(parent).title]))])),prerequisiteReasons:reasons,sourceDeclaredPrerequisites:false,sourceLabel:'Original source module and topic order, with clearly labeled recommended preparation prerequisites.'};
}
