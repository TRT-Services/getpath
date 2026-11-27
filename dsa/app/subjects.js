/** Direct subject entry points; all learning still uses the same catalog and table. */
export const SUBJECTS=[
 {id:'fullstack',title:'Full Stack Engineering',view:'fullstack',stage:'fullstack',stack:'phase-0'},
 {id:'interview',title:'Interview Workspace',view:'interview',stage:'interview'},
 {id:'aptitude',title:'Aptitude',stage:'starting',group:'aptitude'},
 {id:'cpp',title:'C++',stage:'starting',group:'cpp'},
 {id:'java',title:'Java',stage:'starting',group:'java'},
 {id:'python',title:'Python',stage:'starting',group:'python'},
 {id:'foundations',title:'DSA & core concepts',stage:'foundations'},
 {id:'patterns',title:'Problem-solving patterns',stage:'patterns'},
 {id:'practice',title:'Problem bank',stage:'practice'},
 {id:'companies',title:'Company preparation',stage:'companies'}
];
export function subjectRoute(subject){return {view:subject.view||'journey',...(subject.stage?{stage:subject.stage}:{}),...(subject.group?{group:subject.group}:{}),...(subject.stack?{stack:subject.stack}:{})};}
export function subjectHref(subject){return '#'+new URLSearchParams(subjectRoute(subject));}
export function subjectIds(subject,stages){const stage=stages.find(stage=>stage.id===subject.stage);return (subject.group?stage?.groups.find(group=>group.id===subject.group)?.itemIds:stage?.itemIds)||[];}
export function currentSubject(route){return SUBJECTS.find(subject=>subject.group===route.group&&subject.stage===route.stage)||SUBJECTS.find(subject=>subject.stage===route.stage)||SUBJECTS[0];}

export const PROBLEM_SUBJECTS=SUBJECTS.filter(subject=>!['fullstack','interview'].includes(subject.id));
export const WORKSPACES=[
 {id:'fullstack',title:'Full Stack Engineering',view:'fullstack',stage:'fullstack',stack:'phase-0'},
 {id:'problem-solving',title:'Problem Solving',view:'problem-solving'},
 {id:'interview',title:'Interview Workspace',view:'interview',stage:'interview'}
];
