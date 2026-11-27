import {libraryHero,readerMarkup} from './library-premium.mjs';
import { referenceBody } from './library-reference.mjs';
import { authoredSolutions } from '../dsa/app/solutions.js';
import { librarySolutions } from '../dsa/app/library-solutions.js';
import { practiceByParent, practiceById } from '../dsa/app/practical-exercises.js';
import { libraryPath, librarySlug } from '../dsa/app/library-paths.js';
import { phaseLessons, pythonLabs, topicLessons } from './library-lessons.mjs';
import {buildEssentials} from './build-essentials.mjs';

const escape = value => String(value ?? '').replace(/[&<>"']/g, c => ({ '&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;', "'":'&#39;' }[c]));
const p = text => '<p>' + escape(text) + '</p>';
const list = values => '<ol>' + values.map(value => '<li>' + escape(value) + '</li>').join('') + '</ol>';
const section = (id, title, body) => body ? '<section class="public-content-section" id="' + id + '"><h2>' + escape(title) + '</h2>' + body + '</section>' : '';
const link = (href, title) => '<a href="' + escape(href) + '">' + escape(title) + '</a>';
const code = (language, value) => '<div class="library-code-label">' + escape(language) + '</div><pre class="public-code" data-language="' + escape(language) + '"><code>' + escape(value) + '</code></pre>';
const app = route => '/dsa/#' + new URLSearchParams(route);
const filler = text => !text || /is a study focus within|^Practice .* with |^Explain .* in the context|[·]/.test(text);
const words = html => html.replace(/<[^>]*>/g, ' ').split(/\s+/).filter(Boolean).length;
function lessonBody(lesson) {
  return section('understand', 'Understand the idea', p(lesson.introduction) + p(lesson.explanation)) +
    section('example', 'Worked example', code(lesson.language, lesson.code)) +
    section('result', 'Expected result', '<pre class="public-code"><code>' + escape(lesson.output) + '</code></pre>') +
    section('practice', 'Try a variation', p(lesson.exercise)) +
    section('mistakes', 'Common mistake', p(lesson.mistake)) +
    (lesson.source ? section('references', 'Reference', link(lesson.source, 'Official documentation')) : '');
}
function exercisesBody(exercises) {
  return exercises.map((exercise, index) => '<section class="public-content-section" id="example-' + (index + 1) + '"><h2>' + escape(exercise.question) + '</h2>' + list(exercise.steps) + '<p class="library-answer"><strong>Answer:</strong> ' + escape(exercise.answer) + '</p></section>').join('');
}
function solutionBody(item, solution, codeHTML) {
  return section('problem', 'Problem in brief', p(solution.definition) + p('The input rules and official judge are provided by the original problem. This explanation and implementation are Getpath learning material.') + link(item.url, 'Read the original LeetCode problem')) +
    section('approach', 'Why this approach works', p(solution.intuition)) +
    section('steps', 'Step by step', list(solution.algorithm || [])) +
    section('example', 'Worked example', (solution.examples || []).map(example => '<dl class="library-example"><dt>Input</dt><dd><code>' + escape(example.input) + '</code></dd><dt>Output</dt><dd><code>' + escape(example.output) + '</code></dd></dl>' + (example.trace ? p(example.trace) : '')).join('')) +
    section('implementation', 'JavaScript implementation', codeHTML(solution.code)) +
    section('complexity', 'Time and space', p(solution.complexity)) +
    section('edge-cases', 'Boundary checks and common mistakes', list(solution.mistakes || ['Trace the smallest valid input and a case near each boundary in the original constraints.', 'For linked lists or trees, the function accepts node objects; array notation in examples is a serialization.', 'Check whether the function mutates its input before reusing that input.'])) +
    p('Examples are checked locally. This is not a claim that a solution was submitted to or accepted by the LeetCode judge.');
}

/** Adds substantive material and an exhaustive content inventory without invented answers. */
export function extendLibrary({ textbooks={chapters:[],volumes:[]}, essentialsNotes, references, pages, items, plan, content, details, fullModules, guideByModule, subjects, stages, phases, python, html }) {
  const byId = new Map(items.map(item => [item.id, item]));
  const subjectByItem = new Map();
  for (const subject of subjects) {
    const ids = new Set(subject.ids);
    for (const item of items) if (ids.has(item.rootTopicId || item.id) && !subjectByItem.has(item.id)) subjectByItem.set(item.id, subject);
  }
  const moduleById = new Map(fullModules.map(module => [module.id, module]));
  const records = new Map();
  const solutions = { ...authoredSolutions, ...librarySolutions };
  const referencesById = new Map((references?.records || []).map(record=>[record.id,record]));
  const add = page => {
    if (pages.has(page.path)) throw new Error('Duplicate library page: ' + page.path);
    pages.set(page.path, { ...page, readingMinutes: Math.max(1, Math.ceil(words(page.body) / 190)) });
  };
  const itemRoute = item => item.collections?.includes('fullstack')
    ? { view: 'fullstack', group: 'fullstack-module-' + item.moduleId, focus: item.id }
    : { view: 'journey', stage: item.type === 'problem' ? 'practice' : (subjectByItem.get(item.id)?.stage || 'starting'), group: subjectByItem.get(item.id)?.group || '', focus: item.id };
  const parentFor = item => {
    const module = item.collections?.includes('fullstack') && moduleById.get(item.moduleId);
    const subject = subjectByItem.get(item.id);
    return module ? { path: module.path, title: module.title } : subject ? { path: subject.path, title: subject.title } : { path: 'learn/', title: 'Syllabus library' };
  };
  const register = (item, status, path, description, external = false) => records.set(item.id, {
    id: item.id, title: item.title, kind: item.type === 'problem' ? 'problem' : item.kind || 'topic',
    status, path, external, description: String(description || '').slice(0, 250),
    subject: item.moduleTitle || item.module || item.section || '',
    keywords: [item.number || '', ...(item.topics || []), ...(item.patterns || [])].join(' '),
    order: plan.position[item.id] ?? 0
  });

  // One inventory entry for every canonical item, including topics without a finished article.
  for (const item of items) {
    const parent = parentFor(item);
    register(item, item.type === 'problem' ? 'problem-reference' : 'outline',
      item.type === 'problem' ? item.url : '/' + parent.path,
      item.type === 'problem' ? 'Original problem. A complete Getpath solution has not been published yet.' : 'Syllabus entry. A dedicated worked article has not been published yet.', item.type === 'problem');
    if (item.type === 'concept') register(item, 'article', '/' + libraryPath(item), content[item.id]?.definition);
  }

  for (const [index, phase] of phases.entries()) {
    const lesson = phaseLessons[index], modules = fullModules.filter(module => phase.modules.includes(module.id));
    const path = 'learn/full-stack/phases/' + phase.id + '/';
    const previous = phases[index - 1], next = phases[index + 1];
    const body = section('purpose', 'What you will learn', p(lesson[0]) + p(lesson[1])) +
      section('build', 'Practical milestone', p(lesson[2])) +
      section('modules', 'Study these subjects in order', html.cards(modules.map(module => ({ ...module, description: guideByModule.get(module.id)?.overview || '' })))) +
      '<nav class="library-sequence" aria-label="Phase order">' +
      (previous ? link('/learn/full-stack/phases/' + previous.id + '/', 'Previous: ' + previous.title) : '<span>Start here</span>') +
      (next ? link('/learn/full-stack/phases/' + next.id + '/', 'Next: ' + next.title) : link('/learn/interview/', 'Continue with interview practice')) + '</nav>';
    add({ path, title: phase.title, description: lesson[0], body, resource: true, parent: { path: 'learn/full-stack/', title: 'Full Stack Engineering' }, route: { view: 'fullstack', stack: phase.id } });
    for (const module of modules) {
      const page = pages.get(module.path);
      page.body = p('Part of ' + phase.title + '.') + link('/' + path, 'Read the phase guide') + page.body;
      page.parent = { path, title: phase.title };
    }
  }
  pages.get('learn/full-stack/').body = section('phases', 'Phase-by-phase guides', html.cards(phases.map(phase => ({ path: 'learn/full-stack/phases/' + phase.id + '/', title: phase.title })))) + pages.get('learn/full-stack/').body;

  for (const module of python.modules) {
    const lab = pythonLabs[module.id];
    if (!lab) throw new Error('Missing Python chapter: ' + module.id);
    const scope = items.filter(item => item.moduleId === 'python-' + module.id);
    const path = 'learn/python/' + module.id + '/';
    add({ path, title: module.title + ' in Python', description: lab.introduction, body: lessonBody(lab) + section('topics', 'Topics in this chapter', html.topicList(scope)), resource: true, route: { view: 'journey', stage: 'starting', group: 'python', q: module.title }, parent: { path: 'learn/python/', title: 'Python' }, source: 'A shared chapter lab. It demonstrates the named chapter; individual topic walkthroughs are tracked separately in the content inventory.' });
    for (const item of scope) register(item, 'chapter', '/' + path + '#' + html.itemAnchor(item), 'Chapter explanation and worked Python lab. Topic: ' + item.title + '.');
  }
  pages.get('learn/python/').body = section('chapters', 'Read and run a chapter', html.cards(python.modules.map(module => ({ path: 'learn/python/' + module.id + '/', title: module.title, description: pythonLabs[module.id].introduction })))) + pages.get('learn/python/').body;

  for (const item of items) {
    if (item.type === 'concept') continue;
    const parent = parentFor(item), detail = details[item.id], source = content[item.id];
    const custom = topicLessons.find(lesson => lesson.titles.includes(item.title.toLowerCase()) && lesson.modules.includes(item.moduleId));
    const exercise = practiceById[item.id];
    const exercises = exercise ? [exercise] : practiceByParent[item.id];
    let body = '', description = '', status = '', indexable = true;
    if (item.type === 'problem' && referencesById.has(item.id)) {
      const reference=referencesById.get(item.id);body=referenceBody(item,reference);description=item.title+' — '+reference.language+' solution. '+reference.approach;status='solution';
    } else if (item.type === 'problem' && solutions[item.id]) {
      const solution = solutions[item.id];
      body = solutionBody(item, solution, html.codeHTML); description = solution.definition; status = 'solution';
    } else if (custom) {
      body = lessonBody(custom); description = custom.introduction; status = 'article';
    } else if (exercises?.length) {
      description = exercise ? exercise.question : 'Learn ' + item.title + ' through ' + exercises.length + ' worked example' + (exercises.length === 1 ? '' : 's') + ', with intermediate steps and answers.';
      body = section('approach', 'Learn through a worked example', p(description)) + exercisesBody(exercises);
      status = 'worked-example';
    } else if (detail && !filler(detail.definition) && detail.definition.length > 65 && item.kind !== 'interview' && item.kind !== 'project') {
      description = detail.definition; status = 'notes'; indexable = false;
      body = section('idea', 'The idea', p(detail.definition)) +
        section('context', 'Where it fits', p(detail.whyItMatters || '')) +
        section('module', 'Continue with the module example', p('This is a topic note. The linked module guide supplies a shared practical example; a dedicated worked example for this topic is not yet published.') + link('/' + parent.path, parent.title));
    } else if (source && !filler(source.definition) && source.definition.length > 250) {
      description = source.definition; status = 'article';
      body = section('idea', 'Explanation', html.valueHTML(source.definition)) + section('working', 'How it works', html.valueHTML(source.internalWorking)) + section('example', 'Worked example', html.valueHTML(source.dryRun)) + section('code', 'Implementation', html.codeHTML(source.code));
    }
    if (!body) continue;
    const path = libraryPath(item);
    if(item.type!=='problem'&&/<pre\b|library-answer/.test(body))body='<nav class="solution-learning-actions" aria-label="Learn this example"><a data-google-ai data-solution-context="/'+escape(path)+'" href="https://www.google.com/aimode?q='+encodeURIComponent('Explain the worked example for '+item.title+'. Use the supplied solution and show the reasoning and boundary cases.')+'">Google AI Mode ↗</a><a href="https://www.youtube.com/results?search_query='+encodeURIComponent(item.title+' worked example')+'" target="_blank" rel="noopener noreferrer">YouTube ↗</a></nav>'+body;
    add({ path, itemId: item.id, title: item.title + (item.type === 'problem' ? '' : ' · ' + (item.submodule ? item.submodule + ' · ' : '') + parent.title) + (status === 'solution' ? ' — solution and walkthrough' : status === 'notes' ? ' — learning notes' : ' — explanation and examples'),
      description: description.slice(0, 200), body, resource: true, indexable, parent, route: itemRoute(item),
      source: status === 'solution' ? (referencesById.has(item.id) ? 'Attributed solution reference. Problem specification: LeetCode.' : 'Getpath original reference implementation. Problem specification: LeetCode.') : status === 'notes' ? 'Topic definition retained from the supplied curriculum guidance.' : 'Getpath learning material, connected to the original syllabus.' });
    register(item, status, '/' + path, description);
  }

  // Explicit section mappings only: an introductory mention does not cover a syllabus topic.
  const textbookById=new Map(textbooks.chapters.map(chapter=>[chapter.id,chapter]));
  const mappedTopics=new Map();
  for(const manuscript of textbooks.chapters){
    add({path:manuscript.path,title:manuscript.title,description:manuscript.description,body:manuscript.html,resource:true,textbook:true,parent:{path:'learn/textbooks/',title:'Foundation editions'},route:{view:manuscript.workspace==='fullstack'?'fullstack':'problem-solving'},source:'Original Getpath chapter · Powered by Tecresearch. AI-assisted editorial self-review and locally tested examples; independent subject review is pending.'});
    for(const mapping of manuscript.coverage||[]){
      if(!byId.has(mapping.id)||mappedTopics.has(mapping.id))throw new Error('Invalid or duplicate textbook topic mapping: '+mapping.id);
      mappedTopics.set(mapping.id,{chapter:manuscript.id,section:mapping.section});
      const record=records.get(mapping.id),originalPage=pages.get(record.path.replace(/^\//,''));
      if(['solution','worked-example','article'].includes(record.status)&&/<pre\b|library-answer/.test(originalPage?.body||''))record.solutionPath=record.path;
      record.previousStatus=record.status;record.status='textbook';record.path='/'+manuscript.path+'#'+mapping.section;record.textbookChapter=manuscript.id;
      record.description='Explained in '+manuscript.title+'. '+manuscript.description;
      const start=manuscript.html.indexOf('id="'+mapping.section+'"'),slice=manuscript.html.slice(start),boundary=slice.search(/<h[23][ >]|<section /);
      // Topic search indexes its passage; the chapter record separately indexes the complete book text.
      record.textbookSearchText=slice.slice(0,boundary>100?boundary:Math.max(1600,slice.indexOf('</section>'))).replace(/<[^>]*>/g,' ').replace(/\s+/g,' ').slice(0,3000);
    }
  }
  if(textbooks.chapters.length)add({path:'learn/textbooks/',title:'Foundation editions',description:'Substantial chapters with worked examples, implementations, answered questions and revision pages.',body:p('These editions develop selected foundations in depth. They sit alongside the full syllabus and reference library; the remaining syllabus has not yet been rewritten to this standard.')+html.cards(textbooks.chapters)+section('publication','About these editions',p('Examples are checked from the code printed in each chapter. The editorial review is AI-assisted; independent subject review remains pending. The full syllabus is preserved, and short notes or outlines are not counted as finished textbook chapters.')),route:{view:'home'},parent:{path:'learn/',title:'Library'}});

  const siblingsByParent=new Map(),nextByItem=new Map();
  for(const item of items){const key=parentFor(item).path;if(!siblingsByParent.has(key))siblingsByParent.set(key,[]);siblingsByParent.get(key).push(item);}
  for(const siblings of siblingsByParent.values()){siblings.sort((a,b)=>(plan.position[a.id]||0)-(plan.position[b.id]||0));for(let i=0;i<siblings.length-1;i++)nextByItem.set(siblings[i].id,siblings[i+1]);}
  // Link every article to its prerequisite and immediate subtopics using the canonical plan.
  for (const item of items) {
    const page = pages.get(libraryPath(item));
    if (!page) continue;
    const prerequisites = (plan.prerequisites[item.id] || []).map(id => records.get(id)).filter(Boolean);
    const children = (plan.children[item.id] || []).map(id => records.get(id)).filter(Boolean);
    const navigation = (entries, heading, id) => section(id, heading, '<ul class="library-related">' + entries.map(record => '<li>' + link(record.path, record.title) + ' <span class="public-note">' + escape(record.status === 'outline' ? 'Syllabus entry' : record.status === 'notes' ? 'Learning notes' : '') + '</span></li>').join('') + '</ul>');
    if (prerequisites.length) page.body = navigation(prerequisites, 'Learn first', 'prerequisites') + page.body;
    if (children.length) page.body += navigation(children, 'Explore the subtopics', 'subtopics');
    if (page.itemId) {
      const next = nextByItem.get(item.id);
      if (next) page.body += section('next', 'Continue in syllabus order', link(records.get(next.id).path, next.title));
    }
  }
  // Existing source lists retain their IDs and order, and now link to actual articles.
  const scopes = new Map(items.map(item => [html.itemAnchor(item), item]));
  for (const page of pages.values()) {
    page.body = page.body.replace(/<li id="([^"]+)"><strong>([\s\S]*?)<\/strong>/g, (match, anchor, title) => {
      const item = scopes.get(anchor), record = item && records.get(item.id);
      if (!record || (!record.textbookChapter&&!pages.has(libraryPath(item))) || record.path === '/' + page.path) return match;
      return '<li id="' + anchor + '"><strong>' + link(record.path, item.title) + '</strong>';
    });
    page.readingMinutes = Math.max(1, Math.ceil(words(page.body) / 190));
  }

  const articles = [...pages.values()].filter(page => page.resource && page.indexable !== false);
  const solutionPages = items.filter(item => records.get(item.id)?.status === 'solution').map(item => ({ path: libraryPath(item), title: item.title, description: referencesById.has(item.id) ? referencesById.get(item.id).approach : solutions[item.id].definition }));
  add({ path: 'learn/solutions/', title: 'Coding solutions with worked examples', description: solutionPages.length + ' coding solutions, with Java as the default for algorithm problems and the required languages for database and shell problems.', body: p('These are the currently published solutions. The complete problem bank remains available in library search, where problems without a published solution are labeled as original references.') + html.cards(solutionPages), parent: { path: 'learn/practice/', title: 'Problem bank' }, route: { view: 'journey', stage: 'practice' } });
  add({ path: 'learn/search/', title: 'Search the Getpath learning library', description: 'Find phase guides, subjects, topics, subtopics, worked examples and available coding solutions.', indexable: false, body: '<div id="library-search-app"><form class="library-search-form" role="search" action="/learn/search/"><label for="library-query">Search the library</label><div><input id="library-query" name="q" type="search" placeholder="Try: closures, Python lists, Two Sum" maxlength="200"><button type="submit">Search</button></div><label for="library-kind">Show</label><select id="library-kind" name="kind"><option value="">Everything</option><option value="readable">Articles &amp; worked examples</option><option value="solution">Coding solutions</option><option value="essentials">Syllabus essentials</option><option value="notes">Learning notes</option><option value="outline">Syllabus entries</option></select></form><p id="library-search-status" role="status">Loading the library index…</p><div id="library-search-results"></div><button id="library-more" type="button" hidden>Show more results</button><noscript><p>Enable JavaScript for live search, or use the subject and chapter links below. The articles themselves remain readable without JavaScript.</p></noscript></div>' + section('browse', 'Browse articles', html.cards(articles.slice(0,12))), route: { view: 'search' } });
  pages.get('learn/practice/').body = section('solutions', 'Learn from a worked solution', link('/learn/solutions/', 'Browse all published coding solutions')) + pages.get('learn/practice/').body;
  pages.get('learn/').body = section('read', 'Read, understand and practise here', p('Browse phase guides, chapter labs, worked numericals and coding solutions. Each article links back to the same syllabus and checklist.') + '<div class="library-entry-links">' + link('/learn/search/', 'Search every topic') + link('/learn/solutions/', 'Coding solutions') + '</div>') + pages.get('learn/').body;
  add({path:'learn/articles/',title:'All articles and learning notes',description:'Browse every published Getpath explanation, worked example, phase guide and learning note.',body:section('articles','Guides and worked articles',html.cards([...pages.values()].filter(page=>page.resource&&page.indexable!==false)))+section('notes','Short topic notes',p('These notes define the topic and link to its module. Dedicated worked examples are still being developed.')+html.cards([...pages.values()].filter(page=>page.resource&&page.indexable===false))),route:{view:'home'}});
  const books=[];
  const workspaceNames={fullstack:'Full Stack Engineering',problems:'Problem Solving',interview:'Interview Workspace'};
  const chapter=page=>({title:page.title,path:'/'+page.path});
  for(const module of fullModules){
    const related=items.filter(item=>item.collections?.includes('fullstack')&&item.moduleId===module.id&&pages.has(libraryPath(item))).sort((a,b)=>plan.position[a.id]-plan.position[b.id]);
    books.push({id:'fullstack-'+module.id,workspace:'fullstack',title:module.title,section:module.phase,description:guideByModule.get(module.id)?.overview||'',chapters:[chapter(pages.get(module.path)),...related.map(item=>chapter(pages.get(libraryPath(item))))]});
  }
  for(const subject of subjects){
    const members=new Set(subject.ids);
    const related=items.filter(item=>members.has(item.rootTopicId||item.id)&&pages.has(libraryPath(item))&&item.kind!=='exercise').sort((a,b)=>plan.position[a.id]-plan.position[b.id]);
    const chapters=subject.id==='python'?python.modules.map(module=>chapter(pages.get('learn/python/'+module.id+'/'))):related.map(item=>chapter(pages.get(libraryPath(item))));
    books.push({id:'subject-'+subject.id,workspace:'problems',title:subject.title,section:'Follow the subjects in order',description:subject.description,chapters:[chapter(pages.get(subject.path)),...chapters]});
  }
  for(const module of fullModules){
    const guide=guideByModule.get(module.id),path='learn/interview/fullstack-'+module.id+'/';
    const questions=guide?.interviewQuestions||[];
    add({path,title:module.title+' — interview workbook',description:'Practise '+module.title+' with the supplied interview answers and a concrete module exercise.',resource:true,parent:{path:'learn/interview/',title:'Interview Workspace'},route:{view:'interview',group:'fullstack-module-'+module.id},body:
      section('questions','Interview questions and answers',questions.map((entry,index)=>'<section><h3>'+escape((index+1)+'. '+entry.question)+'</h3>'+p(entry.answer)+'</section>').join(''))+
      section('exercise','Practical exercise',html.valueHTML(guide?.scenario)+html.valueHTML(guide?.solutionSteps)+html.codeHTML(guide?.example))+
      section('review','Review the subject',link('/'+module.path,module.title))});
    const sourceBook=books.find(book=>book.id==='fullstack-'+module.id);
    books.push({id:'interview-fullstack-'+module.id,workspace:'interview',title:module.title+' interviews',section:'Engineering interviews · '+module.phase,description:'Questions, answers and practical follow-ups.',chapters:[chapter(pages.get(path)),...sourceBook.chapters]});
  }
  for(const subject of subjects){
    const sourceBook=books.find(book=>book.id==='subject-'+subject.id),path='learn/interview/'+subject.id+'/';
    const ids=new Set(subject.ids);
    const examples=items.filter(item=>ids.has(item.rootTopicId||item.id)&&['article','worked-example','solution'].includes(records.get(item.id)?.status)).slice(0,12);
    add({path,title:subject.title+' — interview practice book',description:'Practise '+subject.title+' using the connected worked examples and subject sequence.',resource:true,parent:{path:'learn/interview/',title:'Interview Workspace'},route:{view:'interview'},body:
      p('Work through a chapter, explain the approach aloud, then test a boundary case before turning to its implementation. The worked references follow the same subject order as your learning path.')+
      section('practice','Worked practice references',html.cards(examples.map(item=>({path:libraryPath(item),title:item.title,description:records.get(item.id).description}))))+
      section('syllabus','Subject syllabus',link('/'+subject.path,subject.title))});
    books.push({id:'interview-'+subject.id,workspace:'interview',title:subject.title+' interviews',section:'Problem-solving interviews',description:subject.description,chapters:[chapter(pages.get(path)),...sourceBook.chapters]});
  }
  pages.get('learn/interview/').body=section('books','Interview workbooks',html.cards(books.filter(book=>book.workspace==='interview').map(book=>({path:book.chapters[0].path.slice(1),title:book.title,description:book.description}))))+pages.get('learn/interview/').body;
  // New edition IDs leave all existing chapter indices and stored annotations intact.
  const essentialsCoverage=buildEssentials({notes:essentialsNotes,items,plan,phases,subjects,fullModules,guideByModule,details,pages,records,books,add,html});
  pages.get('learn/articles/').body=section('essentials','Concise syllabus editions',link('/learn/essentials/','Read every syllabus topic in learning order'))+pages.get('learn/articles/').body;
  books.unshift(...textbooks.volumes.map(volume=>({...volume,section:'Foundation editions',edition:1,chapters:volume.chapters.map(id=>chapter(pages.get(textbookById.get(id).path)))})));
  for(const book of books)book.chapters=[...new Map(book.chapters.map(entry=>[entry.path,entry])).values()];
  const shelves=new Map();for(const book of books){const key=book.workspace+'|'+book.section;if(!shelves.has(key))shelves.set(key,[]);shelves.get(key).push(book);}
  const cover=(book,index)=>'<article class="library-book" data-book="'+book.id+'"><a class="book-cover" href="/learn/read/?book='+book.id+'"><span class="book-number">Volume '+String(index+1).padStart(2,'0')+'</span><h3>'+escape(book.title)+'</h3><span class="book-publisher">Getpath · Tecresearch</span></a><div class="book-details"><p data-book-progress>'+book.chapters.length+' reading pages</p><a data-book-open href="/learn/read/?book='+book.id+'">Pick up this book</a><br>'+link(book.chapters[0].path,'Read the guide directly')+'</div></article>';
  pages.get('learn/').title='Your learning library';
  pages.get('learn/').description='Pick a book, settle into a chapter, and continue from your bookmark. Follow your syllabus one book at a time.';
  const workspaceLinks='<nav class="library-workspaces" aria-label="Workspace book collections">'+Object.entries(workspaceNames).map(([id,title])=>'<a href="#library-'+id+'"><strong>'+escape(title)+'</strong><span>'+books.filter(book=>book.workspace===id).length+' books · In syllabus order</span></a>').join('')+'</nav>';
  pages.get('learn/').body=libraryHero()+workspaceLinks+'<div id="library-next-book" hidden></div><div class="library-entry-links">'+link('/learn/search/','Find a topic or solution')+link('/learn/essentials/','Concise syllabus books')+link('/learn/articles/','Browse all articles')+'</div><div class="library-shelf-intro"><h2>Choose your next book</h2><label for="library-shelf-filter">On your shelf <select id="library-shelf-filter"><option value="all">All books</option><option value="reading">Currently reading</option><option value="finished">Finished</option><option value="new">Not started</option></select></label></div><p id="library-shelf-status" role="status"></p><div id="library-bookshelf">'+Object.entries(workspaceNames).map(([workspace,title])=>'<section class="workspace-books" id="library-'+workspace+'"><h2>'+escape(title)+'</h2>'+[...shelves].filter(([key])=>key.startsWith(workspace+'|')).map(([key,entries])=>'<section class="book-shelf"><h2>'+escape(key.split('|')[1])+'</h2><div class="book-grid">'+entries.map(book=>cover(book,books.indexOf(book))).join('')+'</div></section>').join('')+'</section>').join('')+'</div>'+section('syllabuses','Explore the full learning paths',html.cards([{path:'learn/full-stack/',title:'Full Stack Engineering'},{path:'learn/problem-solving/',title:'Problem Solving'},{path:'learn/interview/',title:'Interview preparation'}]));
  add({path:'learn/read/',title:'Library reading mode',description:'A book, your notes, and a place to return to.',indexable:false,body:readerMarkup(),route:{view:'home'}});
  const inventory = [...records.values()].sort((a,b) => a.order - b.order);
  const totals = Object.fromEntries([...new Set(inventory.map(record => record.status))].map(status => [status, inventory.filter(record => record.status === status).length]));
  const pageRecords = [...pages.values()].filter(page => !page.itemId && !page.path.startsWith('learn/concepts/') && page.path !== 'learn/search/' && page.path !== 'learn/read/').map((page,index) => ({ id: 'page:' + page.path, title: page.title, path: '/' + page.path, status: page.textbook?'textbook':page.essentials?'essentials':'guide', kind: 'guide', description: page.description.slice(0,250), subject: page.parent?.title || 'Syllabus library', keywords: '', order: index }));
  const bookByPath=new Map();for(const book of books)book.chapters.forEach((entry,chapter)=>{if(!bookByPath.has(entry.path))bookByPath.set(entry.path,{book,chapter});});
  const searchRecords=[...pageRecords,...inventory].map(record=>{
    const page=pages.get(record.path.split('#')[0].replace(/^\//,''));
    const {book,chapter=-1}=bookByPath.get(record.path.split('#')[0])||{};
    const destination=book?'/learn/read/?'+new URLSearchParams({book:book.id,chapter:String(chapter+1),...(record.path.includes('#')?{section:record.path.split('#')[1]}:{})}):record.path;
    return {id:'library:'+record.id,title:record.title,kind:'library-article',description:record.description,datasetId:'learning-library',sourceLabel:'Getpath Library',libraryStatus:record.status,solutionPath:record.solutionPath||(!record.external&&['solution','worked-example','article'].includes(record.status)&&/<pre\b|library-answer/.test(page?.body||'')?record.path:''),libraryPath:record.external?'':destination,itemId:byId.has(record.id)?record.id:undefined,action:byId.has(record.id)?{type:'item',itemId:record.id}:{type:'library',url:destination},searchText:[record.title,record.subject,record.keywords,record.textbookSearchText||record.essentialsSearchText||(record.status!=='outline'&&record.status!=='problem-reference'?page?.body.replace(/<[^>]*>/g,' ').replace(/\s+/g,' ').slice(0,page?.textbook||page?.essentials?100000:2400):'')||''].join(' ')};
  });
  for(const book of books)searchRecords.push({id:'book:'+book.id,kind:'book',title:book.title,description:book.description,subject:book.section,workspace:book.workspace,chapterCount:book.chapters.length,datasetId:'learning-library',sourceLabel:'Getpath Library',libraryPath:'/learn/read/?book='+book.id+'&open=cover',action:{type:'library',url:'/learn/read/?book='+book.id+'&open=cover'},tags:[book.workspace,book.section],searchText:book.chapters.map(chapter=>chapter.title).join(' ')});
  const searchById=new Map(searchRecords.map(record=>[record.id,record]));
  for(const record of [...pageRecords,...inventory]){const result=searchById.get('library:'+record.id);if(result){record.readerPath=result.libraryPath;record.searchText=result.searchText;} }
  for(const page of pages.values()){const destination=bookByPath.get('/'+page.path);if(destination)page.readerPath='/learn/read/?'+new URLSearchParams({book:destination.book.id,chapter:String(destination.chapter+1)});}
  const ledger=inventory.map(record=>({id:record.id,title:record.title,subject:record.subject,kind:record.id.startsWith('lesson:company-wise:')?'company-directory':record.kind==='problem'?'problem-reference':'syllabus-topic',libraryStatus:record.status,textbookChapter:mappedTopics.get(record.id)?.chapter||null,section:mappedTopics.get(record.id)?.section||null}));
  const textbookCoverage={publishedChapters:textbooks.chapters.length,proseWords:textbooks.chapters.reduce((sum,chapter)=>sum+chapter.words,0),mappedSyllabusTopics:mappedTopics.size,companyDirectoryEntries:ledger.filter(row=>row.kind==='company-directory').length,syllabusTopicsAwaitingTextbookChapter:ledger.filter(row=>row.kind==='syllabus-topic'&&!row.textbookChapter).length,notice:'Mappings identify substantive sections in shared chapters, not a standalone full textbook for each topic. Existing references and company directories are preserved separately.',records:ledger};
  // Keep article text in one runtime index. Global search hydrates it lazily
  // through library-search-text.js; book titles remain in the metadata index.
  const searchMetadata = searchRecords.map(record => {
    if (record.kind !== 'library-article') return record;
    const { searchText, ...metadata } = record;
    return metadata;
  });
  const publicRecord = record => {
    // These fields only help assemble chapters; their text and final links are
    // already present in searchText, path and readerPath below.
    const { essentialsSearchText, textbookSearchText, essentialsPath,
      originalPath, previousStatus, essentialsEdition, ...publicFields } = record;
    return publicFields;
  };
  const indexRecords = [...pageRecords, ...inventory].map(publicRecord);
  const coverageRecords = inventory.map(record => {
    const { searchText, ...metadata } = publicRecord(record);
    return metadata;
  });
  return { textbookCoverage, essentialsCoverage, search: {id:'learning-library',title:'Getpath library articles and books',kind:'library-article',records:searchMetadata}, books: {version:1,books}, index: { version: 1, records: indexRecords }, coverage: { totalItems: items.length, coveredItems: records.size, totals, publishedSolutions: solutionPages.length, totalProblems: items.filter(item => item.type === 'problem').length, records: coverageRecords } };
}
