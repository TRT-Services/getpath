import java.util.*;

class Solution {
    public Node moveSubTree(Node root, Node p, Node q) {
        if (p == q || q.children.contains(p)) return root;
        Node dummy = new Node(0, new ArrayList<>(List.of(root)));
        Map<Node, Node> parent = new IdentityHashMap<>();
        Deque<Node> stack = new ArrayDeque<>();
        stack.push(dummy);
        while (!stack.isEmpty()) {
            Node node = stack.pop();
            for (Node child : node.children) { parent.put(child, node); stack.push(child); }
        }
        boolean descendant = false;
        for (Node node = q; node != null; node = parent.get(node)) if (node == p) descendant = true;
        Node pParent = parent.get(p), qParent = parent.get(q);
        int index = pParent.children.indexOf(p);
        pParent.children.remove(index);
        q.children.add(p);
        if (descendant) {
            qParent.children.remove(q);
            pParent.children.add(index, q);
        }
        return dummy.children.get(0);
    }
}
