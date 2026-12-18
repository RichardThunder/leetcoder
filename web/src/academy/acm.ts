import type { Language } from './templates'

type Drill = {
  title: string
  task: string
  detail: string
  cases: [string, string][]
  python: string
  cpp: string
  java: string
  javaReader?: boolean
}

export const drills: Drill[] = [
  {
    title: '单组数组',
    task: '第一行读入长度 n 和目标 target，第二行读入 n 个整数。输出唯一一对和为目标的下标，按从小到大的顺序，从 0 开始计数。',
    detail: '对应第 1 题「两数之和」的本站格式。只输出两个整数，中间用空格隔开。后续小课也提供常见笔试格式，正式提交请以具体题目的输入输出说明为准。',
    cases: [['4 9\n2 7 11 15\n', '0 1'], ['3 6\n3 2 4\n', '1 2'], ['2 6\n3 3\n', '0 1']],
    python: `n, target = map(int, input().split())
nums = list(map(int, input().split()))
seen = {}
for i, x in enumerate(nums):
    if target - x in seen:
        print(seen[target - x], i)
        break
    seen[x] = i`,
    cpp: `int n, target;
cin >> n >> target;
unordered_map<int, int> seen;
for (int i = 0; i < n; ++i) {
    int x;
    cin >> x;
    if (seen.count(target - x)) {
        cout << seen[target - x] << ' ' << i << '\\n';
        break;
    }
    seen[x] = i;
}`,
    java: `int n = in.nextInt(), target = in.nextInt();
Map<Integer, Integer> seen = new HashMap<>();
for (int i = 0; i < n; i++) {
    int x = in.nextInt();
    if (seen.containsKey(target - x)) {
        System.out.println(seen.get(target - x) + " " + i);
        break;
    }
    seen.put(x, i);
}`,
  },
  {
    title: '指定组数',
    task: '第一行是组数 T。接下来每行给出两个整数 a 和 b，输出它们的和，每组一行。',
    detail: '先读取组数，再进入外层循环。多组数据的数组、计数器和状态表要在每轮重新初始化。',
    cases: [['3\n1 2\n7 -1\n3 4\n', '3\n6\n7'], ['1\n0 0\n', '0'], ['2\n-5 2\n4 -1\n', '-3\n3']],
    python: `t = int(input())
for _ in range(t):
    a, b = map(int, input().split())
    print(a + b)`,
    cpp: `int t;
cin >> t;
while (t--) {
    long long a, b;
    cin >> a >> b;
    cout << a + b << '\\n';
}`,
    java: `int t = in.nextInt();
for (int i = 0; i < t; i++) {
    long a = in.nextLong(), b = in.nextLong();
    System.out.println(a + b);
}`,
  },
  {
    title: '读到 EOF',
    task: '每个非空行有不定数量的整数。逐行输出各行的和，忽略空白行，一直读到输入结束。',
    detail: '行边界决定数据分组，不能把文件一次拆成平铺的数字。文件末尾可能没有换行符，最后一行也要处理。',
    cases: [['1 2 3\n5\n\n4 8', '6\n5\n12'], ['  7   -2   \n0 \n', '5\n0'], ['\n\n0 9 8 7 3', '27']],
    python: `import sys
for line in sys.stdin:
    if line.strip():
        print(sum(map(int, line.split())))`,
    cpp: `string line;
while (getline(cin, line)) {
    istringstream row(line);
    long long x, sum = 0;
    if (!(row >> x)) continue;
    do { sum += x; } while (row >> x);
    cout << sum << '\\n';
}`,
    javaReader: true,
    java: `String line;
while ((line = in.readLine()) != null) {
    StringTokenizer row = new StringTokenizer(line);
    if (!row.hasMoreTokens()) continue;
    long sum = 0;
    while (row.hasMoreTokens())
        sum += Long.parseLong(row.nextToken());
    System.out.println(sum);
}`,
  },
  {
    title: '整行字符串',
    task: '读入一行 ASCII 文本，计算包含首尾空格的字符数。换行符不计入长度。',
    detail: '按空白分词会丢失原字符串的空格。这里只移除换行符，保留其他字符。若先读整数再读整行，还要留意行尾残留的换行符。',
    cases: [['a b c\n', '5'], ['  x   \n', '6'], ['\n', '0']],
    python: `s = input()
print(len(s))`,
    cpp: `string s;
getline(cin, s);
if (!s.empty() && s.back() == '\\r') s.pop_back();
cout << s.size() << '\\n';`,
    javaReader: true,
    java: `String s = in.readLine();
System.out.println(s.length());`,
  },
  {
    title: '二维矩阵',
    task: '读入行数 n 和列数 m，随后 n 行各有 m 个整数。输出各行元素和中的最大值，n 和 m 均为正整数。',
    detail: '先读尺寸，再用双层循环扫过所有元素。若只需要行和，可以边读边累加。最大值的初始值要兼容全负数。',
    cases: [['2 3\n1 2 3\n4 5 6\n', '15'], ['2 2\n-5 -2\n-3 -1\n', '-4'], ['1 1\n0\n', '0']],
    python: `n, m = map(int, input().split())
grid = [list(map(int, input().split())) for _ in range(n)]
print(max(map(sum, grid)))`,
    cpp: `int n, m;
cin >> n >> m;
long long best = LLONG_MIN;
for (int i = 0; i < n; ++i) {
    long long sum = 0, x;
    for (int j = 0; j < m; ++j) {
        cin >> x;
        sum += x;
    }
    best = max(best, sum);
}
cout << best << '\\n';`,
    java: `int n = in.nextInt(), m = in.nextInt();
long best = Long.MIN_VALUE;
for (int i = 0; i < n; i++) {
    long sum = 0;
    for (int j = 0; j < m; j++) sum += in.nextLong();
    best = Math.max(best, sum);
}
System.out.println(best);`,
  },
  {
    title: '图与邻接表',
    task: '首行给出点数 n 和边数 m，节点从 0 编号。接下来 m 行是无向边 u v。构建邻接表，按节点编号输出每个节点的度数。',
    detail: '无向图的每条边要写入两个方向。即使没有任何边，也要为每个节点建立独立的邻接列表。Python 中不要用 [[]] * n。',
    cases: [['4 3\n0 1\n0 2\n2 3\n', '2 1 2 1'], ['3 0\n', '0 0 0'], ['3 1\n1 2\n', '0 1 1']],
    python: `n, m = map(int, input().split())
graph = [[] for _ in range(n)]
for _ in range(m):
    u, v = map(int, input().split())
    graph[u].append(v)
    graph[v].append(u)
print(*(len(row) for row in graph))`,
    cpp: `int n, m;
cin >> n >> m;
vector<vector<int>> graph(n);
while (m--) {
    int u, v;
    cin >> u >> v;
    graph[u].push_back(v);
    graph[v].push_back(u);
}
for (int i = 0; i < n; ++i)
    cout << (i ? " " : "") << graph[i].size();
cout << '\\n';`,
    java: `int n = in.nextInt(), m = in.nextInt();
List<List<Integer>> graph = new ArrayList<>();
for (int i = 0; i < n; i++) graph.add(new ArrayList<>());
for (int i = 0; i < m; i++) {
    int u = in.nextInt(), v = in.nextInt();
    graph.get(u).add(v);
    graph.get(v).add(u);
}
StringJoiner out = new StringJoiner(" ");
for (List<Integer> row : graph) out.add("" + row.size());
System.out.println(out);`,
  },
  {
    title: '构造单链表',
    task: '第一行给出节点数 n，第二行是链表从头到尾的 n 个值。构造反转后的单链表，再按新的顺序输出各节点值。',
    detail: '对应第 206 题。按输入顺序采用头插法即可边读边完成反转。若需保留原始顺序，维护一个尾指针逐个追加。空链表输出空行。',
    cases: [['5\n1 2 3 4 5\n', '5 4 3 2 1'], ['1\n-1\n', '-1'], ['0\n\n', '']],
    python: `class Node:
    def __init__(self, value, nxt=None):
        self.val = value
        self.next = nxt

n = int(input())
head = None
for x in map(int, input().split()):
    head = Node(x, head)
values = []
while head:
    values.append(head.val)
    head = head.next
print(*values)`,
    cpp: `struct Node { int val; Node *next; };
int n;
cin >> n;
vector<Node> nodes(n);
Node *head = nullptr;
for (Node& node : nodes) {
    cin >> node.val;
    node.next = head;
    head = &node;
}
for (Node *p = head; p; p = p->next)
    cout << p->val << (p->next ? " " : "");
cout << '\\n';`,
    java: `class Node {
    int val;
    Node next;
    Node(int v, Node n) { val = v; next = n; }
}
int n = in.nextInt();
Node head = null;
for (int i = 0; i < n; i++) head = new Node(in.nextInt(), head);
StringJoiner out = new StringJoiner(" ");
for (Node p = head; p != null; p = p.next) out.add("" + p.val);
System.out.println(out);`,
  },
  {
    title: '构造二叉树',
    task: '第一行是层序序列的长度 n，第二行给出 n 个值，空节点用 null 表示。构建二叉树并输出最大深度，空树深度为 0。',
    detail: '对应第 104 题。按层序把每两个后继位置分给一个真实父节点，空节点不入队。对于有空位的紧凑序列，不能直接用 2i + 1 定位孩子。',
    cases: [['7\n3 9 20 null null 15 7\n', '3'], ['4\n1 null 2 3\n', '3'], ['0\n\n', '0']],
    python: `from collections import deque

class Node:
    def __init__(self, value):
        self.val = value
        self.left = self.right = None

n = int(input())
a = input().split()
root = Node(int(a[0])) if n and a[0] != "null" else None
q = deque([root]) if root else deque()
depth, i = 0, 1
while q:
    depth += 1
    for _ in range(len(q)):
        node = q.popleft()
        for side in ("left", "right"):
            if i >= n:
                break
            if a[i] != "null":
                child = Node(int(a[i]))
                setattr(node, side, child)
                q.append(child)
            i += 1
print(depth)`,
    cpp: `struct Node { int val; Node *left, *right; };
int n;
cin >> n;
vector<Node> nodes(n);
auto read = [&](int i) -> Node* {
    string s;
    cin >> s;
    if (s == "null") return nullptr;
    nodes[i] = {stoi(s), nullptr, nullptr};
    return &nodes[i];
};
Node *root = n ? read(0) : nullptr;
queue<Node*> q;
if (root) q.push(root);
int i = 1, depth = 0;
while (!q.empty()) {
    ++depth;
    int width = q.size();
    while (width--) {
        Node *p = q.front(); q.pop();
        if (i < n) p->left = read(i++);
        if (i < n) p->right = read(i++);
        if (p->left) q.push(p->left);
        if (p->right) q.push(p->right);
    }
}
cout << depth << '\\n';`,
    java: `class Node {
    int val;
    Node left, right;
    Node(int v) { val = v; }
}
int n = in.nextInt();
Node[] nodes = new Node[n];
for (int i = 0; i < n; i++) {
    String s = in.next();
    if (!s.equals("null")) nodes[i] = new Node(Integer.parseInt(s));
}
Queue<Node> q = new ArrayDeque<>();
if (n > 0 && nodes[0] != null) q.add(nodes[0]);
int i = 1, depth = 0;
while (!q.isEmpty()) {
    depth++;
    int width = q.size();
    while (width-- > 0) {
        Node node = q.remove();
        if (i < n) node.left = nodes[i++];
        if (i < n) node.right = nodes[i++];
        if (node.left != null) q.add(node.left);
        if (node.right != null) q.add(node.right);
    }
}
System.out.println(depth);`,
  },
  {
    title: '大数据快读',
    task: '第一行给出整数个数 n，后续恰好 n 个整数，可能分散在多行，输出总和。保证总和在 64 位有符号整数范围内。',
    detail: '使用缓冲输入，避免频繁读写。C++ 关闭同步后统一用 cin 和 cout，Java 使用 BufferedReader 与 StringTokenizer，Python 按行消费字节流。优先确认总和是否超出 32 位范围。',
    cases: [['5\n1 2\n3 4 5\n', '15'], ['3\n2000000000 2000000000 2000000000\n', '6000000000'], ['0\n', '0']],
    python: `import sys
reader = sys.stdin.buffer
n = int(reader.readline())
values = (int(x) for row in reader for x in row.split())
print(sum(next(values) for _ in range(n)))`,
    cpp: `int n;
cin >> n;
long long x, total = 0;
while (n--) {
    cin >> x;
    total += x;
}
cout << total << '\\n';`,
    javaReader: true,
    java: `int n = Integer.parseInt(in.readLine().trim());
long total = 0;
StringTokenizer tokens = new StringTokenizer("");
while (n-- > 0) {
    while (!tokens.hasMoreTokens())
        tokens = new StringTokenizer(in.readLine());
    total += Long.parseLong(tokens.nextToken());
}
System.out.println(total);`,
  },
]

function indent(code: string, count: number) {
  return code.split('\n').map(line => line ? ' '.repeat(count) + line : '').join('\n')
}

export function acmProgram(index: number, lang: Language, blank = false) {
  const item = drills[index]
  if (lang === 'python') return blank ? 'import sys\n\n' : item.python
  const core = blank ? '// 读取输入，计算并输出结果' : item[lang]
  if (lang === 'cpp') return '#include <bits/stdc++.h>\nusing namespace std;\n\nint main() {\n' +
    '    ios::sync_with_stdio(false);\n    cin.tie(nullptr);\n' + indent(core, 4) + '\n}'
  const reader = item.javaReader ? 'new BufferedReader(new InputStreamReader(System.in))' : 'new Scanner(System.in)'
  return 'import java.io.*;\nimport java.util.*;\n\npublic class Main {\n' +
    '    public static void main(String[] args) throws Exception {\n        var in = ' + reader + ';\n' +
    indent(core, 8) + '\n    }\n}'
}
