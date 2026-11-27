import {readFile,writeFile,mkdir,readdir} from 'node:fs/promises';
import {resolve} from 'node:path';import {spawnSync} from 'node:child_process';import {createHash} from 'node:crypto';import assert from 'node:assert/strict';import {DatabaseSync} from 'node:sqlite';
const root=resolve(import.meta.dirname,'..'),output=resolve(root,'docs/textbook-verification');await mkdir(output,{recursive:true});
const manuscripts=new Map();for(const file of await readdir(resolve(root,'content/textbooks'))){if(file.endsWith('.md'))manuscripts.set(file.slice(0,-3),await readFile(resolve(root,'content/textbooks',file),'utf8'));}
const java=[];for(const [id,text] of manuscripts)for(const match of text.matchAll(/```java\n([\s\S]*?)\n```/g)){const name=match[1].match(/public final class (\w+)/)?.[1];if(name){const path=resolve(output,name+'.java');await writeFile(path,match[1]);java.push(path);}}
const run=(command,args)=>{const result=spawnSync(command,args,{encoding:'utf8',windowsHide:true,cwd:root});if(result.error)throw result.error;if(result.status!==0)throw new Error(result.stderr||result.stdout);return result.stdout;};
run('javac',['-d',output,...java,'tests/java/BinarySearchChapterTest.java','tests/java/FoundationChaptersTest.java']);
const binary=run('java',['-cp',output,'BinarySearchChapterTest']),foundations=run('java',['-cp',output,'FoundationChaptersTest']);
const js=manuscripts.get('javascript-closures-and-async').match(/```javascript\n(export function createSearchController[\s\S]*?)\n```/)[1];
const jsPath=resolve(output,'SearchController.mjs');await writeFile(jsPath,js);const {createSearchController}=await import('file:///'+jsPath.replaceAll('\\','/'));
let assertions=0;const check=condition=>{assertions++;assert.ok(condition);};
const tasks=[],states=[];const controller=createSearchController({fetcher:(url,options)=>new Promise(resolve=>tasks.push({url,options,resolve})),publish:value=>states.push(value)});
const a=controller.search('alpha'),b=controller.search('beta');tasks[1].resolve({ok:true,json:async()=>({items:['B']})});await b;tasks[0].resolve({ok:true,json:async()=>({items:['A']})});await a;
check(states.map(state=>state.status+':'+state.query).join(',')==='loading:alpha,loading:beta,ready:beta');check(tasks[0].options.signal.aborted);
const c=controller.search('old');await controller.search('');tasks[2].resolve({ok:true,json:async()=>({items:['old']})});await c;check(states.at(-1).status==='idle');
const d=controller.search('disposed');controller.dispose();tasks[3].resolve({ok:true,json:async()=>({items:['late']})});await d;check(!states.some(state=>state.items.includes('late')));await assert.rejects(controller.search('new'));
for(const response of [{ok:false,status:500},{ok:true,json:async()=>{throw new SyntaxError('JSON');}},{ok:true,json:async()=>({items:[1]})}]){const observed=[];await createSearchController({fetcher:async()=>response,publish:value=>observed.push(value)}).search('x');check(observed.at(-1).status==='error');}
const db=new DatabaseSync(':memory:');db.exec('PRAGMA foreign_keys = ON');
const sqlBlocks=[...manuscripts.get('relational-queries-and-invariants').matchAll(/```sql\n([\s\S]*?)\n```/g)].map(match=>match[1]);
const reportStart=sqlBlocks[0].indexOf('SELECT l.id');db.exec(sqlBlocks[0].slice(0,reportStart));const query=sqlBlocks[0].slice(reportStart),rows=db.prepare(query).all().map(row=>({...row}));
assert.deepEqual(rows,[{id:1,name:'Asha',active_courses:2,active_credits:7},{id:2,name:'Ben',active_courses:0,active_credits:0},{id:3,name:'Chen',active_courses:1,active_credits:3}]);assertions++;
assert.throws(()=>db.exec("INSERT INTO enrollment VALUES(99,10,'active',NULL)"));assertions++;
assert.throws(()=>db.exec("INSERT INTO enrollment VALUES(1,10,'active',NULL)"));assertions++;
assert.throws(()=>db.exec("INSERT INTO course VALUES(90,'Invalid',0)"));assertions++;
check(db.prepare('SELECT AVG(score) AS average FROM enrollment WHERE learner_id=1').get().average===80);
const updateStart=sqlBlocks[1].indexOf('UPDATE stock');db.exec(sqlBlocks[1].slice(0,updateStart));const reserve=db.prepare(sqlBlocks[1].slice(updateStart));
assert.throws(()=>db.exec('INSERT INTO stock VALUES(NULL,10)'));assertions++;
check(reserve.run({requested:7,sku:'BOOK-1'}).changes===1);check(reserve.run({requested:7,sku:'BOOK-1'}).changes===0);check(db.prepare('SELECT available FROM stock').get().available===3);
db.exec('BEGIN');reserve.run({requested:1,sku:'BOOK-1'});db.exec('ROLLBACK');check(db.prepare('SELECT available FROM stock').get().available===3);db.close();
const html=manuscripts.get('accessible-html-and-layout').match(/```html\n([\s\S]*?)\n```/)[1];await writeFile(resolve(output,'accessible-form.html'),html);
const report={checkedAt:new Date().toISOString(),javaAssertions:Number(binary.match(/PASS (\d+)/)[1])+Number(foundations.match(/PASS (\d+)/)[1]),javascriptAndSQLAssertions:assertions,chapters:[...manuscripts].map(([id,text])=>({id,manuscriptSHA256:createHash('sha256').update(text).digest('hex')})),scope:'Extracted Java examples, independent conversion oracles, mutation boundaries, local HTTP validation, reversed asynchronous completions and SQLite query/constraint fixtures. HTML browser checks are recorded separately; no claim about production DB concurrency.'};
await writeFile(resolve(root,'docs/textbook-manuscript-verification.json'),JSON.stringify(report,null,2)+'\n');
await writeFile(resolve(root,'content/textbooks/verification.json'),JSON.stringify(report,null,2)+'\n');console.log(JSON.stringify(report,null,2));
