# Binary search: boundaries, invariants and monotone decisions

## Concept overview

Binary search identifies a boundary in an ordered set of possibilities. Its familiar use is finding a value in a sorted array, but the deeper operation is deciding which half of a search interval can be discarded without losing an answer. That decision needs evidence. The algorithm is fast because order supplies that evidence: after comparing an array element with a target, an entire prefix or suffix can be excluded.

The distinction between finding an occurrence and finding a boundary is essential. In `[2, 4, 4, 4, 9]`, the value `4` occurs three times. Returning index 2 establishes membership, but it does not identify the first occurrence, the insertion point before equal values, or the number of matches. A boundary-search contract answers those questions precisely.

This chapter develops lower and upper bounds, proves the loop, and extends the same argument to minimum feasible capacity. The implementation assumes random access and a stable ordering during each search. It does not assume that a database, linked list, distributed service or mutable collection provides those properties automatically.

## Beginner explanation

Consider a shelf whose books are arranged by accession number. The requested number is 42. If the middle book is numbered 70, every book to its right is also too large. Those books can be excluded together. If the middle book is 25, every book to its left is too small. Only the remaining interval needs examination.

For a lower bound, the question is slightly different: where would 42 first fit without placing it after an equal number? A middle value equal to 42 does not finish the search because another 42 may occur earlier. The middle position remains a possible answer while the search continues to its left.

Two integers describe the undecided region. `lo` is the first undecided index; `hi` is one position beyond its end. The notation `[lo, hi)` includes `lo` and excludes `hi`. An empty region has `lo == hi`. This convention allows the same loop to handle empty arrays and a result at the position after the last element, without reading an invalid element.

## Core theory

Let `a` be a nondecreasing array of length `n`, and let `x` be the target. Its lower bound is the smallest index `p` for which `a[p] >= x`. If every element is smaller than `x`, the result is the sentinel position `n`. The sentinel is a valid answer position, not an array element that can be read.

The loop maintains three claims. Every index below `lo` contains a value smaller than `x`. Every index at or above `hi` contains a value at least `x`. The answer lies between `lo` and `hi`, including both endpoints as possible answer positions. Initially `lo = 0` and `hi = n`; the first two claims concern empty regions and are therefore true.

When `lo < hi`, choose `mid = lo + (hi - lo) / 2`. If `a[mid] < x`, sorted order proves that every position through `mid` is too small. Setting `lo = mid + 1` preserves the claims. Otherwise `a[mid] >= x`, so the answer is no later than `mid`. Setting `hi = mid` retains that candidate and preserves the suffix claim.

Each iteration reduces `hi - lo`. In the first branch, the new lower endpoint is strictly greater than the old lower endpoint. In the second branch, `mid < hi`, so the upper endpoint decreases. The nonnegative interval length cannot decrease forever. At termination `lo == hi`; all earlier positions are too small and all later positions are large enough. That common endpoint is exactly the lower bound.

For nonempty input, the worst-case number of iterations is at most `floor(log2(n)) + 1`. Auxiliary storage is constant. This counts comparisons and assumes a constant-time midpoint lookup; it does not include sorting or copying the input. Sorting an unsorted collection before one query usually costs more than scanning it once. Repeated queries can amortize the preprocessing cost, provided the sorted representation remains useful.

## Visual learning

The interval has two proved regions and one undecided region:

```text
index       0 ........ lo ............ hi ........ n
values      known < x | undecided     | known >= x
                        [lo, hi)

                    compare a[mid] with x
                       /           \
                 a[mid] < x      a[mid] >= x
                  lo = mid + 1      hi = mid
                       \           /
                        smaller interval
```

For `a = [2, 4, 4, 4, 9]` and `x = 4`:

| Iteration | lo | hi | mid | a[mid] | Decision |
| --- | ---: | ---: | ---: | ---: | --- |
| 1 | 0 | 5 | 2 | 4 | Keep index 2 as a possible boundary; hi = 2 |
| 2 | 0 | 2 | 1 | 4 | Keep index 1; hi = 1 |
| 3 | 0 | 1 | 0 | 2 | Exclude index 0; lo = 1 |
| Stop | 1 | 1 | — | — | Lower bound = 1 |

Upper bound changes the comparison to `a[mid] <= x`. Equal elements are then excluded from the prefix, so the result is the first index whose value is strictly greater than `x`. Here it returns 4. The matching interval is `[1, 4)` and its length is `4 - 1 = 3`.

## Intermediate explanation

A search method needs a contract beyond “returns an index.” Lower bound returns a position in `[0, n]`; it never returns `-1`. Membership requires an additional check: the position must be less than `n`, and its value must equal the target. Upper bound has the same return range. Subtracting lower bound from upper bound counts duplicates without scanning them.

Java's `Arrays.binarySearch` has a different contract. A nonnegative result identifies a matching element, without promising the first duplicate. A negative result encodes an insertion point as `-(insertionPoint) - 1`. These contracts should not be mixed. Code expecting a lower-bound position cannot use the raw negative result as an index. The array must also satisfy the API's ordering requirement. See the Java 21 [Arrays documentation](https://docs.oracle.com/en/java/javase/21/docs/api/java.base/java/util/Arrays.html).

The midpoint expression avoids adding two potentially large nonnegative indices. With `0 <= lo <= hi <= n <= Integer.MAX_VALUE`, `hi - lo` is representable, and adding half that distance to `lo` remains no larger than `hi`. Java integer overflow does not automatically produce an arithmetic exception; reasoning about the range matters. See [JLS 4.2.2](https://docs.oracle.com/javase/specs/jls/se21/html/jls-4.html#jls-4.2.2).

## Java implementation

```java
import java.util.Objects;
import java.util.function.IntPredicate;

public final class BinarySearchChapter {
    private BinarySearchChapter() {}

    public static int lowerBound(int[] a, int target) {
        Objects.requireNonNull(a, "array");
        int lo = 0, hi = a.length;
        while (lo < hi) {
            int mid = lo + (hi - lo) / 2;
            if (a[mid] < target) lo = mid + 1;
            else hi = mid;
        }
        return lo;
    }

    public static int upperBound(int[] a, int target) {
        Objects.requireNonNull(a, "array");
        int lo = 0, hi = a.length;
        while (lo < hi) {
            int mid = lo + (hi - lo) / 2;
            if (a[mid] <= target) lo = mid + 1;
            else hi = mid;
        }
        return lo;
    }

    // Contract: false values precede true values, and results stay stable.
    public static int firstTrue(int n, IntPredicate predicate) {
        if (n < 0) throw new IllegalArgumentException("negative size");
        Objects.requireNonNull(predicate, "predicate");
        int lo = 0, hi = n;
        while (lo < hi) {
            int mid = lo + (hi - lo) / 2;
            if (predicate.test(mid)) hi = mid;
            else lo = mid + 1;
        }
        return lo;
    }

    public static long minimumCapacity(int[] weights, int days) {
        Objects.requireNonNull(weights, "weights");
        if (weights.length == 0 || days < 1)
            throw new IllegalArgumentException("positive size and days required");
        long lo = 0, hi = 0;
        for (int weight : weights) {
            if (weight <= 0) throw new IllegalArgumentException("positive weights required");
            lo = Math.max(lo, weight);
            hi += weight;
        }
        while (lo < hi) {
            long mid = lo + (hi - lo) / 2;
            if (canShip(weights, days, mid)) hi = mid;
            else lo = mid + 1;
        }
        return lo;
    }

    private static boolean canShip(int[] weights, int days, long capacity) {
        int used = 1;
        long load = 0;
        for (int weight : weights) {
            if (weight > capacity) return false;
            if (load + weight > capacity) {
                if (++used > days) return false;
                load = 0;
            }
            load += weight;
        }
        return true;
    }
}
```

The methods do not sort or mutate the input. Lower and upper bound require a sorted array; checking sortedness on every call would change the total cost from logarithmic to linear. The caller owns that invariant. The capacity method has a different contract and deliberately accepts unsorted weights because shipment order is meaningful.

For `[2, 4, 4, 4, 9]`, lower bound of 4 is 1, upper bound is 4, and the occurrence count is 3. For the same array and target 10, both bounds are 5. For an empty array, both are 0. A caller must check the bound before reading the returned position.

## Advanced explanation

Array search is a special case of a monotone decision sequence. Suppose the answers for candidate positions are `false, false, ..., true, true`. The boundary is the first true position. The predicate, rather than an explicit sorted array, provides the ordering evidence. An all-false sequence returns `n`; an all-true sequence returns 0.

Monotonicity must be proved for the exact predicate. “A larger number should help” is not a proof when other rules change with that number. A capacity discount, mandatory minimum utilization, or changing workload can make a previously feasible decision infeasible. Binary search on such a predicate can return a plausible but wrong result.

Consider positive package weights that must be shipped in their original order, within at most `D` days. A day's total weight cannot exceed capacity `C`. Increasing `C` cannot invalidate an existing schedule: the same daily groups still fit. Feasibility is therefore monotone. The minimum answer is no smaller than the largest package, and the total weight is a feasible upper bound because it permits one day.

The feasibility check greedily fills each day. After the first day, the greedy schedule has consumed at least as long a prefix as any schedule using that capacity, because stopping earlier cannot ship more packages. Applying the same argument to each remaining day shows that greedy uses the fewest days for this fixed capacity. This establishes the predicate's correctness separately from the binary-search proof.

If `S` is total weight and `M` is maximum weight, the algorithm makes `O(log(S - M + 1))` feasibility checks; each costs `O(n)`. Overall time is `O(n log(S - M + 1))`, with constant auxiliary storage. This is not an `O(log n)` algorithm merely because its outer loop is a binary search.

## Worked numerical example

Weights are `[3, 2, 2, 4, 1, 4]`, and at most three days are allowed. The initial capacity interval is `[4, 16]` with the upper endpoint included as a feasible answer.

At capacity 10, greedy groups are `[3,2,2]`, `[4,1,4]`: two days, so the upper bound becomes 10. Capacity 7 groups `[3,2,2]`, `[4,1]`, `[4]`: three days, so the upper bound becomes 7. Capacity 5 groups `[3,2]`, `[2]`, `[4,1]`, `[4]`: four days, so the lower bound becomes 6. Capacity 6 groups `[3,2]`, `[2,4]`, `[1,4]`: three days, so the interval closes at 6.

The final answer is 6. Feasibility at 6 alone does not prove minimality; infeasibility at 5 establishes that the boundary has been found. Reordering the packages would define a different scheduling problem and would invalidate this particular greedy argument.

## Real-life applications and architecture

An immutable transaction archive may store entries in nondecreasing timestamp order. Lower bound on a start time and upper bound on an end time identify an inclusive time range. Equal timestamps remain together; using an arbitrary matching occurrence can silently omit records. This is an illustrative archive design, not a claim that a particular bank uses this array implementation.

A product catalogue snapshot sorted by price supports price-range queries similarly. Search determines the slice, while business rules determine currency, tie ordering, eligibility and pagination. Prices in mixed currencies cannot be ordered meaningfully without a defined conversion policy. A mutable live catalogue may need an index structure rather than repeatedly rebuilding one array.

A storage engine often minimizes page reads rather than CPU comparisons. Repeated midpoint requests to a remote service may cost a network round trip each. A paged tree index, range endpoint API or server-side search can be more appropriate. The algorithmic comparison bound alone does not select the architecture.

```text
query range → stable snapshot/version → lower and upper boundaries
                                      → bounded slice → presentation
                  ↑
          ordering and comparison policy
```

## Interview preparation

### Basic interview questions

**Why must the array be sorted?** A midpoint comparison only justifies discarding other positions when their relationship to the midpoint is known. Without ordering, a smaller midpoint says nothing about a larger target possibly appearing to its left. The loop may terminate normally while discarding the answer.

**What does lower bound return if the target is absent?** It returns the first position containing a larger value, or `n` if no such position exists. It describes insertion order, not membership. Checking `p < n && a[p] == target` converts the result into a membership test.

### Intermediate interview questions

**Why is `hi = mid` correct but `lo = mid` often wrong?** In the true branch, `mid` remains a possible first match and is retained as an answer endpoint. In the false branch it is known to be invalid, so it must be excluded. If only one undecided element remains, assigning `lo = mid` would not shrink the interval.

**How can all duplicates be counted in logarithmic time?** Find the first element at least the target and the first element greater than it, then subtract. Both searches use the same stable ordering. Scanning outward from one arbitrary match can require linear time when many values are equal.

### Advanced interview questions

**Does every optimization problem support binary search on its answer?** No. A bounded candidate space and a monotone feasibility predicate are required. The decision test must also be correct and cheaper enough to make the repeated calls worthwhile. Non-monotone costs or changing inputs invalidate the technique.

**Can floating-point predicates be substituted without changing the proof?** Not automatically. Rounding, NaN, overflow and a stopping tolerance require a separate contract. An interval can stop shrinking when the computed midpoint equals an endpoint. The integer proof relies on a finite, decreasing integer interval and does not establish a floating-point termination rule.

### Scenario-based questions

**A transaction range misses records sharing the start timestamp. What failed?** A membership search probably returned an arbitrary equal element. Replace the start boundary with lower bound. For an inclusive end use upper bound; for an exclusive end use lower bound. Test equal timestamps at both endpoints.

**A capacity result changes on repeated identical requests. Where should investigation begin?** Check whether the package sequence, day limit, predicate inputs and arithmetic remain stable throughout the search. A concurrently updated workload breaks the monotone sequence being searched. Snapshot the workload or fail and retry under a new version rather than silently combining observations.

### Lead engineer questions

**How should a team prevent boundary regressions?** Specify half-open interval semantics in the method contract, keep a linear reference implementation in tests, and compare randomized sorted arrays against that reference. Include empty arrays, duplicate-only inputs, extreme integers and targets beyond both ends. Review the shrinking measure, not just sample output.

**When is validating sortedness appropriate?** At an ingestion boundary or debug assertion, where its linear cost is explicit. Rechecking inside every production query may dominate the search. If callers cannot maintain the invariant, expose a type or snapshot API that owns sorted construction rather than accepting arbitrary mutable arrays.

### Architect questions

**Would client-side binary search be suitable for a billion-row remote archive?** Usually the first design question is where the ordered index lives and what one probe costs. A server-side range query can avoid many round trips and enforce a consistent snapshot. Cache policy, pagination, authorization and index maintenance are architecture concerns beyond the loop.

**How should a read API expose duplicate boundaries under concurrent writes?** Return results associated with a consistent version or cursor policy. Define whether new equal-key rows may appear between pages. A deterministic secondary key can order ties, but it does not by itself guarantee snapshot consistency. The storage and pagination contracts must agree.

## Practice and worked answers

### MCQs

1. Lower bound of 6 in `[1, 3, 6, 6, 8]` is A: 1, B: 2, C: 3, D: 4. **Answer B.** Index 2 is the first position at least 6; equality does not justify returning a later duplicate.
2. Lower bound of 9 in that array is A: -1, B: 4, C: 5, D: an exception. **Answer C.** The sentinel after the array is the insertion boundary. Reading `a[5]` would be an error, but returning 5 is correct.
3. Which update can stall a half-open lower-bound search? A: `hi = mid`, B: `lo = mid + 1`, C: `lo = mid`, D: computing the distance. **Answer C.** With `hi = lo + 1`, `mid == lo`; the interval stays unchanged.
4. A predicate takes linear time and is searched over `R` integer candidates. Total time is A: `O(log n)`, B: `O(n log R)`, C: `O(R)`, D: always constant. **Answer B.** Count the work inside each decision, not only the outer iterations.

### Short questions

For `[5,5,5]`, give lower and upper bounds of 5. **Solution:** 0 and 3; the matching half-open interval contains all three elements. For target 4 both bounds are 0; for target 6 both are 3.

State a counterexample to searching an unsorted array. **Solution:** with `[8,1,3]` and target 8, the midpoint value 1 incorrectly suggests excluding the left half, which contains the target. The error is the missing ordering precondition, not a loop termination failure.

### Long question

Prove the lower-bound loop using initialization, preservation and termination. **Solution outline:** begin with empty proved prefix/suffix; show that the false branch excludes exactly positions known to be too small; show that the true branch keeps the first possible match no later than `mid`; use strict decrease of `hi - lo`; conclude that the common endpoint separates all smaller values from all qualifying values. An answer saying only “divide by two” omits correctness.

### Assignment and practical task

Implement a price-range operation returning the pair of indices for prices between `minimum` and `maximum`, both inclusive. **Solution:** reject an inverted range according to the API contract; otherwise return `lowerBound(prices, minimum)` and `upperBound(prices, maximum)`. The slice is half-open and may be empty. Do not use `maximum + 1`, which can overflow when the maximum is `Integer.MAX_VALUE`. Validate the implementation against a linear filter, including the maximum integer and duplicate prices.

### Challenge problem

Show that the shipping result for one allowed day is the sum of all weights, while for at least as many days as packages it is the largest weight. **Solution:** one day must contain every package, so the sum is necessary and sufficient. With enough days, assigning one package per day achieves the largest-weight bound; no smaller capacity can carry that package. These two extremal cases independently test both search bounds.

## Common mistakes

Changing only the loop condition while keeping updates from a different interval convention produces inconsistent proofs. Inclusive `[lo, hi]` and half-open `[lo, hi)` variants can both work, but their sentinel values, termination tests and updates differ. Memorizing disconnected lines is less reliable than naming the interval and preserving its meaning.

Returning immediately on equality confuses membership with first occurrence. Using `target + 1` to derive an upper bound can overflow. Reading the returned bound without checking `p < n` confuses a position with an element. Sorting shipment weights changes the scheduling question. Calling a stateful or time-dependent predicate confuses one ordered sequence with multiple changing observations.

## Industry practices and verification

Keep comparison policy consistent between sorting and searching. Freeze, copy or otherwise stabilize data while a search runs when concurrent mutation is possible. Specify null and invalid-input behavior. Use a wider accumulator for sums whose range exceeds an individual element. For pure lookup, prefer a standard library method when its duplicate and absence semantics match the requirement.

Tests should assert properties rather than reproduce the implementation. For lower bound `p`, every earlier value must be smaller than the target and every value from `p` onward must be at least it. Compare against an independent linear oracle. For minimum capacity, verify feasibility at the returned value and infeasibility one unit below it. Randomized tests complement, rather than replace, the proof and explicitly chosen boundary cases.

## Revision sheet

Binary search is justified elimination. Lower bound finds the first value at least a target; upper bound finds the first value greater than it. A half-open undecided interval starts as `[0, n)` and ends when its endpoints meet. The answer position may be `n`, which must never be dereferenced.

Correctness rests on a proved prefix, a proved suffix and a strictly decreasing undecided interval. The comparison determines which half can be discarded. Equality is retained on the left for lower bound and discarded into the prefix for upper bound. A safe midpoint respects the integer range.

Answer-space search uses the same reasoning on a monotone predicate. Its cost is the number of decision calls multiplied by the cost of one call. Feasibility must be correct, stable and monotone. A real application also needs a consistent comparison policy, snapshot behavior, range semantics and an appropriate storage representation.

**Read the return contract first.** A membership search asks whether the target occurs. A boundary search asks where a condition begins to hold. On duplicates, these are different questions. Lower and upper bounds delimit the entire equal range, so their difference counts occurrences without visiting every duplicate. An insertion position can be valid even when no equal element exists. Java's Arrays.binarySearch uses a separate negative encoding for unsuccessful searches; do not substitute it for a boundary result without interpreting its contract.

**Preserve the partition.** With a half-open interval, lo is included and hi is excluded. A midpoint strictly inside a nonempty interval divides candidates without accessing the excluded endpoint. If the midpoint is known to belong to the rejected prefix, advance lo beyond it. Otherwise retain it by moving hi to mid. Each update must preserve the established prefix and suffix facts while strictly shortening the undecided interval. Mixing updates from a closed-interval algorithm into this convention invalidates that reasoning.

**Verify the decision problem.** Searching capacities is justified only after proving that feasibility changes in one direction. The greedy packing check also needs its own argument: preserving item order and filling each group as far as the capacity permits cannot use more groups than an alternative split of the same prefix. Bounds must contain an answer, totals must fit the arithmetic representation and the decision must remain stable during the search. Exhaustive small-input comparisons against an independent oracle are especially useful because random successful cases often miss equality and endpoint defects.

## Cheatsheet

| Requirement | Boundary or check |
| --- | --- |
| First value >= x | lower bound, condition `a[mid] < x` |
| First value > x | upper bound, condition `a[mid] <= x` |
| Membership | `p < n && a[p] == x` after lower bound |
| Count of x | upper bound minus lower bound |
| Inclusive range [a,b] | lower bound(a), upper bound(b) |
| Exclusive upper endpoint b | lower bound(b) |
| Empty input | both bounds return 0 |
| No feasible predicate position | firstTrue returns n |
| Minimum shipping capacity | max weight through sum; stable greedy predicate |

## FAQs

**Is recursion required?** No. The iterative loop stores two endpoints and uses constant auxiliary space. A recursive implementation introduces call-stack overhead without changing the elimination argument.

**Does binary search beat a hash table?** They solve different contracts. A hash table can support expected constant-time equality lookup under its assumptions, but it does not directly provide ordered insertion positions and range boundaries. Memory, updates, key policy and worst-case requirements also matter.

**Why not test monotonicity inside firstTrue?** Inspecting all predicate values changes the complexity and may be impossible when evaluation is expensive or stateful. The caller must establish the contract. Tests can examine representative or exhaustive small instances, but the general justification is a proof about the predicate.

**Can sorting be hidden inside lowerBound?** That changes both cost and index meaning. Returning an index into a newly sorted copy is not necessarily an index into the caller's original array. Such behavior requires a separate, explicit API.

## Learning outcomes

The reader can specify and distinguish membership, lower bound and upper bound; prove a half-open search with a loop invariant; derive duplicate counts and range slices; identify overflow and mutation hazards; construct an independently testable monotone decision function; and evaluate whether the surrounding data architecture actually supports efficient search.

## References and verification status

The Java API and integer-operation references above support language-specific contracts. The boundary proofs, examples, capacity derivation, questions and implementation in this manuscript are original explanatory material. No claim is made about a named company's internal implementation or acceptance by a coding judge.

The chapter has an AI-assisted editorial self-review and separately checked executable examples. Independent subject review remains pending. Passing tests establish the tested behavior; they do not establish a measured factual-accuracy percentage or equivalence to a university textbook.
