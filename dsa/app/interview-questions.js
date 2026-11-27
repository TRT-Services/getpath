import {studyLinks} from './learning-path.js';

export const QUESTION_TYPES={fundamentals:'Fundamentals',apply:'Practical exercise',implement:'Implementation',trace:'Dry run / output',debug:'Debugging',test:'Testing & edge cases',compare:'Trade-offs',optimize:'Performance',design:'System design',security:'Security',behavioral:'Behavioral',original:'Syllabus question'};

/** Deterministic practice prompts, tied to a source topic; never claimed as employer questions. */
export function questionsForTopic(item){
 const t=item.title,context=[item.moduleTitle,item.section].filter(Boolean).join(' · '),text=(t+' '+context).toLowerCase();
 let prompts;
 if(item.type==='problem')prompts=[
  ['fundamentals',`For ${t}, what are the inputs, outputs and constraints? Give an example that rules out a naive approach.`],
  ['implement',`Solve ${t}. Write a working implementation and justify your data structures.`],
  ['trace',`Dry-run your ${t} solution on a normal case and the smallest valid input. Track each state change.`],
  ['debug',`Create a failing implementation of ${t}, find the smallest counterexample, and repair the bug.`],
  ['test',`Design boundary and adversarial tests for ${t}. State the expected output for each.`],
  ['optimize',`Compare brute force and an optimized solution for ${t}. Derive time and space complexity.`],
  ['compare',`Change one constraint in ${t}. When would your algorithm stop working, and what would you use instead?`]
 ];
 else if(/company.wise|company preparation/.test(text))prompts=[
  ['behavioral',`Why ${t}? Connect a specific product or engineering challenge to a project you have built.`],
  ['behavioral',`In a ${t} interview, describe a difficult project decision using situation, task, action and result.`],
  ['design',`Choose one ${t} product. Design a small version, covering users, APIs, data and failure handling.`],
  ['test',`Pick a real ${t} question from this archive. Explain your solution and test its boundary cases.`],
  ['compare',`For a ${t} role, which two projects best demonstrate the listed skills? Show evidence and identify gaps.`]
 ];
 else if(/english|verbal ability|communication|soft skill|resume|career|agile|scrum|leadership|behavioral/.test(text))prompts=[
  ['apply',`Demonstrate ${t} in a short workplace example. Rewrite it to make the intended meaning precise.`],
  ['behavioral',`Describe a real situation involving ${t}. What did you do, and what measurable result followed?`],
  ['debug',`Show a common mistake in ${t}. Correct it and explain how you would avoid repeating it.`],
  ['compare',`Give two different ways to handle ${t}. Which fits your example, and why?`],
  ['test',`Review your ${t} example as an interviewer. What follow-up would expose a weak assumption?`]
 ];
 else if(/aptitude|quantitative|reasoning|number system|arithmetic/.test(text)||item.kind==='exercise')prompts=[
  ['fundamentals',`Using ${t}, solve a simple numerical example and state the rule you applied.`],
  ['apply',`Solve a multi-step ${t} question under a two-minute limit. Show only the necessary calculations.`],
  ['trace',`For ${t}, work backwards from an answer to verify the original inputs.`],
  ['debug',`Find a common trap in ${t}. Give an example where the tempting shortcut produces a wrong answer.`],
  ['compare',`Solve the same ${t} example by two methods. Which is faster, and under what conditions?`],
  ['test',`Create boundary cases for ${t}. Which values make your chosen rule invalid?`]
 ];
 else if(/design thinking|figma|user experience|ux|wireframe|prototype|accessibility/.test(text))prompts=[
  ['apply',`Apply ${t} to a student sign-up flow. Show the concrete design artifact you would produce.`],
  ['design',`Using ${t}, redesign a confusing step in a mobile application. State the user need and the change.`],
  ['test',`How would you test ${t} with three users? Define tasks and observable success criteria.`],
  ['debug',`Find a usability or accessibility failure related to ${t}. Show the fix.`],
  ['compare',`Present two alternatives for ${t}. Choose one using user evidence and implementation constraints.`]
 ];
 else if(/system design|architecture|distributed|microservice|kubernetes|docker|cloud|devops|ci\/cd|observability/.test(text))prompts=[
  ['fundamentals',`Show where ${t} fits in a request-to-response flow. Name its inputs, outputs and dependencies.`],
  ['design',`Design a small service using ${t}. Specify interfaces, data ownership and failure boundaries.`],
  ['implement',`Set up a minimal working example of ${t}. List the configuration and a command or request that verifies it.`],
  ['debug',`${t} fails after a deployment. Which logs, metrics and checks would you inspect first?`],
  ['test',`Test ${t} under a dependency outage. What should clients observe, and how will recovery work?`],
  ['optimize',`Load on ${t} grows tenfold. Identify a measurable bottleneck and a change you would test.`],
  ['security',`For ${t}, identify a trust boundary, an abuse case and a concrete protection.`],
  ['compare',`When would you avoid ${t}? Compare a simpler alternative and the operational cost of each.`]
 ];
 else prompts=[
  ['fundamentals',`Show ${t} with the smallest useful example. What does it do, and which assumption does it rely on?`],
  ['implement',`Implement a minimal example of ${t} in its syllabus language or tool. Show input and expected result.`],
  ['trace',`Trace a concrete ${t} example step by step. Predict the output or state before running it.`],
  ['debug',`Create and fix a realistic ${t} bug. Show the failing case and the corrected behavior.`],
  ['test',`Write tests for ${t}: a normal case, an edge case and an invalid input. State expected results.`],
  ['compare',`For ${t}, show two ways to approach the same task. Which is clearer, and what constraints affect your choice?`],
  ['optimize',`Simplify a working ${t} example. Remove unnecessary work and verify that its result stays the same.`]
 ];
 // The creational Prototype pattern is object cloning, not UI prototyping.
 // Retain its existing question types/IDs so saved interview checks still apply.
 if(item.moduleId==='28'&&t==='Prototype')prompts=[
  ['apply','Use the Prototype pattern to clone a configured document template. Show which properties each clone owns.'],
  ['design','Design a registry of reusable prototypes. How would a client request and customize a clone without depending on its concrete class?'],
  ['test','Clone an object containing a mutable list. Write tests that distinguish shallow copying from deep copying and verify the intended ownership.'],
  ['debug','Editing a cloned document also changes the original document. Find the shared reference and repair the Prototype implementation.'],
  ['compare','Compare Prototype with Factory Method for creating configured objects. Show a case where cloning is simpler and a case where it is unsafe.']
 ];
 if(/^(data types?\s*[&/]\s*variables|variables?\s*(and|&)\s*data types?)$/i.test(t))prompts=[
  ['fundamentals','Choose suitable types for a person’s age, an item’s price and an isActive flag. Which values would each type reject or lose precision on?'],
  ['implement','Declare and initialize age, price and isActive in the language of this syllabus. Print each value and then update age.'],
  ['trace','For integer variables a = 7 and b = 2, predict a / b and a % b. How can you obtain the fractional division result?'],
  ['debug','A program stores a price of 19.95 in an integer variable. Identify the data loss and correct the declaration and calculation.'],
  ['test','Test an age field with 0, 18, -1 and a value beyond the chosen integer range. Which checks belong to the type and which belong to application validation?'],
  ['compare','Compare storing a money amount as a binary floating-point number and as integer minor units. Demonstrate a calculation where precision matters.'],
  ['optimize','A variable holding a tax rate is recalculated inside every loop iteration although its inputs never change. Move the calculation safely and verify the result.']
 ];
 // Concrete starter questions for common atomic concepts; broader follow-ups remain contextual.
 const starters=[
  [/^(number system|types of numbers|natural numbers|whole numbers|integers)/i,'Classify -3, 0, 7, 0.75 and √2 as natural, whole, integer, rational or irrational. Which categories overlap?'],
  [/^(base conversion|binary numbers|binary to decimal)/i,'Convert decimal 45 to binary and hexadecimal. Convert your results back to decimal without a calculator.'],
  [/^roman numerals/i,'Convert 1994 to a Roman numeral. Explain why IC is not the standard representation of 99.'],
  [/^place value/i,'In 507.042, what value does each nonzero digit contribute? What changes when the number is multiplied by 100?'],
  [/^(percentage|percentages)$/i,'A price rises by 20% and then falls by 20%. Is it back to the starting price? Calculate the result for an initial price of 500.'],
  [/^closures?$/i,'Create a JavaScript counter with a closure. Why do two separately created counters keep independent counts?'],
  [/^event loop$/i,'In JavaScript, predict the order of a synchronous log, Promise.then, and setTimeout(0). Explain which queue each uses.'],
  [/^promises?$/i,'Two independent API calls take 200 ms and 400 ms. Compare awaiting them sequentially with Promise.all, including rejection behavior.'],
  [/^css box model$/i,'An element has width:200px, padding:20px and border:2px solid. What is its total width with content-box and border-box?'],
  [/^flexbox$/i,'Build a header with a logo on the left and two actions on the right. Keep it usable when the viewport is 320px wide.'],
  [/^(sql joins|joins)$/i,'Given customers and orders tables, return every customer, including those with no orders. Why can a WHERE condition accidentally remove unmatched customers?'],
  [/^(database indexes|indexing)$/i,'A query filters orders by customer_id and sorts by created_at. Propose an index and explain what you would inspect in the query plan.'],
  [/^binary search$/i,'Write binary search for a sorted array containing duplicates. Modify it to return the first matching index.'],
  [/^two pointers$/i,'Given a sorted array and a target, find two distinct elements that sum to the target. Explain why moving one pointer is safe.'],
  [/^sliding window$/i,'Find the maximum sum of k consecutive values in an array. Show how the window changes without recomputing every sum.'],
  [/^recursion$/i,'Write recursive factorial with a base case. Trace factorial(4), then explain what fails if the base case is removed.'],
  [/^pointers?$/i,'In C++, create a pointer to an integer, update the value through it, and explain the difference between the pointer and the pointed-to value.']
 ];
 const pythonStarters=[
  [/^Closures$/,'Write a Python function that returns a counter function using nonlocal. Why do two separately created counters keep independent values?'],
  [/^Mutable default arguments$/,'A Python function appends a value to an argument declared as items=[]. What happens across two calls without an items argument? Fix the shared-state bug.'],
  [/^Shallow copies$/,'In Python, set a=[[1],[2]] and b=a.copy(), then run b[0].append(3). What do a and b contain, and why?'],
  [/^List comprehensions$/,'Write a Python list comprehension that returns the squares of even numbers from 0 through 9. Rewrite it as an ordinary loop.'],
  [/^Dictionary lookups$/,'A Python dictionary has no key called score. Compare indexing with d["score"] and d.get("score",0). When is each appropriate?'],
  [/^Generator functions$/,'Write a Python generator yielding the first n squares. Compare its memory use with a function returning a list of all n squares.'],
  [/^Function decorators$/,'Write a Python decorator that counts calls to a function. Preserve the original function name and return value.'],
  [/^Identity versus equality$/,'In Python, let a=[1,2] and b=[1,2], then set c=a. Predict a==b, a is b, and a is c.'],
  [/^Async functions$/,'Write two Python async functions representing independent I/O tasks. Run them concurrently and explain how this differs from awaiting them one after another.']
 ];
 const starter=(item.language==='Python'?pythonStarters:starters).find(([pattern])=>pattern.test(t));if(starter&&item.type!=='problem')prompts[0]=[prompts[0][0],starter[1]];
 // Keep existing authored questions as an additional practice item, verbatim.
 if(item.kind==='question'||item.kind==='interview'||/\?\s*$/.test(t))prompts.unshift(['original',t]);
 const occurrences={};return prompts.map(([type,title])=>{const ordinal=occurrences[type]=(occurrences[type]||0)+1;return {id:`interview:${item.id}:${type}${ordinal>1?'-'+ordinal:''}`,sourceId:item.id,type,title,context};});
}

export function buildInterviewBank(items){
 const byTopic=new Map(items.map(item=>[item.id,questionsForTopic(item)]));
 const byId=new Map([...byTopic.values()].flat().map(question=>[question.id,question]));
 return {byTopic,byId,total:byId.size};
}
export function interviewQuestionLinks(question,item){
 const prompt=`Interview practice: ${question.title}\nSyllabus topic: ${item.title}. ${question.context}\nGive a concise worked answer with a concrete example. Include runnable code and test cases where relevant. State assumptions; do not invent an employer's interview process.`;
 return {solution:studyLinks(item).solution,ai:'https://www.google.com/aimode?q='+encodeURIComponent(prompt),youtube:'https://www.youtube.com/results?search_query='+encodeURIComponent(`${item.title} ${item.language||''} ${item.moduleTitle||item.section||''} ${QUESTION_TYPES[question.type]} interview`),leetcode:studyLinks(item).leetcode};
}
