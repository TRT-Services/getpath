import {libraryPath} from './library-paths.js';
﻿import {buildAIPrompt} from './tools.js';
/** Recommended module dependencies. Source sequence is retained within each module. */
export const MODULE_PREREQUISITES={
 '00':[],'01':[],'02':['01'],'03':['02'],'04':['02'],'05':['04'],'06':['03','04'],'07':['05','06'],'08':['04'],'09':['08'],'10':['08'],'11':[],'12':['04'],'13':['11'],'14':[],'15':['11','14'],'16':['11'],'17':['16'],'18':['17'],'19':['15','18'],'20':['18'],'21':['06','09','10','18'],'22':['04'],'23':['09'],'24':['11'],'25':['08'],'26':['08'],'27':['14'],'28':['12'],'29':['28'],'30':['29'],'31':['30'],'32':['29'],'33':['12','14','01'],'34':['18','33'],'35':['33'],'36':['01','09'],'37':['01'],'38':['37'],'39':['37'],'40':['01','37'],'41':['18'],'42':['12','22'],'43':['01','09'],'44':['09'],'45':[],'46':[],'47':['12'],'48':['06','07'],'49':['05','06'],'50':['18'],'51':['14','39'],'52':['14'],'53':['18','14'],'54':['40','41'],'55':['38','39'],'56':['40'],'57':['43'],'58':['22'],'59':['24','25'],'60':['09','36'],'61':['33','34','35'],'62':['44'],'63':['41'],'64':['36'],'65':['27'],'66':['04','11']
};
export function buildLearningPaths(items,stages,tree={},patternPlan={}){
 const byId=new Map(items.map(item=>[item.id,item])),children=tree.children||{},prerequisites={},original=items.filter(item=>!item.rootTopicId);
 const flatten=ids=>ids.flatMap(id=>[id,...flatten(children[id]||[])]);
 const leaves=id=>children[id]?.length?children[id].flatMap(leaves):[id];
 const last=id=>leaves(id).at(-1);
 const add=(id,parents)=>{prerequisites[id]=[...new Set([...(prerequisites[id]||[]),...parents.map(last)])].filter(parent=>parent!==id&&byId.has(parent));};
 const sections=new Map(),modules=new Map();
 for(const item of original){if(item.collections.includes('fullstack')){const group=modules.get(item.moduleId)||[];group.push(item);modules.set(item.moduleId,group);}else if(item.type==='lesson'&&!item.kind&&item.sourceOrder?.length&&!/company/i.test(item.section||'')){const source=item.sourceOrder[0],key=source.source+':'+source.sectionId;const group=sections.get(key)||[];group.push(item);sections.set(key,group);}prerequisites[item.id]=[];}
 for(const group of sections.values()){group.sort((a,b)=>a.sourceOrder[0].position-b.sourceOrder[0].position);group.forEach((item,index)=>{if(index)add(item.id,[group[index-1].id]);});}
 for(const group of modules.values())group.sort((a,b)=>a.order-b.order);
 for(const [moduleId,group] of modules){group.forEach((item,index)=>{if(index)add(item.id,[group[index-1].id]);else add(item.id,(MODULE_PREREQUISITES[moduleId]||[]).map(id=>modules.get(id)?.at(-1)?.id).filter(Boolean));});}
 for(const [id,parents]of Object.entries(patternPlan.prerequisites||{}))if(byId.has(id)){prerequisites[id]=[];add(id,parents);}
 const codingBasics={'Array':'concept:array-data-structure','String':'concept:string-data-structure','Hash Table':'concept:hash-map','Linked List':'concept:linkedlist-data-structure','Stack':'concept:stack-pattern','Queue':'concept:queue-pattern','Tree':'concept:tree-data-structure','Graph':'concept:graph-data-structure','Recursion':'concept:recursion','Binary Search':'concept:bs-binary-search','Dynamic Programming':'concept:oned-dp-1d','Sorting':'concept:sorting-data-structure','Heap (Priority Queue)':'concept:heap-priority-queue'};
 for(const item of original)if(item.type==='problem')add(item.id,item.topics.map(topic=>codingBasics[topic]).filter(Boolean).slice(0,2));
 // Reference concepts keep explicit conceptual prerequisites. Each subject starts independently.
 for(const item of original)if(item.kind==='exercise')add(item.id,item.prerequisites||[]);
 function connect(id,inherited){const ids=children[id]||[];ids.forEach((child,index)=>{prerequisites[child]=[];add(child,index?[ids[index-1]]:inherited);connect(child,prerequisites[child]);});}
 for(const item of original)connect(item.id,prerequisites[item.id]||[]);
 const incoming=new Map(items.map(item=>[item.id,(prerequisites[item.id]||[]).length])),followers=new Map(items.map(item=>[item.id,[]]));
 for(const [id,parents]of Object.entries(prerequisites))for(const parent of parents)followers.get(parent)?.push(id);
 // Keep each source topic beside its finer topics while respecting dependency edges.
 const preferred=[...new Set(stages.flatMap(stage=>stage.itemIds).concat(original.map(item=>item.id)))];
 const rank=new Map(flatten(preferred).map((id,index)=>[id,index]));
 const ready=items.filter(item=>incoming.get(item.id)===0).map(item=>item.id).sort((a,b)=>rank.get(a)-rank.get(b)),ordered=[];
 while(ready.length){const id=ready.shift();ordered.push(id);for(const next of followers.get(id)||[]){incoming.set(next,incoming.get(next)-1);if(incoming.get(next)===0){let low=0,high=ready.length;while(low<high){const middle=(low+high)>>>1;if(rank.get(ready[middle])<rank.get(next))low=middle+1;else high=middle;}ready.splice(low,0,next);}}}
 if(ordered.length!==items.length)throw new Error('Learning prerequisites contain a cycle.');
 const position=Object.fromEntries(ordered.map((id,index)=>[id,index]));
 return {children,prerequisites,position,flatten,leaves,roots:tree.roots||{},sourceLabel:'Recommended prerequisites; source order within each syllabus.'};
}
export function studyLinks(item,{interview=false}={}){
 const query=[item.title,item.type==='problem'?'LeetCode '+(item.number||''):item.section||'',item.module||''].filter(Boolean).join(' ');
 let leetcode='';try{const url=new URL(item.url);if(item.type==='problem'&&url.protocol==='https:'&&url.hostname.replace(/^www\./,'')==='leetcode.com'&&/^\/problems\/[^/]+\/?$/.test(url.pathname))leetcode=url.href;}catch{}
 const prompt=interview?(item.type==='problem'?buildAIPrompt('interview',item):'Prepare me for an interview on '+query+'. Give concrete questions, concise worked answers, and practical examples. Include code and edge cases when this topic involves programming. Start with prerequisites and progress from basic to advanced.'):buildAIPrompt(item.type==='problem'?'coding':'topic',item);
 return {solution:item.solutionPath||(item.type==='problem'||item.kind==='exercise'?'/'+libraryPath(item):''),ai:'https://www.google.com/aimode?q='+encodeURIComponent(prompt),youtube:'https://www.youtube.com/results?search_query='+encodeURIComponent(query+(interview?' interview questions':' tutorial')),leetcode};
}
