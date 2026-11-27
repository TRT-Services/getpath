import java.util.Arrays;

class Solution {
    private String text;
    private int[] rank, log;
    private int[][] minimum;

    public String lexSmallest(String s) {
        int n = s.length();
        String reversed = new StringBuilder(s).reverse().toString();
        text = s + "{" + reversed;
        prepareLcp();
        // A candidate is the concatenation of two slices: start1, length1, start2, length2.
        int[] best = {0, n, 0, 0};
        for (int k = 1; k <= n; k++) {
            int[] prefix = {n + 1 + n - k, k, k, n - k};
            if (compare(prefix, best, n) < 0) best = prefix;
            int[] suffix = {0, n - k, n + 1, k};
            if (compare(suffix, best, n) < 0) best = suffix;
        }
        return text.substring(best[0], best[0] + best[1]) + text.substring(best[2], best[2] + best[3]);
    }

    private int compare(int[] a, int[] b, int length) {
        int offset = 0;
        while (offset < length) {
            int startA = offset < a[1] ? a[0] + offset : a[2] + offset - a[1];
            int startB = offset < b[1] ? b[0] + offset : b[2] + offset - b[1];
            int leftA = offset < a[1] ? a[1] - offset : length - offset;
            int leftB = offset < b[1] ? b[1] - offset : length - offset;
            int block = Math.min(leftA, leftB), equal = Math.min(block, lcp(startA, startB));
            if (equal < block) return text.charAt(startA + equal) - text.charAt(startB + equal);
            offset += equal;
        }
        return 0;
    }

    private int lcp(int a, int b) {
        if (a == b) return text.length() - a;
        int left = Math.min(rank[a], rank[b]) + 1, right = Math.max(rank[a], rank[b]);
        int level = log[right - left + 1];
        return Math.min(minimum[level][left], minimum[level][right - (1 << level) + 1]);
    }

    private void prepareLcp() {
        int n = text.length();
        int[] order = new int[n], temporary = new int[n], nextRank = new int[n], counts = new int[n + 256];
        rank = new int[n];
        for (int i = 0; i < n; i++) { order[i] = i; rank[i] = text.charAt(i); }
        int classes = 128;
        for (int width = 1; width < n; width <<= 1) {
            radix(order, temporary, width, counts, classes);
            radix(temporary, order, 0, counts, classes);
            int current = 0; nextRank[order[0]] = 0;
            for (int i = 1; i < n; i++) {
                int a = order[i - 1], b = order[i];
                if (rank[a] != rank[b] || (a + width < n ? rank[a + width] : -1) != (b + width < n ? rank[b + width] : -1)) current++;
                nextRank[b] = current;
            }
            int[] swap = rank; rank = nextRank; nextRank = swap; classes = current + 1;
            if (classes == n) break;
        }
        int[] common = new int[n];
        for (int i = 0, matched = 0; i < n; i++) {
            if (rank[i] == 0) { matched = 0; continue; }
            int j = order[rank[i] - 1];
            while (i + matched < n && j + matched < n && text.charAt(i + matched) == text.charAt(j + matched)) matched++;
            common[rank[i]] = matched;
            if (matched > 0) matched--;
        }
        log = new int[n + 1];
        for (int i = 2; i <= n; i++) log[i] = log[i >>> 1] + 1;
        minimum = new int[log[n] + 1][]; minimum[0] = common;
        for (int level = 1; level < minimum.length; level++) {
            minimum[level] = new int[n];
            for (int i = 0; i + (1 << level) <= n; i++) minimum[level][i] = Math.min(minimum[level - 1][i], minimum[level - 1][i + (1 << (level - 1))]);
        }
    }

    private void radix(int[] input, int[] output, int offset, int[] counts, int classes) {
        Arrays.fill(counts, 0, classes + 1, 0);
        for (int value : input) counts[value + offset < rank.length ? rank[value + offset] + 1 : 0]++;
        int sum = 0;
        for (int i = 0; i <= classes; i++) { int count = counts[i]; counts[i] = sum; sum += count; }
        for (int value : input) output[counts[value + offset < rank.length ? rank[value + offset] + 1 : 0]++] = value;
    }
}
