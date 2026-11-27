import java.util.Arrays;

class Solution {
    public boolean isPossible(int[] degrees) {
        int n = degrees.length;
        int[] d = degrees.clone();
        Arrays.sort(d);
        long[] prefix = new long[n + 1];
        for (int i = 0; i < n; i++) {
            int value = d[n - 1 - i];
            if (value < 0 || value >= n) return false;
            prefix[i + 1] = prefix[i] + value;
        }
        if ((prefix[n] & 1) != 0) return false;
        for (int k = 1; k <= n; k++) {
            // First descending position at or after k whose degree is smaller than k.
            int left = k, right = n;
            while (left < right) {
                int mid = (left + right) >>> 1;
                if (d[n - 1 - mid] >= k) left = mid + 1;
                else right = mid;
            }
            long bound = (long) k * (k - 1) + (long) (left - k) * k + prefix[n] - prefix[left];
            if (prefix[k] > bound) return false;
        }
        return true;
    }
}
