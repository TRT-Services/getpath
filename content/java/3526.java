import java.util.*;

class Solution {
    private static class Node {
        int value, xor, size = 1, priority;
        boolean reversed;
        Node left, right;
        Node(int value, int priority) { this.value = this.xor = value; this.priority = priority; }
    }
    private int size(Node node) { return node == null ? 0 : node.size; }
    private int xor(Node node) { return node == null ? 0 : node.xor; }
    private void pull(Node node) {
        if (node != null) { node.size = 1 + size(node.left) + size(node.right); node.xor = node.value ^ xor(node.left) ^ xor(node.right); }
    }
    private void push(Node node) {
        if (node == null || !node.reversed) return;
        Node swap = node.left; node.left = node.right; node.right = swap;
        if (node.left != null) node.left.reversed ^= true;
        if (node.right != null) node.right.reversed ^= true;
        node.reversed = false;
    }
    private Node[] split(Node node, int length) {
        if (node == null) return new Node[] {null, null};
        push(node);
        if (size(node.left) >= length) {
            Node[] parts = split(node.left, length);
            node.left = parts[1]; pull(node);
            return new Node[] {parts[0], node};
        }
        Node[] parts = split(node.right, length - size(node.left) - 1);
        node.right = parts[0]; pull(node);
        return new Node[] {node, parts[1]};
    }
    private Node merge(Node left, Node right) {
        if (left == null) return right;
        if (right == null) return left;
        push(left); push(right);
        if (left.priority > right.priority) { left.right = merge(left.right, right); pull(left); return left; }
        right.left = merge(left, right.left); pull(right); return right;
    }
    public int[] getResults(int[] nums, int[][] queries) {
        Random random = new Random(3526);
        Node root = null;
        for (int value : nums) root = merge(root, new Node(value, random.nextInt()));
        int count = 0;
        for (int[] query : queries) if (query[0] == 2) count++;
        int[] answers = new int[count]; int at = 0;
        for (int[] query : queries) {
            Node[] before = split(root, query[1]);
            int length = query[0] == 1 ? 1 : query[2] - query[1] + 1;
            Node[] after = split(before[1], length);
            Node middle = after[0];
            if (query[0] == 1) { middle.value = query[2]; pull(middle); }
            else if (query[0] == 2) answers[at++] = xor(middle);
            else if (middle != null) middle.reversed ^= true;
            root = merge(before[0], merge(middle, after[1]));
        }
        return answers;
    }
}
