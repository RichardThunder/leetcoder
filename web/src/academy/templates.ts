import type { Input } from './trace'

export type Language = 'python' | 'cpp' | 'java'
export const languages = { python: 'Python', cpp: 'C++', java: 'Java' }

// The trailing markers connect an operation in the trace to the corresponding
// statement, independently of the language's indentation and line numbers.
const programs: Record<Language, string>[] = [
  {
    python: `def solve(a, target):
    seen = {}@start
    for i, x in enumerate(a):@read
        need = target - x@check
        if need in seen:
            return [seen[need], i]@found
        seen[x] = i@add
    return []@end`,
    cpp: `vector<int> solve(const vector<int>& a, int target) {
    unordered_map<int, int> seen;@start
    for (int i = 0; i < a.size(); ++i) {@read
        int need = target - a[i];@check
        if (seen.count(need))
            return {seen[need], i};@found
        seen[a[i]] = i;@add
    }
    return {};@end
}`,
    java: `static int[] solve(int[] a, int target) {
    Map<Integer, Integer> seen = new HashMap<>();@start
    for (int i = 0; i < a.length; i++) {@read
        int need = target - a[i];@check
        if (seen.containsKey(need))
            return new int[]{seen.get(need), i};@found
        seen.put(a[i], i);@add
    }
    return new int[0];@end
}`,
  },
  {
    python: `def solve(h):
    left, right = 0, len(h) - 1@start
    best = 0
    while left < right:
        width = right - left@read
        area = width * min(h[left], h[right])@check
        best = max(best, area)@add
        if h[left] <= h[right]:
            left += 1@left
        else:
            right -= 1@right
    return best@end`,
    cpp: `int solve(const vector<int>& h) {
    int left = 0, right = int(h.size()) - 1;@start
    int best = 0;
    while (left < right) {
        int width = right - left;@read
        int area = width * min(h[left], h[right]);@check
        best = max(best, area);@add
        if (h[left] <= h[right])
            ++left;@left
        else
            --right;@right
    }
    return best;@end
}`,
    java: `static int solve(int[] h) {
    int left = 0, right = h.length - 1;@start
    int best = 0;
    while (left < right) {
        int width = right - left;@read
        int area = width * Math.min(h[left], h[right]);@check
        best = Math.max(best, area);@add
        if (h[left] <= h[right])
            left++;@left
        else
            right--;@right
    }
    return best;@end
}`,
  },
  {
    python: `def solve(s):
    window = set()@start
    left = best = 0
    for right, ch in enumerate(s):@read
        while ch in window:@check
            window.remove(s[left])@remove
            left += 1@left
        window.add(ch)@add
        best = max(best, right - left + 1)@update
    return best@end`,
    cpp: `int solve(const string& s) {
    unordered_set<char> window;@start
    int left = 0, best = 0;
    for (int right = 0; right < s.size(); ++right) {@read
        while (window.count(s[right])) {@check
            window.erase(s[left]);@remove
            ++left;@left
        }
        window.insert(s[right]);@add
        best = max(best, right - left + 1);@update
    }
    return best;@end
}`,
    java: `static int solve(String s) {
    Set<Character> window = new HashSet<>();@start
    int left = 0, best = 0;
    for (int right = 0; right < s.length(); right++) {@read
        char ch = s.charAt(right);
        while (window.contains(ch)) {@check
            window.remove(s.charAt(left));@remove
            left++;@left
        }
        window.add(ch);@add
        best = Math.max(best, right - left + 1);@update
    }
    return best;@end
}`,
  },
  {
    python: `def solve(a, k):
    freq = {0: 1}@start
    total = count = 0
    for x in a:@read
        total += x@sum
        count += freq.get(total - k, 0)@update
        freq[total] = freq.get(total, 0) + 1@add
    return count@end`,
    cpp: `long long solve(const vector<int>& a, int k) {
    unordered_map<long long, int> freq{{0, 1}};@start
    long long total = 0, count = 0;
    for (int x : a) {@read
        total += x;@sum
        count += freq[total - k];@update
        ++freq[total];@add
    }
    return count;@end
}`,
    java: `static long solve(int[] a, int k) {
    Map<Long, Integer> freq = new HashMap<>();
    freq.put(0L, 1);@start
    long total = 0, count = 0;
    for (int x : a) {@read
        total += x;@sum
        count += freq.getOrDefault(total - k, 0);@update
        freq.merge(total, 1, Integer::sum);@add
    }
    return count;@end
}`,
  },
  {
    python: `def solve(a):
    stack = []@start
    ans = [0] * len(a)
    for i, x in enumerate(a):@read
        while stack and a[stack[-1]] < x:@check
            j = stack.pop()@remove
            ans[j] = i - j@update
        stack.append(i)@add
    return ans@end`,
    cpp: `vector<int> solve(const vector<int>& a) {
    vector<int> st;@start
    vector<int> ans(a.size());
    for (int i = 0; i < a.size(); ++i) {@read
        while (!st.empty() && a[st.back()] < a[i]) {@check
            int j = st.back();
            st.pop_back();@remove
            ans[j] = i - j;@update
        }
        st.push_back(i);@add
    }
    return ans;@end
}`,
    java: `static int[] solve(int[] a) {
    Deque<Integer> stack = new ArrayDeque<>();@start
    int[] ans = new int[a.length];
    for (int i = 0; i < a.length; i++) {@read
        while (!stack.isEmpty() && a[stack.peek()] < a[i]) {@check
            int j = stack.pop();@remove
            ans[j] = i - j;@update
        }
        stack.push(i);@add
    }
    return ans;@end
}`,
  },
  {
    python: `def solve(a, target):
    left, right = 0, len(a)@start
    while left < right:
        mid = left + (right - left) // 2@read
        if a[mid] < target:@check
            left = mid + 1@left
        else:
            right = mid@right
    return left@end`,
    cpp: `int solve(const vector<int>& a, int target) {
    int left = 0, right = a.size();@start
    while (left < right) {
        int mid = left + (right - left) / 2;@read
        if (a[mid] < target)@check
            left = mid + 1;@left
        else
            right = mid;@right
    }
    return left;@end
}`,
    java: `static int solve(int[] a, int target) {
    int left = 0, right = a.length;@start
    while (left < right) {
        int mid = left + (right - left) / 2;@read
        if (a[mid] < target)@check
            left = mid + 1;@left
        else
            right = mid;@right
    }
    return left;@end
}`,
  },
  {
    python: `def solve(head):
    prev, cur = None, head@start
    while cur:
        nxt = cur.next@read
        cur.next = prev@reverse
        prev = cur@update
        cur = nxt@next
    return prev@end`,
    cpp: `ListNode* solve(ListNode* head) {
    ListNode *prev = nullptr, *cur = head;@start
    while (cur) {
        ListNode* nxt = cur->next;@read
        cur->next = prev;@reverse
        prev = cur;@update
        cur = nxt;@next
    }
    return prev;@end
}`,
    java: `static ListNode solve(ListNode head) {
    ListNode prev = null, cur = head;@start
    while (cur != null) {
        ListNode next = cur.next;@read
        cur.next = prev;@reverse
        prev = cur;@update
        cur = next;@next
    }
    return prev;@end
}`,
  },
  {
    python: `def solve(root):
    ans = []@start
    def visit(node):
        if not node:@read
            return
        visit(node.left)@left
        ans.append(node.val)@add
        visit(node.right)@right
    visit(root)
    return ans@end`,
    cpp: `vector<int> solve(TreeNode* root) {
    vector<int> ans;@start
    function<void(TreeNode*)> visit = [&](TreeNode* node) {
        if (!node) return;@read
        visit(node->left);@left
        ans.push_back(node->val);@add
        visit(node->right);@right
    };
    visit(root);
    return ans;@end
}`,
    java: `static List<Integer> solve(TreeNode root) {
    List<Integer> ans = new ArrayList<>();@start
    visit(root, ans);
    return ans;@end
}
static void visit(TreeNode node, List<Integer> ans) {
    if (node == null) return;@read
    visit(node.left, ans);@left
    ans.add(node.val);@add
    visit(node.right, ans);@right
}`,
  },
  {
    python: `def solve(a, k):
    import heapq
    heap = []@start
    for x in a:@read
        heapq.heappush(heap, x)@add
        if len(heap) > k:@check
            heapq.heappop(heap)@remove
    return heap[0]@end`,
    cpp: `int solve(const vector<int>& a, int k) {
    priority_queue<int, vector<int>, greater<int>> heap;@start
    for (int x : a) {@read
        heap.push(x);@add
        if (heap.size() > k)@check
            heap.pop();@remove
    }
    return heap.top();@end
}`,
    java: `static int solve(int[] a, int k) {
    PriorityQueue<Integer> heap = new PriorityQueue<>();@start
    for (int x : a) {@read
        heap.offer(x);@add
        if (heap.size() > k)@check
            heap.poll();@remove
    }
    return heap.peek();@end
}`,
  },
  {
    python: `def solve(a):
    path, ans = [], []@start
    def dfs(i):
        if i == len(a):@read
            ans.append(path.copy())@save
            return
        dfs(i + 1)@left
        path.append(a[i])@add
        dfs(i + 1)@right
        path.pop()@remove
    dfs(0)
    return ans@end`,
    cpp: `vector<vector<int>> solve(const vector<int>& a) {
    vector<int> path;@start
    vector<vector<int>> ans;
    function<void(int)> dfs = [&](int i) {
        if (i == a.size()) {@read
            ans.push_back(path);@save
            return;
        }
        dfs(i + 1);@left
        path.push_back(a[i]);@add
        dfs(i + 1);@right
        path.pop_back();@remove
    };
    dfs(0);
    return ans;@end
}`,
    java: `static List<List<Integer>> solve(int[] a) {
    List<Integer> path = new ArrayList<>();@start
    List<List<Integer>> ans = new ArrayList<>();
    dfs(a, 0, path, ans);
    return ans;@end
}
static void dfs(int[] a, int i, List<Integer> path,
                List<List<Integer>> ans) {
    if (i == a.length) {@read
        ans.add(new ArrayList<>(path));@save
        return;
    }
    dfs(a, i + 1, path, ans);@left
    path.add(a[i]);@add
    dfs(a, i + 1, path, ans);@right
    path.remove(path.size() - 1);@remove
}`,
  },
  {
    python: `def solve(n, edges):
    from collections import deque
    graph = [[] for _ in range(n)]
    for u, v in edges:
        graph[u].append(v)
        graph[v].append(u)
    dist = [-1] * n
    dist[0] = 0
    q = deque([0])@start
    while q:
        u = q.popleft()@read
        for v in graph[u]:
            if dist[v] == -1:@check
                dist[v] = dist[u] + 1@update
                q.append(v)@add
    return dist[-1]@end`,
    cpp: `int solve(int n, const vector<vector<int>>& edges) {
    vector<vector<int>> graph(n);
    for (auto& e : edges) {
        graph[e[0]].push_back(e[1]);
        graph[e[1]].push_back(e[0]);
    }
    vector<int> dist(n, -1);
    dist[0] = 0;
    queue<int> q;
    q.push(0);@start
    while (!q.empty()) {
        int u = q.front(); q.pop();@read
        for (int v : graph[u]) {
            if (dist[v] == -1) {@check
                dist[v] = dist[u] + 1;@update
                q.push(v);@add
            }
        }
    }
    return dist.back();@end
}`,
    java: `static int solve(int n, int[][] edges) {
    List<List<Integer>> graph = new ArrayList<>();
    for (int i = 0; i < n; i++) graph.add(new ArrayList<>());
    for (int[] e : edges) {
        graph.get(e[0]).add(e[1]);
        graph.get(e[1]).add(e[0]);
    }
    int[] dist = new int[n];
    Arrays.fill(dist, -1);
    dist[0] = 0;
    Queue<Integer> q = new ArrayDeque<>();
    q.add(0);@start
    while (!q.isEmpty()) {
        int u = q.remove();@read
        for (int v : graph.get(u)) {
            if (dist[v] == -1) {@check
                dist[v] = dist[u] + 1;@update
                q.add(v);@add
            }
        }
    }
    return dist[n - 1];@end
}`,
  },
  {
    python: `def solve(intervals):
    intervals.sort()@start
    ans = []
    for left, right in intervals:@read
        if not ans or left > ans[-1][1]:@check
            ans.append([left, right])@add
        else:
            ans[-1][1] = max(ans[-1][1], right)@update
    return ans@end`,
    cpp: `vector<vector<int>> solve(vector<vector<int>> intervals) {
    sort(intervals.begin(), intervals.end());@start
    vector<vector<int>> ans;
    for (auto& interval : intervals) {@read
        int left = interval[0], right = interval[1];
        if (ans.empty() || left > ans.back()[1])@check
            ans.push_back({left, right});@add
        else
            ans.back()[1] = max(ans.back()[1], right);@update
    }
    return ans;@end
}`,
    java: `static int[][] solve(int[][] intervals) {
    Arrays.sort(intervals, Comparator.comparingInt(e -> e[0]));@start
    List<int[]> ans = new ArrayList<>();
    for (int[] pair : intervals) {@read
        int last = ans.size() - 1;
        if (last < 0 || pair[0] > ans.get(last)[1])@check
            ans.add(pair.clone());@add
        else {
            int[] tail = ans.get(last);
            tail[1] = Math.max(tail[1], pair[1]);@update
        }
    }
    return ans.toArray(new int[0][]);@end
}`,
  },
  {
    python: `def solve(a):
    dp = [0] * (len(a) + 1)@start
    for i, x in enumerate(a, 1):@read
        skip = dp[i - 1]@left
        take = x + (dp[i - 2] if i >= 2 else 0)@right
        dp[i] = max(skip, take)@update
    return dp[-1]@end`,
    cpp: `int solve(const vector<int>& a) {
    vector<int> dp(a.size() + 1);@start
    for (int i = 1; i <= a.size(); ++i) {@read
        int skip = dp[i - 1];@left
        int take = a[i - 1] + (i >= 2 ? dp[i - 2] : 0);@right
        dp[i] = max(skip, take);@update
    }
    return dp.back();@end
}`,
    java: `static int solve(int[] a) {
    int[] dp = new int[a.length + 1];@start
    for (int i = 1; i <= a.length; i++) {@read
        int skip = dp[i - 1];@left
        int take = a[i - 1] + (i >= 2 ? dp[i - 2] : 0);@right
        dp[i] = Math.max(skip, take);@update
    }
    return dp[a.length];@end
}`,
  },
  {
    python: `def solve(words, prefix):
    root = {}@start
    for word in words:
        node = root@read
        for ch in word:
            node = node.setdefault(ch, {})@add
    node = root@reset
    for ch in prefix:
        if ch not in node:@check
            return False@missing
        node = node[ch]@next
    return True@end`,
    cpp: `bool solve(const vector<string>& words, string prefix) {
    vector<unordered_map<char, int>> trie(1);@start
    for (auto& word : words) {
        int node = 0;@read
        for (char ch : word) {
            if (!trie[node].count(ch)) {
                trie[node][ch] = trie.size();
                trie.emplace_back();
            }
            node = trie[node][ch];@add
        }
    }
    int node = 0;@reset
    for (char ch : prefix) {
        if (!trie[node].count(ch))@check
            return false;@missing
        node = trie[node][ch];@next
    }
    return true;@end
}`,
    java: `static class Node {
    Map<Character, Node> children = new HashMap<>();
}
static boolean solve(String[] words, String prefix) {
    Node root = new Node();@start
    for (String word : words) {
        Node node = root;@read
        for (char ch : word.toCharArray())
            node = node.children.computeIfAbsent(ch, k -> new Node());@add
    }
    Node node = root;@reset
    for (char ch : prefix.toCharArray()) {
        if (!node.children.containsKey(ch))@check
            return false;@missing
        node = node.children.get(ch);@next
    }
    return true;@end
}`,
  },
  {
    python: `def solve(a):
    result = 0@start
    for x in a:@read
        result ^= x@update
    return result@end`,
    cpp: `int solve(const vector<int>& a) {
    int result = 0;@start
    for (int x : a) {@read
        result ^= x;@update
    }
    return result;@end
}`,
    java: `static int solve(int[] a) {
    int result = 0;@start
    for (int x : a) {@read
        result ^= x;@update
    }
    return result;@end
}`,
  },
]

export function template(topic: number, language: Language) {
  const marks: Record<string, number> = {}
  const lines = programs[topic][language].split('\n').map((line, index) =>
    line.replace(/@(\w+)$/, (_, name: string) => {
      marks[name] = index
      return ''
    }),
  )
  return { lines, marks, code: lines.join('\n') }
}

const listPrelude = {
  python: `class ListNode:
    def __init__(self, val, nxt=None):
        self.val = val
        self.next = nxt`,
  cpp: `struct ListNode {
    int val;
    ListNode* next;
};`,
  java: `static class ListNode {
    int val;
    ListNode next;
    ListNode(int v, ListNode n) { val = v; next = n; }
}`,
}
const treePrelude = {
  python: `class TreeNode:
    def __init__(self, val):
        self.val = val
        self.left = self.right = None`,
  cpp: `struct TreeNode {
    int val;
    TreeNode *left, *right;
};`,
  java: `static class TreeNode {
    int val;
    TreeNode left, right;
    TreeNode(int v) { val = v; }
}`,
}

const listDemo = {
  python: `head = None
for value in reversed(values):
    head = ListNode(value, head)
cur = solve(head)
ans = []
while cur:
    ans.append(cur.val)
    cur = cur.next
print(ans)`,
  cpp: `vector<ListNode> nodes(values.size());
ListNode* head = nullptr;
for (int i = int(values.size()) - 1; i >= 0; --i) {
    nodes[i] = {values[i], head};
    head = &nodes[i];
}
vector<int> ans;
for (ListNode* cur = solve(head); cur; cur = cur->next)
    ans.push_back(cur->val);
show(ans);`,
  java: `ListNode head = null;
for (int i = values.length - 1; i >= 0; i--)
    head = new ListNode(values[i], head);
List<Integer> ans = new ArrayList<>();
for (ListNode cur = solve(head); cur != null; cur = cur.next)
    ans.add(cur.val);
System.out.println(ans);`,
}
const treeDemo = {
  python: `nodes = [TreeNode(v) for v in values]
for i in range(1, len(nodes)):
    parent = nodes[(i - 1) // 2]
    if i % 2:
        parent.left = nodes[i]
    else:
        parent.right = nodes[i]
print(solve(nodes[0]))`,
  cpp: `vector<TreeNode> nodes(values.size());
for (int i = 0; i < values.size(); ++i) {
    nodes[i] = {values[i], nullptr, nullptr};
    if (i == 0) continue;
    auto& parent = nodes[(i - 1) / 2];
    if (i % 2) parent.left = &nodes[i];
    else parent.right = &nodes[i];
}
show(solve(&nodes[0]));`,
  java: `TreeNode[] nodes = new TreeNode[values.length];
for (int i = 0; i < values.length; ++i) {
    nodes[i] = new TreeNode(values[i]);
    if (i == 0) continue;
    TreeNode parent = nodes[(i - 1) / 2];
    if (i % 2 != 0) parent.left = nodes[i];
    else parent.right = nodes[i];
}
System.out.println(solve(nodes[0]));`,
}
const showCpp = `void show(int x) { cout << x; }
template<class T>
void show(const vector<T>& a) {
    cout << "[";
    for (int i = 0; i < a.size(); ++i) {
        if (i > 0) cout << ", ";
        show(a[i]);
    }
    cout << "]";
}`

function indent(body: string) {
  return body.split('\n').map(s => s ? '    ' + s : '').join('\n')
}

// Generate a complete executable example for the exact input in the player.
// Values have passed parseInput and enter source only as typed literals.
export function executable(topic: number, language: Language, input: Input) {
  const { a, k, s, pairs, words } = input
  const { code } = template(topic, language)
  const seq = (values: unknown, javaType: string) => {
    const literal = JSON.stringify(values)
    if (language === 'python') return literal
    return (language === 'java' ? 'new ' + javaType : '') + literal.replaceAll('[', '{').replaceAll(']', '}')
  }
  let args = seq(a, 'int[]')
  if ([0, 3, 5, 8].includes(topic)) args += ', ' + k
  if (topic === 2) args = JSON.stringify(s)
  if (topic === 10) args = k + ', ' + seq(pairs, 'int[][]')
  if (topic === 11) args = seq(pairs, 'int[][]')
  if (topic === 13) args = seq(words, 'String[]') + ', ' + JSON.stringify(s)

  const nodes = topic === 6 || topic === 7
  const prelude = nodes ? (topic === 6 ? listPrelude : treePrelude)[language] + '\n\n' : ''
  const demo = (topic === 6 ? listDemo : treeDemo)[language]
  const call = 'solve(' + args + ')'
  if (language === 'python') {
    const body = nodes ? 'values = ' + args + '\n' + demo : 'print(' + call + ')'
    return prelude + code + '\n\n' + body
  }
  if (language === 'cpp') {
    const nested = [0, 4, 6, 7, 9, 11].includes(topic)
    const body = nodes ? 'vector<int> values = ' + args + ';\n' + demo :
      nested ? 'show(' + call + ');' : 'cout << boolalpha << ' + call + ';'
    return '#include <bits/stdc++.h>\nusing namespace std;\n\n' + prelude + code + '\n\n' +
      (nested ? showCpp + '\n\n' : '') + 'int main() {\n' + indent(body) + '\n}'
  }
  const formatted = topic === 11 ? 'Arrays.deepToString(' + call + ')' :
    [0, 4].includes(topic) ? 'Arrays.toString(' + call + ')' : call
  const body = nodes ? 'int[] values = ' + args + ';\n' + demo : 'System.out.println(' + formatted + ');'
  return 'import java.util.*;\n\npublic class Main {\n' + indent(prelude + code) +
    '\n\n    public static void main(String[] args) {\n' + indent(indent(body)) + '\n    }\n}'
}
