class ListNode {
    int val;
    ListNode next;
    ListNode() {}
    ListNode(int v) { val = v; }
    ListNode(int v, ListNode n) { val = v; next = n; }
}
class TreeNode {
    int val;
    TreeNode left, right;
    TreeNode() {}
    TreeNode(int v) { val = v; }
    TreeNode(int v, TreeNode l, TreeNode r) { val = v; left = l; right = r; }
}
record Pair<K, V>(K key, V value) {
    K getKey() { return key; }
    V getValue() { return value; }
}
class Judge {
    static final Gson gson = new Gson();
    static ListNode toList(JsonElement value) {
        ListNode head = new ListNode(), tail = head;
        if (value.isJsonNull()) return null;
        for (JsonElement v : value.getAsJsonArray()) tail = tail.next = new ListNode(v.getAsInt());
        return head.next;
    }
    static ListNode[] toLists(JsonElement value) {
        JsonArray a = value.getAsJsonArray();
        ListNode[] out = new ListNode[a.size()];
        for (int i=0; i<a.size(); ++i) out[i] = toList(a.get(i));
        return out;
    }
    static TreeNode toTree(JsonElement value) {
        if (value.isJsonNull()) return null;
        JsonArray a = value.getAsJsonArray();
        if (a.size()==0 || a.get(0).isJsonNull()) return null;
        TreeNode root = new TreeNode(a.get(0).getAsInt());
        Queue<TreeNode> q = new ArrayDeque<>();
        q.add(root);
        int i=1;
        while (!q.isEmpty() && i < a.size()) {
            TreeNode p = q.remove();
            if (!a.get(i).isJsonNull()) q.add(p.left = new TreeNode(a.get(i).getAsInt()));
            ++i;
            if (i<a.size() && !a.get(i).isJsonNull()) q.add(p.right = new TreeNode(a.get(i).getAsInt()));
            ++i;
        }
        return root;
    }
    static Object encode(Object value) { return value; }
    static Object encode(ListNode p) {
        List<Integer> a = new ArrayList<>();
        for (; p!=null; p=p.next) {
            if (a.size() > 200000) throw new IllegalArgumentException("输出链表过长或存在环");
            a.add(p.val);
        }
        return a;
    }
    static Object encode(TreeNode p) {
        Queue<TreeNode> q = new LinkedList<>();
        List<Integer> a = new ArrayList<>();
        q.add(p);
        while(!q.isEmpty()) {
            if (a.size() > 400000) throw new IllegalArgumentException("输出树过大或存在环");
            TreeNode n = q.remove();
            if (n==null) { a.add(null); continue; }
            a.add(n.val);
            q.add(n.left); q.add(n.right);
        }
        while (!a.isEmpty() && a.get(a.size()-1)==null) a.remove(a.size()-1);
        return a;
    }
    public static void main(String[] args) throws Exception {
        JsonArray input = JsonParser.parseReader(new InputStreamReader(System.in)).getAsJsonArray();
        Object result;
