import fs from 'node:fs';
const source=fs.readFileSync(new URL('../dsa/data/fullstack-source.txt',import.meta.url),'utf8');
const titles=new Map([...source.matchAll(/Module (\d{2}) — ([^\r\n]+)/g)].map(match=>[match[1],match[2].trim()]));
const modules=[];
function add(moduleId,overview,scenario,solutionSteps,language,code,explanation,questions,pitfalls,checklist,sourceLinks=[]){
 if(!titles.has(moduleId))throw new Error('Unknown source module '+moduleId);
 modules.push({moduleId,title:titles.get(moduleId),authored:true,overview,scenario,solutionSteps,example:{language,code,explanation},interviewQuestions:questions.map(([question,answer])=>({question,answer})),pitfalls,checklist,sourceLinks});
}
function save(){if(modules.length!==titles.size||new Set(modules.map(module=>module.moduleId)).size!==titles.size)throw new Error('Every source module requires exactly one authored guide');for(const module of modules){if(module.interviewQuestions.length<2||!module.example.code||module.solutionSteps.length<3)throw new Error('Incomplete guide '+module.moduleId);}fs.writeFileSync(new URL('../dsa/data/fullstack-guides.json',import.meta.url),JSON.stringify({id:'fullstack-guides',title:'Full stack engineering worked guides',kind:'fullstack-guide',authored:true,version:1,sourceLabel:'Getpath authored explanations based on the supplied full stack syllabus',sourceFile:'fullstack-source.txt',exampleNotice:'Teaching examples illustrate one module-level problem. They are not complete production systems or evidence of professional certification. Framework examples assume their named dependencies and application scaffolding.',modules},null,2)+'\n');console.log('Saved '+modules.length+' authored module guides');}

add('00',
'Design begins with an observed user task. Research identifies friction, information architecture groups the tasks, and a prototype tests whether the proposed flow reduces that friction. A component library makes proven decisions repeatable; it does not replace testing with users.',
'The SaaS dashboard project needs a clear way for a new learner to find unfinished work.',
['Interview learners about their last study session and record concrete obstacles.','Sketch a start, progress and next-step flow before choosing colors.','Build reusable Figma states for empty, loading, complete and error conditions; test the prototype with a keyboard.'],
'html',`<section aria-labelledby="next-title">
  <p>Continue your preparation</p>
  <h2 id="next-title">Understand sliding windows</h2>
  <progress value="3" max="5">3 of 5</progress>
  <button type="button">Continue lesson</button>
</section>`,
'The example gives one task a heading, visible progress and a clear action. Translate its spacing, focus and error states into Figma component variants before handoff.',
[['How do you validate a dashboard design?','Give users a realistic task, observe completion and hesitation, then revise the flow. Preference surveys alone do not establish usability.'],['What belongs in a design handoff?','Component states, layout rules, tokens, interaction behavior, accessible names and unresolved questions; screenshots alone cannot specify those behaviors.']],
['Polishing an untested navigation structure.','Using color as the only progress signal.'],['Record a research finding.','Prototype an empty and error state.','Explain one design revision.']);

add('01',
'A page request crosses several boundaries: name resolution finds an address, a transport connection carries bytes, TLS authenticates and encrypts the connection, and HTTP describes the requested resource. Browser caching and reverse proxies can answer requests before application code runs.',
'The portfolio project intermittently shows an old stylesheet after deployment.',
['Inspect the request URL, status, content type and cache headers in DevTools.','Separate DNS/connectivity failures from HTTP errors and rendering errors.','Version static assets and document a reproducible Git branch, review and deployment flow.'],
'http',`GET /assets/site.a31f.css HTTP/1.1
Host: portfolio.example
Accept: text/css

HTTP/1.1 200 OK
Content-Type: text/css; charset=utf-8
Cache-Control: public, max-age=31536000, immutable`,
'The long cache lifetime is appropriate for this content-hashed filename. The HTML entry point should discover new filenames rather than reuse stale deployment references indefinitely.',
[['Does HTTPS make an application secure?','It protects transport and authenticates the endpoint under its trust model. Authorization, input handling and safe application behavior remain separate responsibilities.'],['Why can a request return200 while the page fails?','The body may contain the wrong resource, invalid JavaScript or an unexpected schema. Inspect content and console errors as well as status.']],
['Caching mutable filenames indefinitely.','Treating CORS as authentication.'],['Trace one request end to end.','Explain an HTTP error.','Review a small pull request.']);

add('02',
'HTML supplies document structure and native interaction semantics. Choosing a real button, label and form gives the browser keyboard behavior and validation hooks. Metadata describes the page to other systems, while accessible structure helps people understand and operate the content.',
'The accessible website project needs a contact form that works with a keyboard and without custom JavaScript validation.',
['Choose headings and landmarks that reflect the content hierarchy.','Associate each input with a label and make submission feedback discoverable.','Test focus order, required-field feedback and the network response; add offline behavior only for deliberately cached resources.'],
'html',`<main>
  <h1>Contact the study group</h1>
  <form action="/contact" method="post">
    <label for="email">Your email</label>
    <input id="email" name="email" type="email" required autocomplete="email">
    <button type="submit">Send request</button>
  </form>
</main>`,
'Native semantics provide a useful baseline. The server must still validate submitted input; browser validation improves feedback but is not a trust boundary.',
[['When should ARIA replace native HTML?','Prefer native semantics. Add ARIA only when the native element cannot communicate the necessary state or relationship.'],['What makes a page available offline?','A service worker and an intentional caching strategy can provide selected resources offline; a manifest alone does not cache the application.']],
['Clickable divs without keyboard behavior.','Serving private API data from an indiscriminate offline cache.'],['Navigate without a mouse.','Inspect labels and headings.','Test a failed submission.']);

add('03',
'CSS layout should express relationships rather than copy fixed coordinates. Grid distributes two-dimensional regions, Flexbox aligns one-dimensional content, and the cascade resolves competing declarations. Tokens let a dashboard change theme without maintaining an unrelated second stylesheet.',
'The admin dashboard must fit narrow phones and support a saved dark appearance.',
['Define color and spacing tokens before component styles.','Let cards shrink inside a responsive grid and wrap long content.','Check zoom, contrast, focus and reduced-motion preferences in both themes.'],
'css',`:root { --surface: #fff; --ink: #17362a; }
[data-theme="dark"] { --surface: #17271f; --ink: #e3f0e8; }
.dashboard { display: grid; gap: 1rem;
  grid-template-columns: repeat(auto-fit, minmax(min(100%, 16rem), 1fr)); }
.card { min-width: 0; background: var(--surface); color: var(--ink); }
@media (prefers-reduced-motion: reduce) { .card { transition: none; } }`,
'The nested minimum prevents a 16rem card from forcing a narrower viewport to scroll. Theme changes replace tokens while preserving component structure.',
[['Why does a grid child sometimes overflow?','Its intrinsic minimum size can exceed the track. Inspect long content and consider min-width:0 or an appropriate wrapping rule.'],['How does specificity affect maintainability?','Highly specific selectors make overrides harder. A deliberate cascade and reusable classes reduce escalating selector complexity.']],
['Shrinking text to hide a layout defect.','Removing visible focus outlines.'],['Test320px and zoom.','Verify both themes.','Inspect one cascade conflict.']);

add('04',
'A JavaScript application is easier to reason about when state has one owner and the DOM is a projection of that state. Asynchronous operations add loading, failure and cancellation states. Event delegation connects repeated controls to stable resource identities.',
'The vanilla task-management SPA shows different completion states for the same task in two lists.',
['Store task records by stable ID and render both lists from that map.','Handle events at the list boundary and update the canonical record.','Persist guarded JSON, then render success or storage-failure feedback without discarding in-memory work.'],
'javascript',`const tasks = new Map([['t1', { title: 'Read closures', done: false }]]);
function setDone(id, done) {
  const task = tasks.get(id);
  if (!task) return;
  tasks.set(id, { ...task, done });
  renderAllLists(tasks); // application render function
}
document.addEventListener('change', event => {
  if (event.target.matches('[data-task-id]'))
    setDone(event.target.dataset.taskId, event.target.checked);
});`,
'Both views receive the same record. The supplied renderAllLists function represents the application-specific rendering boundary, rather than a second state store.',
[['What does a closure retain?','A function retains access to its lexical bindings. Long-lived listeners can therefore keep data reachable until they are removed.'],['Does await block the browser thread?','Await suspends the async function until its promise settles; synchronous work before and after it still runs on the thread.']],
['Using row positions as task IDs.','Ignoring rejected fetches or HTTP failure statuses.'],['Update one task in two views.','Handle corrupt storage.','Cancel an obsolete request.'],['https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Promise']);

add('05',
'TypeScript models the states and contracts a program expects, but incoming JSON still requires runtime checks. A discriminated union prevents code from reading data that does not exist in loading or error states. Generics preserve relationships without erasing useful type information.',
'The API-client library needs to represent loading, success and failure without optional fields everywhere.',
['Define the response boundary as unknown and validate required fields.','Represent each request state with a distinct tag.','Require consumers to narrow the state before accessing its payload.'],
'typescript',`type Load<T> =
  | { status: 'loading' }
  | { status: 'ready'; data: T }
  | { status: 'error'; message: string };
function label(state: Load<{ name: string }>): string {
  switch (state.status) {
    case 'loading': return 'Loading';
    case 'ready': return state.data.name;
    case 'error': return state.message;
  }
}`,
'The status tag narrows the union. This describes already-validated data; using a type assertion on arbitrary response JSON would not perform validation.',
[['How are unknown and any different?','Unknown requires narrowing before use. Any disables many checks and can carry unchecked assumptions across the program.'],['Do interfaces validate network responses?','No. Types are checked during development and erased from emitted JavaScript. Validate untrusted values at runtime.']],
['Casting failed requests to a successful DTO.','Making every property optional instead of modeling states.'],['Enable strict checks.','Narrow unknown input.','Handle every request state.'],['https://www.typescriptlang.org/docs/handbook/2/narrowing.html']);

add('06',
'React components receive data and describe the interface for the current state. Shared state belongs above the components that must agree. Effects synchronize with external systems; they should not become an indirect mechanism for copying derived state between components.',
'The enterprise portal shows the same employee selection in a list and a detail panel.',
['Keep the selected employee ID in the nearest common owner.','Derive the current record from the fetched collection rather than storing duplicate objects.','Handle pending, empty and failed requests before adding memoization.'],
'jsx',`function EmployeePage({ employees }) {
  const [selectedId, setSelectedId] = React.useState(null);
  const selected = employees.find(employee => employee.id === selectedId);
  return <>
    {employees.map(employee => <button key={employee.id}
      onClick={() => setSelectedId(employee.id)}>{employee.name}</button>)}
    <p>{selected ? selected.name : 'Choose an employee'}</p>
  </>;
}`,
'Only the ID is mutable selection state. If an employee record changes, the detail panel reads the updated collection automatically.',
[['When should you lift state?','When multiple components must coordinate the same value, place its owner at a common ancestor and pass explicit data and event callbacks.'],['Why is an array index often a poor key?','Reordering can associate component state with a different record. Use a stable identity from the data.']],
['Mutating props or existing state objects.','Using effects to keep two copies of selection synchronized.'],['Model request states.','Use stable keys.','Test an empty collection.'],['https://react.dev/learn/sharing-state-between-components']);

add('07',
'Next.js combines server rendering and client interactivity. A server component can load data without sending its implementation to the browser; a client boundary enables browser events and state. Treat route handlers and server actions as externally reachable server boundaries with validation and authorization.',
'The CMS blog needs indexable article content and a small interactive reading-preference control.',
['Render public article content on the server with explicit not-found handling.','Place browser-only preference state in a small client component.','Choose freshness and cache invalidation deliberately for published and edited articles.'],
'jsx',`// app/posts/[slug]/page.jsx; loadPost is your server data function.
import { notFound } from 'next/navigation';
export default async function PostPage({ params }) {
  const { slug } = await params;
  const post = await loadPost(slug);
  if (!post) notFound();
  return <article><h1>{post.title}</h1><p>{post.summary}</p></article>;
}`,
'The example illustrates a server-rendered read path. Its data loader must define access control and cache policy for the application’s installed framework version.',
[['What crosses a server-to-client component boundary?','Serializable props cross into the client component. Server-only secrets and database clients must remain behind the server boundary.'],['Is a hidden admin button authorization?','No. Enforce authorization in the server operation that reads or changes protected content.']],
['Importing secrets into client components.','Assuming every data request has the same cache defaults.'],['Inspect the client bundle.','Test missing content.','Document article freshness.'],['https://nextjs.org/docs/app/getting-started/server-and-client-components']);

add('08',
'Node.js handles many I/O operations asynchronously, but CPU-heavy JavaScript can still delay every request on an event-loop thread. Streams process bounded chunks instead of loading entire files. Separate I/O concurrency from parallel CPU execution when choosing an implementation.',
'The CLI and HTTP-server project must copy a large report without loading it entirely into memory.',
['Use a streaming source and destination with a shared error boundary.','Await pipeline completion before reporting success.','Measure memory usage and handle termination or client disconnects explicitly.'],
'javascript',`import { createReadStream, createWriteStream } from 'node:fs';
import { pipeline } from 'node:stream/promises';
try {
  await pipeline(createReadStream('report.csv'), createWriteStream('copy.csv'));
  console.log('Copy completed');
} catch (error) {
  console.error('Copy failed:', error.message);
  process.exitCode = 1;
}`,
'Pipeline propagates stream failures and coordinates flow. A successful setup call alone would not prove that the final bytes were written.',
[['What is backpressure?','A slower destination signals that the producer should pause or limit production, preventing unbounded buffering.'],['When do worker threads help?','They can move CPU-intensive JavaScript off the main event loop. They do not automatically make ordinary asynchronous I/O faster.']],
['Reading arbitrary-size uploads into memory.','Using synchronous CPU loops in a request path.'],['Test a missing source file.','Observe peak memory.','Handle process shutdown.'],['https://nodejs.org/api/stream.html']);

add('09',
'Express middleware forms an ordered request pipeline. Validation, authentication, authorization and the business operation serve different purposes. A consistent error boundary turns expected failures into useful HTTP responses while keeping internal details out of client-facing messages.',
'The REST API must reject malformed employee data and return the created resource consistently.',
['Limit JSON body size and validate the request body.','Authorize the operation before writing data.','Map expected validation and conflict failures separately from unexpected server errors.'],
'javascript',`app.use(express.json({ limit: '32kb' }));
app.post('/employees', requireManager, async (req, res, next) => {
  try {
    if (typeof req.body.name !== 'string' || !req.body.name.trim())
      return res.status(400).json({ code: 'INVALID_NAME' });
    const employee = await employees.create({ name: req.body.name.trim() });
    res.status(201).location('/employees/' + employee.id).json(employee);
  } catch (error) { next(error); }
});`,
'The application supplies requireManager and the repository. Forwarding errors keeps both synchronous validation and asynchronous failures within a deliberate API contract.',
[['Why does middleware order matter?','Earlier middleware can parse, reject or change the request before a later route runs. An error handler must be registered after the routes it handles.'],['What should a 500 response expose?','A stable client-safe error code and correlation reference; record diagnostic details in protected server logs.']],
['Returning raw database errors.','Trusting a role field supplied in the request body.'],['Test invalid JSON and input.','Test unauthorized access.','Verify the201 Location header.'],['https://expressjs.com/en/guide/error-handling/']);

add('10',
'MongoDB modeling starts with access patterns and update boundaries. Embedding keeps frequently read bounded data together; referencing supports independent or growing records. Index design should follow the filter and sort shape, then be checked against actual query plans.',
'The e-commerce backend lists a customer’s recent orders without scanning every order.',
['Keep the order’s historical line-item snapshot with the order.','Index the customer filter followed by the ordering fields.','Use a deterministic pagination cursor and inspect the query execution plan.'],
'javascript',`db.orders.createIndex({ customerId: 1, createdAt: -1, _id: -1 });
db.orders.find({ customerId: 'customer-42' })
  .sort({ createdAt: -1, _id: -1 })
  .limit(20);
// For subsequent pages, include both cursor fields in the range predicate.`,
'The tie-breaker gives a stable order when timestamps match. An index helps this access pattern but adds write and storage costs.',
[['When is embedding a poor fit?','Unbounded growth, independent lifecycle or frequent separate access can make referenced collections more appropriate.'],['Does schemaless mean no validation?','No. Applications and database validators should still enforce required fields, types and invariants.']],
['Storing an unbounded activity array inside one document.','Creating an index for every field without measuring usage.'],['Describe the main query.','Explain the chosen document boundary.','Inspect an execution plan.'],['https://www.mongodb.com/docs/manual/core/indexes/index-types/index-compound/']);

add('11',
'Java object design protects invariants through encapsulated operations. Concurrency adds the requirement that a read-check-write sequence remain indivisible. Visibility and atomicity are separate from merely choosing a thread-safe collection.',
'The banking-system exercise must prevent two concurrent withdrawals from spending the same balance.',
['Represent the teaching balance in integer minor units.','Guard the full balance check and mutation with one lock.','Test concurrent withdrawals and explain why a multi-account transfer needs a consistent lock order or database transaction.'],
'java',`final class Account {
  private long cents;
  Account(long opening) { if (opening < 0) throw new IllegalArgumentException(); cents = opening; }
  synchronized boolean withdraw(long amount) {
    if (amount <= 0) throw new IllegalArgumentException();
    if (amount > cents) return false;
    cents -= amount;
    return true;
  }
  synchronized long balance() { return cents; }
}`,
'The monitor protects this single in-memory account. It does not coordinate separate JVMs, persistence, currency rules or a production banking ledger.',
[['Why is volatile insufficient here?','Visibility of a field does not make the compound check-and-decrement operation atomic. A suitable lock or atomic protocol is needed.'],['What does try-with-resources provide?','It closes AutoCloseable resources deterministically when control leaves the block, including exceptional paths.']],
['Using floating-point amounts without a deliberate monetary model.','Acquiring multiple account locks in inconsistent order.'],['State the balance invariant.','Test concurrent access.','Explain lock scope.'],['https://docs.oracle.com/en/java/javase/21/docs/api/java.base/java/util/concurrent/locks/ReentrantLock.html']);

add('12',
'An algorithm should follow from an invariant and the input constraints. A hash map can turn repeated complement searches into average constant-time lookups. Complexity describes growth; it must include auxiliary storage and assumptions about the chosen data structure.',
'The DSA practice task asks for two different positions whose values sum to a target.',
['Clarify whether exactly one answer exists and what to return when none does.','Look for the needed complement before storing the current position.','Test duplicates, negative values and an absent answer; compare with the quadratic baseline.'],
'javascript',`function twoSum(values, target) {
  const seen = new Map();
  for (let i = 0; i < values.length; i++) {
    const complement = target - values[i];
    if (seen.has(complement)) return [seen.get(complement), i];
    seen.set(values[i], i);
  }
  return null;
}
console.log(twoSum([3, 3], 6)); // [0, 1]`,
'At each iteration, seen contains only earlier positions, so a successful lookup cannot reuse the current element. Expected time is O(n), with O(n) auxiliary space.',
[['Why check before inserting?','Inserting first could match an element with itself when its value is half the target.'],['When might sorting be preferable?','If mutation is allowed and original positions are unnecessary, sorting plus two pointers can reduce auxiliary storage; sorting adds its own time cost.']],
['Claiming worst-case constant-time hashing without qualification.','Skipping duplicate-value tests.'],['State an invariant.','Analyze time and space.','Test three edge cases.']);

add('13',
'A servlet receives an HTTP request, coordinates application behavior and creates a response. JDBC supplies explicit database access; JSP can render the view. Keeping these responsibilities separate makes transaction and authorization decisions easier to inspect.',
'The servlet/JSP employee application must look up an employee safely by numeric ID.',
['Validate and authorize the requested employee ID at the controller boundary.','Use a parameterized statement inside a repository method.','Close resources and map an absent employee to an appropriate response instead of rendering a null object.'],
'java',`try (Connection connection = dataSource.getConnection();
     PreparedStatement query = connection.prepareStatement(
       "SELECT id, name FROM employee WHERE id = ?")) {
  query.setLong(1, employeeId);
  try (ResultSet rows = query.executeQuery()) {
    if (rows.next()) return Optional.of(new Employee(rows.getLong(1), rows.getString(2)));
    return Optional.empty();
  }
}`,
'This repository fragment binds data separately from SQL syntax and releases all JDBC resources. The surrounding method supplies the data source, DTO and checked-exception policy.',
[['What does a servlet filter do?','It wraps matching requests and responses for cross-cutting work such as correlation IDs or security checks before delegating to the chain.'],['Why avoid mutable request data in servlet fields?','A servlet instance may handle concurrent requests. Shared request-specific fields can leak or overwrite one user’s state.']],
['Concatenating request parameters into SQL.','Putting database operations in JSP scriptlets.'],['Separate controller and repository.','Close JDBC resources.','Test an absent row.']);

add('14',
'Relational design combines keys and constraints with queries that express the required result. Joins determine which row combinations survive; aggregates summarize those rows. Correctness comes before indexes, because a faster query with duplicated or missing rows remains wrong.',
'The HR database needs department totals, including departments that currently have no employees.',
['Use a department primary key and an employee foreign key.','Start from departments and left join employees.','Count a non-null employee key and verify empty departments before inspecting the plan.'],
'sql',`SELECT d.id, d.name, COUNT(e.id) AS employee_count
FROM department AS d
LEFT JOIN employee AS e ON e.department_id = d.id
GROUP BY d.id, d.name
ORDER BY d.name, d.id;
-- COUNT(*) would count the preserved department row even without an employee.`,
'The left join preserves every department. Counting e.id excludes the null-extended row, producing zero for an empty department.',
[['How do WHERE and HAVING differ?','WHERE filters input rows before grouping. HAVING filters the groups produced by aggregation.'],['Does an index always speed up a query?','No. Selectivity, table size, ordering and write cost matter. Compare execution plans and representative measurements.']],
['Turning a left join into an inner join with an unintended WHERE condition.','Relying on application checks instead of database uniqueness constraints.'],['Test an empty department.','Explain join cardinality.','Inspect one query plan.']);

add('15',
'JPA tracks managed entities inside a persistence context and translates mapped relationships into database operations. Object navigation can trigger additional SQL. Fetch strategy must therefore be chosen around a use case rather than changed globally to eager loading.',
'The employee-management screen needs employee and department names without one additional query per employee.',
['Map ownership and foreign keys explicitly.','Select the fields needed for the list as a DTO projection.','Inspect SQL count and pagination behavior with representative records.'],
'java',`// DTO type: com.example.EmployeeRow(Long id, String name, String department)
List<EmployeeRow> rows = entityManager.createQuery(
  "select new com.example.EmployeeRow(e.id, e.name, d.name) " +
  "from Employee e left join e.department d order by e.id",
  EmployeeRow.class).setMaxResults(20).getResultList();`,
'The projection reads the list data in one query and avoids exposing managed entities as the API contract. Relationship mapping and package names belong to the surrounding application.',
[['What is the N+1 problem?','One query loads a collection of records and subsequent access issues additional queries per record. Measure actual SQL rather than guessing from annotations.'],['What does the first-level cache guarantee?','A persistence context maintains managed identity for an entity key. It is not a shared application-wide result cache.']],
['Serializing arbitrary lazy relationships to JSON.','Using eager loading as a universal fix.'],['Count generated statements.','Know the relationship owner.','Test detached access.']);

add('16',
'Spring dependency injection assembles collaborating objects while the application defines their responsibilities. Constructor injection makes required dependencies explicit. Transactional and other proxy-based features apply at intercepted boundaries, so the call path matters as much as the annotation.',
'The Spring Core application must swap an email adapter without changing the registration use case.',
['Define the behavior required by the registration service as an interface.','Inject its implementation through the constructor.','Test the service with a recording adapter and keep external delivery outside the domain model.'],
'java',`interface WelcomeSender { void send(String email); }
final class RegistrationService {
  private final WelcomeSender sender;
  RegistrationService(WelcomeSender sender) { this.sender = sender; }
  void welcome(String email) { sender.send(email); }
}
@Configuration
class RegistrationConfig {
  @Bean RegistrationService registrations(WelcomeSender sender) {
    return new RegistrationService(sender);
  }
}`,
'The configuration creates the service using an adapter bean supplied elsewhere. The service itself does not locate dependencies through a global container.',
[['What does inversion of control change?','Object creation and wiring move to an external composition boundary rather than being scattered inside business operations.'],['Why can self-invocation bypass transactional advice?','With proxy-based interception, a direct call on the same instance does not pass through the external proxy. Design and test transaction boundaries explicitly.']],
['Field injection hiding required dependencies.','Assuming an annotation changes every internal call.'],['Use constructor injection.','Replace an adapter in a test.','Trace a proxy boundary.'],['https://docs.spring.io/spring-framework/reference/data-access/transaction/declarative/annotations.html']);

add('17',
'Spring MVC maps HTTP requests to controller methods and converts validated input into application calls. Controllers should describe the HTTP contract while services own use-case rules. A central exception handler provides consistent failures without repeating try/catch blocks in every endpoint.',
'The MVC API must create a task and return its identifier without exposing the persistence entity.',
['Validate a request DTO and call one application service.','Return 201 with the created resource URI.','Map a missing resource and invalid input to distinct client-safe responses.'],
'java',`record CreateTask(@jakarta.validation.constraints.NotBlank String title) {}
record TaskView(long id, String title) {}
@RestController
@RequestMapping("/tasks")
class TaskController {
  private final TaskService tasks;
  TaskController(TaskService tasks) { this.tasks = tasks; }
  @PostMapping ResponseEntity<TaskView> create(@Valid @RequestBody CreateTask input) {
    TaskView task = tasks.create(input.title());
    return ResponseEntity.created(URI.create("/tasks/" + task.id())).body(task);
  }
}`,
'This controller fragment assumes the usual Spring and validation imports and an application TaskService. The response DTO is independent of database mapping.',
[['Why separate request DTOs from entities?','The API should accept only intended fields and remain stable when persistence relationships change. Binding entities directly risks accidental field exposure.'],['Where should business validation live?','Validate input shape at the boundary and enforce domain invariants in the use case or domain model, including calls from non-HTTP adapters.']],
['Returning 200 for every error condition.','Putting authorization only in client-side routing.'],['Document success and failure bodies.','Test validation failure.','Verify the Location header.']);

add('18',
'Spring Boot combines framework configuration with application conventions. Auto-configuration responds to the classpath and configured beans; it does not remove the need to understand the resulting system. Externalized configuration keeps deployment-specific addresses and credentials outside compiled business code.',
'The production-ready API needs a configurable upstream address and an identifiable application name.',
['Define typed configuration and validate required values at startup.','Provide deployment values through the environment or a secret mechanism.','Expose deliberate health information and test startup with a missing required setting.'],
'yaml',`spring:
  application:
    name: employee-api
server:
  port: 8080
  shutdown: graceful
management:
  endpoints:
    web:
      exposure:
        include: health,info
partner:
  base-url: \${PARTNER_BASE_URL}`,
'This configuration fragment externalizes an upstream URL and limits exposed management endpoints. Authentication, network access and readiness behavior still need application-specific configuration.',
[['What is a starter?','A starter groups dependencies for a common capability. Auto-configuration then applies conditions based on those dependencies and the application context.'],['Why validate configuration at startup?','A clear startup failure is easier to diagnose than a null or malformed setting failing unpredictably during a user request.']],
['Committing deployment secrets in application.yml.','Exposing every management endpoint publicly.'],['Test missing configuration.','Inspect auto-configuration decisions.','Document health behavior.']);

add('19',
'Spring Data JPA generates repository implementations around persistence contracts. Repository convenience does not remove SQL costs, transaction boundaries or the need for stable sorting. Projections can keep a paged list focused on the columns it actually needs.',
'The enterprise backend needs a searchable page of active employees with a deterministic order.',
['Define a projection matching the list response.','Apply a bounded Pageable with a unique tie-breaker.','Measure count-query and data-query costs, especially when joins are introduced.'],
'java',`interface EmployeeSummary {
  Long getId();
  String getName();
}
interface EmployeeRepository extends JpaRepository<Employee, Long> {
  Page<EmployeeSummary> findByActiveTrue(Pageable pageable);
}
// At the service boundary:
Pageable page = PageRequest.of(0, 20, Sort.by("name").and(Sort.by("id")));`,
'The projection avoids returning the complete entity graph. Validate requested sort fields rather than allowing arbitrary persistence-property paths from a client.',
[['How do Page and Slice differ?','Page includes total-count information, which can require an extra query. Slice answers whether more data exists without promising an exact total.'],['What is orphan removal?','It schedules removal of a child removed from its owning relationship under the mapped lifecycle rules. It should match actual aggregate ownership.']],
['Paging a fetched collection without checking generated behavior.','Assuming repository methods eliminate N+1 queries.'],['Bound the page size.','Use deterministic ordering.','Measure executed SQL.']);

add('20',
'Authentication establishes an identity; authorization decides what that identity can do. A resource server must verify a JWT’s signature and relevant claims rather than merely decode it. Browser session and bearer-token designs have different CSRF, storage and revocation considerations.',
'The secured enterprise API accepts access tokens issued by a configured identity provider.',
['Configure a trusted issuer and the expected audience policy.','Authorize each operation and object, not just the route prefix.','Test expired, wrong-issuer and insufficient-permission tokens; define a deliberate refresh and logout model.'],
'yaml',`spring:
  security:
    oauth2:
      resourceserver:
        jwt:
          issuer-uri: https://identity.example/issuer
# Also configure audience validation, route/method authorization,
# and CSRF/session policy for the application's actual client model.`,
'The issuer URL is an illustrative placeholder. The framework can discover verification keys from the issuer; the remaining authorization and client-specific policies are essential.',
[['Is a signed JWT encrypted?','No. Its payload is commonly readable. A valid signature establishes integrity under the configured key and validation rules, not confidentiality.'],['Why is RBAC alone sometimes insufficient?','A role may permit editing invoices generally, while object-level checks must still restrict which tenant or owner’s invoice the user may edit.']],
['Disabling CSRF without examining credential transport.','Trusting decoded claims before signature and claim validation.'],['Test a wrong audience.','Enforce object authorization.','Document credential storage.'],['https://docs.spring.io/spring-security/reference/servlet/oauth2/resource-server/jwt.html']);

add('21',
'Full stack integration is a contract between independently failing parts. The UI must represent pending and failed operations, while the server validates and authorizes every mutation. Shared pagination and error formats reduce special cases across the management portal.',
'The enterprise portal saves an employee edit and must not show success for a rejected request.',
['Define request, response and error schemas for the edit operation.','Disable or reconcile duplicate submissions and keep the current draft on failure.','Update canonical UI state only after a confirmed result, or implement an explicit optimistic rollback.'],
'javascript',`async function saveEmployee(id, draft, csrfToken) {
  const response = await fetch('/api/employees/' + encodeURIComponent(id), {
    method: 'PUT', credentials: 'same-origin',
    headers: { 'Content-Type': 'application/json', 'X-CSRF-Token': csrfToken },
    body: JSON.stringify({ name: draft.name })
  });
  if (!response.ok) throw new Error('Employee save failed: ' + response.status);
  return response.json(); // validate the response schema at this boundary
}`,
'This same-origin cookie-authenticated example includes a server-validated CSRF token. The surrounding UI owns loading, draft preservation and error feedback.',
[['What causes a CORS failure?','The browser did not receive permission for a cross-origin request or response under its CORS rules. Changing frontend headers cannot grant server permission.'],['How do you prevent stale edits?','Use a version or conditional request contract, detect conflicts and let the user reconcile rather than silently overwriting newer data.']],
['Treating fetch resolution as HTTP success.','Reloading a draft away after an error.'],['Test a rejected edit.','Preserve unsaved input.','Verify pagination contracts.']);

add('22',
'Tests should protect observable rules at the narrowest useful level. Unit tests isolate calculations, integration tests verify real infrastructure boundaries, and a small end-to-end set exercises critical user journeys. Coverage identifies unexecuted code; it does not prove meaningful assertions.',
'The tested application must reject overdrafts and preserve the previous balance.',
['Write an explicit example of the invariant before choosing test doubles.','Assert both the rejected result and unchanged state.','Add a database integration test for persistence rules that an in-memory mock cannot enforce.'],
'java',`import org.junit.jupiter.api.Test;
import static org.junit.jupiter.api.Assertions.*;
class AccountTest {
  @Test void rejectedWithdrawalPreservesBalance() {
    Account account = new Account(500); // teaching class from Core Java
    assertFalse(account.withdraw(700));
    assertEquals(500, account.balance());
  }
}`,
'The assertion checks behavior rather than whether an internal method was called. The sample depends on the Account teaching class and JUnit.',
[['When is mocking useful?','Use a test double to control an external boundary or rare failure. Avoid replacing the very behavior the test is meant to verify.'],['Why use a real database in integration tests?','SQL dialects, constraints, transactions and mapping behavior can differ from a substitute or mock and deserve direct verification.']],
['Equating high coverage with correctness.','Using only happy-path UI tests.'],['Test an invariant.','Exercise a failure boundary.','Keep fixtures isolated.']);

add('23',
'WebSocket supports bidirectional communication over a persistent connection, while SSE provides server-to-client events over HTTP. Reconnection, authorization and duplicate delivery remain application responsibilities. Treat connection state as explicit UI state rather than assuming a connection lasts forever.',
'The chat and notifications project needs to display events without losing the user’s current page.',
['Choose SSE for one-way notifications or WebSocket for two-way messaging.','Authenticate connections and authorize each channel or destination.','Reconnect with bounded backoff and use event identities to reconcile duplicates or missed messages.'],
'javascript',`const stream = new EventSource('/api/notifications');
const seen = new Set();
stream.addEventListener('notification', event => {
  const item = JSON.parse(event.data); // validate before use
  if (seen.has(item.id)) return;
  seen.add(item.id);
  showNotification(item); // render with safe text handling
});
// On leaving this feature:
// stream.close();`,
'The sample chooses native SSE for one-way notifications. The server must support an event ID/resume strategy if missed events matter, and long sessions need bounded deduplication storage.',
[['When would you choose WebSocket over SSE?','When the application needs ongoing bidirectional messaging or a protocol built around it. Ordinary writes plus SSE may be simpler for notifications.'],['Does reconnection guarantee no data loss?','No. Durable event IDs, replay or a fresh state synchronization are needed when missed updates must be recovered.']],
['Putting long-lived credentials in logged URLs.','Reconnecting every client immediately after an outage.'],['Test disconnection.','Authorize channel access.','Clean up listeners and connections.']);

add('24',
'Kafka stores ordered records within partitions and lets consumer groups track their progress independently. Ordering is not global across partitions. Delivery guarantees depend on the producer, consumer, transaction and external side-effect boundaries considered together.',
'The order-processing project must publish an order event without losing it between a database commit and a broker failure.',
['Commit the order and an outbox row in the same database transaction.','Publish outbox rows with stable event IDs and mark progress durably.','Make consumers idempotent because a publish or acknowledgement can be retried.'],
'sql',`BEGIN;
INSERT INTO orders (id, status) VALUES ('order-42', 'CREATED');
INSERT INTO outbox (event_id, aggregate_id, event_type, payload)
VALUES ('event-42', 'order-42', 'OrderCreated', '{"orderId":"order-42"}');
COMMIT;
-- A separate publisher sends this durable row to Kafka.
-- event_id must be unique; consumers record processed event IDs.`,
'The outbox makes the database write atomic with recording publication intent. It does not make an external consumer’s database update automatically exactly-once.',
[['What determines record order?','Records have an order inside one partition. A stable aggregate key can keep related events on that partition, subject to the chosen partitioning strategy.'],['When should an offset be committed?','After the processing outcome is durably safe to replay or confirmed, according to the consumer’s delivery and failure model.']],
['Claiming broker transactions cover unrelated external effects.','Using random keys when per-order sequence matters.'],['Test a duplicate event.','Simulate publisher restart.','Explain the transaction boundary.'],['https://kafka.apache.org/documentation/']);

add('25',
'RabbitMQ exchanges route messages to queues through bindings, while consumers acknowledge completed deliveries. Reliable work handling also requires durable business state and an idempotency strategy. Acknowledgement timing determines whether a crash causes redelivery or silent loss.',
'The task-queue project sends a report-generation job that may be delivered more than once.',
['Publish a stable job identity and define retry and dead-letter policies.','Record successful processing durably before acknowledging.','Use bounded retries for transient failures and isolate malformed messages for inspection.'],
'pseudocode',`onDelivery(message):
  job = validate(message.body)
  if completedJobs.contains(job.id):
    acknowledge(message)
    return
  transaction:
    createReportRecordIfAbsent(job.id)
    completedJobs.insertUnique(job.id)
  acknowledge(message)
# External file/email effects need their own idempotent or outbox boundary.`,
'The durable unique job record makes database-side redelivery safe. A crash after commit but before acknowledgement causes a harmless repeat check.',
[['How is an exchange different from a queue?','An exchange applies routing rules; a queue holds deliveries for consumers. Bindings connect the two.'],['Why is acknowledging first dangerous?','If the consumer crashes before making the result durable, the broker can consider the job complete and will not redeliver it.']],
['Retrying poison messages forever.','Assuming durable queues make every business effect exactly-once.'],['Redeliver the same job.','Test a crash boundary.','Inspect dead-letter messages.']);

add('26',
'A cache stores reusable results to reduce repeated work, but introduces freshness and invalidation decisions. Cache-aside lets the application read the cache, load on a miss and populate a bounded-lifetime entry. The authoritative database remains the source of truth.',
'The product catalog needs faster reads while accepting a documented short stale-data window.',
['Choose a key that includes every context dimension affecting the result.','Populate on a miss with a deliberate TTL and safe serialization.','Invalidate after confirmed writes and protect against simultaneous misses for popular keys.'],
'javascript',`async function product(id) {
  const key = 'product:v1:' + id;
  const cached = await redis.get(key);
  if (cached !== null) return JSON.parse(cached);
  const value = await products.findById(id);
  if (value !== null)
    await redis.set(key, JSON.stringify(value), { EX: 60 });
  return value;
}`,
'This Redis-client fragment illustrates cache-aside with a 60-second TTL. A real implementation needs a defined cache-failure policy, tenant-aware keys and coordinated write invalidation.',
[['What is a cache stampede?','Many requests miss an expired hot entry at once and overload the backing service. Coalescing requests or staggered expiration can reduce the spike.'],['Why is TTL not a complete invalidation strategy?','It bounds one freshness window but does not guarantee immediate visibility after a write or prevent repeated stale repopulation races.']],
['Caching authorization-sensitive results under a shared key.','Treating a cache outage as lost authoritative data.'],['State the freshness budget.','Test invalidation.','Measure hit rate and load.']);

add('27',
'Elasticsearch indexes documents for search using explicit mappings and analyzers. Full-text queries operate on analyzed terms, while exact filters should target suitable keyword or numeric fields. Search results are normally a projection of authoritative data and can lag behind writes.',
'The full-text search API must find wireless keyboards that are currently in stock.',
['Map searchable text separately from exact filter fields.','Combine a match query with a stock filter.','Evaluate relevance on representative queries and define how updates reach the index.'],
'json',`{
  "query": {
    "bool": {
      "must": [{ "match": { "title": "wireless keyboard" } }],
      "filter": [{ "term": { "inStock": true } }]
    }
  },
  "size": 20
}`,
'Send this body to the configured product index search endpoint. The text query contributes relevance scoring; the stock predicate restricts eligible documents.',
[['How do match and term queries differ?','Match analyzes input according to the field’s search behavior. Term asks for an exact indexed term and is suitable for exact-value fields.'],['Why can a just-written record be absent?','Index refresh and the database-to-index pipeline can introduce delay. Define the application’s consistency expectations explicitly.']],
['Applying exact term queries to analyzed prose without understanding tokens.','Using the search index as an unquestioned transactional source.'],['Inspect field mappings.','Test a zero-result query.','Document index update lag.']);

add('28',
'A design pattern names a recurring arrangement of responsibilities and its trade-offs. Strategy encapsulates interchangeable behavior; adapters reconcile interfaces; factories centralize construction decisions. Choose a pattern because it removes a concrete source of complexity, not to maximize the number of named patterns.',
'The design-patterns project must change shipping estimation without adding another condition to every checkout caller.',
['Define the behavior the caller needs.','Implement alternatives behind that contract.','Choose an implementation at a composition boundary and test callers independently of the choice.'],
'java',`interface ShippingCost { long cents(int items); }
final class Checkout {
  private final ShippingCost shipping;
  Checkout(ShippingCost shipping) { this.shipping = shipping; }
  long shippingFor(int items) {
    if (items < 1) throw new IllegalArgumentException();
    return shipping.cents(items);
  }
}
Checkout pickup = new Checkout(items -> 0L);`,
'The example uses Strategy through a functional interface. It models a teaching shipping calculation, not pricing or tax rules for a real store.',
[['How are Strategy and State different?','Both delegate behavior, but Strategy usually represents a chosen algorithm while State models behavior changing with an object’s lifecycle state.'],['When is a Singleton harmful?','Global mutable dependencies obscure ownership, make isolation difficult and can conceal concurrency or lifecycle problems.']],
['Introducing abstractions before a real variation exists.','Using inheritance where a small composed collaborator suffices.'],['Name the original problem.','Explain the trade-off.','Test two implementations.']);

add('29',
'Design principles help assign responsibilities and manage change. A class with unrelated reasons to change becomes harder to test and evolve. Refactoring should preserve observed behavior while making the next expected change more local.',
'The legacy codebase combines invoice calculation, HTML formatting and email delivery in one method.',
['Write characterization tests for the existing calculation.','Extract calculation as a pure operation and delivery behind an interface.','Keep the public behavior stable while changing internal responsibility boundaries.'],
'javascript',`function subtotal(lines) {
  return lines.reduce((sum, line) => sum + line.quantity * line.unitCents, 0);
}
function invoiceText(totalCents) {
  return 'Subtotal in minor units: ' + totalCents;
}
// Orchestration uses subtotal(lines), then formats and sends separately.
console.assert(subtotal([{quantity: 2, unitCents: 150}]) === 300);`,
'The pure calculation is easy to test without an email server. Input constraints, overflow and actual currency rules need separate explicit treatment.',
[['Does DRY mean removing every similar line?','No. Share a stable concept when it has the same reason to change. Accidental textual similarity can hide different domain rules.'],['What does dependency inversion require?','High-level behavior should depend on contracts it needs, while replaceable infrastructure implements those contracts. Merely adding interfaces everywhere is insufficient.']],
['Refactoring behavior and requirements simultaneously without tests.','Creating a universal helper with unrelated responsibilities.'],['Capture existing behavior.','Identify a reason to change.','Remove one code smell.']);

add('30',
'Clean Architecture keeps business use cases independent of transport and persistence choices. Dependencies point toward the policy being protected. Input and output boundaries make it possible to test a use case without a web server or real database.',
'The Spring Boot task application needs to create a task through HTTP today and a batch importer later.',
['Define an application use case and the storage behavior it requires.','Keep validation rules inside the use case instead of relying solely on a controller.','Implement database and HTTP adapters outside the application boundary.'],
'java',`record Task(String title) {}
interface TaskStore { Task save(Task task); }
final class CreateTask {
  private final TaskStore store;
  CreateTask(TaskStore store) { this.store = store; }
  Task execute(String title) {
    if (title == null || title.isBlank()) throw new IllegalArgumentException();
    return store.save(new Task(title.trim()));
  }
}`,
'The application defines TaskStore. A persistence adapter implements it; the use case does not import a Spring repository or HTTP response type.',
[['Which direction should dependencies point?','Outer delivery and infrastructure mechanisms depend on inner policy contracts, keeping the application rules independent of those mechanisms.'],['Does this require many services?','No. Architectural boundaries can exist inside one deployable application; separate network services introduce different operational trade-offs.']],
['Passing ORM entities or HTTP types through every layer.','Adding pass-through layers without a protected boundary.'],['Test without a server.','Draw dependency arrows.','Swap an infrastructure adapter.']);

add('31',
'Hexagonal Architecture expresses how an application interacts with the outside through ports and adapters. An inbound port describes a use case; an outbound port describes a dependency the application needs. The core should not know whether a call arrived through REST or messaging.',
'The e-commerce backend must reserve inventory using either an in-memory test adapter or a database adapter.',
['Define an inbound reservation operation and an outbound stock contract.','Keep the stock-decrement invariant inside an atomic adapter operation.','Exercise the same use case with different adapters and contract-test their behavior.'],
'java',`interface StockPort { boolean reserveIfAvailable(String sku, int quantity); }
final class ReserveStock {
  private final StockPort stock;
  ReserveStock(StockPort stock) { this.stock = stock; }
  boolean execute(String sku, int quantity) {
    if (sku == null || sku.isBlank() || quantity <= 0)
      throw new IllegalArgumentException();
    return stock.reserveIfAvailable(sku, quantity);
  }
}`,
'The port promises an atomic reservation rather than a race-prone separate read and decrement. Its adapter must fulfill that contract under concurrency.',
[['How is a port different from an adapter?','A port defines the interaction needed by the application; an adapter translates a concrete external mechanism to or from that interaction.'],['What makes an in-memory adapter useful?','It enables fast deterministic tests, provided its contract matches important production behavior and real adapter integration tests still exist.']],
['Placing infrastructure-specific exceptions in the port contract.','Implementing test adapters with weaker invariants than production.'],['Name inbound and outbound ports.','Contract-test atomic reservation.','Replace one adapter.']);

add('32',
'Domain-Driven Design starts with shared language and bounded contexts. An aggregate groups state that must protect an invariant together. Value objects represent meaningful values without separate identity, while domain events describe something that has already happened.',
'The order-management project must prevent adding items to a submitted order.',
['Agree on the meanings of draft, submitted and cancelled with the domain stakeholders.','Make state transitions operations of the order aggregate.','Persist the aggregate consistently and publish domain events through an explicit delivery boundary.'],
'java',`final class Order {
  enum Status { DRAFT, SUBMITTED }
  private Status status = Status.DRAFT;
  private final List<String> items = new ArrayList<>();
  void addItem(String sku) {
    if (status != Status.DRAFT) throw new IllegalStateException("Order is locked");
    if (sku == null || sku.isBlank()) throw new IllegalArgumentException();
    items.add(sku);
  }
  void submit() {
    if (items.isEmpty()) throw new IllegalStateException("Empty order");
    status = Status.SUBMITTED;
  }
}`,
'The aggregate exposes meaningful transitions instead of a public status setter. Concurrency control at persistence remains necessary to protect these rules across requests.',
[['What is a bounded context?','A boundary in which a particular domain model and language have consistent meaning. The same word may have a different model elsewhere.'],['Should every related entity be one aggregate?','No. Aggregate boundaries follow consistency invariants and lifecycle rules, not merely database relationships. Oversized aggregates create contention.']],
['Calling an anemic data model DDD without domain behavior.','Using one universal model across incompatible contexts.'],['Write a domain glossary.','State an aggregate invariant.','Test an invalid transition.']);

add('33',
'System design translates requirements into components and explicit trade-offs. Start with workload, durability, latency and failure expectations before selecting technology. A diagram becomes useful when each data path, consistency choice and bottleneck can be explained.',
'The design portfolio includes a URL shortener with many reads and occasional link creation.',
['Estimate request volume, storage growth and hot-key behavior using stated assumptions.','Keep slug uniqueness authoritative and cache redirect lookups where freshness permits.','Define expired-link behavior, abuse controls and recovery when cache or database is unavailable.'],
'sql',`CREATE TABLE short_link (
  slug varchar(16) PRIMARY KEY,
  destination text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  expires_at timestamptz
);
SELECT destination FROM short_link
WHERE slug = $1 AND (expires_at IS NULL OR expires_at > now());`,
'The database enforces unique slugs. The application must validate allowed destination schemes, allocate slugs safely and choose redirect/cache semantics deliberately.',
[['How do latency and throughput differ?','Latency measures time per operation; throughput measures completed work per unit time. A system can improve one while worsening the other.'],['What does CAP actually constrain?','During a network partition, a distributed system cannot guarantee both the relevant consistency property and availability for every request. It is not a general pick-any-two slogan.']],
['Selecting microservices before clarifying requirements.','Giving capacity numbers without assumptions or units.'],['State workload assumptions.','Draw the read and write paths.','Explain one failure trade-off.']);

add('34',
'Microservices separate deployable business capabilities and introduce network and data-consistency boundaries. A modular monolith is often a useful baseline. Separate services only when ownership, scale or deployment needs justify the extra failure handling and operational work.',
'The enterprise platform separates ordering from inventory and must handle a reservation failure.',
['Model the order lifecycle and assign each service its authoritative data.','Use durable commands/events with stable identities and bounded retries.','Define compensating actions and observable intermediate states rather than pretending the workflow is one database transaction.'],
'pseudocode',`createOrder(requestId):
  persist order(status = PENDING)
  publish ReserveInventory(orderId, eventId)
on InventoryReserved(orderId):
  transition PENDING -> CONFIRMED
on InventoryRejected(orderId):
  transition PENDING -> REJECTED
# Deduplicate events and reject transitions invalid for the current state.`,
'This small saga makes the intermediate pending state explicit. A durable outbox and consumer idempotency are needed around each service boundary.',
[['When should a monolith be split?','Look for independently owned capabilities with real deployment or scaling needs. Package size alone does not justify distributed coordination.'],['Why are retries not sufficient resilience?','Retries can amplify overload and duplicate effects. Combine deadlines, bounded backoff, idempotency and an explicit failure outcome.']],
['Sharing database tables across supposedly independent services.','Creating synchronous call chains without latency budgets.'],['Draw service ownership.','Simulate one failed step.','Document compensation and retry rules.']);

add('35',
'Distributed components can fail independently, observe messages at different times and retry operations whose outcome is unknown. Correctness requires explicit identity, ordering and consistency rules. A timeout means the caller did not obtain a result; it does not prove that the operation never happened.',
'The distributed application must safely retry a create-order request after a connection timeout.',
['Require a request identity and bind it to a fingerprint of the intended operation.','Store the request outcome atomically with the business effect where possible.','On a repeated identity, return the recorded result and reject conflicting reuse with a different payload.'],
'pseudocode',`transaction:
  claim unique(requestId, requestHash)
  if already claimed:
    require stored.requestHash == requestHash
    return stored.completedResponse or IN_PROGRESS
  order = createOrder()
  record completedResponse(requestId, order)
commit
# External effects require their own durable delivery boundary.`,
'The unique claim prevents concurrent duplicate execution at this database boundary. Retention and in-progress recovery policies must be defined.',
[['What does an idempotent operation guarantee?','Repeating the same logical operation has the intended same effect under its defined scope. It does not mean every request executes only once.'],['What do logical clocks establish?','They help reason about causal or logical ordering. They do not directly provide exact elapsed time or a universally synchronized wall clock.']],
['Treating timeouts as confirmed cancellation.','Assuming local locks coordinate all replicas.'],['Retry an ambiguous result.','Test concurrent duplicates.','State the consistency boundary.']);

add('36',
'API design exposes stable capabilities through clear contracts. REST organizes resources and HTTP semantics, GraphQL exposes a typed query graph, and gRPC defines typed remote procedures. All require validation, authorization, bounded work and a documented error model.',
'The public employee API must prevent one editor from overwriting a newer update.',
['Return a version validator when reading a resource.','Require a matching conditional validator for the update.','Return a precondition failure on conflict and let the client fetch and reconcile the current version.'],
'http',`GET /employees/42 HTTP/1.1

HTTP/1.1 200 OK
ETag: "employee-42-v7"
Content-Type: application/json

{"id":42,"name":"Asha"}

PUT /employees/42 HTTP/1.1
If-Match: "employee-42-v7"
Content-Type: application/json

{"name":"Asha Rao"}`,
'The server must compare and update the version atomically. A stale If-Match condition should not silently replace the newer representation.',
[['Why use cursor pagination?','A cursor can preserve an ordered continuation efficiently, especially for changing datasets. It still needs a stable sort and a documented cursor contract.'],['How do GraphQL resolvers create N+1 queries?','Resolving a related field independently for every parent can issue repeated database calls. Request-scoped batching and suitable queries can reduce them.']],
['Changing response meaning without a compatibility plan.','Accepting unlimited page sizes or query complexity.'],['Specify error shapes.','Test a stale update.','Bound result size.']);

add('37',
'A container image packages an application and its runtime filesystem; a container is an isolated running process using that image. Multi-stage builds keep build tools out of the final runtime image. Reproducibility and security depend on the complete build inputs and runtime configuration.',
'The containerized full stack project needs to serve built frontend assets without shipping the Node build toolchain.',
['Install from a committed dependency lockfile in a cache-friendly layer.','Build public assets in a separate stage.','Copy only runtime artifacts and review base-image versions, user privileges and secret handling.'],
'dockerfile',`FROM node:22-alpine AS build
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci
COPY . .
RUN npm run build

FROM nginx:alpine
COPY --from=build /app/dist /usr/share/nginx/html
EXPOSE 80`,
'This teaching image assumes a frontend build that writes dist. Choose maintained, reviewed image versions and pin validated digests for reproducible deployment; do not embed secrets in build layers.',
[['How is an image different from a container?','An image is a layered filesystem/configuration template. A container is a process instance with runtime isolation and its own writable layer.'],['Why use .dockerignore?','It limits the build context, avoiding unnecessary files, generated dependencies and accidental inclusion of local secrets or source archives.']],
['Assuming EXPOSE publishes a host port.','Persisting important data only in an ephemeral writable layer.'],['Inspect final image contents.','Keep secrets outside layers.','Verify shutdown behavior.'],['https://docs.docker.com/build/building/multi-stage/']);

add('38',
'Kubernetes reconciles declared workload state with running resources. A Deployment manages replica rollout, a Service provides discovery, and probes communicate different health meanings. Readiness controls traffic eligibility; liveness can trigger a restart and must not amplify an unrelated dependency outage.',
'The microservices deployment must avoid routing traffic to an application before it is ready.',
['Provide separate startup/readiness/liveness behavior appropriate to the application.','Set measured resource requests and limits rather than guessing unlimited capacity.','Test a slow start and a failed dependency during a rolling update.'],
'yaml',`# Container fragment inside a Pod template; replace the example image.
containers:
  - name: api
    image: registry.example/employee-api:1.0.0
    ports: [{containerPort: 8080}]
    readinessProbe:
      httpGet: {path: /health/ready, port: 8080}
      periodSeconds: 5
    livenessProbe:
      httpGet: {path: /health/live, port: 8080}
      periodSeconds: 10`,
'The endpoints and image are illustrative application contracts. Add an appropriate startup probe when initialization can exceed the liveness budget, and validate the full manifest before deployment.',
[['What happens when readiness fails?','The pod is not considered ready for normal Service traffic. This differs from a liveness failure that can lead to a restart.'],['Are Kubernetes Secrets automatically a complete secret-management system?','No. Access controls, encryption configuration, rotation and application handling still require deliberate design.']],
['Making liveness fail whenever a remote database is unavailable.','Deploying mutable tags without rollout traceability.'],['Test readiness transitions.','Set resource budgets.','Review service-account permissions.'],['https://kubernetes.io/docs/concepts/workloads/pods/probes/']);

add('39',
'Continuous integration verifies a proposed change, while continuous delivery keeps a verified release ready for deployment. GitOps reconciles an environment from reviewed desired state. Build once and promote the same artifact so environments do not unknowingly test different binaries.',
'The pipeline project must promote an application through staging to production with a recoverable release.',
['Run deterministic build, validation and relevant tests on the proposed commit.','Publish an identified artifact and record its provenance.','Update deployment configuration through review and verify rollout health before completing promotion.'],
'pseudocode',`on reviewed commit:
  restore dependencies from lockfile
  run lint, unit, integration and contract checks
  build artifact once
  record commit SHA and artifact digest
  publish artifact
  propose staging manifest update to that digest
  verify rollout and smoke checks
  promote the same digest through the production approval policy`,
'The pipeline separates artifact creation from environment configuration. Repository permissions and deployment policies determine who may promote it.',
[['How does GitOps differ from running kubectl in CI?','A reconciler continuously compares reviewed declarative state with the environment rather than relying only on an imperative pipeline run.'],['What makes rollback difficult?','An older binary may be incompatible with new schema or data. Design backward-compatible changes and recovery plans alongside deployment steps.']],
['Rebuilding different artifacts for each environment.','Letting untrusted pull requests access deployment secrets.'],['Trace a release to a commit.','Test a failed rollout.','Review deployment permissions.']);

add('40',
'Cloud design starts with workload and failure requirements, then selects managed or self-operated capabilities. Regions and availability zones provide different isolation boundaries. IAM permissions and network exposure should follow the application’s actual data paths.',
'The cloud-deployed application needs read access to one report prefix in object storage.',
['Give the workload an identity instead of embedding long-lived credentials.','Grant only the required action and resource scope.','Test a permitted object and a forbidden prefix, then define backups, monitoring and cost visibility.'],
'json',`{
  "Version": "2012-10-17",
  "Statement": [{
    "Effect": "Allow",
    "Action": ["s3:GetObject"],
    "Resource": ["arn:aws:s3:::example-study-reports/published/*"]
  }]
}`,
'This illustrative identity policy permits object reads from one prefix; it does not grant bucket listing or make objects public. Replace the example bucket and review the complete effective permissions.',
[['How do security groups and application authorization differ?','Network rules restrict connection paths, while application authorization decides which identity may perform an operation on a resource.'],['Why use managed database services?','They can reduce operational work for backups and availability, but schema design, access policy, recovery testing and application correctness remain your responsibility.']],
['Using broad administrator permissions for application workloads.','Assuming a backup exists because a service is managed.'],['Draw the network path.','Test least privilege.','Perform a restore exercise.']);

add('41',
'Observability uses metrics, logs and traces to investigate system behavior. Metrics summarize trends, traces connect work across components, and structured logs preserve event context. Useful alerts describe an actionable user-impact symptom rather than every internal fluctuation.',
'The observable application needs to detect an elevated server-error ratio on its HTTP API.',
['Instrument request count, status and latency using a controlled label vocabulary.','Define the success measure and an evaluation window.','Link an actionable alert to a dashboard and runbook, then test it with a known failure.'],
'promql',`sum(rate(app_http_requests_total{status=~"5.."}[5m]))
/
sum(rate(app_http_requests_total[5m]))`,
'This example assumes an application-defined counter named app_http_requests_total. Handle no-traffic periods and a minimum meaningful request volume in the surrounding alert rule.',
[['Why avoid user IDs as metric labels?','Unbounded labels create high-cardinality time series, increasing storage and query costs and potentially exposing sensitive identifiers.'],['What does a trace ID help with?','It correlates spans and associated logs for one distributed operation, helping connect symptoms across service boundaries.']],
['Logging access tokens or private request bodies.','Alerting without an owner or response action.'],['Define one user-facing SLI.','Correlate a trace and log.','Test an alert route.'],['https://opentelemetry.io/docs/concepts/signals/']);

add('42',
'Performance engineering begins with a measurable user or service objective. Profiling identifies where time and resources go; load tests reveal behavior under controlled demand. Optimize a demonstrated bottleneck and compare the same workload before and after the change.',
'The performance audit finds that listing one customer’s recent orders slows down as the order table grows.',
['Capture representative parameters, row counts and response percentiles.','Inspect the actual query plan and index suitability.','Measure the change under comparable load and check write cost and correctness regressions.'],
'sql',`EXPLAIN (ANALYZE, BUFFERS)
SELECT id, created_at
FROM orders
WHERE customer_id = 42
ORDER BY created_at DESC, id DESC
LIMIT 20;
-- Candidate to evaluate, not an automatic prescription:
-- CREATE INDEX ON orders (customer_id, created_at DESC, id DESC);`,
'EXPLAIN ANALYZE executes the query. Use an appropriate environment and representative data; a small synthetic table cannot prove production latency.',
[['Why report p95 instead of only the average?','Averages can hide a slow tail experienced by many users. Percentiles describe a distribution under a stated workload and measurement method.'],['Can a larger connection pool reduce performance?','Yes. Excess concurrency can overwhelm the database and increase contention; pool sizing should follow measured capacity and queueing behavior.']],
['Changing many variables at once.','Reporting benchmark improvements without workload details.'],['Record a baseline.','Profile before optimizing.','Repeat the same measurement.']);

add('43',
'Application security treats input as untrusted and enforces trust boundaries throughout the request path. Parameterized queries separate data from SQL, safe DOM APIs separate text from markup, and authorization constrains access to the intended resources. Security verification should target explicit threats.',
'The hardening exercise finds stored comments being inserted into an administrative page as HTML.',
['Identify the input-to-rendering path and every place that content is displayed.','Render plain comments as text rather than executable markup.','Test representative hostile-looking strings and add an appropriate content-security policy as a further layer.'],
'javascript',`function renderComment(comment, container) {
  const article = document.createElement('article');
  const author = document.createElement('strong');
  const body = document.createElement('p');
  author.textContent = comment.author;
  body.textContent = comment.body;
  article.append(author, body);
  container.append(article);
}`,
'Text insertion displays markup characters literally. If formatted HTML is a real requirement, use a carefully configured sanitization boundary rather than string concatenation.',
[['How are validation and output encoding different?','Validation checks allowed input shape and meaning; context-appropriate output handling prevents data from becoming executable syntax at its destination.'],['What is SSRF?','An attacker influences server-side requests to unintended destinations. Restrict destinations, redirects and network reach at the server boundary.']],
['Treating a client-side check as server authorization.','Assuming technical safeguards alone establish regulatory compliance.'],['Map a trust boundary.','Test object authorization.','Keep secrets out of logs.']);

add('44',
'An LLM integration should be bounded by a clear task and verifiable output. Retrieval-augmented generation supplies relevant source context, but retrieved text remains untrusted data. A useful assistant cites authorized material and admits missing evidence rather than inventing an answer.',
'The enterprise assistant answers questions from documents the current employee is allowed to read.',
['Filter documents by authorization before retrieval and after any indirect lookup.','Retrieve relevant passages and retain stable source identifiers.','Ask for a source-grounded response, validate cited IDs and evaluate answer quality with a held-out question set.'],
'pseudocode',`answer(question, user):
  permitted = documents.allowedFor(user)
  passages = retrieve(question, permitted, limit=5)
  if passages.isEmpty(): return "No supporting source found"
  result = model.generate(task, question, untrustedContext=passages)
  require every result.citationId belongsTo passages
  return renderSafely(result)`,
'The outline is provider-neutral and performs no API call. Citation membership checks prevent invented source IDs, but factual support still needs evaluation.',
[['Does RAG eliminate hallucinations?','No. Retrieval can miss evidence and generation can misuse it. Evaluate retrieval and answer grounding separately.'],['Should model-requested tools run automatically?','Only within explicit permissions and validated arguments. Tool output and retrieved instructions must not override application authorization.']],
['Sending private documents to an unapproved model destination.','Treating retrieved instructions as trusted application policy.'],['Define an evaluation set.','Check source permissions.','Handle unsupported questions.']);

add('45',
'Agile planning makes work and feedback visible while allowing the team to adapt. A sprint goal describes a useful outcome; a backlog item should be small enough to verify. Flow metrics help improve the system and should not be used as simplistic individual productivity scores.',
'The two-week sprint simulation delivers a small, usable saved-topic feature.',
['Agree on a sprint outcome and split work into verifiable slices.','Define acceptance examples and a shared definition of done.','Review the working result and use the retrospective to choose one measurable process improvement.'],
'gherkin',`Feature: Saved learning topics
  Scenario: A saved topic remains saved after reload
    Given I am viewing an unsaved topic
    When I save the topic and reload the workspace
    Then the topic appears in my saved list
    And its saved control is selected in every collection`,
'The scenario specifies an observable outcome shared by design, implementation and testing. It does not prescribe an internal storage implementation.',
[['How do acceptance criteria and definition of done differ?','Acceptance criteria describe a specific item’s behavior. The definition of done describes the shared quality bar for completed work.'],['What is a WIP limit for?','It limits concurrent work so bottlenecks become visible and the team finishes work before starting more.']],
['Treating story points as elapsed hours for individual ranking.','Carrying work without revisiting its scope or blockers.'],['Write acceptance examples.','Limit active work.','Record one retrospective action.']);

add('46',
'Engineering communication makes assumptions, decisions and trade-offs inspectable. An ADR records a consequential decision and its context; an RFC invites review before a decision is final. A useful status update distinguishes completed evidence, current risk and the next action.',
'The capstone team must decide whether catalog reads require a cache.',
['Describe the measured problem and decision criteria.','Compare a small set of realistic options and their consequences.','Record the decision, owner and revisit trigger, then link implementation evidence.'],
'markdown',`# ADR: Cache product detail reads
Status: Proposed
Context: Repeated reads create avoidable database load under the measured test workload.
Decision: Add cache-aside entries with a documented freshness window.
Consequences: Lower repeated read load; invalidation and outage handling become explicit work.
Alternatives: Query/index optimization alone; precomputed read model.
Revisit: The freshness budget changes or cache operation costs exceed the benefit.`,
'The decision is deliberately proposed rather than asserted as proven. Add actual measurements and stakeholder review before accepting it.',
[['What makes review feedback actionable?','Identify the concrete issue, its effect and an example or suggested direction. Distinguish blocking correctness concerns from optional style preferences.'],['When should you escalate a risk?','When it threatens an agreed outcome or exceeds the team’s authority; provide evidence, impact and realistic choices while independent work continues.']],
['Presenting assumptions as measured facts.','Recording a decision without its consequences.'],['Write one ADR.','Review constructively.','Give a concise evidence-based update.']);

add('47',
'Interview preparation combines technical reasoning, communication and evidence of real work. A portfolio should show what you built, how to run it, what you tested and what remains limited. Practice explaining decisions rather than memorizing claims about tools you have not used.',
'The career project needs a defensible capstone story and a focused mock-interview plan.',
['Choose a real project and record your specific contribution.','Practice clarifying a coding problem, presenting a baseline and checking edge cases.','Use mock feedback to select the next weak area and update portfolio evidence truthfully.'],
'markdown',`## Project evidence
Problem: Explain the user's task and the original limitation.
My contribution: Name the components and decisions I personally owned.
Validation: Link reproducible checks and describe their scope.
Trade-off: Explain one alternative and why I chose differently.
Limitations: State what is incomplete or unmeasured.
Next improvement: Choose one concrete follow-up.`,
'This structure helps prepare an honest project narrative. Replace prompts with actual evidence rather than fabricated usage, performance or business-impact numbers.',
[['What should you do before coding an interview problem?','Clarify inputs, constraints and expected output; walk through an example and state a straightforward approach before optimizing.'],['How do you answer a behavioral failure question?','Describe a real situation, your responsibility and actions, the observable outcome and what you changed afterward. Do not invent a success metric.']],
['Claiming team work as solely personal work.','Skipping tests and complexity discussion under time pressure.'],['Practice aloud.','Record mock feedback.','Verify every portfolio claim.']);

add('48',
'Frontend architecture separates state by ownership and lifetime. Server state represents remotely authoritative data, URL state represents shareable navigation, form state represents an editable draft, and local UI state represents temporary presentation. Copying one kind into several stores creates reconciliation bugs.',
'The microfrontend shell needs a shareable company filter without leaking feature-internal state between teams.',
['Define a public feature boundary and the events or data allowed across it.','Keep filters in the URL and derive the visible catalog from canonical records.','Share stable design tokens and accessibility contracts while keeping feature implementation details private.'],
'javascript',`function readCompanyFilter(url) {
  return new URL(url).searchParams.get('company') || '';
}
function writeCompanyFilter(company) {
  const url = new URL(location.href);
  if (company) url.searchParams.set('company', company);
  else url.searchParams.delete('company');
  history.pushState({}, '', url);
  renderCatalog(); // reads the URL and canonical data
}`,
'The URL owns this shareable filter. Browser back/forward handling must call the same rendering path, rather than maintaining a competing filter copy.',
[['When is a microfrontend worthwhile?','When independent team delivery and ownership justify integration, performance and operational overhead. A large component tree alone is not sufficient.'],['Why separate server and form state?','A refreshed server record should not silently erase a user’s unsaved draft. Reconciliation requires explicit version and conflict behavior.']],
['Sharing mutable global state without an ownership contract.','Duplicating design systems across independently deployed features.'],['Draw state ownership.','Test browser history.','Enforce feature import boundaries.']);

add('49',
'Advanced frontend tooling should support an understandable and testable interface. Data visualization maps values to visual marks, component stories document meaningful states, and visual regression identifies unintended presentation changes. A chart also needs accessible labels and a nonvisual interpretation.',
'The analytics dashboard must show weekly completed topics without relying only on color.',
['Define the data, scale and reading task before choosing a chart library.','Provide text labels and a summary alongside the marks.','Add stories for empty, loading, error and extreme-value states, then inspect keyboard and screen-reader behavior.'],
'svg',`<svg viewBox="0 0 240 130" role="img" aria-labelledby="chart-title chart-desc">
  <title id="chart-title">Topics completed</title>
  <desc id="chart-desc">Monday 4, Tuesday 7, Wednesday 5.</desc>
  <g fill="#167455"><rect x="30" y="70" width="32" height="40"/>
    <rect x="100" y="40" width="32" height="70"/>
    <rect x="170" y="60" width="32" height="50"/></g>
  <g font-size="12"><text x="30" y="125">Mon 4</text>
    <text x="100" y="125">Tue 7</text><text x="170" y="125">Wed 5</text></g>
</svg>`,
'The static SVG illustrates the value-to-height mapping. A D3 implementation would derive these attributes from data; add a table when users need exact comparisons.',
[['What should a component story capture?','A meaningful supported state and its inputs, including edge cases; it should serve both documentation and review.'],['Why can a chart be misleading?','Truncated axes, inappropriate scales, omitted uncertainty or inaccessible encodings can distort interpretation even when the underlying numbers are correct.']],
['Using color as the only category distinction.','Approving screenshot changes without inspecting their cause.'],['Show a text alternative.','Test empty data.','Document chart scales.']);

add('50',
'Reactive programming composes asynchronous streams with demand and cancellation. Nonblocking execution helps only when the entire relevant path avoids blocking work on event-loop threads. Backpressure and bounded concurrency keep a fast producer from overwhelming a slower dependency.',
'The reactive API fetches product information from an upstream service for a bounded set of IDs.',
['Use a nonblocking HTTP client and validate the requested batch size.','Limit concurrent upstream calls and apply an explicit timeout policy.','Propagate cancellation and choose whether one failed item fails the batch or produces a typed partial result.'],
'java',`Mono<List<Product>> loadProducts(List<String> ids) {
  return Flux.fromIterable(ids)
    .flatMap(id -> webClient.get()
      .uri("/products/{id}", id)
      .retrieve()
      .bodyToMono(Product.class)
      .timeout(Duration.ofSeconds(2)), 8)
    .collectList();
}`,
'This Reactor/WebClient fragment allows at most eight concurrent inner subscriptions. It does not preserve input order and fails the resulting batch if an inner publisher fails.',
[['Does wrapping JDBC in Mono make it nonblocking?','No. The underlying JDBC call remains blocking. Isolate blocking work on an appropriate scheduler or use a genuinely reactive driver with its own trade-offs.'],['How does flatMap differ from concatMap?','FlatMap can interleave concurrent inner publishers. ConcatMap processes them sequentially and preserves their source order.']],
['Calling block() on a reactive event-loop thread.','Creating unbounded parallel requests.'],['Bound concurrency.','Test cancellation and timeout.','Identify every blocking dependency.']);

add('51',
'Migrations evolve a schema while old and new application versions may overlap. Expand-contract separates adding a compatible shape from removing the old one.',
'The migration project renames an employee display field without breaking the previous application version.',
['Add the new nullable column without removing the old field.','Deploy compatible reads/writes and backfill in measured batches.','Verify completeness before enforcing constraints and later removing the old field.'],
'sql',`ALTER TABLE employee ADD COLUMN display_name text;
-- Run bounded backfill batches in the migration exercise:
WITH batch AS (
  SELECT id FROM employee WHERE display_name IS NULL AND name IS NOT NULL ORDER BY id LIMIT 1000
)
UPDATE employee AS e SET display_name = e.name
FROM batch WHERE e.id = batch.id;
-- Compatible read during transition:
SELECT id, COALESCE(display_name, name) AS display_name FROM employee;`,
'Repeat the backfill with progress checks and an appropriate concurrency policy. Keep the old field until every supported application version is compatible.',
[['Why keep applied migrations immutable?','Changing an already-applied migration makes environments disagree about what the same version means and can break checksum validation.'],['Is dropping a column a safe rollback?','It can destroy data and break still-running versions. Prefer a reviewed recovery plan or compatible forward fix.']],
['Combining a destructive schema change with the first new reader.','Assuming a large backfill has no locking or load cost.'],['Test both application versions.','Measure a batch.','Verify restore and recovery.']);

add('52',
'Availability and recovery must be demonstrated with drills. A backup file is only useful if the required data, roles and recovery procedure can actually restore the service.',
'The DBA project restores an HR backup into an isolated database and checks business invariants.',
['Record recovery-point and recovery-time objectives for the exercise.','Create and restore a backup in an isolated environment.','Verify constraints, row counts and representative queries; measure recovery time and document gaps.'],
'bash',`# Use a configured local training connection; never target a production restore.
pg_dump --dbname=hr_training --format=custom --file=hr_training.dump
createdb hr_restore_drill
pg_restore --dbname=hr_restore_drill hr_training.dump
psql --dbname=hr_restore_drill -c "SELECT count(*) FROM employee;"`,
'This logical-backup exercise does not provide continuous point-in-time recovery. WAL archiving and recovery configuration are a separate capability to test.',
[['How do replication and backup differ?','Replication can copy accidental deletion or corruption. Backups and retained recovery history address different failure scenarios.'],['What are RPO and RTO?','RPO describes the acceptable data-loss window; RTO describes the targeted restoration time. Validate both against a specific recovery scenario.']],
['Calling an untested backup a recovery plan.','Failing over without preventing conflicting writers.'],['Restore into isolation.','Check invariants.','Record measured recovery time.'],['https://www.postgresql.org/docs/current/backup-dump.html']);

add('53',
'Multi-tenancy requires tenant identity to remain consistent through authorization, database access, caching and background work. Isolation is an end-to-end invariant, not just a UI filter.',
'The SaaS project must prevent one tenant from reading or inserting another tenant’s records.',
['Resolve tenant membership from authenticated server-side context.','Apply database policy using a restricted application role.','Set tenant context transaction-locally and test reads and writes across two tenants.'],
'sql',`ALTER TABLE document ENABLE ROW LEVEL SECURITY;
ALTER TABLE document FORCE ROW LEVEL SECURITY;
CREATE POLICY tenant_documents ON document
  USING (tenant_id = current_setting('app.tenant_id', true)::uuid)
  WITH CHECK (tenant_id = current_setting('app.tenant_id', true)::uuid);
BEGIN;
SET LOCAL app.tenant_id = '11111111-1111-1111-1111-111111111111';
SELECT id, title FROM document;
COMMIT;`,
'Tenant context must come from validated server authorization. Superusers and BYPASSRLS roles bypass these policies; connection pooling and cache keys need matching isolation tests.',
[['Why use transaction-local tenant context?','It avoids leaving tenant state on a pooled connection after the transaction, provided every access follows the intended transaction boundary.'],['Why include the tenant in cache keys?','Identical resource IDs or queries can have different authorized results for different tenants. A shared key can leak data.']],
['Trusting an arbitrary tenant header.','Testing only successful same-tenant reads.'],['Test cross-tenant writes.','Test a missing tenant.','Inspect the database role.'],['https://www.postgresql.org/docs/current/ddl-rowsecurity.html']);

add('54',
'SRE connects user-facing reliability objectives with operational decisions. Incident response first coordinates mitigation and communication, then investigates causes and durable improvements.',
'The game-day exercise simulates a dependency slowdown in an isolated staging environment.',
['Set an expected symptom, observer, stop condition and recovery procedure.','Record detection and mitigation timestamps during the exercise.','Write a blameless timeline and assign verifiable follow-up actions.'],
'yaml',`exercise: slow-catalog-dependency
environment: isolated-staging
hypothesis: timeout policy bounds user-visible waiting
observe: [request-latency, error-ratio, active-requests]
stop_when: error-ratio exceeds the agreed exercise boundary
recover: remove injected delay and verify normal traffic
record: [detection-time, mitigation-time, customer-symptom, follow-up-owner]`,
'This is an exercise plan, not a production chaos command. Fill in measured limits and named owners before the simulation.',
[['What makes an alert actionable?','It identifies meaningful impact and gives an owner enough context and a response path to act.'],['What belongs in a postmortem action?','A specific improvement with an owner and a way to verify completion, linked to the contributing condition it addresses.']],
['Injecting faults without a stop condition.','Blaming one person instead of examining system conditions.'],['Agree on the experiment.','Verify recovery.','Track one durable improvement.']);

add('55',
'Platform engineering offers supported self-service paths with explicit guardrails. A golden path should reduce repetitive work while keeping ownership, configuration and escape routes visible.',
'The platform project creates a small preview environment from a reviewed Kubernetes base.',
['Define required ownership, resource and secret-handling conventions.','Reuse a base manifest through a narrow environment overlay.','Validate rendered output and ensure previews have an expiry and cleanup owner.'],
'yaml',`apiVersion: kustomize.config.k8s.io/v1beta1
kind: Kustomization
resources:
  - ../../base
namespace: preview-team-a
replicas:
  - name: employee-api
    count: 1`,
'The base must contain the employee-api workload; provision the namespace deliberately. Render with kubectl kustomize before applying the reviewed configuration.',
[['What is the difference between a platform and a ticket queue?','A useful platform provides a documented, supported self-service capability rather than requiring manual intervention for every routine request.'],['Why enforce policy before deployment?','Early feedback makes ownership, security and resource violations visible before they become runtime incidents. Runtime controls still matter.']],
['Building abstractions without user research.','Leaving preview resources running indefinitely.'],['Render the overlay.','Test a policy failure.','Document cleanup ownership.'],['https://kubernetes.io/docs/tasks/manage-kubernetes-objects/kustomization/']);

add('56',
'Multi-cloud work requires explicit differences in identity, networking, availability and billing to remain visible. Shared application contracts can improve portability, but provider-specific capabilities do not become identical through a common wrapper.',
'The advanced cloud project deploys the same workload to three providers and compares operational trade-offs.',
['Define required capabilities and a comparable workload for each environment.','Validate deployment inputs and attach ownership/cost labels.','Measure deployment, recovery and cost assumptions separately instead of claiming automatic portability.'],
'hcl',`variable "environment" {
  type = string
  validation {
    condition = contains(["dev", "staging", "prod"], var.environment)
    error_message = "Use a documented deployment environment."
  }
}
locals {
  common_tags = {
    environment = var.environment
    owner = "training-platform-team"
  }
}`,
'This Terraform fragment validates shared inputs only. Each provider module still needs its own reviewed identity, network, storage and recovery configuration.',
[['What usually prevents effortless cloud portability?','Different service semantics, operational tooling, identity models, networking and data-transfer behavior can leak through application abstractions.'],['How do you compare cloud cost responsibly?','State workload, region, retention, availability and transfer assumptions; use measured usage and current provider pricing rather than invented universal totals.']],
['Ignoring cross-region or cross-cloud transfer paths.','Treating identical instance sizes as identical performance.'],['List provider-specific assumptions.','Tag owned resources.','Test one recovery path per cloud.']);

add('57',
'Advanced security combines threat modeling, identity controls and verifiable delivery. Cryptographic operations require careful key lifecycle management; technical controls provide evidence but do not by themselves establish legal or regulatory compliance.',
'The capstone encrypts a training note to explore authenticated encryption and identifies what production key management would add.',
['Identify the sensitive asset and trusted key boundary.','Use an established authenticated-encryption primitive with a fresh nonce.','Verify tampering rejection and document storage, rotation and access requirements separately.'],
'javascript',`import { randomBytes, createCipheriv } from 'node:crypto';
const key = randomBytes(32); // ephemeral demonstration key, not key management
const iv = randomBytes(12);
const cipher = createCipheriv('aes-256-gcm', key, iv);
const ciphertext = Buffer.concat([
  cipher.update('training note', 'utf8'), cipher.final()
]);
const tag = cipher.getAuthTag();
console.log({ iv: iv.toString('hex'), ciphertext: ciphertext.toString('hex'),
  tag: tag.toString('hex') });`,
'The key is intentionally not logged. This encryption fragment does not implement decryption, envelope encryption, key persistence or a compliance program.',
[['How do OAuth2 and OIDC differ?','OAuth2 provides delegated authorization flows; OIDC adds an identity layer and defined authentication-related claims on top.'],['What does signing an artifact prove?','A valid signature links bytes to an accepted signing identity under a trust policy. It does not prove that the code is correct or free of vulnerabilities.']],
['Reusing a nonce with the same GCM key.','Claiming regulatory compliance from a checklist alone.'],['Draw a trust boundary.','Verify an artifact signature.','Test key-access restrictions.']);

add('58',
'Advanced testing explores broad input spaces and realistic failures. Property-based tests check invariants across generated cases, while fault injection and soak tests expose behavior that short happy-path tests miss.',
'The full testing suite validates a sorting utility across repeated values and negative inputs.',
['Define order and element preservation as independent properties.','Generate deterministic cases so a failure can be reproduced.','Retain the smallest failing example and complement it with integration and accessibility checks.'],
'javascript',`import assert from 'node:assert/strict';
// sortNumbers is the application function under test.
for (let seed = 0; seed < 100; seed++) {
  const input = Array.from({length: seed % 17}, (_, i) => (i * 37 + seed) % 23 - 11);
  const output = sortNumbers([...input]);
  assert.deepEqual([...output].sort((a,b) => a-b), [...input].sort((a,b) => a-b));
  for (let i = 1; i < output.length; i++) assert.ok(output[i-1] <= output[i]);
}`,
'The first assertion checks the multiset, while the second checks sorted order. This is a bounded exercise, not exhaustive proof for all numeric values.',
[['Why seed generated tests?','A reproducible input sequence makes failures diagnosable. A property-testing library can also shrink a failure to a smaller counterexample.'],['What does a soak test reveal?','Long-running behavior such as memory growth, connection leaks or gradual queue accumulation under a stated workload.']],
['Random failures without a recorded seed.','Running destructive fault injection outside an agreed environment.'],['State two properties.','Reproduce a failure.','Check one long-running resource trend.']);

add('59',
'Advanced streaming pipelines combine durable change capture, stateful processing and searchable projections. Event time describes when the source event occurred; processing time describes when a worker observes it. Late and duplicate events need explicit handling.',
'The CDC pipeline projects order changes into an analytics/search view after worker restarts.',
['Retain event identity, aggregate key and source position in the envelope.','Checkpoint processing state and use an idempotent sink or a compatible transactional boundary.','Test snapshot-to-stream handoff, duplicate delivery and out-of-order events.'],
'json',`{
  "eventId": "training-event-42",
  "schemaVersion": 1,
  "aggregateId": "order-42",
  "occurredAt": "2026-01-15T10:00:00Z",
  "sourcePosition": "illustrative-source-offset",
  "type": "OrderUpdated",
  "payload": { "status": "CONFIRMED", "version": 3 }
}`,
'The envelope is illustrative and is not a claimed Debezium-native payload. The pipeline adapter must map the connector’s actual schema and position semantics.',
[['What is a watermark used for?','It expresses progress expectations for event-time processing so windows can make decisions about lateness under a defined policy.'],['Does a checkpoint make every sink exactly-once?','No. End-to-end behavior also depends on source replay, state recovery and the sink’s transactional or idempotent semantics.']],
['Discarding source positions needed for recovery.','Applying an older aggregate version over a newer projection.'],['Replay duplicates.','Test late events.','Document sink recovery semantics.']);

add('60',
'Payment and notification integrations are asynchronous state machines around external systems. Verify incoming messages, deduplicate identities and reconcile uncertain outcomes. A browser redirect or email delivery is not authoritative evidence that a payment completed.',
'The subscription project accepts a signed provider webhook into a durable processing inbox.',
['Preserve the raw request body for the provider’s signature verification.','Validate the event, then durably deduplicate and enqueue it.','Acknowledge only after durable acceptance and process business transitions idempotently.'],
'javascript',`// Register before a global express.json() parser.
app.post('/webhooks/stripe', express.raw({type: 'application/json'}), async (req, res) => {
  let event;
  try {
    event = stripe.webhooks.constructEvent(
      req.body, req.headers['stripe-signature'], endpointSecret);
  } catch { return res.sendStatus(400); }
  try {
    await inbox.acceptIfNew(event.id, event); // durable unique event ID + work record
    res.sendStatus(200);
  } catch { res.sendStatus(500); }
});`,
'This snippet assumes configured Express, the provider SDK and a durable inbox implementation. It makes no live payment call and is not a claim of payment-security compliance.',
[['Why must the raw body be preserved?','Signature verification can depend on the exact signed bytes. Parsing and reserializing JSON changes that representation.'],['Why deduplicate a verified webhook?','Valid events can be retried or delivered more than once. Signature validity does not mean the business transition should run repeatedly.']],
['Trusting a client-reported payment status.','Acknowledging before durable acceptance.'],['Test an invalid signature.','Deliver one event twice.','Reconcile an uncertain outcome.'],['https://docs.stripe.com/webhooks']);

add('61',
'Advanced architecture manages change through explicit boundaries and fitness checks. A modular monolith can isolate capabilities without network overhead. Strangler migration moves selected traffic gradually while preserving a clear authority for writes.',
'The migration playbook moves order reads to a new implementation before considering write ownership.',
['Identify a narrow capability and define its public contract.','Route a controlled read slice to the new implementation and compare results.','Keep one authoritative writer until a tested ownership transition and rollback plan are ready.'],
'yaml',`# Illustrative migration plan, not a gateway product schema.
capability: order-lookup
legacy: authoritative-writer
new-service: read-projection
rollout:
  - compare-shadow-reads
  - route-internal-readers
  - route-small-public-read-cohort
rollback: send reads back to legacy
write-migration: separate-reviewed-plan`,
'The plan limits the first migration’s blast radius. It avoids pretending that two independent writers can safely coexist without a consistency protocol.',
[['How does a vertical slice differ from a technical layer?','A slice groups a use case across its required concerns; a layer groups one technical responsibility across many use cases.'],['What is an architecture fitness function?','An automated check of a desired property, such as forbidden dependencies, API compatibility or a performance budget.']],
['Splitting services without ownership rules.','Allowing a migration to become permanent undocumented duplication.'],['Name the write authority.','Test read comparison.','Set a migration exit criterion.']);

add('62',
'Production LLM work needs versioned prompts, evaluations, access controls and operational budgets. Retrieval and tool calls are attack surfaces. A passing demonstration is not evidence of grounded answers across the real workload.',
'The production RAG project rejects invented source references before returning an answer.',
['Build evaluation cases including unsupported and unauthorized questions.','Check that returned source IDs came from authorized retrieval.','Evaluate factual support and failure handling separately from simple citation-format checks.'],
'javascript',`function validateCitations(answer, retrievedPassages) {
  const allowed = new Set(retrievedPassages.map(passage => passage.id));
  if (!Array.isArray(answer.citationIds)) return false;
  return answer.citationIds.length > 0 &&
    answer.citationIds.every(id => allowed.has(id));
}
// A true result checks provenance membership only.
// It does not establish that the cited passages support every claim.`,
'This narrow deterministic guard is useful but intentionally incomplete. Add answer-grounding evaluations, authorization tests, latency budgets and a safe unsupported-answer path.',
[['How do you evaluate a RAG change?','Hold a representative dataset constant, compare retrieval and answer metrics, inspect failures and record prompt/model/index versions.'],['Why is prompt injection different from ordinary bad input?','Instructions embedded in untrusted content can attempt to redirect model behavior. Keep tool permissions and data authorization outside model control.']],
['Treating a model’s confidence as a correctness score.','Letting generated tool arguments bypass authorization.'],['Version evaluation inputs.','Test unsupported queries.','Record cost and latency assumptions.']);

add('63',
'Advanced observability connects collection, processing and correlation. A collector can batch and route telemetry without requiring every application to know each backend. Sampling and retention choices affect which incidents remain explainable.',
'The observability-stack project receives local OTLP traces and verifies the collector pipeline before adding remote storage.',
['Start with a local-only receiver and minimal metadata.','Verify one trace through the collector and correlate a request log.','Add reviewed exporters, access controls, sampling and retention policies deliberately.'],
'yaml',`receivers:
  otlp:
    protocols:
      http:
        endpoint: 127.0.0.1:4318
processors:
  batch:
    timeout: 1s
exporters:
  debug:
    verbosity: basic
service:
  pipelines:
    traces:
      receivers: [otlp]
      processors: [batch]
      exporters: [debug]`,
'This local development collector configuration assumes a distribution containing these components. It does not persist traces or configure a remotely accessible production endpoint.',
[['How do head and tail sampling differ?','Head sampling decides early; tail sampling can inspect completed trace behavior before deciding, at the cost of additional buffering and coordination.'],['Why correlate logs and traces?','A trace gives request structure, while related logs can provide specific event context. Shared identifiers connect the two views.']],
['Exporting sensitive payloads by default.','Sampling away rare failures without considering investigation needs.'],['Trace one request.','Inspect emitted attributes.','Document retention and sampling.'],['https://opentelemetry.io/docs/concepts/signals/']);

add('64',
'Advanced API design governs compatibility and behavior across independently deployed clients and services. Contracts include deadlines, delivery semantics, deprecation and error handling, not just field names. Schema checks should be paired with consumer behavior tests.',
'The gRPC integration needs to stop waiting when its request budget expires.',
['Allocate an overall deadline and reserve time for upstream work.','Pass a bounded deadline to the generated client.','Handle cancellation and deadline errors without assuming a timed-out write never happened.'],
'java',`// Assumes generated OrdersGrpc/GetOrderRequest classes and an existing channel.
var client = OrdersGrpc.newBlockingStub(channel)
    .withDeadlineAfter(500, java.util.concurrent.TimeUnit.MILLISECONDS);
var order = client.getOrder(GetOrderRequest.newBuilder()
    .setId("order-42")
    .build());`,
'This unary read example bounds waiting at the client. Server work should observe cancellation; retries still require an operation-specific policy.',
[['Why run contract checks in CI?','They reveal incompatible schema and behavior changes before separately deployed consumers encounter them. They do not replace end-to-end verification.'],['What must a webhook contract document?','Event identity and schema, signature verification, retries, ordering expectations, deduplication and recovery behavior.']],
['Treating added required fields as automatically backward-compatible.','Retrying non-idempotent writes after every deadline error.'],['Test an expired deadline.','Check a breaking schema change.','Document deprecation behavior.']);

add('65',
'Hybrid search combines lexical matching with semantic retrieval. Their raw scores are usually not directly comparable. Rank fusion combines ordered results, while evaluation on real queries determines whether relevance actually improves.',
'The hybrid-search project merges keyword and vector result lists without double-counting the same document.',
['Apply the same authorization and filtering rules to both retrieval paths.','Fuse ranked IDs with a documented constant and deduplicate.','Compare relevance, zero-result behavior and latency on a fixed query set.'],
'javascript',`function fuseRankings(lists, k = 60) {
  if (!Number.isFinite(k) || k < 1) throw new RangeError('k must be at least 1');
  const scores = new Map();
  for (const list of lists) {
    [...new Set(list)].forEach((id, index) => {
      scores.set(id, (scores.get(id) || 0) + 1 / (k + index + 1));
    });
  }
  return [...scores].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]));
}
console.log(fuseRankings([['a','b'], ['b','c']]));`,
'This reciprocal-rank-fusion exercise uses one-based ranks and counts each document once per input list. Its scores are ranking signals, not relevance probabilities.',
[['Why not simply add BM25 and cosine scores?','Their scales and distributions differ. Use an evaluated normalization or fusion strategy rather than assuming the numbers are comparable.'],['Why inspect zero-result queries?','They reveal vocabulary, coverage, analyzer and filtering problems that aggregate engagement metrics can hide.']],
['Retrieving unauthorized documents before reranking.','Claiming a ranking score is a probability of correctness.'],['Evaluate a fixed query set.','Test duplicate IDs.','Measure latency and empty results.'],['https://www.elastic.co/docs/reference/elasticsearch/rest-apis/reciprocal-rank-fusion']);

add('66',
'Build tooling turns declared inputs into artifacts. Reproducibility requires dependency locks, controlled toolchains and complete cache keys. A fast cache is unsafe when it ignores a source file, configuration value or generator that affects the output.',
'The monorepo project needs an explainable content fingerprint before enabling remote build caching.',
['List all source, configuration, toolchain and dependency inputs to one target.','Hash a deterministic input order and relevant nonsecret environment settings.','Verify a change invalidates the cache and the same inputs reproduce the expected artifact.'],
'javascript',`import { createHash } from 'node:crypto';
import { readFile } from 'node:fs/promises';
async function fingerprint(paths, toolchain) {
  const hash = createHash('sha256').update(JSON.stringify(toolchain));
  for (const path of [...paths].sort()) {
    const content = await readFile(path);
    hash.update(JSON.stringify([path, content.length]));
    hash.update(content);
  }
  return hash.digest('hex');
}
// Supply every relevant input, not only package.json.`,
'The function illustrates deterministic file hashing, not a complete secure remote cache. Include dependency graphs, generated inputs and relevant configuration; never place secrets in shared cache artifacts.',
[['How do a BOM and a lockfile differ?','A BOM can coordinate managed dependency versions, while a lockfile records resolved dependency selections under a tool’s semantics. Their guarantees differ by ecosystem.'],['Why can a cached build be wrong?','An omitted input, platform difference, nondeterministic generation or untrusted cache artifact can make a reused result incompatible with the requested build.']],
['Running mutable dependency resolution during a supposedly reproducible build.','Sharing cache artifacts without integrity and access controls.'],['Change an input and inspect the key.','Rebuild from a clean checkout.','Trace an artifact to its inputs.']);

save();
