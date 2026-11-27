# Relational data, joins and transactional invariants

## Concept overview

A relational database stores facts under a schema and provides operations for combining, filtering and changing those facts. Its value is not merely that rows can be saved. Keys identify facts, constraints reject invalid states, queries describe relationships, and transactions define how related changes become visible together.

This chapter builds a small learning-platform database and derives its reports. The central question is whether a query answers the intended business question when there are missing rows, multiple matches, null values and concurrent changes. Examples use a conservative SQL subset executable in SQLite; database-specific isolation discussion is explicitly identified as PostgreSQL 18 behavior. The two systems must not be treated as interchangeable implementations of every feature.

## Beginner explanation

### Tables, rows and columns

A table describes one kind of fact. A learner row identifies a learner; a course row identifies a course; an enrollment row states that a particular learner has joined a particular course. Storing a comma-separated course list inside one learner column would make individual enrollments difficult to constrain and query. A separate relationship table exposes each relationship as its own fact.

A column has a domain and a purpose. An identifier is not interchangeable with a display name: two learners can have the same name, and one learner can change their name. A stable key allows those cases without rewriting every relationship. SQL queries do not promise a particular result order unless an ORDER BY establishes it; the order in which rows were inserted is not a pagination contract.

### Keys and constraints

A primary key identifies each row uniquely; the relational design requires a present key. Check the engine's enforcement rather than relying on the name alone: ordinary SQLite rowid tables retain a historical exception that can allow null in non-integer primary keys unless NOT NULL is explicit. The stock example therefore declares both constraints. SQLite's INTEGER PRIMARY KEY instead aliases the rowid, and inserting null requests an automatically assigned integer. A foreign key requires a referenced relationship to point to an allowed key, subject to the constraint's declared null and action rules. A composite key can express uniqueness of a pair: learner 1 may enroll in several courses, but the pair `(learner_id, course_id)` appears at most once.

NOT NULL, CHECK and UNIQUE express different restrictions. NOT NULL requires a value; CHECK requires a predicate not to fail under the database's check semantics; UNIQUE constrains duplicate keys according to the engine's null rules. They are not substitutes for each other. For example, a nonnegative CHECK does not by itself make a nullable column mandatory. The examples combine NOT NULL and CHECK where both are required.

## Core theory

### Relationship cardinality and join multiplication

A join combines rows according to a condition. If one learner matches three enrollment rows, an inner join produces three combined rows for that learner. If another learner matches none, an inner join contributes no row for that learner. This is not accidental duplication: the query is representing three matching relationships.

A left join retains the left row even when no right row matches, filling the right-side output fields with null. The placement of filters then matters. Filtering the right table in the ON condition controls which relationships match while retaining the learner. Filtering its columns afterward in WHERE can remove the null-extended row and thereby exclude learners with no qualifying enrollment.

Joining two independent one-to-many relationships can multiply counts. If a learner has three enrollments and two awards, joining both child tables directly can produce six rows. Aggregating each child relation to one row per learner before joining avoids that multiplication. DISTINCT may hide repeated output values, but it does not establish that the underlying aggregate is correct.

### Null and three-valued logic

Null represents missing or inapplicable information under the schema's meaning; it is not automatically zero or an empty string. A comparison such as `score = NULL` does not test for null. Use IS NULL or IS NOT NULL. A WHERE predicate retains rows for which the predicate is true; false and unknown do not qualify.

COUNT(*) counts result rows. COUNT(expression) counts rows where the expression is not null. After a left join, COUNT(*) can therefore report one for a learner with no enrollments, because the null-extended row still exists. Counting a non-null enrollment key reports zero for that case. SUM over no qualifying values can return null, so COALESCE can express a deliberate zero default in a report.

### Grouping and filtering

WHERE filters input rows before grouping; GROUP BY forms groups; aggregate expressions summarize each group; HAVING filters groups. These are logical semantics, not a requirement that the engine physically executes a query in that exact sequence. An optimizer can choose another plan that preserves the specified result.

To report learners with at least two active enrollments, first define what active means, then count qualifying enrollment keys per learner, then apply HAVING to the aggregate. Selecting an ungrouped descriptive column without a defined dependency is not a portable shortcut. The examples explicitly group by the selected learner ID and name.

## Visual learning

```text
learner                         enrollment                      course
id [primary key]  <--------  learner_id
name                         course_id  -------------------->  id [primary key]
                             state                              title
                             score                              credits
                             [primary key: learner_id, course_id]

query intent -> relationships -> row multiplicity -> aggregates -> report
```

| Learner | Matching active enrollments | LEFT JOIN rows | COUNT(course_id) |
| --- | ---: | ---: | ---: |
| Asha | 2 | 2 | 2 |
| Ben | 0 | 1 null-extended row | 0 |
| Chen | 1 | 1 | 1 |

## SQL implementation

```sql
CREATE TABLE learner (
    id INTEGER PRIMARY KEY,
    name TEXT NOT NULL
);
CREATE TABLE course (
    id INTEGER PRIMARY KEY,
    title TEXT NOT NULL,
    credits INTEGER NOT NULL CHECK (credits > 0)
);
CREATE TABLE enrollment (
    learner_id INTEGER NOT NULL REFERENCES learner(id),
    course_id INTEGER NOT NULL REFERENCES course(id),
    state TEXT NOT NULL CHECK (state IN ('active', 'completed')),
    score INTEGER CHECK (score BETWEEN 0 AND 100),
    PRIMARY KEY (learner_id, course_id)
);

INSERT INTO learner(id, name) VALUES (1, 'Asha'), (2, 'Ben'), (3, 'Chen');
INSERT INTO course(id, title, credits)
VALUES (10, 'Java', 3), (20, 'Databases', 4), (30, 'Networks', 2);
INSERT INTO enrollment(learner_id, course_id, state, score)
VALUES (1, 10, 'active', NULL), (1, 20, 'active', 80),
       (2, 30, 'completed', 90), (3, 10, 'active', 70);

SELECT l.id, l.name,
       COUNT(e.course_id) AS active_courses,
       COALESCE(SUM(c.credits), 0) AS active_credits
FROM learner AS l
LEFT JOIN enrollment AS e
  ON e.learner_id = l.id AND e.state = 'active'
LEFT JOIN course AS c ON c.id = e.course_id
GROUP BY l.id, l.name
ORDER BY l.id;
```

The result is Asha with two active courses and seven credits, Ben with zero and zero, and Chen with one and three. Ben's completed enrollment does not disappear from storage; it simply does not match the active relationship used by this report. Foreign-key enforcement must be enabled explicitly on each SQLite connection used by the exercise, for example with `PRAGMA foreign_keys = ON` before starting transactions. That statement is SQLite-specific and is not part of the portable schema block.

## Worked numerical example

Move `e.state = 'active'` from ON to WHERE without changing the rest of the query. Ben now has an enrollment row whose state is completed, so the WHERE predicate removes it. A learner with no enrollment at all would have a null right-side state, which also fails to become true in WHERE. The report would no longer answer “show every learner with their active totals.” It would answer a restricted question about learners having active matches.

For Asha, the two joined course-credit values are three and four, so SUM is seven. Her non-null score count is one because the Java score is null. AVG(score) is therefore 80, not 40; it does not divide by every joined row. Treating a missing score as zero would change the domain meaning and must be an explicit reporting decision rather than an accidental COALESCE inside every calculation.

## Intermediate explanation

### Subqueries, CTEs and views

A subquery can express a relation used by another query. A common table expression names such a relation for the statement, often making the intended intermediate grain clearer. For example, a CTE can produce exactly one active-enrollment total per learner before that result is joined to an independently aggregated awards table.

A normal view stores a query definition rather than promising a separately refreshed snapshot of its results. A materialized view stores results and introduces a refresh/freshness contract; support and refresh behavior depend on the database. Replacing a repeated query with a view can improve organization without making the query inherently faster. The physical plan still matters.

### Normalization and functional dependencies

A functional dependency says that one set of attributes determines another under the domain's rules. If course ID determines course title and credits, repeating those attributes in every enrollment introduces update anomalies. Moving them to course leaves the enrollment relation responsible for the learner-course fact. A composite enrollment key does not imply that every repeated attribute belongs in that table.

First normal form is commonly taught in terms of one value per attribute from its declared domain and no repeating groups. Second normal form removes dependencies of non-key attributes on only part of a candidate key. Third normal form constrains dependencies so that non-key facts do not depend transitively on keys through other non-key facts, subject to its formal candidate-key conditions. These are design tools, not a command to split every text field or forbid every JSON column. Denormalization can be deliberate, but it adds a responsibility to maintain or tolerate duplicated facts.

### Indexes and query plans

An index is an additional access structure with storage and write-maintenance cost. It can help a selective lookup or an ordering requirement, but scanning a small table or a large fraction of a table can be cheaper. An index on one column does not automatically optimize every filter involving that column. Composite key order, predicates, statistics and result cardinality affect the plan.

Use the engine's EXPLAIN facilities to inspect what the optimizer intends to do. Executing an analysis variant may actually run the statement, which matters for updates and expensive queries. Compare estimated and observed row counts where supported, and test with representative data. A one-row development table cannot demonstrate the production benefit of an index.

## Advanced explanation

### Atomicity, consistency, isolation and durability

Atomicity concerns the transaction's all-or-nothing outcome. Consistency means preserving the defined invariants when valid transactions execute against valid states; the database cannot infer every business rule that was never encoded. Isolation describes which effects concurrent transactions may observe. Durability concerns persistence of committed results under the system's configured failure and storage model. The acronym ACID does not replace a concrete failure analysis.

Consider reserving a nonnegative quantity from available stock. Reading a value and later writing a computed replacement can lose another transaction's update. A conditional update can combine the check with the state transition: subtract only when enough stock remains, then inspect the affected-row count. Application validation must still reject a negative requested amount, because subtracting a negative number would add stock.

```sql
CREATE TABLE stock (
    sku TEXT PRIMARY KEY NOT NULL,
    available INTEGER NOT NULL CHECK (available >= 0)
);
INSERT INTO stock(sku, available) VALUES ('BOOK-1', 10);

-- SQLite named parameter notation; bind a positive integer for :requested.
UPDATE stock
SET available = available - :requested
WHERE sku = :sku AND available >= :requested;
```

One affected row means the conditional update succeeded; zero can mean insufficient stock or a missing SKU and may require a separate domain response. If a reservation also creates a record in another table, those related writes belong in the same transaction. COMMIT accepts the transaction outcome; ROLLBACK discards its uncommitted changes. An HTTP response lost after commit creates an ambiguous client outcome, so retry safety needs an operation identity or another explicit idempotency design.

### Isolation and deadlocks

PostgreSQL 18's default Read Committed level uses a new snapshot for each command, so two selects in one transaction can observe different committed data. Its Repeatable Read and Serializable levels provide stronger contracts with possible transaction failures that applications must handle. These details are engine-specific; knowing the SQL names alone does not establish another database's exact behavior.

Two transactions that acquire locks in opposite orders can wait on each other. A database may abort one to resolve a deadlock. Consistent lock ordering, short transactions and appropriate indexes can reduce contention, but applications must still handle retryable failures. Retry the intended transaction with bounded policy, not only the final failed statement after earlier assumptions may have changed. External side effects such as sending email should not be repeated blindly on each database retry.

## Real-life applications

A learning dashboard must distinguish enrolled, completed and unscored work instead of collapsing every absent value to zero. A course-capacity service must preserve nonnegative availability even under concurrent requests. An analytics report often tolerates a declared refresh delay, while an authorization decision may require current authoritative data. These different freshness and correctness requirements influence whether a normal query, cached result or materialized report is appropriate.

A connection pool bounds reusable database connections; it does not create unlimited database capacity. Long transactions can occupy connections and hold locks while other requests wait. Measuring request latency without measuring pool wait and query time can conceal the actual bottleneck. Transaction scope should follow the consistency requirement rather than encompass unrelated network calls for convenience.

## Interview preparation

### Basic interview questions

**Why use a foreign key when the application already checks the learner?** It protects the stored relationship across all writers and concurrent changes within its declared behavior. **Why is a name a weak primary key?** Names can collide and change; the identifier contract should match stable identity rather than presentation.

### Intermediate interview questions

**Why does COUNT(*) return one after a left join with no match?** The retained left row still exists as a null-extended result row. Count a non-null right key to count matches. **How do WHERE and HAVING differ?** WHERE filters rows before grouping; HAVING filters aggregate groups under the query's logical semantics.

### Advanced interview questions

**Why can two one-to-many joins inflate a sum?** The joined relation contains combinations of matching children, multiplying rows before aggregation. **Does Serializable mean transactions never fail?** No; an implementation can abort transactions to preserve its isolation contract, so retry handling remains part of correctness.

### Scenario-based questions

**A dashboard omits learners with no active course. What should be inspected?** Whether a right-side predicate was placed in WHERE after a left join. **Two reservations both succeed despite insufficient combined stock. What failed?** The availability check and write were not coordinated under a contract that protects the invariant, or the update outcome was ignored.

### Lead engineer questions

**How should query correctness be reviewed?** State the intended row grain, relationship cardinalities, null semantics and ordering before examining the SQL. **How should a migration add a new constraint?** Audit existing data, plan validation and locking costs for the chosen engine, and provide a controlled rollout and recovery path instead of assuming every existing row already conforms.

### Architect questions

**When is denormalization justified?** When a measured read or distribution requirement outweighs its update and consistency costs, and an explicit ownership/refresh policy exists. **How should a service handle an unknown commit outcome?** Use an operation identifier and a durable outcome record or reconciliation protocol; repeating a non-idempotent request blindly can duplicate its effect.

## Practice and worked answers

### MCQs

1. Which predicate tests a missing score? A: `score = NULL`; B: `score IS NULL`; C: `score = 0`; D: `score <> NULL`. **Answer B.** Equality with null does not produce the intended truth test, and zero is a different value.
2. Which counts active matches after the example left join? A: COUNT(*); B: COUNT(l.id); C: COUNT(e.course_id); D: COUNT(1). **Answer C.** The right key is null in the unmatched result row, while the other expressions still count that row.
3. Which is a defensible index claim? A: every query becomes faster; B: writes are free; C: planning no longer matters; D: benefit depends on access pattern and selectivity. **Answer D.** Extra access structures cost storage and maintenance, and the optimizer can prefer a scan.
4. What does database rollback undo automatically? A: every sent email; B: an external payment; C: its transaction's uncommitted database changes; D: another committed transaction. **Answer C.** External side effects need their own coordination contract.

### Short questions

What are Ben's active totals? **Zero courses and zero credits.** What is Asha's average non-null score? **80.** Can the same learner enroll twice in the same course under this schema? **No**, because the composite primary key prohibits that duplicate pair. Does this prohibit two learners sharing a name? **No**; name is not declared unique.

### Long question

Derive a report of every learner and the number of active courses without excluding empty groups. **Solution:** begin with learner as the preserved relation, left-join only active enrollments in ON, group by learner identity and selected name, then count the non-null enrollment key. This construction makes each choice correspond to a requirement and avoids repairing an incorrect inner join afterward with invented zero rows.

### Assignment and practical task

Add an awards table and produce active-course totals together with award totals. **Acceptance criteria:** a learner with two enrollments and three awards must report two and three, not six and six; learners with neither relationship remain present; repeated names do not merge learners. **Solution design:** aggregate enrollments and awards separately to one row per learner, left-join both aggregates to learner, and apply explicit zero defaults for missing aggregate rows.

### Challenge problem

A reservation writes stock and a reservation record, commits, but the response is lost. The client retries. How can duplicate deduction be prevented? **Solution outline:** require a unique operation key, record its request identity and outcome transactionally with the deduction, and return the recorded outcome for a matching retry. Reject reuse of the same key with a conflicting request. A key stored only in application memory fails after restart and across multiple instances.

## Common mistakes

Avoid counting joined rows when the requirement is to count child facts, using DISTINCT to conceal unexplained multiplicity, comparing null with equality, or expecting insertion order without ORDER BY. Do not interpret ACID as automatic enforcement of every business rule. Do not perform external side effects inside a retry loop without a duplication policy. Do not claim that SQLite tests verify PostgreSQL's concurrency behavior.

## Industry practices

Encode essential invariants in the schema and application boundaries, use bound parameters rather than SQL string concatenation, define report grain, and inspect plans with representative data. Keep transactions as short as the consistency requirement permits. Treat schema changes as operational changes with validation and rollback considerations. Measure lock waits, pool waits and query work separately. Test invalid relationships and null cases as deliberately as ordinary successful rows.

## Revision sheet

Tables model facts; keys identify them; foreign keys constrain relationships. Join multiplicity follows relationship cardinality. A left join preserves unmatched left rows, but later filters can remove them. Null requires explicit semantics. COUNT(*) counts rows while COUNT(expression) ignores null expressions. WHERE filters rows and HAVING filters groups. Normalization addresses dependencies and anomalies; denormalization introduces maintenance obligations. Transactions preserve declared invariants under a specific isolation and failure contract. Conditional updates, checked outcomes and idempotent retries solve different parts of a reliable write path.

**Declare the grain.** State what one row represents before choosing a query. An enrollment is a learner-course relationship, not another copy of the learner. Joining three enrollments to two awards can produce six combinations. Aggregate independent child relations to the intended grain before joining their totals. DISTINCT is not a general repair for incorrect multiplicity. ORDER BY is required for a dependable output order; insertion order is not a query contract.

**Retain missing relationships deliberately.** A left join's unmatched row contains null right-side values. Put the active-enrollment condition in ON when every learner must remain in the report. Moving that predicate into WHERE changes the result population. COUNT of a non-null child key counts matches; COUNT(*) counts result rows. SUM and AVG need an explicit missing-value interpretation. Coalescing a missing score to zero changes the business meaning and should be justified rather than inserted mechanically.

**Enforce and preserve.** Keys, NOT NULL, CHECK and foreign keys express different restrictions. Engine details matter: SQLite foreign-key enforcement is connection-specific, and its ordinary non-integer primary keys need explicit NOT NULL to avoid a historical null exception. The conditional stock update combines eligibility and subtraction, but callers must bind a positive quantity and inspect the affected-row count. Related writes belong in one transaction. A rejected or rolled-back operation must not leave a partial stored result.

**Observe the real system.** ACID is a vocabulary, not a proof that every business rule or external side effect is covered. Isolation names require engine-specific interpretation. Deadlocks and serialization failures can require retrying an entire transaction under a bounded policy. A lost response after commit needs an operation identity to prevent duplicate effects. Indexes and connection pools should be sized and evaluated with representative workloads. Inspect plans and cardinality estimates; do not extrapolate performance from a tiny teaching database or treat SQLite fixture success as a concurrency test of PostgreSQL.

## Cheatsheet

| Question | First check |
| --- | --- |
| Unexpected duplicate total | Grain and child-table multiplication |
| Missing zero-count parent | LEFT JOIN filter placement |
| Wrong null behavior | IS NULL, aggregate and CHECK semantics |
| Slow report | Representative plan, selectivity and statistics |
| Lost update | Atomic conditional transition or suitable transaction coordination |
| Duplicate retry effect | Durable operation identity and outcome |

## FAQs

**Is a view a cached table?** Not ordinarily; a materialized result is a different feature with a freshness contract. **Does a foreign key create every useful index automatically?** Do not assume it; inspect the chosen engine's behavior and workload. **Can a null score mean zero achievement?** Only if the domain explicitly defines it that way. **Are these examples a production database schema?** They are a tested teaching model; production requires authorization, lifecycle, migrations and operational policies beyond this chapter's schema.

## Learning outcomes

The reader can design a small relational schema, derive joins from cardinality, predict null and aggregation behavior, explain normalization trade-offs, and reason about a state-changing operation across transaction and retry boundaries. The reader can also distinguish what portable SQL examples demonstrate from what requires engine-specific concurrency verification.

## References

Engine details are documented in PostgreSQL 18's [table expressions](https://www.postgresql.org/docs/18/queries-table-expressions.html) and [transaction isolation](https://www.postgresql.org/docs/18/transaction-iso.html), and SQLite's [SELECT semantics](https://www.sqlite.org/lang_select.html) and [foreign-key configuration](https://www.sqlite.org/foreignkeys.html). The schema, report, calculations and assessment cases are original examples.
