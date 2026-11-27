import {lstat,readFile,realpath,readdir,unlink,rmdir,rm} from 'node:fs/promises';
import {dirname,resolve,sep} from 'node:path';
import {fileURLToPath} from 'node:url';
import {buildSEOData} from './build-seo.mjs';
const root=resolve(dirname(fileURLToPath(import.meta.url)),'..');
const stats={files:0,bytes:0};
const owned=relative=>{
 const target=resolve(root,relative);
 if(target===root||!target.startsWith(root+sep))throw new Error('Cleanup target outside workspace: '+relative);
 return target;
};
async function info(relative){
 const target=owned(relative);
 try{
  const stat=await lstat(target);
  if(stat.isSymbolicLink()||await realpath(target)!==target)throw new Error('Refusing redirected cleanup target: '+relative);
  return {target,stat};
 }catch(error){if(error.code==='ENOENT')return null;throw error;}
}
async function file(relative){
 const result=await info(relative);if(!result)return;
 if(!result.stat.isFile())throw new Error('Expected generated file: '+relative);
 await unlink(result.target);stats.files++;stats.bytes+=result.stat.size;
}
async function countTree(relative){
 const result=await info(relative);if(!result)return {files:0,bytes:0};
 if(result.stat.isFile())return {files:1,bytes:result.stat.size};
 const count={files:0,bytes:0};
 for(const name of await readdir(result.target)){const child=await countTree(relative+'/'+name);count.files+=child.files;count.bytes+=child.bytes;}
 return count;
}
async function emptyDirectories(relative){
 const result=await info(relative);if(!result?.stat.isDirectory())return;
 for(const name of await readdir(result.target)){
  const child=relative+'/'+name,result=await info(child);
  if(result?.stat.isDirectory()){await emptyDirectories(child);try{await rmdir(result.target);}catch(error){if(!['ENOTEMPTY','EEXIST','EBUSY'].includes(error.code))throw error;}}
 }
}
// Compute the exact owned HTML paths before removing anything. Unknown files stay.
const {pages}=await buildSEOData();
const release=await info('dist');
if(release){
 const marker=JSON.parse(await readFile(resolve(release.target,'release.json'),'utf8'));
 if(marker.builder!=='getpath-static-release-v1')throw new Error('dist is not owned by the static builder.');
 const count=await countTree('dist');
 await rm(release.target,{recursive:true,maxRetries:8,retryDelay:300});stats.files+=count.files;stats.bytes+=count.bytes;
}
for(const page of pages.values())await file(page.path+'index.html');
for(const path of [
 'getpath-static.zip','sitemap.xml','llms.txt','robots.txt',
 'learn/books.json','learn/library-index.json','learn/offline-assets.json',
 'dsa/data/search-documents.json','dsa/data/search-manifest.json','dsa/data/ecosystem/library.json',
 'docs/seo-pages.json','docs/library-coverage.json','docs/essentials-coverage.json',
 'docs/textbook-coverage.json','docs/textbook-quality-audit.json','docs/release-package.json'
])await file(path);
await emptyDirectories('learn');
// Unknown temporary files are never removed. Only empty directories are pruned.
await emptyDirectories('.tmp');
const temporary=await info('.tmp');if(temporary&&!(await readdir(temporary.target)).length)await rmdir(temporary.target);
console.log(JSON.stringify({...stats,megabytes:Math.round(stats.bytes/1024/1024),preserved:'All source content, feature code, tests, original data and library seed assets.'},null,2));
