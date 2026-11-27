class Solution {
    public int[] onceTwice(int[] nums) {
        int ones = 0, twos = 0;
        for (int value : nums) {
            ones = (ones ^ value) & ~twos;
            twos = (twos ^ value) & ~ones;
        }
        int bit = Integer.lowestOneBit(ones | twos);
        int a1 = 0, a2 = 0, b1 = 0, b2 = 0;
        for (int value : nums) {
            if ((value & bit) == 0) {
                a1 = (a1 ^ value) & ~a2;
                a2 = (a2 ^ value) & ~a1;
            } else {
                b1 = (b1 ^ value) & ~b2;
                b2 = (b2 ^ value) & ~b1;
            }
        }
        return new int[] {a1 | b1, a2 | b2};
    }
}
