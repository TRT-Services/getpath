import java.util.Arrays;

class Solution {
    public int numberOfWays(int n, int[] limit) {
        final long mod = 1_000_000_007L;
        int m = limit.length;
        int[] capacity = new int[m];
        for (int i = 0; i < m; i++) capacity[i] = Math.min(limit[i], n - 1);
        Arrays.sort(capacity);
        long[] suffix = new long[m + 1];
        for (int i = m - 1; i >= 0; i--) suffix[i] = suffix[i + 1] + capacity[i];
        long answer = 0;
        for (int a : capacity) {
            int left = 0, right = m;
            while (left < right) {
                int mid = (left + right) >>> 1;
                if (capacity[mid] < n - a) left = mid + 1;
                else right = mid;
            }
            long ways = suffix[left] + (long) (m - left) * (a - (long) n + 1);
            ways -= Math.max(0L, 2L * a - n + 1); // The two colors must be distinct.
            answer = (answer + ways) % mod;
        }
        return (int) answer;
    }
}
