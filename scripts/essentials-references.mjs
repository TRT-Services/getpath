// Further reading, not a claim that a documentation page independently reviewed these notes.
const web={title:'MDN web development curriculum',url:'https://developer.mozilla.org/en-US/docs/Learn_web_development'};
const java={title:'Java language and API tutorials',url:'https://dev.java/learn/'};
const sql={title:'PostgreSQL transaction isolation',url:'https://www.postgresql.org/docs/current/transaction-iso.html'};
const modules=new Map([
 ['01',[web]],['02',[web]],['03',[web]],['04',[web]],
 ['05',[{title:'TypeScript Handbook',url:'https://www.typescriptlang.org/docs/handbook/intro.html'}]],
 ['06',[{title:'React documentation',url:'https://react.dev/learn'}]],
 ['11',[java]],['14',[sql]],
 ['20',[{title:'Spring Security authentication architecture',url:'https://docs.spring.io/spring-security/reference/servlet/authentication/index.html'}]],
 ['38',[{title:'Kubernetes Pod lifecycle',url:'https://kubernetes.io/docs/concepts/workloads/pods/pod-lifecycle/'}]],
 ['44',[{title:'Spring AI reference',url:'https://docs.spring.io/spring-ai/reference/'}]],
 ['52',[sql]]
]);
export function essentialsReferences(group){
 if(group.subjectId==='python')return [{title:'Python tutorial',url:'https://docs.python.org/3/tutorial/'}];
 if(group.subjectId==='java')return [java];
 return modules.get(group.moduleId)||[];
}
