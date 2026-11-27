class Solution {
    public long countSubarrays(int[] nums, int k) {
        int capacity = 31 * (nums.length + 1) + 2;
        int[] zero = new int[capacity], one = new int[capacity], count = new int[capacity];
        int nodes = 1, prefix = 0;
        long answer = 0;
        // Insert the empty prefix before counting subarrays ending at each position.
        for (int end = 0; end <= nums.length; end++) {
            if (end > 0) {
                prefix ^= nums[end - 1];
                long less = 0;
                int node = 1;
                for (int bit = 30; bit >= 0 && node != 0; bit--) {
                    boolean set = ((prefix >>> bit) & 1) != 0;
                    int same = set ? one[node] : zero[node];
                    int opposite = set ? zero[node] : one[node];
                    if (((k >>> bit) & 1) != 0) {
                        less += count[same];
                        node = opposite;
                    } else {
                        node = same;
                    }
                }
                answer += end - less;
            }
            int node = 1;
            count[node]++;
            for (int bit = 30; bit >= 0; bit--) {
                int[] child = ((prefix >>> bit) & 1) == 0 ? zero : one;
                if (child[node] == 0) child[node] = ++nodes;
                node = child[node];
                count[node]++;
            }
        }
        return answer;
    }
}
