/** Original worked solutions. Verified locally; not a claim of a LeetCode submission. */
export function isPalindrome(s) {
  const text = s.toLowerCase().replace(/[^a-z0-9]/g, '');
  for (let left = 0, right = text.length - 1; left < right; left++, right--) {
    if (text[left] !== text[right]) return false;
  }
  return true;
}
export function mergeTwoLists(list1, list2) {
  const dummy = { next: null };
  let tail = dummy;
  while (list1 && list2) {
    if (list1.val <= list2.val) {
      tail.next = list1;
      list1 = list1.next;
    } else {
      tail.next = list2;
      list2 = list2.next;
    }
    tail = tail.next;
  }
  tail.next = list1 || list2;
  return dummy.next;
}
export function invertTree(root) {
  if (!root) return null;
  const stack = [root];
  while (stack.length) {
    const node = stack.pop();
    [node.left, node.right] = [node.right, node.left];
    if (node.left) stack.push(node.left);
    if (node.right) stack.push(node.right);
  }
  return root;
}
export function maxDepth(root) {
  if (!root) return 0;
  const stack = [[root, 1]];
  let deepest = 0;
  while (stack.length) {
    const [node, depth] = stack.pop();
    deepest = Math.max(deepest, depth);
    if (node.left) stack.push([node.left, depth + 1]);
    if (node.right) stack.push([node.right, depth + 1]);
  }
  return deepest;
}
export function floodFill(image, sr, sc, color) {
  const original = image[sr][sc];
  if (original === color) return image;
  const stack = [[sr, sc]];
  image[sr][sc] = color;
  while (stack.length) {
    const [row, col] = stack.pop();
    for (const [r, c] of [[row - 1, col], [row + 1, col], [row, col - 1], [row, col + 1]]) {
      if (r >= 0 && r < image.length && c >= 0 && c < image[0].length && image[r][c] === original) {
        image[r][c] = color;
        stack.push([r, c]);
      }
    }
  }
  return image;
}
export function numIslands(grid) {
  if (!grid.length || !grid[0].length) return 0;
  let islands = 0;
  for (let row = 0; row < grid.length; row++) {
    for (let col = 0; col < grid[0].length; col++) {
      if (grid[row][col] !== '1') continue;
      islands++;
      const stack = [[row, col]];
      grid[row][col] = '0';
      while (stack.length) {
        const [r, c] = stack.pop();
        for (const [nr, nc] of [[r - 1, c], [r + 1, c], [r, c - 1], [r, c + 1]]) {
          if (nr >= 0 && nr < grid.length && nc >= 0 && nc < grid[0].length && grid[nr][nc] === '1') {
            grid[nr][nc] = '0';
            stack.push([nr, nc]);
          }
        }
      }
    }
  }
  return islands;
}
export function containsNearbyDuplicate(nums, k) {
  const last = new Map();
  for (let i = 0; i < nums.length; i++) {
    if (last.has(nums[i]) && i - last.get(nums[i]) <= k) return true;
    last.set(nums[i], i);
  }
  return false;
}
export function isAnagram(s, t) {
  if (s.length !== t.length) return false;
  const count = new Map();
  for (const char of s) count.set(char, (count.get(char) || 0) + 1);
  for (const char of t) {
    if (!count.get(char)) return false;
    count.set(char, count.get(char) - 1);
  }
  return true;
}
export function moveZeroes(nums) {
  let write = 0;
  for (let read = 0; read < nums.length; read++) {
    if (nums[read] !== 0) nums[write++] = nums[read];
  }
  while (write < nums.length) nums[write++] = 0;
}
export function productExceptSelf(nums) {
  const answer = Array(nums.length).fill(1);
  let prefix = 1;
  for (let i = 0; i < nums.length; i++) {
    answer[i] = prefix;
    prefix *= nums[i];
  }
  let suffix = 1;
  for (let i = nums.length - 1; i >= 0; i--) {
    answer[i] *= suffix;
    suffix *= nums[i];
    if (answer[i] === 0) answer[i] = 0; // Normalize JavaScript negative zero.
  }
  return answer;
}
export function searchInsert(nums, target) {
  let left = 0, right = nums.length;
  while (left < right) {
    const middle = left + Math.floor((right - left) / 2);
    if (nums[middle] < target) left = middle + 1;
    else right = middle;
  }
  return left;
}
export function removeDuplicates(nums) {
  let write = 0;
  for (let read = 0; read < nums.length; read++) {
    if (write === 0 || nums[read] !== nums[write - 1]) nums[write++] = nums[read];
  }
  return write;
}

const entries = [
  [125, isPalindrome, 'Compare a phrase after ignoring ASCII punctuation and letter case.',
    'Normalization makes both ends comparable. If the ends differ, reversing the interior cannot fix that mismatch. Otherwise discard the matching pair and repeat.',
    ['Normalize to lowercase ASCII letters and digits, matching the original input domain.', 'Compare left and right characters, moving inward after a match.', 'An empty normalized string passes because there is no mismatching pair.'],
    'O(n) time and O(n) extra space for the normalized string.',
    { input: '"No lemon, no melon!"', output: 'true', trace: 'Normalization gives nolemonnomelon. Each mirrored pair matches.' },
    ['Do not forget digits.', 'This implementation targets the original ASCII problem; Unicode normalization is a separate requirement.']],
  [21, mergeTwoLists, 'Reuse the nodes of two sorted singly linked lists to form one sorted list.',
    'The smallest unconsumed node must be at one of the two list heads. Append that node and preserve the sorted-prefix invariant.',
    ['A dummy node avoids a special case for the first output node.', 'Advance only the input whose node was selected.', 'When one input ends, attach the already-sorted remainder.'],
    'O(m + n) time and O(1) auxiliary space. Input links are mutated.',
    { input: '[1,4,8] and [2,3,9]', output: '[1,2,3,4,8,9]', trace: 'Choose 1, then 2 and 3, then 4 and 8; attach 9.' },
    ['Return dummy.next rather than the dummy itself.', 'Advance the output tail every iteration.']],
  [226, invertTree, 'Swap left and right children throughout a binary tree.',
    'A mirror reverses each node’s local left/right relationship. Visiting every node once applies that relationship consistently to the entire tree.',
    ['Handle a null root without pushing it.', 'Pop one node, swap its children, and push non-null children.', 'Return the original root object after all links have been updated.'],
    'O(n) time; O(h) stack space for a binary tree of height h, O(n) worst case.',
    { input: 'root 8, left child 3, right child 10', output: 'root 8, left child 10, right child 3', trace: 'The root swaps children; leaf swaps both null links and remains a leaf.' },
    ['The input tree is mutated.', 'A level-order array is a serialization; build node objects before calling the function.']],
  [104, maxDepth, 'Measure the longest root-to-leaf path by its number of nodes.',
    'Store each pending node together with its depth. The maximum depth observed is the answer; an absent root contributes zero.',
    ['Start the root at depth one.', 'Children are exactly one level deeper than their parent.', 'An explicit stack avoids depending on the JavaScript call-stack limit.'],
    'O(n) time and O(h) auxiliary stack space, O(n) worst case.',
    { input: 'A chain 5 → 7 → 9', output: '3', trace: 'The three visited node-depth pairs are (5,1), (7,2), and (9,3).' },
    ['Depth counts nodes here, not edges.', 'The maximum width is a different property.']],
  [733, floodFill, 'Recolor the four-directionally connected region containing a starting pixel.',
    'Only neighbors matching the original color belong to this region. Recolor when adding a pixel to the stack so that later neighbors do not add it again.',
    ['Remember the original starting color.', 'If the new color is identical, return immediately.', 'Process only in-bounds up, down, left and right neighbors.'],
    'O(rows × columns) time and space in the worst case. The image is mutated.',
    { input: '[[2,2],[2,5]], start (0,0), color 7', output: '[[7,7],[7,5]]', trace: 'Three cells are connected through color 2; the cell containing 5 is a boundary.' },
    ['Without the same-color early return, recoloring cannot serve as the visited marker.', 'Diagonal contact alone is not connectivity in this problem.']],
  [200, numIslands, 'Count connected components of land in a rectangular grid.',
    'Each still-unvisited land cell starts one new component. Flooding that component prevents any of its other cells from increasing the count again.',
    ['Scan every grid coordinate.', 'When land is found, increment once and mark it visited.', 'Use a stack to visit its four-directional land neighbors.'],
    'O(rows × columns) time and auxiliary space in the worst case. This version changes land cells to water.',
    { input: '[["1","0","1"],["1","0","0"]]', output: '2', trace: 'The two cells in the first column form one island; the top-right cell forms another.' },
    ['The original grid uses string digits.', 'Copy the grid first if the caller requires its contents afterward.']],
  [219, containsNearbyDuplicate, 'Find equal values whose index distance is at most k.',
    'For a fixed current value, its most recent occurrence is the closest earlier candidate. If that occurrence is too far away, all older occurrences are too far away too.',
    ['Map each value to its latest index.', 'Check the distance before overwriting that index.', 'Update the index even when a previous occurrence was too far away.'],
    'O(n) expected time and O(n) auxiliary space.',
    { input: 'nums = [4,8,4,4], k = 1', output: 'true', trace: 'The occurrence at index 2 replaces index 0. Index 3 is one position from index 2.' },
    ['k = 0 cannot match two distinct indices.', 'Keeping the first index instead of the last misses later nearby pairs.']],
  [242, isAnagram, 'Determine whether two strings have the same character multiplicities.',
    'Counting preserves information that a set would lose. Subtracting the second string must never request a character whose remaining count is zero.',
    ['Reject different lengths.', 'Count each character of the first string.', 'Consume one count for each character of the second string.'],
    'O(n) time and O(1) auxiliary space for the original fixed lowercase-English alphabet.',
    { input: '"listen" and "silent"', output: 'true', trace: 'Both have exactly one each of l, i, s, t, e and n.' },
    ['A set cannot distinguish "aab" from "abb".', 'For arbitrary alphabets, space is O(k) for k distinct characters.']],
  [283, moveZeroes, 'Keep nonzero values in order and move all zeroes to the array suffix.',
    'The write index marks the next available position in the stable nonzero prefix. It never exceeds the read index, so copying cannot overwrite an unread value.',
    ['Scan values from left to right.', 'Write each nonzero value into the next prefix position.', 'Fill all remaining positions with zero.'],
    'O(n) time and O(1) extra space. Updates the array and returns no value.',
    { input: '[0,4,0,2,0]', output: '[4,2,0,0,0]', trace: 'Write 4 at index 0 and 2 at index 1; fill indices 2, 3 and 4 with zero.' },
    ['Sorting would change the required relative order.', 'Test the mutated array instead of the return value.']],
  [238, productExceptSelf, 'For each position, multiply all values other than the value at that position.',
    'Split the desired product into values before the position and values after it. Combining a prefix and suffix avoids division and works with zeroes.',
    ['Store the product strictly before each index in the output.', 'Walk backward while maintaining the product strictly after each index.', 'Multiply each output by the suffix before including the current value in the suffix.'],
    'O(n) time and O(1) auxiliary space beyond the required output array.',
    { input: '[2,3,4]', output: '[12,8,6]', trace: 'Exclusive prefixes are [1,2,6]. Exclusive suffixes are [12,4,1]. Multiply corresponding entries.' },
    ['A division-based shortcut fails when a zero is present.', 'Use the original problem’s numeric bounds; arbitrary large products need a different numeric representation.']],
  [35, searchInsert, 'Locate the first sorted-array position whose value is at least the target.',
    'Maintain a half-open candidate range [left,right). Values before left are smaller than the target. Values at or beyond right cannot be the first smaller value.',
    ['Start right at the array length.', 'A midpoint below the target moves left past that midpoint.', 'Otherwise keep the midpoint by moving right to it.'],
    'O(log n) time and O(1) auxiliary space.',
    { input: 'nums = [2,5,9], target = 7', output: '2', trace: '5 is too small, so search after it. 9 is large enough, leaving insertion position 2.' },
    ['Returning -1 loses the requested insertion position.', 'Use a consistent interval convention to avoid infinite loops.']],
  [26, removeDuplicates, 'Compact a sorted array so its distinct values occupy the first k positions.',
    'Equal values are adjacent because the array is sorted. A value belongs in the output prefix only when it differs from the most recently written value.',
    ['Keep a write index for the unique prefix.', 'Always accept the first value.', 'Write later values only when they differ from the last accepted value, then return the prefix length.'],
    'O(n) time and O(1) auxiliary space. Mutates the array; values after the returned prefix are unspecified.',
    { input: '[1,1,3,3,3,8]', output: 'k = 3; prefix [1,3,8]', trace: 'Accept 1, skip the next 1, accept 3, skip its duplicates, then accept 8.' },
    ['Do not require the array length to shrink.', 'The sorted-input assumption is essential.']]
];
export const librarySolutions = Object.fromEntries(entries.map(([id,fn,definition,intuition,algorithm,complexity,example,mistakes]) => [
  'leetcode:' + id, { definition, intuition, algorithm, complexity, examples: [example], mistakes, code: { javascript: fn.toString() }, authored: true, sourceLabel: 'Getpath worked solution; examples and boundary cases tested locally.' }
]));
