# Numbers, positional notation and exact conversion

## Concept overview

A number is a quantity or a position in a mathematical system; a numeral is a representation of that number. The decimal numeral `45`, the binary numeral `101101`, and the hexadecimal numeral `2D` can describe the same integer. Confusing representation with value causes errors in aptitude questions, file formats, identifiers and programming. A base conversion changes the representation. It does not multiply the underlying quantity.

This chapter develops number classifications, place value, base conversion and the modern school convention for Roman numerals. It also distinguishes exact mathematical integers from finite machine representations. A calculation can be mathematically correct while its implementation overflows, loses fractional precision or accepts an invalid digit. The contract of a converter must therefore specify its domain, accepted alphabet and failure behavior.

## Beginner explanation

### Number families

In this chapter the natural numbers are `1, 2, 3, ...`; whole numbers add zero. Some books include zero among the natural numbers, so a question must state its convention. Integers also include negative whole values. A rational number is a ratio `p/q` of integers with `q != 0`. Every integer is rational because `k = k/1`. A finite decimal such as `0.125` is rational: it equals `125/1000 = 1/8`.

An irrational real number cannot be expressed as such a ratio. For example, suppose the square root of two were `p/q` in lowest terms. Then `p² = 2q²`, so `p` is even. Writing `p = 2r` gives `q² = 2r²`, making `q` even as well. That contradicts the assumption of lowest terms. The proof concerns exact numbers; a decimal approximation printed by a calculator is not the irrational number itself.

The real numbers include rational and irrational numbers. The order properties used in school arithmetic apply to real numbers. A complex number has the form `a + bi`, where `i² = -1`; complex numbers do not have the same compatible linear ordering as real numbers. This chapter's conversion algorithms operate on nonnegative integers, not arbitrary complex or real values.

### Prime, composite, even and odd

A prime is an integer greater than one with exactly two positive divisors, one and itself. A composite integer greater than one has another positive divisor. One is neither prime nor composite. Zero is even, because it equals `2 × 0`; negative integers can also be even or odd. Parity describes divisibility by two, not the sign or number of decimal digits.

The only even prime is two. Any even integer greater than two has two as a proper divisor. An odd integer need not be prime: `9 = 3 × 3`. To test primality by trial division, it is sufficient to test candidate divisors up to the square root. If `n = ab` and both positive factors exceeded that root, their product would exceed `n`. This argument reduces the search space but does not make trial division suitable for cryptographic-size numbers.

## Core theory

### Place value

For base `b >= 2`, a positional numeral with digits `d[k] ... d[1] d[0]` has value `sum(d[i] × b^i)`. Each digit must lie between zero and `b - 1`. The face value of a digit is its own value; its place value includes the power of the base. In decimal `47,206`, the face value of seven is seven and its place value is seven thousand. Leading zeroes do not change an integer's value, although they can matter in a fixed-width code or identifier.

Positions to the right of a radix point use negative powers. Decimal `12.34` means `1 × 10 + 2 + 3/10 + 4/100`. Binary `10.101` means `2 + 1/2 + 1/8 = 2.625`. A written decimal point does not make a value irrational: any finite base expansion is a rational number with a denominator that is a power of its base.

Horner's rule evaluates an integer numeral from left to right. Start with zero; for each digit, multiply the accumulated value by the base and add the digit. After reading a prefix, the accumulator equals that prefix's value. Appending one more digit shifts every previous digit one position left, multiplying the prefix by `b`, and then contributes the new units digit. This is the invariant behind the parser below.

### Repeated division

Euclidean division writes a nonnegative integer uniquely as `n = bq + r`, where `0 <= r < b`. The remainder is the final base-b digit. Applying the same division to `q` exposes the preceding digit. Remainders therefore arrive in reverse display order. Each nonzero quotient is smaller than its input, so the process terminates. Zero needs a special representation: without it, a loop that runs only while `n > 0` would produce an empty string.

For fixed-width machine integers, the number of divisions is proportional to the number of output digits. For arbitrary-precision integers, that is a count of arithmetic operations, not a constant-time bound on each operation. The cost of dividing a large integer and allocating its result depends on the number of bits. Input and output limits remain necessary even when arithmetic cannot overflow.

## Visual learning

```text
mathematical value 45
       |
       +-- base 10: 4 x 10 + 5                  -> 45
       +-- base  2: 32 + 8 + 4 + 1              -> 101101
       +-- base  8: 5 x 8 + 5                   -> 55
       +-- base 16: 2 x 16 + 13                 -> 2D

encode: value -> divide -> remainder digits -> reverse
decode: digits -> validate -> multiply and add -> value
```

| Input | Base | Accumulator after each digit | Decimal value |
| --- | ---: | --- | ---: |
| `101101` | 2 | 1, 2, 5, 11, 22, 45 | 45 |
| `55` | 8 | 5, 45 | 45 |
| `2D` | 16 | 2, 45 | 45 |
| `102` | 2 | Invalid digit 2 | No value under this contract |

## Intermediate explanation

### Decimal, binary, octal and hexadecimal

Binary, octal and hexadecimal use bases two, eight and sixteen respectively. Because `8 = 2³`, one octal digit corresponds to three binary places; because `16 = 2⁴`, one hexadecimal digit corresponds to four. Group integer bits from the right and pad the leftmost group with zeroes if necessary. Thus `101101` becomes `101 101` in octal groups, giving `55`, or `0010 1101` in hexadecimal groups, giving `2D`.

This grouping is a consequence of positional weights. It is not a rule that works for arbitrary bases: three decimal digits do not map independently to a fixed number of binary bits. When converting a fractional binary part, grouping begins at the radix point and padding occurs on the right. A sign is metadata outside the magnitude's digit expansion; it must not be treated as another positional digit.

### Roman symbols and canonical notation

Under the modern convention used here, the symbols are `I=1`, `V=5`, `X=10`, `L=50`, `C=100`, `D=500`, and `M=1000`. Descending symbols add. The subtractive pairs are `IV`, `IX`, `XL`, `XC`, `CD`, and `CM`. For example, `MCMXCIV = 1000 + 900 + 90 + 4 = 1994`. Historical inscriptions have variants; this converter deliberately accepts only canonical uppercase numerals for integers from one through 3999.

An encoder chooses the largest remaining unit from the ordered list `1000, 900, 500, 400, ... , 4, 1`. This list is constructed from decimal thousands, hundreds, tens and units, including their allowed subtractive forms. The implementation is not claiming that a greedy method works for every arbitrary coin system. It works for this explicitly chosen numeral grammar.

A decoder can tentatively subtract a smaller symbol that precedes a larger one, but that calculation alone is insufficient validation. It would assign a value to forbidden strings such as `IL`. The decoder below computes a tentative value, re-encodes it canonically and requires exact equality. Consequently `IIII`, lowercase `iv`, empty input and values outside the supported range are rejected rather than silently normalized.

## Java implementation

```java
import java.math.BigInteger;
import java.util.Objects;

public final class NumberRepresentationChapter {
    private static final String DIGITS = "0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZ";
    private static final int[] VALUES = {1000,900,500,400,100,90,50,40,10,9,5,4,1};
    private static final String[] ROMAN = {"M","CM","D","CD","C","XC","L","XL","X","IX","V","IV","I"};
    private NumberRepresentationChapter() {}

    private static void checkBase(int base) {
        if (base < 2 || base > 36) throw new IllegalArgumentException("base 2..36 required");
    }

    public static String toBase(BigInteger value, int base) {
        Objects.requireNonNull(value, "value");
        checkBase(base);
        if (value.signum() < 0) throw new IllegalArgumentException("nonnegative value required");
        if (value.signum() == 0) return "0";
        BigInteger divisor = BigInteger.valueOf(base);
        StringBuilder result = new StringBuilder();
        while (value.signum() > 0) {
            BigInteger[] part = value.divideAndRemainder(divisor);
            result.append(DIGITS.charAt(part[1].intValueExact()));
            value = part[0];
        }
        return result.reverse().toString();
    }

    public static BigInteger fromBase(String text, int base) {
        Objects.requireNonNull(text, "text");
        checkBase(base);
        if (text.isEmpty()) throw new IllegalArgumentException("empty numeral");
        BigInteger value = BigInteger.ZERO, multiplier = BigInteger.valueOf(base);
        for (int i = 0; i < text.length(); i++) {
            int digit = DIGITS.indexOf(text.charAt(i));
            if (digit < 0 || digit >= base) throw new IllegalArgumentException("invalid digit");
            value = value.multiply(multiplier).add(BigInteger.valueOf(digit));
        }
        return value;
    }

    public static String toRoman(int value) {
        if (value < 1 || value > 3999) throw new IllegalArgumentException("Roman range 1..3999");
        StringBuilder result = new StringBuilder();
        for (int i = 0; i < VALUES.length; i++) {
            while (value >= VALUES[i]) {
                result.append(ROMAN[i]);
                value -= VALUES[i];
            }
        }
        return result.toString();
    }

    private static int romanDigit(char c) {
        return switch (c) {
            case 'I' -> 1; case 'V' -> 5; case 'X' -> 10; case 'L' -> 50;
            case 'C' -> 100; case 'D' -> 500; case 'M' -> 1000;
            default -> throw new IllegalArgumentException("invalid Roman symbol");
        };
    }

    public static int fromRoman(String text) {
        Objects.requireNonNull(text, "text");
        if (text.isEmpty() || text.length() > 15) throw new IllegalArgumentException("invalid length");
        int value = 0;
        for (int i = 0; i < text.length(); i++) {
            int digit = romanDigit(text.charAt(i));
            boolean subtract = i + 1 < text.length() && digit < romanDigit(text.charAt(i + 1));
            value += subtract ? -digit : digit;
        }
        if (!toRoman(value).equals(text)) throw new IllegalArgumentException("noncanonical numeral");
        return value;
    }
}
```

The integer parser is intentionally strict: no signs, whitespace, prefixes such as `0x`, or lowercase letters are accepted. An interface can normalize input before calling it, but normalization must be an explicit layer. Arbitrary precision protects the value from fixed-width overflow; it does not protect a service from an excessively long input. A public form should limit input length before parsing.

## Worked numerical example

Convert decimal 756 to hexadecimal. Division gives `756 = 16 × 47 + 4`, then `47 = 16 × 2 + 15`, then `2 = 16 × 0 + 2`. Read remainders backward: `2F4`. Verify independently with place values: `2 × 256 + 15 × 16 + 4 = 512 + 240 + 4 = 756`. Octal conversion gives `1364`: `1 × 512 + 3 × 64 + 6 × 8 + 4 = 756`.

For decimal `0.375`, repeated multiplication by two exposes fractional digits: `0.375 × 2 = 0.75` gives zero; `0.75 × 2 = 1.5` gives one and remainder `0.5`; `0.5 × 2 = 1` gives one and remainder zero. The result is `.011₂`. This fractional procedure is explained mathematically but is not implemented by the integer-only methods above.

## Advanced explanation

A reduced fraction `p/q` terminates in base `b` exactly when `q` divides some power of `b`. A terminating expansion with `k` fractional places has denominator `b^k`, establishing necessity after reduction. Conversely, if `q` divides `b^k`, multiply numerator and denominator to express the fraction over `b^k`; the corresponding finite expansion exists. Thus `1/8` terminates in decimal and binary, while `1/10` terminates in decimal but not binary because its reduced denominator contains a factor of five.

Repeating decimals are rational. If `x = 0.272727...`, then `100x - x = 27`, so `x = 27/99 = 3/11`. A nonterminating decimal is therefore not automatically irrational. A finite displayed approximation cannot establish whether the exact underlying number is rational or irrational.

Fixed-width signed binary representations add another contract. An unsigned eight-bit pattern represents values zero through 255; a two's-complement signed eight-bit interpretation represents -128 through 127. The same bits may therefore have different interpreted values. Converting a nonnegative magnitude to base two is not the same operation as producing a signed machine bit pattern. Protocols must specify width, signedness and byte order independently.

## Real-life applications

Hexadecimal makes byte-oriented diagnostics compact: each byte corresponds to two hexadecimal digits. A network capture or color value still needs a specification telling the reader what those bytes mean. An identifier such as `00045` may be a string whose leading zeroes must be retained, even though its numeric value equals 45. Treating every digit-only field as an integer destroys that distinction.

Financial calculations require a defined decimal scale and rounding rule; printing a binary floating-point approximation as a short decimal does not make all intermediate arithmetic exact. Inventory counts, bit masks and display labels also have different domains. A useful system design separates the internal value, its validation rules and its presentation format instead of letting one formatted string serve every purpose.

## Interview preparation

### Basic interview questions

**Is zero prime, composite or even?** It is even and neither prime nor composite. The latter classifications require an integer greater than one. **Can a negative integer be rational?** Yes: `-8 = -8/1`; the denominator must be nonzero, not positive by definition, although a normalized fraction usually chooses a positive denominator.

### Intermediate interview questions

**Why are remainders reversed during encoding?** The first remainder belongs to the units place; each later quotient exposes a more significant position. **Why can a parser multiply before adding?** Its accumulator represents the already-read prefix. A new digit shifts that prefix one base position and then adds the new units contribution.

### Advanced interview questions

**Which fractions terminate in binary?** After reduction, their denominators contain only factors of two. **Why is round-trip testing insufficient on its own?** Two mutually incorrect functions can agree. Compare against independently computed place values or a trusted library as well as checking encode/decode inverses.

### Scenario-based questions

**A customer ID loses leading zeroes after import. What failed?** The importer treated a textual identifier as a mathematical quantity. Preserve its string representation and validate against the identifier grammar. **A Roman parser accepts `IC`. How should it be repaired?** Define the accepted notation, then enforce its grammar or canonical re-encoding; obtaining a numeric total is not enough.

### Lead engineer questions

**Where should input limits live?** At the public boundary, before expensive parsing, with domain limits also enforced in the core API. **How should numeral contracts be tested?** Partition by base, zero, leading zeroes, alphabet errors and size boundaries; test invalid cases deliberately and compare valid outputs with an independent oracle.

### Architect questions

**Should services exchange formatted monetary strings?** A contract can use decimal text, but must also define currency, scale and rounding; a bare string does not supply those semantics. **Should encoding rules be inferred from content?** Avoid ambiguous inference. Versioned schemas should declare base, width and signedness so consumers interpret the same payload consistently.

## Practice and worked answers

### MCQs

1. Which is irrational: `3/7`, `0.125`, square root of two, or `-9`? **Square root of two**, by the parity contradiction above; the others have integer-ratio representations.
2. The digit `F` is valid in base 10, 12, 15 or 16? **16**; its value is 15, which must be strictly smaller than the base.
3. Which describes the infinite recurring decimal `0.333...`? A: irrational; B: rational and equal to 1/3; C: an integer; D: undefined. **Answer B.** Multiplying by ten and subtracting the original expansion gives nine times the value equal to three.
4. Under this chapter's Roman contract, which represents four? A: IIII; B: IIV; C: IV; D: VI. **Answer C.** The canonical subtractive form is IV; alternative historical conventions are outside this parser's contract.

### Short questions

Decode `7B₁₆`. **Answer:** `7 × 16 + 11 = 123`. Find the place value of three in `0.032`. **Answer:** three hundredths, or `0.03`; the face value remains three. Classify 49. **Answer:** positive, odd, integral, rational and composite because `49 = 7²`.

### Long question

Prove that the division encoder and Horner parser agree for all nonnegative integers. **Solution:** the first division produces `n = bq + r`; recursively, encoding `q` yields its positional expansion. Appending `r` multiplies that expansion by `b` and adds `r`, reconstructing `n`. Induct on the number of divisions, with zero represented explicitly. The parser invariant proves the same reconstruction from left to right.

### Assignment and practical task

Build a conversion form with separate fields for input base, numeral and output base. Display a specific validation message for an out-of-range digit, and preserve the user's original string. **Acceptance criteria:** bases 2 through 36 work; zero is displayed as `0`; negative values and invalid alphabets are rejected; every successful conversion agrees with an independent arithmetic check. Limit the input length before calling the arbitrary-precision parser. Converting through a Java `double` fails the exactness requirement and is not an acceptable shortcut.

### Challenge problem

Which reduced fractions have terminating expansions in both base 10 and base 12? **Solution:** a denominator must divide a power of ten and a power of twelve. Their prime-factor sets are `{2,5}` and `{2,3}`; only the factor two is common. Therefore the denominator must be a power of two, including `1 = 2^0`. For example, `3/8` qualifies but `1/5` and `1/3` do not.

## Common mistakes

Do not classify one as prime, infer irrationality from a long decimal display, or accept a digit equal to its base. Do not reverse the input digits before Horner parsing. Do not use the Roman subtract-before-larger shortcut as a complete validator. Do not describe a magnitude conversion as a signed two's-complement encoder. Each error is a contract error, not a cosmetic formatting difference.

## Industry practices

Use the platform's tested numeric libraries for production conversions unless the application requires a different grammar. Keep learning implementations small enough to audit, then test them against those libraries. Specify maximum input size, accepted case, sign policy, normalization and overflow behavior. Log validation categories rather than unnecessarily storing entire submitted identifiers. Store domain values in domain types and format them only at boundaries.

## Revision sheet

Natural-number conventions vary; this chapter starts at one. Whole numbers add zero, integers add negative values, rationals are integer ratios with nonzero denominator, and irrational reals are not such ratios. Prime and composite apply above one; zero is even. Positional value is a weighted sum of powers of the base. Encoding repeatedly divides; decoding repeatedly multiplies and adds. Binary groups of three or four correspond to octal or hexadecimal digits. A reduced fraction terminates in a base exactly when its denominator divides a power of that base. Roman conversion here is canonical, uppercase and restricted to 1 through 3999.

**Value and representation.** A numeral's characters depend on the representation; the underlying quantity does not. The value of a digit is smaller than the base. Leading zeroes leave an integer's magnitude unchanged but can remain meaningful in an identifier or fixed-width format. Negative signs and radix points need their own grammar. The integer converter in this chapter deliberately accepts neither, so rejecting them is correct behavior rather than an incomplete attempt to parse arbitrary numbers.

**Two inverse constructions.** Decoding follows Horner's recurrence: multiply the prefix value by the base, then add the next digit. Its invariant is the exact value of the prefix already read. Encoding follows Euclidean division: the remainder gives the last digit, and the quotient is the unrepresented prefix. Reverse the remainders to obtain display order. Zero needs an explicit digit because repeated division otherwise performs no iteration. Round-trip tests are useful, but an independent oracle is also necessary because two mutually mistaken functions can agree with each other.

**Fractions and finite storage.** Fractional positions have negative powers. In lowest terms, a denominator must divide some power of the base for the expansion to terminate. Thus one eighth terminates in binary and decimal, while one tenth does not terminate in binary. A recurring expansion is rational; an unending decimal alone does not prove irrationality. BigInteger removes fixed-width integer overflow from these examples, but long inputs still consume time and memory. Finite floating-point representations have a different precision contract.

**Canonical forms.** Roman parsing first derives a candidate value and then compares the original input with the canonical encoding of that value. That rejects invalid subtractive forms and repeated alternatives without claiming that one modern school convention covers all historical notation. Keep the allowed range, alphabet and normalization policy explicit. For positional input, validate each digit before arithmetic. For machine bit patterns, specify width and signedness before interpreting the displayed digits; a sequence of ones does not identify a negative number without that representation contract.

## Cheatsheet

| Operation | Rule | Boundary |
| --- | --- | --- |
| Read a digit | `0 <= digit < base` | Reject an invalid alphabet |
| Parse a prefix | `next = current × base + digit` | Exact integer arithmetic |
| Encode magnitude | Repeated quotient and remainder | Zero needs one digit |
| Fraction termination | `q` divides some `b^k` after reduction | Display precision is not a proof |
| Roman validation | Parse, canonicalize, compare | This grammar supports 1..3999 |

## FAQs

**Is hexadecimal more accurate than decimal?** No; the base changes representation, not the quantity. Precision depends on the allowed values and storage model. **Why reject lowercase hexadecimal?** This particular core grammar is strict; a documented interface may normalize ASCII letters before parsing. **Can zero be written in Roman numerals?** It is outside this modern conversion contract; historical notation is a separate subject. **Does BigInteger make every rational calculation exact?** It represents integers. Fractions still require a numerator/denominator model or a specified decimal representation.

## Learning outcomes

The reader can classify common real numbers with reasons, distinguish face value from place value, derive integer conversion rather than memorize a procedure, validate a numeral grammar, explain terminating fractions and identify where machine representation changes a calculation's contract. The Java converter provides an executable example whose domain and limitations are explicit.

## References

The arithmetic proofs and examples are original explanations. Java's [BigInteger API](https://docs.oracle.com/en/java/javase/21/docs/api/java.base/java/math/BigInteger.html) defines the arbitrary-precision operations used by the implementation. The [Java Language Specification, integer operations](https://docs.oracle.com/javase/specs/jls/se21/html/jls-4.html#jls-4.2.2) supplies the contrasting fixed-width integer contract. Roman notation is explicitly limited to the modern convention stated in this chapter.
