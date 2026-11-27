class Solution {
    private static final long MOD = 1_000_000_007L;

    public int zigZagArrays(int n, int l, int r) {
        long colors = (long) r - l + 1;
        long[] values = new long[n + 1];
        for (int m = 1; m <= n; m++) values[m] = count(n, m);
        if (colors <= n) return (int) values[(int) colors];
        long[] before = new long[n + 2], after = new long[n + 2], inverseFactorial = new long[n + 1];
        before[0] = 1;
        for (int i = 0; i <= n; i++) before[i + 1] = before[i] * (colors - i) % MOD;
        after[n + 1] = 1;
        for (int i = n; i >= 0; i--) after[i] = after[i + 1] * (colors - i) % MOD;
        long factorial = 1;
        for (int i = 1; i <= n; i++) factorial = factorial * i % MOD;
        inverseFactorial[n] = power(factorial, MOD - 2);
        for (int i = n; i > 0; i--) inverseFactorial[i - 1] = inverseFactorial[i] * i % MOD;
        long answer = 0;
        for (int i = 0; i <= n; i++) {
            long term = values[i] * before[i] % MOD * after[i + 1] % MOD;
            term = term * inverseFactorial[i] % MOD * inverseFactorial[n - i] % MOD;
            answer = (answer + (((n - i) & 1) == 0 ? term : MOD - term)) % MOD;
        }
        return (int) answer;
    }

    private long count(int n, int m) {
        if (n == 1) return m;
        long[] up = new long[m], down = new long[m];
        for (int v = 0; v < m; v++) { up[v] = v; down[v] = m - 1 - v; }
        for (int length = 3; length <= n; length++) {
            long[] nextUp = new long[m], nextDown = new long[m];
            long prefix = 0, suffix = 0;
            for (int v = 0; v < m; v++) { nextUp[v] = prefix; prefix = (prefix + down[v]) % MOD; }
            for (int v = m - 1; v >= 0; v--) { nextDown[v] = suffix; suffix = (suffix + up[v]) % MOD; }
            up = nextUp; down = nextDown;
        }
        long result = 0;
        for (int v = 0; v < m; v++) result = (result + up[v] + down[v]) % MOD;
        return result;
    }

    private long power(long base, long exponent) {
        long result = 1;
        while (exponent > 0) {
            if ((exponent & 1) != 0) result = result * base % MOD;
            base = base * base % MOD; exponent >>= 1;
        }
        return result;
    }
}
