import {readFile,writeFile} from 'node:fs/promises';
import {resolve,dirname} from 'node:path';
import {fileURLToPath} from 'node:url';
import {createHash} from 'node:crypto';
export const qualityThresholds={depth:90,clarity:90,accuracy:95,practicalUsage:90,interviewReadiness:90,learningValue:90};
const sections=['Concept overview','Core theory','Beginner explanation','Intermediate explanation','Advanced explanation','Visual learning','Java implementation','Worked numerical example','Real-life applications','Interview preparation','Practice and worked answers','Common mistakes','Industry practices','Revision sheet','Cheatsheet','FAQs','Learning outcomes','References'];
export function auditManuscript(text,entry){
 const hash=createHash('sha256').update(text).digest('hex'),words=text.replace(/```[\s\S]*?```/g,' ').split(/\s+/).filter(Boolean).length;
 const required=[...sections.map(section=>section==='Java implementation'?(entry.implementationHeading||section):section),'Basic interview questions','Intermediate interview questions','Advanced interview questions','Scenario-based questions','Lead engineer questions','Architect questions','MCQs','Short questions','Long question','Assignment and practical task','Challenge problem'];
 const missing=required.filter(title=>!text.includes('## '+title));
 const paragraphs=text.split(/\n\s*\n/).map(value=>value.trim()).filter(value=>value.length>160&&!value.startsWith('```'));
 const duplicates=paragraphs.filter((value,index)=>paragraphs.indexOf(value)!==index);
 const errors=[];if(words<2000)errors.push('Insufficient manuscript depth: fewer than 2,000 prose words. Word count alone does not establish quality.');if(missing.length)errors.push('Missing sections: '+missing.join(', '));if(duplicates.length)errors.push('Repeated substantive paragraphs.');
 const review=entry.review,reviewed=!!review&&review.manuscriptSHA256===hash&&typeof review.reviewer==='string'&&review.reviewer.trim()&&Number.isFinite(Date.parse(review.date));
 const ratings=Object.fromEntries(Object.keys(qualityThresholds).map(key=>[key,reviewed?review.scores?.[key]??null:null]));
 const meetsThresholds=reviewed&&Object.entries(qualityThresholds).every(([key,min])=>Number.isFinite(ratings[key])&&ratings[key]>=min&&ratings[key]<=100&&typeof review.rationale?.[key]==='string'&&review.rationale[key].trim().length>=80);
 if(entry.status==='published'&&(!meetsThresholds||errors.length))errors.push('Publication rejected: missing/stale review, insufficient evidence, or score below a required threshold.');
 return {id:entry.id,status:entry.status,words,manuscriptSHA256:hash,structuralChecksPassed:errors.length===0,editorialReview:reviewed?'recorded':'pending',scores:ratings,publicationEligible:!!meetsThresholds&&errors.length===0,errors};
}
export async function checkTextbookQuality(){
 const root=resolve(dirname(fileURLToPath(import.meta.url)),'..'),catalog=JSON.parse(await readFile(resolve(root,'content/textbooks/catalog.json'),'utf8')),chapters=[];
 for(const entry of catalog.chapters){if(!/^[a-z0-9-]+\.md$/.test(entry.file))throw new Error('Invalid manuscript filename');chapters.push(auditManuscript(await readFile(resolve(root,'content/textbooks',entry.file),'utf8'),entry));}
 const inventory=JSON.parse(await readFile(resolve(root,'docs/library-coverage.json'),'utf8'));
 const report={standard:'docs/library-content-standard.md',assessmentNotice:catalog.assessmentNotice,thresholds:qualityThresholds,chapters,existingLibrary:{canonicalEntries:inventory.totalItems,syllabusOutlines:inventory.totals.outline,implementationReferences:inventory.publishedSolutions,note:'Existing references are preserved; these counts are not textbook quality scores.'}};
 await writeFile(resolve(root,'docs/textbook-quality-audit.json'),JSON.stringify(report,null,2)+'\n');
 for(const chapter of chapters)if(chapter.errors.length)throw new Error(chapter.id+': '+chapter.errors.join(' '));return report;
}
if(process.argv[1]&&resolve(process.argv[1])===fileURLToPath(import.meta.url))console.log(JSON.stringify(await checkTextbookQuality(),null,2));
