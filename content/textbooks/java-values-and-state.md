# Java values, references and controlled state

## Concept overview

A Java program manipulates values under a type system. Some values are numbers or booleans; others are references to objects. Understanding the difference is necessary before studying collections, object-oriented design, concurrency or frameworks. Many apparent framework bugs begin as ordinary mistakes about aliasing, overflow, nullability or object ownership.

This chapter follows one small inventory model from source code to execution. It explains declarations, initialization, assignment, scope, primitive and reference types, expressions, control flow and array boundaries. Java 21 is the language baseline. The examples require no Spring framework, database or build tool, so their behavior can be examined independently of infrastructure.

## Beginner explanation

### Declaration, initialization and assignment

In `int count = 3;`, `int` is the variable's type, `count` is its name, and three is its initial value. A later statement `count = count + 1;` first evaluates the right-hand expression using the current value and then assigns the result. The variable's name remains the same while its stored value changes. A declaration establishes a variable; an assignment updates an existing variable.

A local variable must be definitely assigned before it is read. Object fields and array components receive default values, but that does not imply every business object is valid after default initialization. An inventory quantity of zero might be valid, while a missing product identifier might not be. Language initialization rules and domain invariants answer different questions.

Scope describes where a name can be used in source code. Lifetime describes when a variable or object exists during execution. A local name can leave scope while an object it referred to remains reachable through another reference. Consequently, leaving a method does not necessarily destroy every object created by that method.

### A reference is a value

Suppose `int[] first = {2, 4};` and `int[] second = first;`. There is one array object and two reference variables. Assigning `second` did not copy the array. Updating `second[0]` changes the object that `first` also refers to. By contrast, assigning one `int` variable to another copies the numeric value; later reassignment of either variable does not update the other.

Java passes arguments by value. For an object argument, the copied value is a reference. A method can use that reference to mutate a shared object, but assigning its parameter to a different object does not replace the caller's variable. This statement explains both observations without describing Java as sometimes passing by reference.

## Core theory

### Source, bytecode and execution

The JDK provides development tools such as `javac` along with a Java runtime. Compilation checks language rules and produces class files containing bytecode and metadata. A JVM loads and verifies classes and executes their instructions. Implementations can interpret instructions and compile frequently used code to machine code; the language contract does not require a particular optimization strategy. The expression “JRE” refers to the runtime environment, not a promise that every modern vendor distributes a separate standalone installer with that name.

Portability depends on more than a `.class` suffix. The runtime must support the class-file version and required APIs. Native libraries, operating-system paths and environmental assumptions can still make an application platform-dependent. Selecting Java 21 here states a reproducible language and API baseline rather than claiming compatibility with every JVM ever released.

### Primitive types and arithmetic

Java has integral types `byte`, `short`, `int`, `long` and `char`, floating-point types `float` and `double`, and `boolean`. A `char` is an unsigned UTF-16 code unit, not necessarily a complete Unicode character. A supplementary Unicode character uses two code units. Algorithms that count `String.length()` are counting code units, which is a different contract from counting code points or user-perceived characters.

An `int` is a signed 32-bit value. Arithmetic can overflow without throwing an exception. If overflow is unacceptable, use a wider type when its range is sufficient, checked operations such as `Math.addExact`, or an arbitrary-precision representation. Merely assigning an overflowing `int` expression to a `long` does not recover the lost value: widening must happen before the arithmetic that needs the wider range.

Integer division truncates toward zero. Thus `7 / 2` is three and `-7 / 2` is minus three. The remainder satisfies the corresponding division identity and can be negative. For nonnegative bucket indices, a normalized remainder or `Math.floorMod` can express the intended contract more clearly than assuming `%` always returns a nonnegative value.

### Expressions and control flow

The conditional operators `&&` and `||` short-circuit. In `index >= 0 && index < a.length`, the second condition is evaluated only if the first is true. Short-circuiting can protect a subsequent operation, but the order must protect the actual dereference: `a != null && a.length > 0` is safe when `a` is null, while the reverse order is not.

An `if` chooses a branch; a loop repeats a body while its condition permits it. A useful loop explanation states what remains true after each iteration and what decreases toward termination. To sum an array, maintain that the accumulator equals the sum of the already-visited prefix and that the next index lies between zero and the array length. The loop ends when the visited prefix is the whole array. This is a correctness argument rather than a memory trick about where to put `i++`.

## Visual learning

```text
first  ---------+
                +----> array A: [2, 4]
second ---------+

copy ----------------> array B: [2, 4]

mutate second[0] -> A changes -> first observes the change
reassign second -> only that reference variable changes
mutate copy[0]  -> B changes -> A is unaffected
```

| Operation | What is copied? | Does it isolate array contents? |
| --- | --- | --- |
| `int y = x` | Primitive value | Not an array operation |
| `int[] b = a` | Reference value | No |
| `int[] b = a.clone()` | Primitive components into a new array | Yes for these components |
| `Widget[] b = a.clone()` | References into a new outer array | No isolation of each Widget |
| `final int[] a = ...` | No extra copy | Prevents reassignment of `a`, not element mutation |

## Intermediate explanation

### Arrays and boundaries

An array's length is fixed after creation. Its valid indices are zero through `length - 1`; an insertion that needs more capacity requires another representation or another array. Deleting an element from a logical sequence stored in an array means defining how the remaining values move and how logical size differs from physical capacity. Setting a component to zero does not physically shrink the array.

When a method returns its internal mutable array, callers can bypass the object's validation. A defensive copy can establish a boundary, but the required depth depends on the component type. Copying a primitive array isolates its numbers. Copying an array of references preserves shared referenced objects. A complete ownership policy must explain whether those objects are immutable, copied too, or deliberately shared.

### Equality and null

For primitive numbers, `==` compares numeric values after the relevant conversions. For reference values, `==` asks whether they refer to the same object, or are both null. A class can implement `equals` for domain equality. Two separately created strings can contain the same text without being the same object; use the text-equality contract rather than relying on string interning or incidental object reuse.

`null` means the reference does not designate an object. It is not an empty string, an empty array or a zero-valued object. A method can reject null, accept it as a documented absence, or model absence explicitly. The choice should be consistent. Returning null for both “not found” and “database unavailable” collapses two different states and makes correct handling harder.

### final and local type inference

A `final` variable can be assigned only once under Java's assignment rules. It does not recursively freeze an object. An immutable class instead prevents observable state changes after construction, including changes through leaked mutable references. Local `var` asks the compiler to infer a type from an initializer; it does not make the variable dynamically typed. A later assignment must still be compatible with the inferred type.

## Java implementation

```java
import java.util.Arrays;
import java.util.Objects;

public final class JavaValuesChapter {
    private JavaValuesChapter() {}

    public static long sum(int[] values) {
        Objects.requireNonNull(values, "values");
        long total = 0;
        for (int value : values) total += value;
        return total;
    }

    public static void rebind(int[] values) {
        values = new int[]{99}; // The caller's variable is unchanged.
    }

    public static void replaceFirst(int[] values, int replacement) {
        Objects.requireNonNull(values, "values");
        if (values.length == 0) throw new IllegalArgumentException("empty array");
        values[0] = replacement;
    }

    public static int[] copiedAndReplaced(int[] values, int replacement) {
        Objects.requireNonNull(values, "values");
        int[] copy = values.clone();
        replaceFirst(copy, replacement);
        return copy;
    }

    public static final class Inventory {
        private final String productId;
        private int quantity;

        public Inventory(String productId, int quantity) {
            this.productId = Objects.requireNonNull(productId, "productId");
            if (productId.isBlank() || quantity < 0)
                throw new IllegalArgumentException("identifier and nonnegative quantity required");
            this.quantity = quantity;
        }

        public void receive(int amount) {
            if (amount < 0) throw new IllegalArgumentException("negative receipt");
            int next = Math.addExact(quantity, amount);
            quantity = next; // Commit only after validation and arithmetic succeed.
        }

        public void dispatch(int amount) {
            if (amount < 0 || amount > quantity)
                throw new IllegalArgumentException("invalid dispatch");
            quantity -= amount;
        }

        public int quantity() { return quantity; }
        public String productId() { return productId; }
    }

    public static void main(String[] args) {
        int[] first = {2, 4};
        int[] alias = first;
        rebind(alias);
        replaceFirst(alias, 7);
        int[] copy = copiedAndReplaced(first, 10);
        System.out.println(Arrays.toString(first)); // [7, 4]
        System.out.println(Arrays.toString(copy));  // [10, 4]
        System.out.println(sum(first));            // 11
    }
}
```

The sum uses a `long` accumulator before addition. Any realizable Java `int[]` has at most an int-sized number of components, so the mathematical sum of its int components fits within a signed long's range. This reasoning is specific to that input contract; it does not imply arbitrary collections of arbitrary long values can be summed safely in a long.

Inventory validates before mutating. If `receive` overflows, the previous quantity remains unchanged because assignment occurs only after the checked addition succeeds. The class is deliberately not thread-safe. Its methods illustrate single-threaded invariants, not a complete reservation system or concurrent stock service.

## Worked numerical example

Start with quantity 12. Receiving five computes `next = 17` and commits it. Dispatching nine leaves eight. Dispatching ten must fail because the requested amount exceeds the current quantity; the state remains eight. A method that subtracts first and validates afterward temporarily violates the invariant and can accidentally leave invalid state when it throws.

For arithmetic promotion, let `int a = 2_000_000_000`. The expression `long bad = a + a` performs int addition first and produces `-294_967_296` before widening. `long good = (long) a + a` produces `4_000_000_000`. `Math.addExact(a, a)` rejects the int overflow. These are three distinct contracts, so choosing one requires knowing the application's permitted range.

## Advanced explanation

Aliasing is not inherently a defect. Shared references enable object graphs, caches and collaborative state. The defect is allowing mutation to cross an ownership boundary unexpectedly. An API should distinguish a live view from a snapshot. A live view can change when its backing object changes; a snapshot should remain stable under changes that the contract excludes. Copying without documenting the cost and depth can create both performance surprises and false confidence.

Garbage collection concerns reachability, not business completion. An object is not necessarily collectible when a task finishes if a static collection, listener or closure still references it. Conversely, garbage collection does not close every external resource at the appropriate time. Files, sockets and database handles need their own lifecycle management. Object-memory lifetime and external-resource lifetime must be reasoned about separately.

Concurrency adds visibility and atomicity requirements to the inventory example. Two callers can both read quantity ten and each dispatch seven if the check and subtraction are not coordinated. Making the field volatile would not make the compound check-and-update atomic. A lock, transactional store or suitable atomic state transition is needed, chosen according to where the authoritative state lives. This chapter exposes that boundary without pretending the small class solves distributed inventory.

## Real-life applications

A grade calculator can safely pass a read-only snapshot of numeric scores to a computation; returning a mutable backing array would let a caller alter the stored grades. A configuration object can use immutable values so many components share it without negotiating every read. A game simulation may intentionally share mutable positions, but then the update order becomes part of its model. These examples show why ownership is a design decision rather than a universal rule to copy everything.

At a service boundary, parse external strings into validated domain values, perform state transitions under their required coordination, and format results afterward. A framework annotation does not replace the invariant. A constructor that permits a negative stock value leaves every later method responsible for repairing an invalid starting state.

## Interview preparation

### Basic interview questions

**What is copied when an object is passed to a method?** The reference value is copied into a parameter variable; the object itself is not copied automatically. **Does a local variable receive zero automatically?** It must be definitely assigned before use. Default initialization of fields and array components is a different rule.

### Intermediate interview questions

**Why does a final array remain mutable?** Final constrains assignment to the reference variable, not writes through that reference. **Is clone always a deep copy?** No. An object array's clone contains the same element references. The required isolation must be defined for the entire reachable state that matters.

### Advanced interview questions

**Why can widening after addition be too late?** The expression's operand types determine the arithmetic before assignment conversion. An overflowed result cannot be restored by placing it in a larger destination. **Does garbage collection prevent memory leaks?** Reachable objects can be retained unnecessarily; garbage collection cannot infer that the application no longer needs them.

### Scenario-based questions

**A method changes an array despite its documentation promising no mutation. Where is the likely fault?** It may have assigned a second reference instead of copying the array, or copied only the outer layer of a nested structure. **An invalid receipt changes quantity before throwing. What should change?** Validate inputs and compute a candidate state before committing the field assignment.

### Lead engineer questions

**How should ownership be reviewed?** Identify who creates, mutates and exposes each object; inspect returned collections, callbacks and shared references, then document snapshot versus live-view semantics. **How can arithmetic boundaries be enforced consistently?** Define domain ranges and select checked operations or wider representations at the boundary, with tests at minimum and maximum values.

### Architect questions

**Can the inventory class be made distributed by adding synchronized methods?** No. Synchronization coordinates threads sharing that monitor in one JVM, not independent service instances or a database. **When should a shared object be immutable?** When stable snapshots simplify correctness and update costs are acceptable. Large frequently changing structures may need controlled mutation, persistent structures or versioned storage instead of indiscriminate copying.

## Practice and worked answers

### MCQs

1. After `int[] b = a`, how many arrays were created by that assignment? A: zero; B: one; C: two; D: one per element. **Answer A.** Assignment copies the reference value; it does not allocate an array.
2. What does `7 / 2` produce with int operands? A: 3.5; B: 4; C: 3; D: an exception. **Answer C.** Integer division truncates toward zero; the operand types determine the arithmetic before assignment.
3. What does `final Inventory stock` prohibit? A: calling receive; B: reassigning stock; C: reading quantity; D: every mutation reachable through stock. **Answer B.** Final constrains that variable, not the mutability of its referent.
4. Which safely checks a nullable array? A: `a.length > 0 && a != null`; B: `a != null && a.length > 0`; C: `a.length >= 0`; D: `a != null & a.length > 0`. **Answer B.** Short-circuit evaluation prevents the dereference when the null check fails; boolean `&` evaluates both operands.

### Short questions

Given `int x = 5; int y = x; y++;`, what is x? **Five**; the numeric value was copied. Given an empty array, what is its first valid index? **There is none**; length zero means the valid index set is empty. Why can `new String("a").equals(new String("a"))` be true? **The method compares text content**, independently of the two references' identities.

### Long question

Prove that sum returns the mathematical sum without changing its input. **Solution:** before each iteration, total equals the sum of the visited prefix. The next iteration adds exactly the next component and does not write to any component. After the finite traversal, the prefix is the entire array. The long-range argument above rules out arithmetic overflow for this particular input type, completing the proof rather than merely checking one example.

### Assignment and practical task

Extend Inventory with a transfer operation between two inventories of the same product. **Single-threaded acceptance criteria:** reject null destinations, different product IDs, negative transfers, insufficient source stock and destination overflow before changing either quantity. A successful transfer conserves the total quantity. The difficult part is atomic validation of both prospective states, not printing a success message. A concurrent implementation needs an additional coordination design and is outside this acceptance contract.

### Challenge problem

Why can a shallow copy of a two-dimensional int array still share mutable state? **Solution:** the outer array stores references to row arrays. Cloning it copies those references. Changing `copy[0][0]` therefore changes the shared first row. For a fully independent rectangular or ragged array, clone each non-null row as well, with an explicit policy for null rows. This reasoning applies to the actual object graph, not merely the number of brackets in a variable declaration.

## Common mistakes

Avoid saying that objects are passed by reference, that final means immutable, that all Java variables start at zero, or that a cast after overflow fixes the result. Do not treat a successful sample run as evidence that a loop respects empty inputs. Do not expose a mutable field and then rely on its setter to enforce all validation. Do not confuse UTF-16 code units with human-readable characters when defining string algorithms.

## Industry practices

Keep invariants near construction and state transitions. Prefer explicit contracts over clever expressions. Document mutation and ownership in API boundaries, use meaningful exception categories, and test that rejected operations leave state unchanged. Choose immutable values where they simplify sharing, but measure copying costs for large data. Pin the Java baseline in build configuration and test the same contract in the runtime used for deployment.

## Revision sheet

Declarations introduce variables; initialization supplies their first value; assignment changes an existing value. Scope is a naming rule, while object lifetime follows reachability and resource contracts. Primitive assignments copy primitive values; reference assignments copy references. Java arguments are passed by value. Arrays have fixed length and checked bounds. Final constrains reassignment, not deep mutation. Integer arithmetic can overflow before a widening assignment. A loop needs an invariant and termination argument. Validating a prospective state before committing it prevents failed operations from corrupting an object.

**Execution and representation.** Source compilation produces class files for a supported runtime; it does not eliminate environmental dependencies. The JVM's execution strategy may change while language behavior remains constrained by the specification. Int arithmetic has a finite range. In a sum or product, widen an operand before evaluating an expression that needs long arithmetic. An explicit cast is not a proof that the resulting value is meaningful. For quantities where overflow is an error, checked arithmetic makes the failure visible.

**Ownership and identity.** Draw variables separately from objects. Two arrows to the same array explain shared mutation; replacing one arrow explains why parameter reassignment does not replace the caller's variable. Cloning a primitive array copies its components into another array. Copying a reference array copies references and does not recursively duplicate the referenced graph. The appropriate copy policy follows the domain's ownership contract, not the convenience of a method named clone.

**Boundaries and state.** Valid indices are zero through length minus one. The position equal to length can be useful as an exclusive boundary, but it is not an element. Null and empty arrays represent different states unless the API deliberately equates them. Validate requests before applying mutations. When arithmetic can fail, compute and check the prospective result before committing it to a field. A rejected inventory request should leave the observable quantity unchanged.

**Reasoning checklist.** For each loop, identify the processed prefix, the next position and the decreasing work. For each method, state its input domain, mutation effects and failure contract. For each shared object, decide who can change it and whether concurrent calls are permitted. Final fields and volatile variables do not automatically make compound transitions atomic. Resource closure is separate from garbage collection. Test aliasing, empty inputs, boundary values and failed transitions, because ordinary positive examples conceal many state mistakes.

## Cheatsheet

| Concern | Reliable rule |
| --- | --- |
| Nullable reference | Check before dereferencing or reject at the boundary |
| Array loop | `0 <= index < length` |
| Primitive snapshot | Clone the array before mutation |
| Object graph snapshot | Define the necessary copy depth |
| Checked int addition | `Math.addExact(a, b)` |
| Wider arithmetic | Widen an operand before the operation |
| Immutable design | Prevent all observable mutation, including alias paths |

## FAQs

**Is var the same as JavaScript var?** No; Java local inference still produces a static type. **Does a record automatically make referenced lists immutable?** No; component references can designate mutable objects, so defensive copying may still be required. **Should every method catch every exception?** No; catch where a useful recovery or translation can be performed. **Does the code support concurrent inventory operations?** No. That limitation is deliberate and must remain visible if the example is reused.

## Learning outcomes

The reader can trace value and reference assignments, predict aliasing, distinguish scope from lifetime, write and justify an array loop, choose an arithmetic range deliberately, and preserve an object's invariant when an operation fails. These skills provide the foundation for collections, object-oriented modeling and concurrency without depending on framework terminology.

## References

The [Java Language Specification on types and variables](https://docs.oracle.com/javase/specs/jls/se21/html/jls-4.html) defines the primitive/reference distinction and assignment constraints. The [method invocation specification](https://docs.oracle.com/javase/specs/jls/se21/html/jls-15.html#jls-15.12.4.5) defines argument values and parameter variables. The [Math API](https://docs.oracle.com/en/java/javase/21/docs/api/java.base/java/lang/Math.html) documents checked arithmetic. The state model, proofs, inventory example and assessment answers are original instructional material.
