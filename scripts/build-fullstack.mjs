import { readFile, writeFile, mkdir } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createHash } from 'node:crypto';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const data = resolve(root, 'dsa/data');
const slug = value => String(value).normalize('NFKD').toLowerCase().replace(/\+/g, ' plus ').replace(/#/g, ' sharp ').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'topic';

/** A comma inside parentheses is part of the supplied topic, not a new topic. */
export function splitTopics(value) {
  const result = []; let depth = 0, start = 0;
  for (let index = 0; index < value.length; index++) {
    const character = value[index];
    if ('([{'.includes(character)) depth++;
    else if (')]}'.includes(character)) depth = Math.max(0, depth - 1);
    else if ((character === ',' || character === ';') && depth === 0) {
      if (value.slice(start, index).trim()) result.push(value.slice(start, index).trim());
      start = index + 1;
    }
  }
  if (value.slice(start).trim()) result.push(value.slice(start).trim());
  return result;
}

// These are authored learning explanations, never attributed to the outline's author.
// A shared module example is attached lazily by app/fullstack.js, rather than copied
// thousands of times or falsely presented as a separate example for every term.
const modulePurposes = [
  'Design begins with evidence about people and their tasks. Turn research into a testable flow, use reusable visual components, and validate the prototype before implementation.',
  'A browser resolves a host name, opens a connection, sends a request and interprets the response. Trace this path to distinguish network, server, browser and security failures.',
  'HTML expresses the meaning and relationships of a document. Choose native elements with appropriate labels so browsers, search engines and assistive technology can interpret the same content.',
  'CSS computes styles through the cascade, then lays out and paints boxes. Separate content structure from layout rules and test the result at different viewport and text sizes.',
  'JavaScript evaluates expressions and functions synchronously, while browser events and asynchronous completions schedule later work. Make state transitions explicit and handle rejected asynchronous operations.',
  'TypeScript checks a program before execution and removes its types from the emitted JavaScript. Model valid states precisely and validate untrusted runtime data instead of relying on type assertions.',
  'React derives a view from props and state. Keep a single owner for shared state, render components as pure calculations, and reserve effects for synchronizing with systems outside React.',
  'Next.js combines routing and rendering with server and client execution boundaries. Decide where code runs, which data can be cached, and how a user mutation refreshes the rendered result.',
  'Node.js runs JavaScript outside a browser and exposes operating-system and network APIs. Avoid blocking the event loop, bound resource usage, and explicitly handle process and stream errors.',
  'Express runs request handlers through an ordered middleware pipeline. Validate incoming data, delegate business rules to services, and return consistent status codes and error bodies.',
  'MongoDB stores BSON documents in collections. Model documents around access patterns, create selective indexes, and choose deliberately between embedded data and references.',
  'Java programs combine typed values, objects and methods on the JVM. Specify ownership and invariants, use collection contracts correctly, and close resources and coordinate threads explicitly.',
  'An algorithm transforms an input while preserving an invariant. Select a data structure around required operations, reason about time and space growth, and test empty, boundary and adversarial inputs.',
  'A Java web request passes through server-managed components and database access code. Separate request handling, domain behavior and persistence, and release connections even when operations fail.',
  'Relational databases store rows under schema constraints. Write queries in terms of sets and relationships, use transactions for related changes, and inspect query plans before adding indexes.',
  'An ORM maps object state to relational rows inside a persistence context. Understand entity identity and transaction boundaries, and inspect generated SQL to avoid hidden extra queries.',
  'Spring creates and wires application objects from configuration. Keep dependencies explicit, understand bean lifetime, and place transaction and other cross-cutting boundaries around coherent operations.',
  'Spring MVC maps HTTP requests to controller methods and converts values into responses. Validate the transport contract separately from business rules and centralize predictable error handling.',
  'Spring Boot assembles a Spring application with conditional configuration and operational defaults. Inspect effective configuration, separate environments, and verify health, shutdown and integration behavior.',
  'Spring Data JPA builds repository operations on a persistence context. Keep query intent explicit and test pagination, relationship fetching and transaction behavior against the actual database.',
  'Authentication establishes identity and authorization evaluates permission. Follow the security filter chain, verify credentials or tokens server-side, and test denied access as well as successful requests.',
  'A full-stack feature is a contract across user interface, HTTP API, identity and persistence. Carry one user action through these layers, including validation, loading, success and failure states.',
  'A useful test specifies observable behavior with controlled inputs and independent assertions. Balance fast unit feedback with realistic integration and end-to-end checks at important boundaries.',
  'Real-time delivery keeps a long-lived communication channel or event stream. Define connection state, authorization, reconnection and duplicate-event handling so interrupted clients can recover.',
  'Kafka stores ordered records in partition logs. Producers choose partitions and acknowledgment behavior; consumer groups divide partitions and track offsets, so failure recovery depends on processing and commit order.',
  'A message broker routes messages through exchanges or destinations to consumers. Acknowledgment, redelivery and dead-letter behavior determine reliability; consumers must tolerate duplicate deliveries.',
  'A cache keeps a reusable copy to reduce repeated work. Define keys, freshness, expiry and invalidation, and ensure the application remains correct when cached values disappear or become stale.',
  'A search engine builds inverted indexes from analyzed documents. Mapping and analyzers control what is searchable; query clauses and scoring determine which matching documents rank first.',
  'A design pattern names a recurring design problem and a collaboration that addresses it. State the forces and trade-offs before adding indirection; a pattern is useful only when it reduces a real change or coordination cost.',
  'Design principles guide how responsibilities and dependencies are divided. Judge a change by cohesion, coupling, testability and the concrete cost of future changes rather than by the number of abstractions.',
  'Clean architecture places business policy inside a dependency boundary. Application use cases depend on domain behavior and abstract ports; infrastructure implements those ports at the edge.',
  'Hexagonal architecture separates the application core from input and output adapters. Express interactions as ports so the same use case can be driven by HTTP or tests without depending on a database or broker.',
  'Domain-driven design models business language and invariants within bounded contexts. Define aggregate boundaries around consistency rules and translate explicitly when models cross context boundaries.',
  'System design connects requirements to capacity, components, storage and failure behavior. Estimate scale, choose a simple baseline, then explain bottlenecks, consistency and operational trade-offs.',
  'Microservices divide a system into independently operated services around coherent boundaries. Remote calls introduce partial failure, so design ownership, contracts, timeouts, deployment and data consistency together.',
  'Distributed systems coordinate independent machines over unreliable networks. Distinguish unavailable nodes from delayed responses, specify consistency requirements, and reason about retries and concurrent updates.',
  'An API is a versioned contract between independently changing consumers and providers. Specify schemas, errors, pagination, authentication and compatibility, and validate both sides of the boundary.',
  'A container image packages an application and its runtime filesystem; a running container adds isolated processes and networking. Build reproducibly, persist data outside disposable containers, and run with limited privileges.',
  'Kubernetes reconciles declared desired state through controllers. Connect workloads to services and configuration, set resource and health requirements, and inspect events when observed state differs from the specification.',
  'A delivery pipeline turns a versioned change into a verified artifact and deployment. Keep credentials scoped, promote identifiable artifacts, and make rollbacks and deployment health checks explicit.',
  'Cloud services trade infrastructure work for provider-managed capabilities and usage costs. Design identity, network boundaries, availability zones, durable storage and deployment recovery before choosing service names.',
  'Observability uses emitted signals to answer questions about a running system. Correlate structured logs, metrics and traces around user requests and alert on measurable service impact.',
  'Performance engineering starts with a repeatable workload and measurement. Locate the limiting resource, change one cause, and compare latency distributions, throughput and resource consumption under the same conditions.',
  'Application security reduces concrete threats across inputs, identity, data and dependencies. Enforce trust boundaries on the server and verify protections with reproducible, authorized tests.',
  'An AI feature combines a probabilistic model with deterministic application controls. Ground retrieved context, validate tool inputs and outputs, protect sensitive data, and evaluate quality and failure cases.',
  'Agile delivery uses short feedback cycles to inspect outcomes and adapt scope. Make work visible, define acceptance criteria and limits, and use reviews and retrospectives to improve the next iteration.',
  'Engineering communication makes context, decisions and consequences available to another person. Choose a clear audience and action, separate evidence from assumptions, and record decisions where collaborators can find them.',
  'Interview and career preparation translates real work into explainable evidence. Practice a structured technical explanation, show projects you can defend, and distinguish your contribution from team outcomes.',
  'Frontend architecture divides ownership, rendering and state boundaries as an application grows. Define public interfaces, dependency rules and loading boundaries before introducing independent deployments or additional tools.',
  'Frontend tools improve the feedback loop for visual behavior, accessibility, builds and runtime behavior. Connect each tool to a repeatable check and an actionable result rather than adding it without a workflow.',
  'Reactive backend processing represents asynchronous sequences and coordinates demand. Keep blocking work away from non-blocking event loops and verify cancellation, backpressure, resource cleanup and error propagation.',
  'Database migrations evolve a persisted schema through ordered, versioned changes. Preserve compatibility while old and new application versions coexist, and rehearse backup, rollout and recovery on realistic data.',
  'Database operations balance query workload, durability and recovery requirements. Test replication and failover behavior, measure lag and contention, and prove restore procedures rather than assuming backups are usable.',
  'A multi-tenant system shares infrastructure while enforcing tenant boundaries. Resolve tenant identity from trusted context and apply it consistently to authorization, queries, caches, jobs and operational evidence.',
  'SRE defines reliability in terms of user-facing service objectives. Detect impact, coordinate an incident, restore service, and use a blameless review to reduce repeated failure and operational toil.',
  'Platform engineering provides supported paths for building and operating software. Automate repeatable workflows with policy, identity, artifact integrity and cost visibility while retaining a clear escape path for unusual needs.',
  'Advanced cloud design combines service identity, private networking, event delivery and recovery. Compare service behavior and operational constraints across providers instead of assuming similarly named products are interchangeable.',
  'Security governance connects identified threats to controls and verifiable evidence. Scope the system and data first; apply identity, key, supply-chain and review controls appropriate to that scope.',
  'Advanced testing targets failure modes that example-based unit tests miss. Control environment and test data, vary inputs and failure conditions, and retain enough evidence to reproduce and diagnose a failure.',
  'Streaming systems move and transform events continuously. Specify ordering, state, checkpoints, schemas, backpressure and replay behavior so the pipeline can recover without silently losing or duplicating effects.',
  'External integrations cross ownership and trust boundaries. Authenticate callbacks, use idempotency and bounded retries, track provider responses, and separate acceptance of a request from final delivery or settlement.',
  'Advanced architecture makes system boundaries and migration decisions explicit. Model quality attributes and change scenarios, constrain dependencies, and use incremental transitions with measurable fitness checks.',
  'Production AI requires evaluation, versioning, security and operational feedback around model calls. Track prompts, retrieval and model configuration alongside quality, latency, cost and failure evidence.',
  'An observability pipeline collects, transforms, stores and correlates telemetry. Control signal volume and retention, propagate context, and make alerts actionable with ownership and runbook references.',
  'Advanced API design manages many consumers, teams and protocols over time. Govern schemas and compatibility, document delivery guarantees, and test contract and failure behavior at each composition boundary.',
  'Advanced search combines retrieval methods, ranking and query feedback. Evaluate relevance on a representative query set and monitor zero-result and misleading-result cases before optimizing the retrieval pipeline.',
  'Build tooling transforms a versioned source tree into reproducible artifacts. Declare dependency and task graphs, validate caches, pin resolution where necessary, and automate releases with traceable versions.'
];

const definitions = {
  'Empathize': 'Observe and interview people to understand their goals, constraints and workarounds before choosing a solution.',
  'Define': 'Turn research evidence into a focused problem statement with a clear user, need and success criterion.',
  'Ideate': 'Generate alternative solutions before evaluating them, so the first plausible design does not become the only option considered.',
  'Prototype': 'Build a low-cost representation of an interaction to test an assumption before committing to production implementation.',
  'Test': 'Compare an observed outcome with an explicit expectation, recording the input, result and evidence needed to reproduce the finding.',
  'Double Diamond': 'Separate discovery from problem definition, then explore solutions before converging on a validated delivery choice.',
  'Design Sprint': 'A time-boxed collaboration that frames a problem, chooses a solution hypothesis, builds a prototype and tests it with users.',
  'Personas': 'Research-backed descriptions of user groups that summarize goals and constraints; they should reflect evidence rather than invented stereotypes.',
  'Journey Maps': 'Visualize the steps, touchpoints and friction a person encounters while pursuing a goal across a service.',
  'Auto Layout': 'Describe spacing, alignment and sizing rules for a Figma frame so child layers adapt when content or container size changes.',
  'Components': 'Reusable units with an explicit interface; keep variable inputs separate from the behavior or structure shared by all instances.',
  'Variants': 'Related component configurations grouped into a component set, allowing a design to express controlled differences such as size or interaction state.',
  'Design Tokens': 'Named values for design decisions such as color, spacing and typography that can be reused across design tools and implementation.',
  'DNS': 'The Domain Name System resolves names into records such as IP addresses; caching and TTL affect when a changed record becomes visible.',
  'Client-Server': 'A client requests a capability or resource from a server, which processes the request and returns a response under a defined protocol.',
  'HTTP/HTTPS': 'HTTP defines request and response semantics; HTTPS carries HTTP over TLS to protect confidentiality and integrity in transit.',
  'TCP/IP': 'IP routes packets between addresses; TCP builds a reliable ordered byte stream over an IP network using sequencing, acknowledgments and retransmission.',
  'CORS': 'Cross-Origin Resource Sharing lets a server opt into browser access from another origin through response headers; it does not replace authentication or server authorization.',
  'CSP': 'Content Security Policy restricts which sources and execution mechanisms a browser may use, reducing the impact of script injection when configured appropriately.',
  'XSS': 'Cross-site scripting occurs when untrusted data becomes executable content in a browser. Context-appropriate output encoding and safe DOM APIs preserve the data/code boundary.',
  'CSRF': 'Cross-site request forgery abuses a browser automatically attaching credentials to an unwanted request. SameSite cookies, anti-CSRF tokens and origin checks help protect state-changing operations.',
  'SQL Injection': 'SQL injection occurs when data changes the structure of a database command. Parameterized queries bind data separately from SQL syntax.',
  'REST': 'Represent resources through stable identifiers and HTTP semantics, using method, status and representation contracts consistently.',
  'GraphQL': 'A typed query language and execution model in which clients select fields from a schema and resolvers obtain their values.',
  'gRPC': 'An RPC framework commonly using Protocol Buffers for service contracts and HTTP/2 transport, supporting unary and streaming calls.',
  'WebSocket': 'A persistent, bidirectional connection established through an HTTP upgrade, suitable when both peers need to send events without a new request each time.',
  'SSE': 'Server-Sent Events streams text events from a server over HTTP; the browser EventSource client supports reconnection, while client commands use separate requests.',
  'Semantic Elements': 'HTML elements such as nav, main, article and button communicate document roles and native behavior instead of depending only on visual appearance.',
  'SEO': 'Search engine optimization improves the ability to discover and interpret useful content through meaningful structure, crawlable pages, descriptive metadata and good user experience.',
  'ARIA': 'Accessible Rich Internet Applications attributes describe roles, names and states for assistive technology when native HTML semantics do not already provide them.',
  'Focus Management': 'Move and restore keyboard focus deliberately when interaction context changes, while keeping the normal tab order predictable and focus visibly apparent.',
  'Service Workers': 'Event-driven scripts that can intercept requests within a scope and manage cached responses; lifecycle and cache versioning determine update and offline behavior.',
  'Specificity': 'A selector-weight comparison used within the cascade when competing declarations have the same relevant origin, importance and layer priority.',
  'Box Model': 'An element occupies content, padding, border and margin areas; box-sizing determines whether declared dimensions include padding and border.',
  'Flexbox': 'A one-dimensional layout system that distributes items along a main axis and aligns them along a cross axis.',
  'Grid': 'A two-dimensional layout system that positions items in defined or implicit rows and columns.',
  'Closures': 'A function retains access to the lexical environment in which it was created, even after the outer function has returned.',
  'Currying': 'Transform a function of several arguments into a sequence of functions that each accept part of the arguments.',
  'Memoization': 'Reuse a previously computed result for the same input, choosing a cache key, lifetime and memory bound that fit the function.',
  'Prototype Chain': 'JavaScript property lookup searches an object and then its linked prototypes until it finds the property or reaches null.',
  'Destructuring': 'Extract selected values from arrays or properties from objects into bindings, with optional defaults and renamed bindings.',
  'Event Loop': 'The runtime completes current synchronous work, then schedules queued asynchronous continuations and events; blocking work delays other callbacks.',
  'Promises': 'A promise represents a pending operation that settles once as fulfilled or rejected; returned promises chain completion and propagate errors.',
  'async/await': 'An async function returns a promise; await suspends that function until an awaited value settles without blocking the entire JavaScript runtime.',
  'AbortController': 'An object that produces an AbortSignal so supporting operations can observe and respond to a shared cancellation request.',
  'Delegation': 'Handle bubbling events on a shared ancestor and inspect the originating target, avoiding a separate listener for every dynamic child.',
  'IndexedDB': 'A browser database with asynchronous transactions, object stores and indexes for structured local data larger or more complex than simple key/value preferences.',
  'Garbage Collection': 'The runtime reclaims memory no longer reachable by the program; retaining references can prevent collection even when the application no longer needs the data.',
  'Type Guards': 'Runtime checks whose control-flow information narrows a TypeScript value to a more specific type.',
  'Generics': 'Type parameters express relationships between inputs, outputs and containers without discarding their concrete types.',
  'Discriminated Unions': 'A union of variants sharing a literal tag, allowing a program to narrow to the correct fields after checking that tag.',
  'JSX': 'Syntax that compiles to element creation expressions; JavaScript expressions inside braces compute values used to describe a UI tree.',
  'Props': 'Inputs passed from a parent component to a child. Treat them as read-only and send user intent back through callbacks when ownership remains with the parent.',
  'State': 'A representation of information that changes over time; each transition should preserve the invariants expected by the rest of the system.',
  'useState': 'A React hook that stores component state and provides a setter that schedules a new render with the next value.',
  'useEffect': 'A React hook for synchronizing a component with an external system after rendering; dependencies and cleanup determine when that synchronization repeats or stops.',
  'useContext': 'A React hook that reads the closest provider value for a context and subscribes the component to changes in that value.',
  'useReducer': 'A React hook that centralizes state transitions in a reducer receiving the current state and an action.',
  'useRef': 'A React hook that retains a mutable reference across renders without triggering rendering when current changes.',
  'useMemo': 'A React hook that may reuse a calculated value while its dependencies remain equal; it is a performance optimization rather than a correctness guarantee.',
  'useCallback': 'A React hook that may preserve a function identity between renders until a dependency changes.',
  'Redux Toolkit': 'A set of Redux utilities for configuring a store, defining slices and writing predictable action-driven state updates.',
  'Optimistic Updates': 'Show a predicted result before a remote mutation finishes, then reconcile or roll back when the server returns the authoritative outcome.',
  'Server Components': 'Components executed on the server to produce a serializable UI result, keeping server-only data access and dependencies outside client bundles.',
  'Middleware': 'An ordered function in a processing pipeline that can inspect, transform, pass on or terminate a request or event.',
  'Idempotency': 'Repeating the same logical operation has the same intended effect as performing it once, often implemented with a stable operation identifier.',
  'Transactions': 'A database boundary that groups changes into an atomic unit with defined isolation and durability behavior.',
  'ACID': 'Atomicity, consistency, isolation and durability describe transaction guarantees; the database configuration and isolation level determine their concrete behavior.',
  'Indexes': 'Auxiliary data structures that accelerate selected lookup and ordering operations while adding write, storage and maintenance cost.',
  'Normalization (1NF-BCNF)': 'Relational normalization uses dependencies to reduce update anomalies by assigning facts to suitable tables; each normal form imposes stronger structural conditions.',
  'INNER': 'An inner join returns combinations of rows for which the join condition is true on both sides.',
  'LEFT/RIGHT': 'An outer join preserves every row on its selected side and fills columns from an unmatched opposite side with null.',
  'FULL OUTER': 'A full outer join preserves matching combinations and unmatched rows from both inputs, using null for the missing side.',
  'CROSS': 'A cross join produces every combination of rows from its inputs; the result cardinality is their row-count product.',
  'Self': 'A self join references the same table through different aliases to compare related rows, such as an employee and their manager.',
  'Window Functions': 'Compute a value across related rows without collapsing them into a single grouped result; partition and ordering clauses define the window.',
  'IoC': 'Inversion of control delegates object construction and lifecycle coordination to a container or framework instead of having application objects orchestrate everything themselves.',
  'DI': 'Dependency injection supplies an object with its collaborators from outside, keeping construction separate from behavior and making boundaries easier to test.',
  'N+1': 'An N+1 query pattern performs one query for a collection followed by another query for each element, often caused by relationship loading.',
  'JWT': 'A JSON Web Token carries claims in an encoded format. A signed token must have its signature and relevant claims verified; encoding alone provides no confidentiality.',
  'AuthN vs AuthZ': 'Authentication establishes who a caller is; authorization decides whether that caller may perform a particular operation on a particular resource.',
  'RBAC': 'Role-based access control grants permissions through assigned roles, with server-side enforcement at the protected operation.',
  'ABAC': 'Attribute-based access control evaluates policies using attributes of the subject, resource, action and environment.',
  'Partitions': 'A Kafka partition is an ordered append-only log. Ordering is local to a partition, so the record key and partition strategy affect processing guarantees.',
  'Offsets': 'A Kafka offset identifies a record position within a partition; committing consumer progress determines where processing resumes after restart.',
  'Consumer Groups': 'Kafka consumers sharing a group divide subscribed partitions among active members; rebalancing changes assignment when membership changes.',
  'Backpressure': 'A downstream component communicates or enforces its capacity so an upstream producer does not create an unbounded queue of work.',
  'Cache-Aside': 'The application checks the cache before loading from the authoritative store and populates the cache after a miss; write paths must also define invalidation.',
  'TTL': 'Time to live bounds how long an entry is retained or considered fresh; expiration can reduce stale data but does not by itself guarantee consistency.',
  'Circuit Breaker': 'Temporarily stop calls to a dependency after a failure threshold, then probe recovery so repeated failures do not consume all caller resources.',
  'Retry': 'Repeat a failed operation only for suitable transient failures, using limits, backoff and idempotent effects to avoid amplifying an outage.',
  'Outbox': 'Record an outgoing event in the same local transaction as the business change, then publish it separately with duplicate-safe delivery.',
  'CQRS': 'Command Query Responsibility Segregation separates models for changing state from models for reading it; separate storage is an optional further decision.',
  'Event Sourcing': 'Persist domain events as the source of state and reconstruct a projection by applying them in order; schema evolution and replay behavior are central design concerns.',
  'Saga': 'Coordinate a multi-step distributed workflow through local transactions and compensating actions rather than one global database transaction.',
  'Dockerfile': 'A versioned build recipe whose instructions create image layers; dependency ordering, context size and base images affect reproducibility and caching.',
  'Pods': 'The smallest Kubernetes scheduling unit, containing one or more cooperating containers that share networking and selected storage.',
  'Deployments': 'Kubernetes controllers that manage replicated Pods through ReplicaSets and coordinate declarative rollout and rollback of workload revisions.',
  'ConfigMaps': 'Kubernetes objects for non-secret configuration data that workloads can consume as environment values or files.',
  'Secrets': 'Sensitive configuration that requires controlled access, protected storage and careful handling in logs, images and deployment workflows.',
  'HPA': 'The Kubernetes Horizontal Pod Autoscaler adjusts a workload replica count using configured metrics and scaling policies.',
  'SLO': 'A service-level objective sets a target for a measured user-facing reliability indicator over a defined time window.',
  'SLI': 'A service-level indicator is a precisely defined measurement of service behavior, such as the fraction of successful requests under a latency threshold.',
  'Error Budgets': 'The permitted amount of unreliability implied by an SLO, used to guide decisions about delivery pace and reliability work.',
  'Embeddings': 'Numeric vectors representing items in a learned space so similarity can be approximated with a distance or similarity function.',
  'Chunking': 'Split source documents into retrieval units that balance semantic coherence, context limits and the ability to cite relevant evidence.',
  'Prompt Injection': 'Untrusted content attempts to redirect a model beyond the intended task. Keep instruction and data boundaries explicit and constrain privileged tools outside the model.',
  'RRF': 'Reciprocal Rank Fusion combines ranked result lists by summing a function of each document rank rather than assuming different retrieval scores share a scale.',
  'HNSW': 'Hierarchical Navigable Small World graphs support approximate nearest-neighbor retrieval by navigating a multi-level proximity graph.',
  'Idempotency Keys': 'Stable client-supplied operation identifiers let a provider recognize a retried request and reuse the result instead of repeating its business effect.',
  'Webhooks': 'A provider sends an HTTP callback when an event occurs. Verify authenticity, acknowledge promptly, and process duplicate or reordered deliveries safely.',
  'Feature Flags': 'Runtime controls separate deployment of code from activation of behavior; define ownership and removal plans so temporary flags do not become permanent complexity.'
};

function explanation(topic, module, submodule) {
  const specific = definitions[topic];
  if (specific) return specific;
  return `${topic} is a study focus within ${submodule.title} in ${module.title}. ${modulePurposes[Number(module.number)]}`;
}

export function parseFullStack(source) {
  const lines = source.split(/\r?\n/), modules = []; let current = null;
  lines.forEach((line, index) => {
    const heading = line.match(/Module (\d{2})\s+[—-]\s+(.+)$/);
    if (heading) {
      current = { id: `fullstack-module:${heading[1]}`, number: heading[1], title: heading[2].trim(), order: modules.length, sourceLine: index + 1, submodules: [], projects: [], sourceOutline: [line] };
      modules.push(current); return;
    }
    if (!current) return;
    if (/Senior Engineer Competency Matrix/.test(line)) { current = null; return; }
    if (/Advanced & Supplementary Modules/.test(line) || /^These modules complete/.test(line)) return;
    current.sourceOutline.push(line);
    const numbered = line.match(/^(\d{2}-\d{2})\s+([^\t]+)\t(.+)$/);
    const layer = current.number === '21' && line.match(/^(Frontend|Backend|Integration)\t(.+)$/);
    if (numbered || layer) {
      const id = numbered ? numbered[1] : `21-${String(current.submodules.length + 1).padStart(2, '0')}`;
      const title = numbered ? numbered[2].trim() : layer[1];
      const topicText = numbered ? numbered[3] : layer[2];
      current.submodules.push({ id, title, sourceLine: index + 1, sourceText: line, sourceNumbered: Boolean(numbered), topics: splitTopics(topicText), itemIds: [] });
    }
    const project = line.match(/^(Project|Practice):\s*(.+)$/);
    if (project) current.projects.push({ title: project[2], kind: project[1].toLowerCase(), sourceLine: index + 1, sourceText: line });
  });
  if (modules.length !== 67 || modules.some((module, index) => module.number !== String(index).padStart(2, '0'))) throw new Error('Expected every full-stack module 00 through 66, once, in source order.');
  return modules;
}

export function buildFullStack(source, { guides = [] } = {}) {
  const modules = parseFullStack(source), items = [], content = {}, used = new Set(); let previous = null;
  const add = (module, submodule, title, topicIndex, extra = {}) => {
    const base = `fullstack:${submodule.id}-${slug(title)}`; let id = base, collision = 1;
    while (used.has(id)) id = `${base}-${++collision}`;
    used.add(id);
    const definition = extra.kind === 'project' ? `${extra.practice ? 'Practice assignment' : 'Project'} retained from the supplied ${module.title} syllabus: ${title}. ${modulePurposes[Number(module.number)]}` : explanation(title, module, submodule);
    const prerequisiteIds = previous ? [previous] : [];
    const item = { id, type: 'lesson', title, difficulty: Number(module.number) >= 48 ? 'Advanced' : Number(module.number) >= 13 ? 'Intermediate' : 'Beginner', topics: [module.title, submodule.title], patterns: [], companies: [], collections: ['fullstack'], url: '', video: '', description: definition, legacyIds: {}, section: 'Full Stack Engineering', module: module.title, moduleId: module.number, moduleTitle: module.title, submodule: submodule.title, submoduleId: submodule.id, order: items.length, topicIndex, sourceLine: extra.sourceLine || submodule.sourceLine, sourceOrder: [{ source: 'fullstack', position: items.length, moduleIndex: Number(module.number), topicIndex, sectionId: submodule.id }], prerequisites: prerequisiteIds, prerequisiteType: 'recommended-source-order', sourceLabel: 'User-supplied Full Stack Engineer syllabus', ...extra };
    items.push(item); submodule.itemIds.push(id); module.itemIds ||= []; module.itemIds.push(id);
    content[id] = { definition, whyItMatters: modulePurposes[Number(module.number)], sourceOutline: { module: `Module ${module.number} — ${module.title}`, submodule: `${submodule.id} ${submodule.title}`, topic: title, siblingTopics: submodule.topics, sourceLine: item.sourceLine, sourceText: extra.sourceText || submodule.sourceText }, authored: true, sourceLabel: 'Authored study guidance based on the supplied syllabus', sourceModule: module.number, topic: title, learningObjective: `Explain ${title} in the context of ${submodule.title}, apply it to the ${module.title} module assignment, and verify both the expected behavior and a failure case.`, interviewQuestion: `How would you explain and apply ${title} in ${module.title}, and how would you verify the result?`, prerequisiteIds, prerequisiteNote: 'Recommended preparation follows the supplied syllabus order. The source does not declare formal prerequisites.' };
    previous = id;
  };
  for (const module of modules) {
    for (const submodule of module.submodules) submodule.topics.forEach((topic, index) => add(module, submodule, topic, index));
    module.projects.forEach((project, index) => {
      const submodule = { id: `${module.number}-project${index ? `-${index + 1}` : ''}`, title: project.kind === 'practice' ? 'Module practice' : 'Module project', topics: [project.title], itemIds: [], sourceLine: project.sourceLine, sourceText: project.sourceText };
      add(module, submodule, project.title, 0, { kind: 'project', practice: project.kind === 'practice', sourceLine: project.sourceLine, sourceText: project.sourceText });
      project.itemId = submodule.itemIds[0];
    });
  }
  const guideMap = new Map(guides.map(guide => [guide.moduleId, guide]));
  for (const module of modules) {
    const guide = guideMap.get(module.number);
    module.interviewItemIds = [];
    for (const [index, question] of (guide?.interviewQuestions || []).entries()) {
      if (!question.question || !question.answer) throw new Error(`Module ${module.number} contains an unanswered interview question.`);
      const id = `fullstack:interview-${module.number}-${String(index + 1).padStart(2, '0')}`;
      const prerequisite = module.itemIds.at(-1);
      const item = { id, type: 'lesson', kind: 'interview', title: question.question, difficulty: Number(module.number) >= 48 ? 'Advanced' : 'Intermediate', topics: [module.title, 'Interview preparation'], patterns: [], companies: [], collections: ['fullstack', 'interview'], url: '', video: '', description: question.answer, legacyIds: {}, section: 'Full Stack Engineering', module: module.title, moduleId: module.number, moduleTitle: module.title, submodule: 'Module interview practice', submoduleId: `${module.number}-interview`, order: items.length, topicIndex: index, sourceLine: module.sourceLine, sourceOrder: [{ source: 'fullstack', position: items.length, moduleIndex: Number(module.number), topicIndex: index, sectionId: `${module.number}-interview` }], prerequisites: prerequisite ? [prerequisite] : [], prerequisiteType: 'recommended-preparation', sourceLabel: 'Authored interview practice based on the supplied syllabus', authored: true };
      items.push(item); module.interviewItemIds.push(id); module.itemIds.push(id);
      content[id] = { definition: question.answer, sourceModule: module.number, topic: question.question, authored: true, sourceLabel: item.sourceLabel, topicPractice: { question: question.question, answer: question.answer, ...(question.code ? { code: question.code } : {}) }, ...(question.code ? { code: question.code } : {}), sourceOutline: { module: `Module ${module.number} — ${module.title}`, origin: 'Authored practice question, not a question claimed to have been asked by a company.' }, prerequisiteIds: item.prerequisites, prerequisiteNote: 'Recommended after studying this module. The source does not declare this question as a formal assessment.' };
    }
    const references = module.interviewItemIds.map(id => ({ id, question: content[id].topicPractice.question, answer: content[id].topicPractice.answer }));
    for (const id of module.itemIds) content[id].interviewQuestions = references;
  }
  const meta = { version: 1, title: 'Full Stack Engineer — Complete Syllabus & Learning Roadmap', sourcePath: 'data/fullstack-source.txt', sourceSHA256: createHash('sha256').update(source).digest('hex'), moduleCount: modules.length, submoduleCount: modules.reduce((total, module) => total + module.submodules.length, 0), atomicTopicCount: items.filter(item => !item.kind).length, projectCount: items.filter(item => item.kind === 'project').length, interviewQuestionCount: items.filter(item => item.kind === 'interview').length, itemCount: items.length, sourceLabel: 'User-supplied syllabus; authored explanations and examples are labeled separately.', prerequisiteSource: 'Recommended source order; not source-declared prerequisites.' };
  return { catalog: { meta, modules, items }, content };
}

export async function writeFullStack() {
  const source = await readFile(resolve(data, 'fullstack-source.txt'), 'utf8');
  let guides = [];
  try { guides = JSON.parse(await readFile(resolve(data, 'fullstack-guides.json'), 'utf8')).modules || []; }
  catch (error) { if (error.code !== 'ENOENT') throw error; }
  const result = buildFullStack(source, { guides });
  await mkdir(data, { recursive: true });
  await writeFile(resolve(data, 'fullstack.json'), JSON.stringify(result.catalog));
  await writeFile(resolve(data, 'fullstack-content.json'), JSON.stringify(result.content));
  return result;
}
if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) writeFullStack().then(result => console.log(`Built ${result.catalog.meta.itemCount} trackable full-stack items across ${result.catalog.meta.moduleCount} source modules.`)).catch(error => { console.error(error); process.exitCode = 1; });
