# Creational design patterns and object ownership

## Concept overview

Creational patterns organize how valid objects are assembled and how callers depend on their concrete types. They are useful when construction has meaningful variation, sequencing or ownership rules. They are not a requirement to replace every constructor with an elaborate hierarchy. The design question is which change should be possible without forcing unrelated callers to change.

This chapter compares Factory Method, Abstract Factory, Builder, Prototype and Singleton through a document-generation example. It separates choosing a product type from assembling one product, and separates copying a value from sharing an application-wide object. Java 21 is used so that the examples can be compiled and tested as one small program.

## Beginner explanation

### Construction has a contract

A constructor should leave its object in a valid state. If a report requires a nonblank title and at least one content line, those requirements should hold after construction rather than being deferred until an unrelated renderer fails. Optional settings can make construction awkward, but adding a builder does not remove the need to validate the final result.

Suppose a caller directly creates an HTML heading renderer and a plain-text body renderer. Both objects may work individually, yet the resulting document combines incompatible output conventions. A factory for a related family can make the intended combination explicit. This is a different problem from supplying a report's title, author and optional sections in a readable order.

### Five different sources of change

Factory Method varies a product-creation step inside an extensible operation. Abstract Factory supplies a compatible family of products. Builder separates a construction process from its final representation or makes a complex value's assembly explicit. Prototype derives a new object from an existing model under a defined copy policy. Singleton constrains access to a shared instance within a particular runtime scope. Remembering these intents is more useful than memorizing five class diagrams without a reason to choose them.

## Core theory

### Factory Method

In Factory Method, a creator's operation uses a product supplied by an overridable creation method. The operation can retain its overall lifecycle while a subclass chooses the concrete product. In the example, a report job validates and renders an artifact, while its family creation method determines the renderer family.

A static helper named create is not automatically the classic Factory Method pattern. It may be a useful simple factory that chooses a type with a switch, but that is a different extension mechanism. The distinction matters during interviews because the benefit and cost differ: subclass-based creation couples variation to a hierarchy, while a supplied factory function can use composition instead.

### Abstract Factory

Abstract Factory exposes operations for creating related product types. A document family provides a heading renderer and a body renderer under one convention. A text family produces text components; an HTML family produces HTML components. The client depends on the family interface, so it can use a different compatible family without naming each implementation.

The interface alone does not magically prove compatibility. An incorrectly implemented family can still mix incompatible products. The architecture makes the family boundary explicit, and contract tests verify that each implementation follows it. Adding a new family is usually straightforward; adding a new product role to every family can require changes across the factory interface and its implementations.

### Builder

Builder supports a controlled assembly process. In this chapter a mutable builder gathers title and lines, and build creates an immutable report specification. The built value defensively copies the list of lines. Reusing the builder later therefore cannot change an already-built report.

The fluent builder shown here is a common value-construction variant. The broader pattern can also have a director that performs a construction sequence against builders producing different representations. Neither variant requires a director when there is no useful shared sequence. A builder with every field optional and no final validation merely postpones invalid-state bugs.

### Prototype

Prototype starts from an existing model rather than reconstructing every setting from scratch. Copy depth is the central contract. The report's withTitle method creates a new report specification while reusing immutable strings and an unmodifiable list safely. If the components were mutable objects, the same sharing decision would require additional analysis.

Prototype need not use Java's clone mechanism. An explicit copy constructor or copy-with method can express domain invariants more clearly. Copying an entity with a database identity is especially different from copying a value template: duplicating the identity may create two objects that incorrectly claim to be the same business entity.

### Singleton

A Singleton provides one controlled instance in a specified scope. Java enum instances offer a concise way to express a fixed instance such as the immutable limits policy below. Class initialization provides the relevant initialization coordination; the design does not require hand-written double-checked locking.

One instance per class-loader context is not one instance across a cluster, multiple processes or every possible class loader. Singleton also does not make mutable fields thread-safe. Global access can hide dependencies and complicate tests, so explicit dependency injection is often preferable. A plain constant is sufficient when all that is needed is one constant value; a Singleton should not be introduced merely to make a diagram look complete.

## Visual learning

```text
ReportSpec.Builder -> validated immutable ReportSpec
                               |
                         ReportJob.run
                               |
                     factory method: family()
                               |
                  +------------+------------+
                  |                         |
               TextFamily                HtmlFamily
            heading + content         heading + content
                  |                         |
                  +------ compatible Artifact ------+

prototype variation: existing ReportSpec -> withTitle -> new ReportSpec
shared policy: immutable Limits.INSTANCE -> validates line count
```

| Pattern | Variation it controls | Typical cost |
| --- | --- | --- |
| Factory Method | A creation step in a creator lifecycle | More hierarchy or extension points |
| Abstract Factory | A family of related product roles | New product roles affect every family |
| Builder | Assembly and final validation | Extra mutable assembly object/API |
| Prototype | Starting from an existing model | Copy depth and identity decisions |
| Singleton | Shared instance scope | Hidden coupling and lifecycle constraints |

## Java implementation

```java
import java.util.ArrayList;
import java.util.List;
import java.util.Objects;
import java.util.stream.Collectors;

public final class CreationalPatternsChapter {
    private CreationalPatternsChapter() {}

    public enum Limits {
        INSTANCE;
        public void checkLines(int count) {
            if (count < 1 || count > 1000) throw new IllegalArgumentException("1..1000 lines required");
        }
    }

    public record ReportSpec(String title, List<String> lines) {
        public ReportSpec {
            Objects.requireNonNull(title, "title");
            if (title.isBlank()) throw new IllegalArgumentException("title required");
            lines = List.copyOf(lines);
            Limits.INSTANCE.checkLines(lines.size());
        }
        public ReportSpec withTitle(String nextTitle) {
            return new ReportSpec(nextTitle, lines);
        }
        public static final class Builder {
            private String title;
            private final List<String> lines = new ArrayList<>();
            public Builder title(String value) { title = value; return this; }
            public Builder line(String value) { lines.add(Objects.requireNonNull(value)); return this; }
            public ReportSpec build() { return new ReportSpec(title, lines); }
        }
    }

    public interface Heading { String render(String title); }
    public interface Content { String render(List<String> lines); }
    public interface Family {
        Heading heading();
        Content content();
        String extension();
    }

    public static final class TextFamily implements Family {
        public Heading heading() { return title -> title + "\n"; }
        public Content content() { return lines -> String.join("\n", lines); }
        public String extension() { return ".txt"; }
    }

    private static String escapeHtml(String text) {
        return text.replace("&", "&amp;").replace("<", "&lt;")
                .replace(">", "&gt;").replace("\"", "&quot;");
    }

    public static final class HtmlFamily implements Family {
        public Heading heading() { return title -> "<h1>" + escapeHtml(title) + "</h1>"; }
        public Content content() {
            return lines -> lines.stream().map(line -> "<p>" + escapeHtml(line) + "</p>")
                    .collect(Collectors.joining());
        }
        public String extension() { return ".html"; }
    }

    public record Artifact(String extension, String body) {}
    public abstract static class ReportJob {
        protected abstract Family family();
        public final Artifact run(ReportSpec report) {
            Objects.requireNonNull(report, "report");
            Family selected = Objects.requireNonNull(family(), "family");
            return new Artifact(selected.extension(),
                    selected.heading().render(report.title()) + selected.content().render(report.lines()));
        }
    }
    public static final class TextJob extends ReportJob {
        protected Family family() { return new TextFamily(); }
    }
    public static final class HtmlJob extends ReportJob {
        protected Family family() { return new HtmlFamily(); }
    }
}
```

The HTML result is a safe text-containing fragment for this narrow rendering context, not a sanitizer for arbitrary HTML or JavaScript. The strings are inserted into element text positions after escaping. If the design later emits URLs, styles or scripts, each new context needs its own validation and encoding contract. A pattern name does not provide that security analysis.

## Worked numerical example

Build a report with title “Weekly progress” and two lines. The builder contains two list entries; build copies the list structure into the report's unmodifiable representation. Add a third line to the builder and build again. The first report still has two lines, and the second has three. A withTitle call on the first report preserves its two-line content while returning a new value with another title.

If there are n lines containing a total of m characters, the list snapshot requires O(n) reference storage when a copy is needed, while rendering must inspect the relevant characters and produces output proportional to m plus markup overhead. Prototype-style sharing of immutable strings avoids copying every character merely to change a title. This is a reasoned cost model, not a claim that every Java library call always allocates a new list internally.

## Intermediate explanation

### Composition, dependencies and test seams

The report job could accept a Family in its constructor instead of using subclasses. That composition-based design can be simpler when the only variation is the family. Factory Method becomes useful when an established creator lifecycle already has a meaningful subclass extension point. A good review asks whether the pattern clarifies the existing source of variation or creates a new hierarchy without a need.

Builders should not be shared between concurrent requests unless explicitly designed for it. Their mutable assembly state belongs to one construction process. The completed immutable report can be shared more freely because its reachable components here are immutable strings inside an unmodifiable list. The policy Singleton is also immutable; if it later acquires counters or reloadable settings, its concurrency contract changes.

### Validity at boundaries

The record's constructor validates even when callers bypass Builder and invoke the constructor directly. Putting every check only in build would leave another path to invalid state. The prototype operation also passes through the same constructor, preserving the invariant. This is a general design rule: every public construction path should converge on the required validity checks.

Factories should return products whose lifecycle is clear. A factory returning a new database connection and a factory returning a shared connection pool create different ownership obligations. The caller needs to know whether it must close the result, whether the result can be retained, and whether another caller can use it concurrently. Hiding new behind a method does not remove those questions.

## Advanced explanation

### Object pools and lazy initialization

An object pool reuses a bounded set of resources rather than creating an unbounded new resource for every request. Pools are useful for expensive or limited resources such as connections, but they require acquisition, release, timeout, health and exhaustion policies. Pooling cheap ordinary objects can add contention and retention without improving performance. A pool is not merely a Singleton collection of objects.

Lazy initialization delays creation until needed. Its correctness depends on who can request the value concurrently, how publication is coordinated, and what happens if construction fails. Repeating a failed initialization may be desirable for a transient connection and undesirable for a permanently invalid configuration. These are lifecycle choices that should be explicit in the factory's contract.

### Versioned families and plugin boundaries

An Abstract Factory used for plugins becomes a compatibility interface. Adding a new product method can break existing implementations. Default methods can help some evolution cases but do not create meaningful behavior for a plugin that cannot support the new role. Versioned capabilities or smaller factory interfaces may be more appropriate than one ever-growing factory.

Prototype operations also need a policy for external resources. Copying an open stream does not normally create an independent stream position. Copying a service client may duplicate configuration while retaining a shared connection pool. A general shallow clone cannot decide the correct ownership semantics for those resources. Explicit domain copies make those decisions reviewable.

## Real-life applications

A document service can choose a renderer family while keeping its report data model stable. A test suite can supply a fake family whose products record calls, making construction behavior observable without writing files. A configuration builder can validate optional settings before an application starts. A prototype template can create a new report specification without re-entering every immutable section.

In contrast, an application-wide mutable Singleton can make one test alter another test's behavior. A factory that silently caches products can violate a caller's expectation of a fresh instance. These are not failures of the vocabulary; they are failures to specify scope, lifetime and mutation. Pattern selection should follow those contracts.

## Interview preparation

### Basic interview questions

**How does Builder differ from a factory?** Builder organizes assembly of a value or representation, while a factory primarily supplies a product under a creation-selection contract. **Does Singleton guarantee thread-safe methods?** No; instance-count control and safe mutable-state access are separate problems.

### Intermediate interview questions

**What distinguishes Abstract Factory from Factory Method?** The former exposes a related product family; the latter varies a creation step in a creator's operation. They can be combined, as in this example. **Why validate in the record constructor as well as use a builder?** Direct construction and prototype copies must preserve the same invariant.

### Advanced interview questions

**Why is Prototype not synonymous with clone?** The pattern concerns deriving a new object from an existing model; explicit domain-copy operations can implement it with clearer identity and ownership rules. **What is difficult about evolving an Abstract Factory?** Adding a product role affects every family and its compatibility contract, even if adding one new family is easy.

### Scenario-based questions

**A built report changes when its builder is reused. What failed?** The report retained the builder's mutable list rather than taking an appropriate snapshot. **Two services each have their own “global” Singleton. Is that contradictory?** No; the instance scope is local to a runtime/class-loading context, not automatically distributed across services.

### Lead engineer questions

**When should a hierarchy be replaced with a supplied factory?** When composition expresses the variation more clearly and subclass lifecycle behavior adds no value. **What should factory contract tests inspect?** Product compatibility, validity, resource ownership, fresh-versus-shared behavior and failures, not merely the returned class name.

### Architect questions

**How should a shared resource factory handle exhaustion?** Define bounded capacity, acquisition timeout, cancellation, health checks and observable failure rather than creating unlimited resources. **Can a plugin family be extended indefinitely through one interface?** That increases compatibility cost; capability-specific interfaces or explicit version negotiation may provide a more controlled evolution path.

## Practice and worked answers

### MCQs

1. Which pattern supplies compatible heading and body products? A: Singleton; B: Abstract Factory; C: Iterator; D: Observer. **Answer B.** The contract concerns related product roles, not only one shared instance.
2. Which operation expresses a prototype variation here? A: withTitle; B: printing a title; C: checking a line count; D: selecting an extension. **Answer A.** It derives a new validated value from an existing report under an explicit sharing policy.
3. Which establishes the classic Factory Method structure? A: any method named create; B: every static constructor; C: an overridable creation step in a creator operation; D: any use of new. **Answer C.** Intent and extension structure distinguish it from a generic factory helper.
4. What does List.copyOf guarantee for this example? A: every element is deeply frozen; B: all objects are cloned; C: no memory is shared; D: the resulting list cannot be structurally modified. **Answer D.** The report's elements are safe to share because strings are immutable; arbitrary mutable elements would require another policy.

### Short questions

What happens when build is called before a title is supplied? **Construction fails**, rather than publishing an invalid report. What happens when a line is added after the first build? **The builder changes, while the first report remains stable.** Why does the text family not escape angle brackets? **Its product contract is plain text; HTML encoding would change that text representation unnecessarily.**

### Long question

Explain how each construction path preserves the report invariant. **Solution:** direct construction validates title, snapshots lines and checks count. Builder delegates to that constructor. WithTitle delegates to it as well. Therefore no public path in the example bypasses the invariant. Rendering receives a valid immutable specification, while each family remains responsible for its own output contract.

### Assignment and practical task

Add a Markdown family and job. **Acceptance criteria:** its heading and body follow a documented Markdown convention; text that resembles Markdown syntax has a deliberate escaping policy; the file extension matches the family; existing text and HTML tests continue to pass. Do not modify ReportSpec merely to add a new output family. This demonstrates separating report data from representation choice.

### Challenge problem

A report template contains mutable chart objects instead of strings. Is the existing withTitle implementation an independent copy? **Solution:** no; the unmodifiable list prevents structural edits but still shares mutable charts. Choose immutable chart values, deep-copy each chart under its contract, or explicitly document shared charts. The correct answer depends on whether changing one report's chart is allowed to change another report.

## Common mistakes

Avoid choosing patterns before identifying variation, assuming every factory returns a fresh object, sharing mutable builders across requests, equating unmodifiable containers with deeply immutable graphs, or treating a local Singleton as a distributed lock. Do not introduce object pooling without measuring creation cost and defining resource lifecycle. Do not use a broad clone operation to conceal unresolved identity decisions.

## Industry practices

Keep constructors and final assembly validation authoritative. Prefer explicit ownership and small interfaces. Use composition when it makes dependencies easier to test, and use subclass extension points only where they express a real lifecycle. Record fresh-versus-shared semantics in factories. Test invalid construction and builder reuse. Measure allocation or pooling changes instead of assuming a named pattern is automatically faster or more scalable.

## Revision sheet

Factory Method varies creation within a creator operation. Abstract Factory supplies a related family. Builder organizes assembly and final validation. Prototype derives a new object under a copy policy. Singleton controls instance access in a defined scope. These concerns can coexist but should not be confused. Validity must hold across every construction path, and ownership remains important whether an object comes from new, a factory, a builder or a template.

**Selection.** Start with the source of variation. Different implementations of one lifecycle step suggest a factory extension point. Several products that must remain compatible suggest a family. Many optional construction inputs suggest a builder, provided it makes valid assembly clearer than a constructor. Deriving a new value from an existing model suggests a prototype operation. None of these observations requires a global access point. When a constructor or injected dependency expresses the requirement clearly, a larger pattern hierarchy may add no value.

**Validity.** The report's constructor remains authoritative. Builder and withTitle converge on it rather than maintaining competing validation rules. A builder may temporarily contain incomplete state; its completed product must satisfy the final invariant. Reusing the builder cannot mutate a report already built. List.copyOf protects the list structure, while immutable string elements make sharing safe here. Replacing strings with mutable charts changes that argument and requires a fresh ownership decision.

**Lifetimes.** A factory can return a fresh object, a cached instance or a pooled resource. Callers need to know which contract applies, who closes a resource and whether concurrent use is permitted. A Singleton's initialization mechanics do not synchronize later mutable operations. Its scope is not automatically every process, host or service in a deployment. Pools need acquisition, release, capacity, timeout and health policies; they are not free performance improvements.

**Evolution and verification.** Adding one renderer family should leave report data unchanged. Adding a new product role to the family interface can affect every implementation. Test compatibility and behavior, not only concrete class names. Cover invalid construction, direct-constructor calls, builder reuse, copied values and escaping boundaries. HTML text escaping in this example is not a universal policy for URLs, scripts or arbitrary markup. A pattern provides vocabulary for a design decision; its correctness still depends on the contracts and tests of the actual implementation.

## Cheatsheet

| Design pressure | Candidate | Question before adopting |
| --- | --- | --- |
| Vary one creation step | Factory Method or supplied factory | Is inheritance actually useful? |
| Keep related products compatible | Abstract Factory | How will new product roles evolve? |
| Assemble a complex valid value | Builder | Where is final validation enforced? |
| Derive from a template | Prototype | What is copied and what is shared? |
| One shared instance in a scope | Singleton or explicit shared dependency | What are lifetime and concurrency rules? |

## FAQs

**Must every pattern appear in one production class?** No; the combined example is pedagogical, and simpler requirements deserve simpler designs. **Is an enum Singleton suitable for mutable global configuration?** Its instance mechanics do not solve reloading, isolation or synchronization. **Can Builder produce mutable objects?** Yes, but the example chooses an immutable result to make ownership clear. **Is Prototype only for expensive objects?** It can also express convenient template variation; cost is only one possible motivation.

## Learning outcomes

The reader can distinguish the five creational intents, explain their trade-offs, implement validated construction in Java, reason about copying and sharing, and recognize when a simpler constructor or injected dependency is a better design. The reader can test the behavior a pattern promises rather than merely identify its diagram.

## References

Java mechanics are documented in the [List API](https://docs.oracle.com/en/java/javase/21/docs/api/java.base/java/util/List.html), the [class-initialization specification](https://docs.oracle.com/javase/specs/jls/se21/html/jls-12.html#jls-12.4.2), and the [enum-class specification](https://docs.oracle.com/javase/specs/jls/se21/html/jls-8.html#jls-8.9). Pattern names use their conventional software-design meanings; the report model, implementation, comparisons and assessments are original material.
