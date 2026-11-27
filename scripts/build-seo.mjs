import {readFile,writeFile,mkdir,readdir,realpath,unlink} from 'node:fs/promises';
import {resolve,dirname} from 'node:path';
import {fileURLToPath} from 'node:url';
import {buildPythonItems} from '../dsa/app/python.js';
import {buildPracticeItems} from '../dsa/app/practical-exercises.js';
import {buildJourney} from '../dsa/app/journey.js';
import {PROBLEM_SUBJECTS,subjectIds,subjectRoute} from '../dsa/app/subjects.js';
import {TECH_STACKS,buildFullStackOrder} from '../dsa/app/stack-workspace.js';
import {buildLearningPaths,studyLinks} from '../dsa/app/learning-path.js';
import {buildDependencyPlan} from '../dsa/app/dependencies.js';
import {buildInterviewBank} from '../dsa/app/interview-questions.js';
import {progressOverview} from '../dsa/app/progress-overview.js';
import {renderLanding} from '../dsa/app/landing-page.js';

import {extendLibrary} from './build-library.mjs';
import {loadTextbooks} from './load-textbooks.mjs';
import {loadEssentialsNotes} from './essentials-catalog.mjs';
import {icon} from '../dsa/app/icons.js';
import {syllabusCategories,syllabusCategory} from '../dsa/app/syllabus-categories.js';
const root=resolve(dirname(fileURLToPath(import.meta.url)),'..');
const readJSON=async path=>JSON.parse(await readFile(resolve(root,path),'utf8'));
const escape=value=>String(value??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const slug=value=>String(value).toLowerCase().replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,'');
const json=value=>JSON.stringify(value).replaceAll('<','\\u003c');
const safeURL=value=>{try{const url=new URL(value);return ['https:','http:'].includes(url.protocol)?url.href:'';}catch{return '';}};
const app=route=>'/dsa/#'+new URLSearchParams(route);
const itemAnchor=item=>slug(item.id);
const conceptPath=item=>'learn/concepts/'+slug(item.id.replace(/^concept:/,''))+'/';
const modulePath=(id,title)=>'learn/full-stack/'+id+'-'+slug(title)+'/';
const section=(title,body)=>body?'<section class="public-content-section"><h2>'+escape(title)+'</h2>'+body+'</section>':'';
function valueHTML(value){
 if(value===null||value===undefined||value==='')return '';
 if(Array.isArray(value))return '<ol>'+value.filter(entry=>entry!==''&&entry!=null).map(entry=>'<li>'+valueHTML(entry)+'</li>').join('')+'</ol>';
 if(typeof value==='object')return Object.entries(value).map(([key,entry])=>'<div><h3>'+escape(key.replace(/([a-z])([A-Z])/g,'$1 $2'))+'</h3>'+valueHTML(entry)+'</div>').join('');
 return '<p>'+escape(value)+'</p>';
}
function codeHTML(code,label='Example'){
 if(!code)return '';
 if(typeof code==='string')return '<h3>'+escape(label)+'</h3><pre class="public-code" data-language="'+escape(label==='Example'?'':label)+'"><code>'+escape(code)+'</code></pre>';
 if(code.code)return codeHTML(code.code,code.language||label);
 if(typeof code==='object')return Object.entries(code).map(([language,value])=>codeHTML(value,language)).join('');
 return '';
}
function topicList(scope){
 return '<ol class="public-topics">'+scope.map(item=>{const links=studyLinks(item);return '<li id="'+itemAnchor(item)+'"><strong>'+escape(item.title)+'</strong><span class="public-topic-meta">'+escape(item.moduleTitle||item.module||item.section||'')+'</span><span class="public-topic-meta"><a href="'+escape(links.ai)+'" data-google-ai data-solution-context="'+escape(links.solution||'')+'" target="_blank" rel="noopener noreferrer">Google AI Mode</a><a href="'+escape(links.youtube)+'" target="_blank" rel="noopener noreferrer">YouTube</a>'+(links.leetcode?'<a href="'+escape(links.leetcode)+'" target="_blank" rel="noopener noreferrer">Original LeetCode problem</a>':'')+'</span></li>';}).join('')+'</ol>';
}
const cards=entries=>'<div class="public-card-grid">'+entries.map(entry=>'<article class="public-card"><h3><a href="/'+entry.path+'">'+escape(entry.title)+'</a></h3><p>'+escape(entry.description||'')+'</p></article>').join('')+'</div>';
const subjectDescriptions={
 aptitude:'Learn quantitative aptitude, reasoning and English in the supplied syllabus order. Start with number systems and arithmetic, then work through the reasoning and communication topics.',
 cpp:'Learn C++ syntax, control flow, functions, object-oriented programming, pointers, memory and the standard template library before applying them to coding problems.',
 java:'Learn Java syntax, types, control flow, object-oriented programming, collections and streams in the original learning sequence.',
 python:'Learn Python through 236 topics in 19 modules: setup, values, operators, loops, collections, functions, files, OOP, problem-solving tools, testing and concurrency.',
 foundations:'Build a foundation in data structures, algorithms, complexity and core concepts. Read the original concept guides and use the shared checklist to track your preparation.',
 patterns:'Follow the supplied pattern roadmap from beginner techniques to intermediate and advanced patterns. The sequence connects foundations, explanations and coding practice.',
 practice:'Practice the original coding problem archive. Each problem keeps its original LeetCode URL and a single completion record across topics and company collections.',
 companies:'Explore all companies in the preparation directory, their career destinations and their original coding-question collections. Track solved problems and applications in the workspace.'
};

export async function buildSEOData(){
 const [textbooks,essentialsNotes]=await Promise.all([loadTextbooks(),loadEssentialsNotes()]);
 const [config,legacy,fullstack,tree,python,content,guides,directory,details,references]=await Promise.all(['seo.config.json','dsa/data/catalog.json','dsa/data/fullstack.json','dsa/data/topic-tree.json','dsa/data/python-syllabus.json','dsa/data/content.json','dsa/data/fullstack-guides.json','dsa/data/ecosystem/career-links.json','dsa/data/fullstack-content.json','content/leetcode-references.json'].map(readJSON));
 const origin=new URL(config.siteUrl);if(origin.protocol!=='https:'||origin.pathname!=='/'||origin.search||origin.hash||origin.username||origin.password)throw new Error('seo.config.json needs an HTTPS site root URL without credentials, a path, query or fragment.');
 const roots=[...legacy.items,...fullstack.items,...buildPracticeItems(legacy.items),...buildPythonItems(python)],items=[...roots,...tree.items],stages=buildJourney(roots),plan=buildLearningPaths(items,stages,tree,buildDependencyPlan(roots,stages));
 const fullOrder=buildFullStackOrder(items,plan.flatten),pages=new Map(),concepts=legacy.items.filter(item=>item.type==='concept'),guideByModule=new Map(guides.modules.map(guide=>[guide.moduleId,guide]));
 const add=page=>{if(pages.has(page.path))throw new Error('Duplicate SEO path: '+page.path);pages.set(page.path,page);};
 const subjects=PROBLEM_SUBJECTS.map(subject=>({...subject,path:'learn/'+subject.id+'/',description:subjectDescriptions[subject.id],ids:subjectIds(subject,stages)}));
 const fullModules=TECH_STACKS.flatMap(phase=>phase.modules.map(id=>{const item=fullstack.items.find(item=>item.moduleId===id);return {id,title:item.moduleTitle,path:modulePath(id,item.moduleTitle),phase:phase.title};}));
 add({path:'learn/',title:'Learning syllabuses and engineering guides',description:'Explore Getpath’s full stack roadmap, problem-solving syllabuses, Python, C++, Java, aptitude, DSA concepts and interview preparation.',body:cards([{path:'learn/full-stack/',title:'Full Stack Engineering',description:'67 modules in the supplied 15-phase sequence.'},{path:'learn/problem-solving/',title:'Problem Solving',description:'Aptitude, C++, Java, Python, DSA, patterns and original problem collections.'},{path:'learn/interview/',title:'Interview preparation',description:'Practical questions and existing module answers, connected to the same syllabuses.'}])+section('Choose a subject',cards(subjects)),route:{view:'home'}});
 add({path:'learn/problem-solving/',title:'Problem-solving learning path',description:'Learn aptitude, C++, Java, Python, DSA, patterns and company preparation in a connected, step-by-step learning path.',body:'<p>Start with aptitude and choose a programming language. Then build DSA foundations, recognize problem-solving patterns and apply them to the original problem bank. The language tracks can be studied independently.</p>'+cards(subjects),route:{view:'problem-solving'}});
 add({path:'learn/full-stack/',title:'Full stack engineering syllabus and roadmap',description:'Follow 67 full stack modules in 15 learning phases, from design and web fundamentals through frontend, backend, Java, cloud and advanced engineering.',body:'<p>The roadmap follows the supplied Learning Progression sequence. Each module page contains its topic checklist and the available module-level examples, practice and interview answers.</p>'+TECH_STACKS.map(phase=>section(phase.title,cards(fullModules.filter(module=>phase.modules.includes(module.id)).map(module=>({...module,description:guideByModule.get(module.id)?.overview||''}))))).join(''),route:{view:'fullstack',stack:'phase-0'}});
 for(const subject of subjects){
  const ids=new Set(subjectIds(subject,stages)),scope=items.filter(item=>ids.has(item.rootTopicId||item.id)).sort((a,b)=>plan.position[a.id]-plan.position[b.id]);
  let body='';
  if(subject.id==='companies'){
   body='<p>'+directory.records.length+' companies are listed. Destinations are labeled as official career pages only where a source was checked; other entries link to a career search.</p><ol class="public-topics">'+directory.records.map(record=>'<li><strong>'+escape(record.company)+'</strong><span class="public-topic-meta"><a href="'+escape(app({view:'journey',stage:'companies',company:record.company}))+'">Company questions and progress</a><a href="'+escape(safeURL(record.careerPage||record.careerSearch||record.url))+'" target="_blank" rel="noopener noreferrer">'+(record.careerPage?'Official careers':'Career search')+'</a></span></li>').join('')+'</ol>';
  }else if(subject.id==='practice'){
   const problems=scope.filter(item=>item.type==='problem');body='<p>The archive contains '+problems.length.toLocaleString('en')+' unique coding problems. This page previews the first 100 in the source order; the workspace provides the complete searchable bank, filters and completion tracking.</p>'+topicList(problems.slice(0,100));
  }else{
   const grouped=new Map();for(const item of scope){const label=item.moduleTitle||item.module||item.section;const rows=grouped.get(label)||[];rows.push(item);grouped.set(label,rows);}
   body=[...grouped].map(([label,rows])=>section(label,topicList(rows))).join('');
   if(['foundations','patterns'].includes(subject.id)){const members=new Set(scope.map(item=>item.id));body=section('Detailed concept guides',cards(concepts.filter(item=>members.has(item.id)).map(item=>({path:conceptPath(item),title:item.title,description:content[item.id]?.definition?.slice(0,170)||item.section}))))+body;}
  }
  add({path:subject.path,title:subject.title+' syllabus and learning path',description:subject.description,body,route:subjectRoute(subject),parent:{path:'learn/problem-solving/',title:'Problem Solving'}});
 }
 for(const module of fullModules){
  const guide=guideByModule.get(module.id),scope=items.filter(item=>item.collections.includes('fullstack')&&item.moduleId===module.id&&!['project','interview'].includes(item.kind)).sort((a,b)=>fullOrder.get(a.id)-fullOrder.get(b.id));
  const qa=(guide?.interviewQuestions||[]).map(entry=>'<h3>'+escape(entry.question)+'</h3>'+valueHTML(entry.answer)).join('');
  const categories=module.id==='28'?syllabusCategories(fullstack.items,module.id):[],byId=new Map(items.map(item=>[item.id,item]));
  const body=(guide?section('Module overview',valueHTML(guide.overview))+section('Practical scenario',valueHTML(guide.scenario))+section('Implementation steps',valueHTML(guide.solutionSteps))+section('Module example',codeHTML(guide.example)+valueHTML(guide.example?.explanation))+section('Interview questions and answers',qa)+section('Common mistakes',valueHTML(guide.pitfalls))+section('Check your understanding',valueHTML(guide.checklist)):'')+section('Syllabus topics in order',categories.length?categories.filter(category=>scope.some(item=>syllabusCategory(item,byId)===category.id)).map(category=>section(category.title,topicList(scope.filter(item=>syllabusCategory(item,byId)===category.id)))).join(''):topicList(scope));
  add({path:module.path,title:module.title+' syllabus and practical guide',description:(guide?.overview||'Follow the '+module.title+' module in the Getpath full stack roadmap.').slice(0,160),body,route:{view:'fullstack',group:'fullstack-module-'+module.id},parent:{path:'learn/full-stack/',title:'Full Stack Engineering'},resource:true,source:'Module-level guidance based on the supplied full stack syllabus. Examples illustrate the module and are not individual solutions to every listed topic.'});
 }
 for(const item of concepts){
  const source=content[item.id],body=section('Definition',valueHTML(source.definition))+section('Intuition',valueHTML(source.intuition))+section('How it works',valueHTML(source.internalWorking))+section('Algorithm',valueHTML(source.algorithm))+section('Worked example',valueHTML(source.dryRun))+section('Code examples',codeHTML(source.code))+section('Complexity',valueHTML(source.complexity))+section('Common mistakes',valueHTML(source.mistakes));
  add({path:conceptPath(item),title:item.title+' — explanation and examples',description:source.definition.slice(0,160),body,route:{view:'journey',stage:'foundations',q:item.title},parent:{path:'learn/foundations/',title:'DSA & core concepts'},resource:true,source:'Definitions and examples retained from the original Getpath concept library.'});
 }
 add({path:'learn/interview/',title:'Engineering interview preparation by syllabus',description:'Prepare with module-level engineering interview questions and answers, plus topic-based practice for Python, C++, Java, aptitude, DSA and full stack engineering.',body:'<p>Prepare from the same topics you learn. The interactive workspace includes generated practice prompts for every syllabus topic, with separate completion checks. The answers below are the existing full stack module questions; they are practice material, not claims about an employer’s actual interviews.</p>'+section('Problem-solving subjects',cards(subjects))+section('Full stack interview questions',fullModules.map(module=>'<section><h3><a href="/'+module.path+'">'+escape(module.title)+'</a></h3>'+(guideByModule.get(module.id)?.interviewQuestions||[]).map(entry=>'<h4>'+escape(entry.question)+'</h4>'+valueHTML(entry.answer)).join('')+'</section>').join('')),route:{view:'interview'}});
 const library=extendLibrary({textbooks,essentialsNotes,references,pages,items,plan,content,details,fullModules,guideByModule,subjects,stages,phases:TECH_STACKS,python,html:{cards,topicList,codeHTML,valueHTML,itemAnchor}});
 const summary=progressOverview({items,getProgress:()=>({}),directory:directory.records,bank:buildInterviewBank(items)});
 return {config,pages,landing:renderLanding(summary,fullModules.length),items,library};
}

export function pageMetadata(page,config){
 const url=new URL(page.path,config.siteUrl).href,title=page.title+' | Getpath',home=new URL('dsa/',config.siteUrl).href;
 const breadcrumbs=[{name:'Getpath',path:'dsa/'},...(page.path==='learn/'?[]:[{name:'Syllabus library',path:'learn/'}]),...(page.parent?[{name:page.parent.title,path:page.parent.path}]:[]),{name:page.title,path:page.path}];
 const graph=[{'@type':'Organization','@id':config.siteUrl+'#organization',name:'Getpath',url:home,logo:new URL('dsa/assets/getpath-mark.svg',config.siteUrl).href},{'@type':'WebSite','@id':config.siteUrl+'#website',name:'Getpath',url:home,publisher:{'@id':config.siteUrl+'#organization'}},{'@type':page.resource?'LearningResource':'WebPage','@id':url+'#page',name:page.title,description:page.description,url,inLanguage:'en',isAccessibleForFree:true,isPartOf:{'@id':config.siteUrl+'#website'}},{'@type':'BreadcrumbList',itemListElement:breadcrumbs.map((entry,index)=>({'@type':'ListItem',position:index+1,name:entry.name,item:new URL(entry.path,config.siteUrl).href}))}];
 return '<title>'+escape(title)+'</title>\n<meta name="description" content="'+escape(page.description)+'">\n<meta name="robots" content="'+(page.indexable===false?'noindex,follow':'index,follow,max-snippet:-1,max-image-preview:large,max-video-preview:-1')+'">\n<link rel="canonical" href="'+escape(url)+'">\n<meta property="og:type" content="website">\n<meta property="og:site_name" content="Getpath">\n<meta property="og:title" content="'+escape(title)+'">\n<meta property="og:description" content="'+escape(page.description)+'">\n<meta property="og:url" content="'+escape(url)+'">\n<meta property="og:image" content="'+new URL('dsa/assets/getpath-social.png',config.siteUrl).href+'">\n<meta property="og:image:width" content="1200"><meta property="og:image:height" content="630"><meta property="og:image:alt" content="Getpath: Full Stack Engineering, Problem Solving and Interview Workspace">\n<meta name="twitter:card" content="summary_large_image">\n<meta name="twitter:title" content="'+escape(title)+'">\n<meta name="twitter:description" content="'+escape(page.description)+'">\n<meta name="twitter:image" content="'+new URL('dsa/assets/getpath-social.png',config.siteUrl).href+'">\n<script type="application/ld+json">'+json({'@context':'https://schema.org','@graph':graph})+'</script>';
}
export function renderPublicPage(page,config){
 let sectionIndex=0;
 const body=page.body.replace(/<h2>/g,()=>'<h2 id="section-'+(++sectionIndex)+'">');
 const headings=[...body.matchAll(/<(?:section[^>]* id="([^"]+)"[^>]*><h2|h2 id="([^"]+)")>([^<]+)<\/h2>/g)].map(match=>({id:match[1]||match[2],title:match[3]}));
 const contents=page.resource&&headings.length?'<nav class="library-contents" aria-label="In this article">'+headings.map(heading=>'<a href="#'+heading.id+'">'+heading.title+'</a>').join('')+'</nav>':'';
 const readerControls='<div class="library-reader-controls"><button type="button" data-theme-toggle data-theme-label aria-label="Switch color theme">Dark mode</button><button type="button" class="torch-toggle" data-torch-toggle hidden aria-label="Turn on reading torch" aria-pressed="false" aria-expanded="false" aria-controls="torch-controls" aria-keyshortcuts="Alt+Shift+L">'+icon('torch')+'<span>Torch</span></button></div>';
 const typeControls='<div class="library-type-controls" role="group" aria-label="Reading typography"><button type="button" data-reading-adjust="-1" aria-label="Decrease text size">A−</button><output data-reading-size aria-live="polite">18px</output><button type="button" data-reading-adjust="1" aria-label="Increase text size">A+</button><label class="sr-only" for="reading-font">Reading font</label><select id="reading-font" data-reading-font><option value="literary">Book serif</option><option value="clean">Clean sans</option></select></div>';
 const search='<form class="library-header-search" role="search" action="/learn/search/"><label class="sr-only" for="library-header-query">Search the learning library</label><input id="library-header-query" name="q" type="search" placeholder="Search topics and solutions" maxlength="200"><button type="submit">Search</button></form>';
 return '<!doctype html>\n<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><meta name="theme-color" content="#f7f8f7">'+pageMetadata(page,config)+'<link rel="icon" type="image/svg+xml" href="/dsa/assets/getpath-mark.svg"><link rel="stylesheet" href="/dsa/app/public-content.css"><link rel="stylesheet" href="/dsa/app/library.css"><link rel="stylesheet" href="/dsa/app/torch.css"><link rel="stylesheet" href="/dsa/app/library-reading.css"><link rel="stylesheet" href="/dsa/app/library-premium.css"><link rel="manifest" href="/learn/manifest.webmanifest"><script type="module" src="/dsa/app/public-learning.js"></script></head><body'+(page.path==='learn/read/'?' class="library-reading-page"':page.path==='learn/'?' class="library-shelf-page"':'')+'><a class="skip-link" href="#content">Skip to content</a><header class="public-header"><a class="public-brand" href="/dsa/"><img src="/dsa/assets/getpath-mark.svg" width="34" height="34" alt="">Getpath</a><nav aria-label="Site navigation"><a href="/learn/">Syllabus library</a><a href="/learn/articles/">Articles</a><a href="/learn/solutions/">Solutions</a><a href="/dsa/">Workspace</a><a href="/learn/search/">Search</a></nav>'+readerControls+search+'</header>'+typeControls+'<main class="public-main'+(page.resource?' library-article':'')+'" id="content"><nav class="public-crumbs" aria-label="Breadcrumb"><a href="/learn/">Syllabus library</a>'+(page.parent?' / <a href="/'+page.parent.path+'">'+escape(page.parent.title)+'</a>':'')+'</nav><h1>'+escape(page.title)+'</h1><p class="public-lead">'+escape(page.description)+'</p>'+(page.resource?'<p class="library-byline">Getpath · Powered by Tecresearch · '+(page.readingMinutes||1)+' min read</p>':'')+contents+(page.readerPath?'<a class="public-cta" href="'+escape(page.readerPath)+'">Read as a book →</a> ':'')+'<a class="public-cta" href="'+escape(app(page.route))+'">Track this in your workspace →</a><article>'+body+'</article>'+(page.source?'<p class="public-note">'+escape(page.source)+'</p>':'')+'</main><footer class="public-footer"><span>Powered by <strong>Tecresearch</strong></span><a href="/learn/">Browse all syllabuses</a><a href="/learn/articles/">Article directory</a><a href="/learn/search/">Search the library</a><a href="/dsa/privacy.html">Privacy</a><a href="/dsa/terms.html">Terms</a></footer></body></html>';
}
function injectMetadata(html,metadata){
 const block='<!-- seo:metadata:start -->\n'+metadata+'\n<!-- seo:metadata:end -->';
 if(html.includes('<!-- seo:metadata:start -->'))return html.replace(/<!-- seo:metadata:start -->[\s\S]*?<!-- seo:metadata:end -->/,block);
 return html.replace(/<title>[\s\S]*?<\/title>/g,'').replace(/<meta\b[^>]*(?:name="(?:description|robots|twitter:[^"]+)"|property="og:[^"]+")[^>]*>/g,'').replace(/<link\b[^>]*rel="canonical"[^>]*>/g,'').replace(/<script type="application\/ld\+json">[\s\S]*?<\/script>/g,'').replace('</head>',block+'\n</head>');
}
export async function writeSEO(){
 const {config,pages,landing,library}=await buildSEOData();
 // Remove only previously generated concise chapter files that left this edition.
 // Never recursively delete a content directory or follow a redirected directory.
 let previous={pages:[]};
 try{previous=JSON.parse(await readFile(resolve(root,'docs/seo-pages.json'),'utf8'));}catch(error){if(error.code!=='ENOENT')throw error;}
 for(const path of previous.pages||[]){
  if(!/^learn\/essentials\/[a-z0-9-]+\/$/.test(path)||pages.has(path))continue;
  const directory=resolve(root,path),file=resolve(directory,'index.html');
  try{if(await realpath(directory)!==directory)throw new Error('Refusing to remove a redirected generated chapter: '+path);await unlink(file);}catch(error){if(error.code!=='ENOENT')throw error;}
 }
 for(const page of pages.values()){const file=resolve(root,page.path,'index.html');await mkdir(dirname(file),{recursive:true});await writeFile(file,renderPublicPage(page,config));}
 const home={path:'dsa/',title:'Full Stack, DSA, Python & Interview Preparation',description:config.description};
 let html=await readFile(resolve(root,'dsa/index.html'),'utf8');html=injectMetadata(html,pageMetadata(home,config));
 const initial='<!-- seo:landing:start -->\n'+landing+'\n<!-- seo:landing:end -->';
 if(html.includes('<!-- seo:landing:start -->'))html=html.replace(/<!-- seo:landing:start -->[\s\S]*?<!-- seo:landing:end -->/,initial);
 else html=html.replace('<section class="mission-screen" id="home-screen"></section>','<section class="mission-screen" id="home-screen">'+initial+'</section>');
 html=html.replace('<div id="practice-screen">','<div id="practice-screen" hidden>');
 if(!html.includes('data-public-library'))html=html.replace('<div><a href="./privacy.html"','<div><a href="/learn/" data-public-library>Syllabus library</a><a href="./privacy.html"');
 if(!html.includes('data-static-fallback'))html=html.replace('</main>','<noscript data-static-fallback><p>Interactive tracking needs JavaScript. <a href="/learn/">Read the syllabuses and guides</a> without it.</p></noscript></main>');
 await writeFile(resolve(root,'dsa/index.html'),html);
 let redirect=await readFile(resolve(root,'index.html'),'utf8');redirect=redirect.replace(/<link rel="canonical" href="[^"]*">/,'<link rel="canonical" href="'+new URL('dsa/',config.siteUrl).href+'">');await writeFile(resolve(root,'index.html'),redirect);
 const paths=['dsa/',...[...pages.values()].filter(page=>page.indexable!==false).map(page=>page.path)];
 await writeFile(resolve(root,'sitemap.xml'),'<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n'+paths.map(path=>'  <url><loc>'+escape(new URL(path,config.siteUrl).href)+'</loc></url>').join('\n')+'\n</urlset>\n');
 const policy='Allow: /\nDisallow: /dsa/legacy/\nDisallow: /tests/\nDisallow: /scripts/\nDisallow: /docs/\n';
 await writeFile(resolve(root,'robots.txt'),'# Public learning content is available to search crawlers.\nUser-agent: *\n'+policy+'\nUser-agent: OAI-SearchBot\n'+policy+'\nSitemap: '+new URL('sitemap.xml',config.siteUrl).href+'\n');
 await writeFile(resolve(root,'llms.txt'),'# Getpath\n\n> '+config.description+'\n\nPublic syllabuses and source-based guides are readable without JavaScript or sign-in. Completion state belongs to the interactive workspace. This file is an optional content directory, not an indexing requirement.\n\n## Learning library\n'+[...pages.values()].filter(page=>page.indexable!==false).map(page=>'- ['+page.title+']('+new URL(page.path,config.siteUrl).href+')').join('\n')+'\n');
 await mkdir(resolve(root,'docs'),{recursive:true});await writeFile(resolve(root,'docs/seo-pages.json'),JSON.stringify({siteUrl:config.siteUrl,pages:paths},null,2)+'\n');
 await writeFile(resolve(root,'learn/library-index.json'),JSON.stringify(library.index));
 await writeFile(resolve(root,'learn/books.json'),JSON.stringify(library.books));
 const offlineAssets=['/learn/','/learn/read/','/learn/search/','/learn/books.json','/dsa/assets/getpath-mark.svg',...(await readdir(resolve(root,'dsa/app'))).filter(name=>/\.(js|css)$/.test(name)).map(name=>'/dsa/app/'+name)];
 await writeFile(resolve(root,'learn/offline-assets.json'),JSON.stringify(offlineAssets));
 await writeFile(resolve(root,'dsa/data/ecosystem/library.json'),JSON.stringify(library.search));
 await writeFile(resolve(root,'docs/library-coverage.json'),JSON.stringify(library.coverage,null,2)+'\n');
 await writeFile(resolve(root,'docs/textbook-coverage.json'),JSON.stringify(library.textbookCoverage,null,2)+'\n');
 await writeFile(resolve(root,'docs/essentials-coverage.json'),JSON.stringify(library.essentialsCoverage,null,2)+'\n');
 return {pages:pages.size,sitemapURLs:paths.length,siteUrl:config.siteUrl};
}
if(process.argv[1]&&resolve(process.argv[1])===fileURLToPath(import.meta.url))console.log(JSON.stringify(await writeSEO()));
