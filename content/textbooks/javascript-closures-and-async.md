# JavaScript closures, asynchronous work and reliable interface state

## Concept overview

A browser interface coordinates events that do not finish in the order in which they began. A user can type a second search before the first response arrives, change accounts while storage is loading, or close a dialog while a request is pending. Correct behavior requires an explicit model of bindings, asynchronous completion and ownership of the visible state.

This chapter develops that model from lexical scope and closures through promises, async functions and cancellation. Its central example is a search controller that prevents an older response from replacing a newer result. The implementation uses browser JavaScript because these APIs belong to the web platform; translating them into Java would conceal the behavior being studied.

## Beginner explanation

### Lexical scope and closures

Lexical scope means a name is resolved according to where code is written, rather than according to which function happens to call it. A function can use bindings from its surrounding scope. When that function remains accessible after the outer call returns, those bindings remain available through the closure.

Consider a function that creates `let count = 0` and returns another function that increments count. Each call to the factory creates a new count binding. Two returned counters from separate factory calls have independent state. Two references to the same returned counter share its one binding. A closure retains access to a binding; it does not necessarily freeze the value that binding had when the function was created.

This distinction explains event handlers that observe updated state and also explains retained memory. If a long-lived handler refers to a large object through its lexical environment, removing a visible element does not necessarily release that object. Listener lifetime, reachable closures and captured state must agree with the lifetime of the feature.

### Callback does not mean asynchronous

A callback is a function supplied to another operation. `array.map(callback)` invokes its callback during the map operation; a timer invokes its callback later. The word callback alone does not specify scheduling. A synchronous callback can throw into its caller's current control flow. An exception in a later timer callback belongs to a later execution and is not caught by a try block that has already finished.

## Core theory

### Jobs, tasks and the event loop

JavaScript execution on a particular agent runs one job at a time. Within a normal synchronous function call, statements continue until that execution returns or throws; a network response does not interrupt an arbitrary statement halfway through. Browser scheduling brings together tasks, microtasks and rendering opportunities. Promise reactions are scheduled as jobs that browsers process through the microtask mechanism.

After a task finishes, queued microtasks are drained before the event loop proceeds to a later task. Microtasks can enqueue additional microtasks, so an unbounded chain can delay rendering and user input. A promise therefore does not automatically move CPU-heavy work away from the main thread. A worker provides a separate execution context; an async function by itself does not.

The following trace uses one timer and one already-fulfilled promise. The synchronous prints happen first. The promise reaction runs after the current synchronous execution completes, and the timer callback runs in a later task. Timer delays are minimum scheduling requests, not exact deadlines, and background throttling can increase the observed delay.

```javascript
console.log('A');
Promise.resolve().then(() => console.log('B'));
setTimeout(() => console.log('C'), 0);
console.log('D');
// A, D, B, C in this browser scheduling example.
```

### Promise state and resolution

A promise is pending, fulfilled or rejected. Fulfillment carries a value; rejection carries a reason. Once settled, its state cannot be changed. Resolving a promise with another promise or thenable can make it adopt that eventual outcome, so “resolved” is not always synonymous with “already fulfilled.”

Calling then returns a new promise. If its fulfillment handler returns a value, that value fulfills the new promise. If the handler throws, the new promise rejects. Returning another promise makes the chain wait for it. Forgetting to return an asynchronous operation from a handler breaks that dependency: the outer chain can finish while the unreturned operation continues separately.

A catch handler is a rejection handler. Returning an ordinary value from catch recovers the chain into fulfillment; throwing keeps it rejected. Finally is intended for cleanup and normally preserves the preceding value or reason when it completes normally. If finally throws or returns a rejected promise, that new failure replaces the prior outcome. Cleanup logic therefore needs its own error discipline.

## Visual learning

```text
user query: alpha       request A starts -------- response A
user query: beta              request B starts -- response B
                                             |
current version = B                          show B
later completion from A -> version mismatch -> ignore

event task -> synchronous statements -> microtasks -> later task
                                        |
                           promise reactions / await continuation
```

| Operation | Success condition | Failure behavior | Cancels remaining work? |
| --- | --- | --- | --- |
| Promise.all | Every input fulfills | Rejects on an input rejection | No |
| Promise.allSettled | Every input settles | Reports each outcome | No |
| Promise.race | First input settles | First rejection can win | No |
| Promise.any | First input fulfills | Rejects when all reject | No |

The table describes aggregation, not scheduling limits. Creating a thousand fetch promises before calling all starts their operations independently of all. A concurrency limit must control when each operation is started.

## Intermediate explanation

### Async functions and await

An async function always returns a promise. Execution begins synchronously until it reaches a suspension point or completes. Await pauses that function's continuation while its operand is resolved; it does not block the entire browser thread. The continuation is asynchronous even when the awaited promise is already fulfilled.

Sequential awaits express dependency when the second operation needs the first result. Independent operations can start before either is awaited, then be joined with all. Suppose a profile request takes 80 ms and a preferences request takes 120 ms. Sequential starts take approximately 200 ms before overhead; concurrent starts can complete in approximately 120 ms. This estimate assumes the operations can run independently and are not bottlenecked by a shared resource.

### Fetch and response handling

Fetch can fulfill with a Response even when the HTTP status represents an application failure such as 404 or 500. Check the response contract before treating its body as success. Parsing JSON is another asynchronous operation and can fail independently. A successful HTTP response does not prove that the payload has the expected schema; validate the fields the interface depends on.

AbortController requests cancellation of operations that observe its signal. Cancellation is useful for avoiding unnecessary work, but it is not a complete ordering guarantee. A response may already be available, a mock may ignore the signal, or later processing may continue after transport cancellation. The version check in the example establishes which request is allowed to publish state independently of whether abort is effective.

## JavaScript implementation

```javascript
export function createSearchController({fetcher, publish}) {
  let version = 0;
  let active = null;
  let disposed = false;

  async function search(rawQuery) {
    if (disposed) throw new Error('Controller is disposed');
    const query = String(rawQuery).trim();
    const mine = ++version;
    active?.abort();
    active = null;
    if (!query) {
      publish({status: 'idle', query, items: []});
      return;
    }

    const controller = new AbortController();
    active = controller;
    publish({status: 'loading', query, items: []});
    let result;
    try {
      const response = await fetcher('/api/search?q=' + encodeURIComponent(query), {
        signal: controller.signal
      });
      if (!response.ok) throw new Error('Search failed: HTTP ' + response.status);
      const body = await response.json();
      if (!Array.isArray(body.items) || body.items.some(item => typeof item !== 'string')) {
        throw new Error('Invalid search response');
      }
      result = {status: 'ready', query, items: body.items.slice()};
    } catch (error) {
      if (disposed || mine !== version || controller.signal.aborted) return;
      result = {status: 'error', query, items: [], message: String(error.message || error)};
    }

    if (disposed || mine !== version || controller.signal.aborted) return;
    active = null;
    publish(result); // UI exceptions are not misreported as network errors.
  }

  function dispose() {
    disposed = true;
    version++;
    active?.abort();
    active = null;
  }

  return {search, dispose};
}
```

The endpoint is an interface contract for the example, not an existing Getpath service. Tests supply a deterministic fetcher, so the code can be studied without a backend. A real UI can render each returned string through textContent. Inserting response strings with innerHTML would introduce a separate content-injection risk that the controller does not solve.

The closure owns version, active and disposed. They are inaccessible to ordinary callers except through the two operations. The controller uses publication states rather than unrelated loading and error booleans that could describe contradictory combinations. Search results are copied at the publication boundary so later mutation of the response array does not change the published list accidentally.

## Worked numerical example

At time zero, query A starts with version one. At 20 ms, query B starts with version two and aborts A's signal. At 70 ms, B's response and JSON parsing finish; version two still owns the interface, so B publishes ready. At 110 ms, a transport that ignored abort supplies A's response. A sees that its version one differs from the current version two and returns without publishing.

The observable state sequence is loading A, loading B, ready B. It does not include ready A after ready B. If the user clears the field at 30 ms, clearing increments the version and publishes idle; neither pending request can later replace that state. These cases must be tested by controlling completion order, not by hoping a slow network reproduces them.

## Advanced explanation

### State ownership and cancellation

The version number is a logical ownership token. Each new search invalidates earlier ownership. It is not a security token and should not be sent as proof of authorization. A similar local pattern can prevent old account data from entering a newly selected account's screen, but authorization must still be enforced by the service that returns the data.

The model intentionally discards intermediate results. That is appropriate for a search box where the newest query defines the desired view. It would be inappropriate for a payment queue or a sequence of edits where every operation must be preserved. Before applying “latest wins,” decide whether the workflow requires replacement, ordering, deduplication or exactly tracked processing outcomes.

### Debounce, throttle and backpressure

Debouncing postpones work until input has been quiet for a chosen interval. Throttling limits how frequently work starts over time. Neither proves response ordering. A debounced request can still finish after a newer request. Backpressure addresses a different issue: the producer is creating work faster than the consumer can process it. A bounded queue, concurrency limit or deliberate dropping policy must specify what happens to excess work.

Promise.race with a timeout can stop waiting, but it does not cancel the losing operation. Without an abort signal or another cancellation mechanism, the network request may continue. Even with cancellation, the caller needs an explicit interpretation of timeout, transport failure and an empty successful result. Combining all three into an empty array makes the interface look successful when it is actually missing evidence.

## Real-life applications

Autocomplete, route-dependent data panels and preview generators commonly use replacement semantics: the latest input owns the visible result. Batch file import usually needs all-settled reporting because one invalid file should not hide the outcome of every other file. A CPU-heavy parser may belong in a worker so that yielding a promise does not leave the main thread occupied by the same synchronous calculation.

A component or view that registers listeners and starts work should have a corresponding disposal boundary. Removing its DOM is not enough if its callbacks still publish into a shared store. A closure can preserve useful state across calls, but the same persistence can retain obsolete state after the feature has ended. Ownership of the closure and ownership of the screen should be designed together.

## Interview preparation

### Basic interview questions

**Does a closure copy the current value of every outside variable?** No; it retains access to lexical bindings, whose values may later change. **Is every callback asynchronous?** No; callback describes a supplied function, while the receiving API defines when it runs.

### Intermediate interview questions

**Why must an asynchronous operation be returned from then?** Returning establishes a dependency in the promise chain, so the next handler waits for that operation's outcome. **Does await block rendering for the entire wait?** It suspends that async function, not the browser thread; however, synchronous CPU work before or after the await can still block rendering.

### Advanced interview questions

**Why is abort insufficient to prevent stale state?** Cancellation may arrive too late or may not be observed by every stage. A separate ownership check controls publication. **What is the danger of infinite promise chaining?** Continuously queued microtasks can prevent the event loop from reaching later tasks and rendering opportunities.

### Scenario-based questions

**An older search result overwrites the current query. What evidence identifies the bug?** Record query versions and completion order; a stale version is publishing after a newer one. **Fetch reaches catch for some failures but not a 500 response. Why?** HTTP error status does not necessarily reject fetch. The application must inspect status or ok and then apply its response contract.

### Lead engineer questions

**How can this controller be tested without timing flakiness?** Supply deferred responses, resolve them in deliberately reversed order, and assert the exact publication sequence. **How should a team choose a promise combinator?** Specify whether all results are required, all outcomes must be reported, or the first successful result is sufficient; then separately specify concurrency and cancellation.

### Architect questions

**Can latest-wins semantics be used for every asynchronous workflow?** No; discarded intermediate operations may represent required business actions. **What belongs in a worker?** Substantial CPU-bound work whose message-transfer costs and isolation benefits justify the boundary. Moving a tiny function can cost more than it saves, and workers do not automatically grant access to the DOM.

## Practice and worked answers

### MCQs

1. An async function returns the number seven. Its caller receives A: seven; B: a promise fulfilled with seven; C: a new thread; D: undefined. **Answer B.** Async functions expose promise-based completion even when their bodies return an ordinary value.
2. When one input to Promise.all rejects, what follows? A: all requests are cancelled; B: other results are rolled back; C: the aggregate rejects; D: every input becomes rejected. **Answer C.** The remaining operations need their own cancellation policy.
3. A catch handler returns an empty array. The next promise is A: fulfilled with that array; B: necessarily rejected; C: pending forever; D: cancelled. **Answer A.** Returning a value recovers the chain unless the handler itself throws or returns a rejecting promise.
4. Which prevents an obsolete response from publishing when abort is ignored? A: a longer debounce; B: a larger timeout; C: Promise.all; D: an ownership version check. **Answer D.** Only the currently owned request may update the result state.

### Short questions

For `Promise.resolve(2).then(x => x * 3).then(x => x + 1)`, the fulfillment value is **seven**. For a finally callback that throws, the resulting promise **rejects with that new error**. If two closures come from separate calls to the same counter factory, their local counters are **independent bindings**, even though their source code is identical.

### Long question

Prove the controller cannot publish a result from an obsolete search after a newer search has begun. **Solution:** each search increments version before asynchronous work. A completion can publish only if its captured version equals the current one. Starting any later search strictly changes that value, so the earlier completion fails the equality check. Disposal also changes the version and sets a separate guard. The proof concerns this controller's publications, not arbitrary callbacks outside its ownership.

### Assignment and practical task

Connect the controller to a search input and a result list. **Acceptance criteria:** empty input clears results; a 404 produces error state; malformed JSON or an invalid items schema produces error state; rapid A-then-B input ends with B even if A resolves last; disposing prevents later publications. Debouncing may be added for efficiency, but removing debounce must not break correctness. Render strings as text and include an accessible loading/status announcement without moving keyboard focus on every response.

### Challenge problem

Implement a batch loader with at most three active requests and ordered results. **Solution outline:** maintain a shared next-index counter and start three worker loops. Each loop claims one index synchronously before awaiting its request, writes the outcome to that index, and claims another. Await all worker loops. The output order follows indices, not completion order. Decide whether failures occupy an outcome slot or terminate the batch; do not let accidental exception behavior choose the product contract.

## Common mistakes

Do not confuse lexical binding with a frozen snapshot, promise resolution with fulfillment, a callback with a timer, or awaiting with moving work to another thread. Do not forget to return nested promises. Do not use an empty successful result as an undocumented error fallback. Do not assume a timeout race canceled the network request. Do not allow an old view's closure to publish into a replacement view after disposal.

## Industry practices

Represent meaningful states explicitly, bound concurrency, validate payloads, and keep cancellation separate from ownership checks. Use deterministic tests for completion order. Keep personal data out of routine diagnostic logs; a version number and status category often suffice for investigating stale updates. Observe the cost of parsing and rendering as well as network time. Release listeners, timers and controllers at the lifecycle boundary that created them.

## Revision sheet

Closures preserve access to lexical bindings. Callbacks may be synchronous or asynchronous. Promise reactions execute after the current synchronous work; unbounded microtasks can starve later work. Then creates a new promise whose outcome follows its handler's return or throw. Async functions return promises; await suspends their continuation. Fetch status and body schema both need checking. Abort requests cancellation, while a version token determines which result owns the UI. Debounce and throttle control starts, not result ordering. Dispose invalidates pending publications.

**Bindings and scheduling.** A closure retains access to bindings, not a frozen photograph of every value. State can therefore change between registering a callback and executing it. A callback passed to map runs synchronously; a promise reaction runs later. The word callback alone says nothing about scheduling. Synchronous work completes before its queued promise reactions, and a long chain of microtasks can delay other tasks and rendering opportunities.

**Promise composition.** Every then produces a new promise. Returning a value fulfills it; throwing rejects it; returning a promise makes the result follow that promise's eventual outcome. A catch that returns a fallback changes failure into success, which is useful only when the fallback has a valid domain meaning. Finally normally preserves the prior outcome, but its own failure can replace that outcome. Parallel starts reduce waiting only when operations are independent; await is not permission to ignore data dependencies.

**Response ownership.** Record an operation version before starting work. After every asynchronous boundary that can make the result obsolete, check that the version still owns the destination. Cancelling the previous operation saves work when supported, but the ownership test provides the correctness boundary. Clearing a search field and disposing its controller are state transitions too: both invalidate pending publications. A late failure must not overwrite a newer successful result with an old error.

**Failure boundaries.** Fetch can fulfill with an HTTP error response. Check status, parse the body and validate the expected shape before presenting it. Separate a network or decoding failure from an exception thrown by rendering code; otherwise a UI defect can be mislabeled as a failed request. Debounce limits repeated starts after quiet time; throttle limits rate; neither establishes result ordering. Tests should control completion order explicitly instead of depending on real network timing. Exercise reverse completion, clear, dispose, malformed data and failure recovery as distinct cases.

## Cheatsheet

| Requirement | Mechanism |
| --- | --- |
| All values required | Promise.all, with an explicit error policy |
| Every outcome required | Promise.allSettled |
| First settlement | Promise.race; losers continue unless canceled |
| Newest query owns view | Monotonic version and publication guard |
| Stop supported transport work | AbortController signal |
| End component lifetime | Dispose listeners, timers and pending ownership |
| Keep UI responsive during CPU work | Appropriate worker boundary or bounded scheduling |

## FAQs

**Can a closure be garbage-collected?** Its environment can be reclaimed when no reachable state needs it; exact collection timing is not a program contract. **Does catch handle every error in nearby code?** It handles rejection in its promise chain, not unrelated later callbacks. **Can a promise settle twice?** Later settlement attempts cannot change its settled outcome. **Is this controller a complete backend search service?** No; it specifies and tests the client-side coordination contract and expects a separate fetcher implementation.

## Learning outcomes

The reader can trace closures and promise chains, explain scheduling without treating async as a thread, choose an aggregation policy, distinguish cancellation from state ownership, and implement a UI whose final result remains correct under reversed response order. These principles apply to framework components as well as plain JavaScript.

## References

API details can be checked in MDN's [closures guide](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Guide/Closures), [promise guide](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Guide/Using_promises), [execution model](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Execution_model), and [Fetch guide](https://developer.mozilla.org/en-US/docs/Web/API/Fetch_API/Using_Fetch). The controller, state trace, proof and exercises are original examples; the referenced APIs do not provide the example search endpoint.
