import {readFile} from 'node:fs/promises';
import {auditManuscript} from './check-textbook-quality.mjs';
import {renderTextbookMarkdown} from './textbook-markdown.mjs';
const directory=new URL('../content/textbooks/',import.meta.url);
export async function loadTextbooks(){
 const catalog=JSON.parse(await readFile(new URL('catalog.json',directory),'utf8'));
 const verification=JSON.parse(await readFile(new URL('verification.json',directory),'utf8'));
 const browserVerification=JSON.parse(await readFile(new URL('browser-verification.json',directory),'utf8'));
 const chapters=[],ids=new Set();
 for(const entry of catalog.chapters){
  if(!/^[a-z0-9-]+$/.test(entry.id)||entry.file!==entry.id+'.md'||ids.has(entry.id))throw new Error('Invalid or duplicate textbook identifier: '+entry.id);
  ids.add(entry.id);if(entry.status!=='published')continue;
  const text=await readFile(new URL(entry.file,directory),'utf8'),audit=auditManuscript(text,entry);
  if(!audit.publicationEligible)throw new Error('Textbook publication rejected: '+entry.id+' '+audit.errors.join(' '));
  if(!verification.chapters.some(chapter=>chapter.id===entry.id&&chapter.manuscriptSHA256===audit.manuscriptSHA256))throw new Error('Stale executable verification: '+entry.id);
  if(entry.id==='accessible-html-and-layout'&&browserVerification.manuscript.manuscriptSHA256!==audit.manuscriptSHA256)throw new Error('Stale HTML browser verification.');
  const rendered=renderTextbookMarkdown(text),headings=new Set(rendered.headings.map(heading=>heading.id));
  for(const mapping of entry.coverage||[])if(!headings.has(mapping.section))throw new Error('Missing textbook section: '+entry.id+'#'+mapping.section);
  chapters.push({...entry,...rendered,words:audit.words,path:'learn/textbooks/'+entry.id+'/'});
 }
 const published=new Set(chapters.map(chapter=>chapter.id));
 const volumes=(catalog.volumes||[]).map(volume=>({...volume,chapters:volume.chapters.filter(id=>published.has(id))})).filter(volume=>volume.chapters.length);
 return {chapters,volumes,assessmentNotice:catalog.assessmentNotice};
}
