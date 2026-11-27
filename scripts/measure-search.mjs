import {readFile,writeFile} from 'node:fs/promises';
import {createSearchIndex,searchAll} from '../dsa/app/search.js';
const json=async path=>JSON.parse(await readFile(new URL('../'+path,import.meta.url),'utf8'));
const [catalog,fullstack,tree,supplemental]=await Promise.all(['dsa/data/catalog.json','dsa/data/fullstack.json','dsa/data/topic-tree.json','dsa/data/search-documents.json'].map(json));
const start=performance.now(),index=createSearchIndex([...catalog.items,...fullstack.items,...tree.items],supplemental.records),indexMilliseconds=performance.now()-start;
const results=[];for(const query of ['authentication','Java','binary search','JWT','zqxvUnmatchedQuery41931','Spring Security','Amazon careers']){searchAll(index,query,{limit:500});const times=[];let count;for(let i=0;i<7;i++){const begin=performance.now();count=searchAll(index,query,{limit:500}).length;times.push(performance.now()-begin);}times.sort((a,b)=>a-b);results.push({query,matches:count,medianMilliseconds:Number(times[3].toFixed(2))});}
const report={environment:'Local Node benchmark; not an internet, browser or low-end-device performance guarantee.',records:index.size,indexMilliseconds:Math.round(indexMilliseconds),queries:results};await writeFile(new URL('../docs/search-performance.json',import.meta.url),JSON.stringify(report,null,2)+'\n');console.log(JSON.stringify(report,null,2));
