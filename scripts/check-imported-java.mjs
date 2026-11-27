import{readdir,readFile,writeFile,mkdir}from'node:fs/promises';
import{resolve,join,delimiter}from'node:path';
import{spawnSync}from'node:child_process';
const root=resolve(import.meta.dirname,'..'),cache=resolve(root,'docs/source-cache'),source=resolve(cache,'javadev/src'),output=resolve(root,'docs/java-reference-check');
await mkdir(output,{recursive:true});const files=[];
async function walk(directory){for(const entry of await readdir(directory,{withFileTypes:true})){const path=join(directory,entry.name);if(entry.isDirectory())await walk(path);else if(entry.name.endsWith('.java'))files.push(path);}}
await walk(source);
const junit=resolve(cache,'junit-platform-console-standalone-1.11.4.jar'),hamcrest=resolve(cache,'hamcrest-3.0.jar'),list=resolve(output,'sources.txt');
await writeFile(list,files.map(path=>'"'+path.replaceAll('\\','/')+'"').join('\n'));
for(const[command,args]of[['javac',['-encoding','UTF-8','-cp',junit+delimiter+hamcrest,'-d',output,'@'+list]],['java',['-jar',junit,'execute','--class-path',output+delimiter+hamcrest,'--scan-classpath','--disable-ansi-colors','--details=summary','--fail-if-no-tests','--reports-dir',resolve(output,'results')]]]){
 const result=spawnSync(command,args,{encoding:'utf8',windowsHide:true,timeout:120000,maxBuffer:1000000});
 process.stdout.write(result.stdout||'');process.stderr.write(result.stderr||'');if(result.error)throw result.error;if(result.status!==0)process.exit(result.status||1);
}
const imports=JSON.parse(await readFile(resolve(root,'docs/javadev-imports.json')));
await writeFile(resolve(root,'docs/imported-java-verification.json'),JSON.stringify({status:'passed',sourceCommit:imports.commit,problems:imports.added.map(entry=>entry.id),checks:'Upstream JUnit tests executed locally with Java 21. No LeetCode judge submission.'},null,2)+'\n');
