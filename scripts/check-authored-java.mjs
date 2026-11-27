import{readFile,writeFile,mkdir}from'node:fs/promises';
import{resolve}from'node:path';
import{spawnSync}from'node:child_process';
const root=resolve(import.meta.dirname,'..'),output=resolve(root,'docs/java-check');
await mkdir(output,{recursive:true});
const lessons=JSON.parse(await readFile(resolve(root,'content/java/lessons.json'))),files=[];
for(const number of Object.keys(lessons)){
 const source=await readFile(resolve(root,'content/java/'+number+'.java'),'utf8');
 const path=resolve(output,'P'+number+'.java');await writeFile(path,source.replace(/\bclass Solution\b/,'class P'+number));files.push(path);
}
const testPath=resolve(output,'GetpathSolutionsTest.java');await writeFile(testPath,await readFile(resolve(root,'tests/java/GetpathSolutionsTest.java')));files.push(testPath);
const args=resolve(output,'sources.txt');await writeFile(args,files.map(path=>'"'+path.replaceAll('\\','/')+'"').join('\n'));
for(const[command,parameters]of[['javac',['-encoding','UTF-8','-d',output,'@'+args]],['java',['-Xmx768m','-cp',output,'GetpathSolutionsTest']]]){
 const result=spawnSync(command,parameters,{encoding:'utf8',windowsHide:true,timeout:120000});
 if(result.error)throw result.error;process.stdout.write(result.stdout||'');process.stderr.write(result.stderr||'');if(result.status!==0)process.exit(result.status||1);
}
await writeFile(resolve(root,'docs/authored-java-verification.json'),JSON.stringify({status:'passed',problems:Object.keys(lessons).map(number=>'leetcode:'+number),checks:'Examples, independent small-input oracles, randomized boundaries, maximum input sizes, and concurrency. No LeetCode judge submission.'},null,2)+'\n');
