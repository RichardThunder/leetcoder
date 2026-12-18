// Snapshots keep the visual player deterministic when seeking backwards.
// A trace never executes the learner's source or a string from the editor.
export type Input = {
  a: number[]
  k: number
  s: string
  pairs: number[][]
  words: string[]
}

type Atom = number | string
type Output = number | boolean | number[] | number[][]
export interface Row {
  label: string
  cells: Atom[]
  indexes?: boolean
  active?: number[]
  focus?: number[]
  range?: [number, number]
  pointers?: [number, string][]
}
export interface Graph {
  nodes: {
    x: number
    y: number
    label: Atom
    state?: 'active' | 'done' | 'focus' | 'future'
    pointer?: string
  }[]
  edges: number[][]
  height: number
  directed?: boolean
  focus?: number[]
}
export interface Frame {
  op: string
  desc: string
  stats: Record<string, Atom>
  rows: Row[]
  graph?: Graph
  intervals?: { source: number[][], merged: number[][], at: number }
  bars?: { heights: number[], left: number, right: number }
}

function ensure(ok: boolean, error: string) {
  if (!ok) throw new Error(error)
}
function numberOf(text: string) {
  ensure(/^-?\d{1,3}$/.test(text), '请输入 −999 到 999 之间的整数')
  return Number(text)
}
function pairsOf(text: string) {
  return text.split(/[\s,]+/).map(pair => {
    ensure(/^\d{1,2}-\d{1,2}$/.test(pair), '请使用 1-3 这样的格式，端点限 0～99')
    return pair.split('-').map(Number)
  })
}
export function parseInput(topic: number, raw: string): Input {
  const parts = raw.trim().replace(/[，、]/g, ',').replace(/｜/g, '|').split('|').map(x => x.trim())
  const extra = [0, 3, 5, 8, 10, 13].includes(topic)
  ensure(parts.length === (extra ? 2 : 1), extra ? '请用 | 分开两部分输入' : '这里不需要 | 分隔符')
  const [first, second] = parts
  const input: Input = { a: [], k: 0, s: '', pairs: [], words: [] }
  if (topic === 2) {
    ensure(/^[a-zA-Z]{1,12}$/.test(first), '请输入 1～12 个英文字母')
    input.s = first
  } else if (topic === 13) {
    input.words = first.split(/[\s,]+/)
    input.s = second
    ensure(input.words.length <= 4 && [...input.words, second].every(w => /^[a-z]{1,5}$/.test(w)),
      '最多输入 4 个单词，单词和前缀各含 1～5 个小写字母')
  } else if (topic === 10) {
    input.k = numberOf(first)
    ensure(input.k >= 2 && input.k <= 7, '节点数需要在 2～7 之间')
    input.pairs = second ? pairsOf(second) : []
    ensure(input.pairs.every(([u, v]) => u !== v && u < input.k && v < input.k), '边的两个端点应不同，且都小于节点数')
    const edges = input.pairs.map(([u, v]) => u < v ? u + '-' + v : v + '-' + u)
    ensure(new Set(edges).size === edges.length, '请移除重复的无向边')
  } else if (topic === 11) {
    input.pairs = pairsOf(first)
    ensure(input.pairs.length <= 6 && input.pairs.every(([l, r]) => l <= r), '最多 6 个闭区间，左端不能大于右端')
  } else {
    input.a = first.split(/\s*,\s*|\s+/).map(numberOf)
    if (extra) input.k = numberOf(second)
    const { a, k } = input
    const limit = ({ 6: 7, 7: 7, 9: 3, 12: 10 } as Record<number, number>)[topic] ?? 12
    ensure(a.length <= limit, '为了看清每一步，请输入最多 ' + limit + ' 个数')
    if (topic === 1) ensure(a.length >= 2, '请至少输入两条竖线的高度')
    if ([1, 12].includes(topic)) ensure(a.every(n => n >= 0), '这里只接受非负整数')
    if (topic === 5) ensure(a.every((x, i) => !i || x >= a[i - 1]), '二分查找需要非递减数组')
    if (topic === 8) ensure(k >= 1 && k <= Math.min(6, a.length), 'K 应在 1～6 之间且不超过数组长度')
    if (topic === 9) ensure(a.length === new Set(a).size, '这个子集模板要求元素互不相同')
    if (topic === 14) {
      ensure(a.every(x => x >= 0 && x <= 255), '为了演示 8 位异或，请输入 0～255 的整数')
      const counts = Array.from(new Set(a), x => a.filter(v => v === x).length)
      ensure(counts.filter(v => v === 1).length === 1 && counts.every(v => v <= 2), '只能有一个单独的数，其他数必须各出现两次')
    }
  }
  return input
}

function row(cells: Atom[], i: number, label = '输入'): Row {
  return { cells: [...cells], label, indexes: true, active: [i] }
}
function table(map: Map<number, number>, key: number | null, label: string): Row {
  return {
    label,
    cells: Array.from(map, ([x, y]) => x + '→' + y),
    active: key === null ? [] : [Array.from(map.keys()).indexOf(key)],
  }
}

const parentOf = (i: number) => (i - 1) >> 1
function tree(values: Atom[], current: number, done: number[] = [], depth?: number): Graph {
  const levels = depth ?? Math.max(1, Math.ceil(Math.log2(values.length + 1)))
  const nodes: Graph['nodes'] = values.map((value, i) => {
    const level = Math.floor(Math.log2(i + 1))
    const count = 2 ** level
    return {
      x: 420 * (i + 1.5 - count) / count, y: 24 + level * 52,
      label: value, state: current === i ? 'active' : done.includes(i) ? 'done' : undefined,
    }
  })
  return {
    nodes, edges: nodes.slice(1).map((_, i) => [parentOf(i + 1), i + 1]),
    height: levels * 52,
  }
}

function twoSum({ a, k }: Input, frames: Frame[]) {
  const seen = new Map<number, number>()
  function show(op: string, desc: string, i = -1, match?: number) {
    const key = i < 0 ? null : op === 'add' ? a[i] : k - a[i]
    frames.push({
      op, desc, stats: { '目标值': k, '当前元素': a[i] ?? '—', '所需补数': i < 0 ? '—' : k - a[i] },
      rows: [{ ...row(a, i), focus: match === undefined ? [] : [match] }, table(seen, key, '值 → 下标')],
    })
  }
  show('start', '先准备一个空表，只记录已经走过的位置。')
  for (const [i, x] of a.entries()) {
    show('read', '读取下标 ' + i + ' 的元素 ' + x + '。', i)
    const need = k - x
    const j = seen.get(need)
    show('check', '需要另一个数 ' + k + ' − (' + x + ') = ' + need + '，' + (j === undefined ? '表中还没有。' : '已经在表中。'), i, j)
    if (j !== undefined) {
      show('found', '两个不同位置的值相加得到目标，返回它们的下标。', i, j)
      return [j, i]
    }
    seen.set(x, i)
    show('add', '记录 ' + x + ' 的下标为 ' + i + '，供后面的元素查找。', i)
  }
  show('end', '遍历结束，没有符合条件的两个位置，返回空数组。')
  return []
}

function container({ a }: Input, frames: Frame[]) {
  let left = 0, right = a.length - 1, best = 0
  function show(op: string, desc: string) {
    const width = right - left
    frames.push({
      op, desc, stats: { '宽度': width, '短边': Math.min(a[left], a[right]), '最大面积': best },
      bars: { heights: a, left, right }, rows: [{
        label: '高度', cells: a, active: [left, right], range: [left, right],
        pointers: [[left, 'L'], [right, 'R']],
      }],
    })
  }
  show('start', '从最宽的一对开始，左右指针分别指向最左与最右。')
  while (left < right) {
    const width = right - left, h = Math.min(a[left], a[right])
    show('read', '两条线的横向距离是 ' + width + '。')
    const area = width * h
    show('check', '蓝色区域最多能装 ' + width + ' × ' + h + ' = ' + area + ' 单位的水。')
    best = Math.max(best, area)
    show('add', '比较后，目前最大面积为 ' + best + '。')
    if (a[left] <= a[right]) {
      left++
      show('left', '左端不高于右端，舍弃原来的左端。')
    } else {
      right--
      show('right', '右端更低，舍弃原来的右端。')
    }
  }
  show('end', '两端相遇，所有可能更优的端点组合都已检查。')
  return best
}

function sliding({ s }: Input, frames: Frame[]) {
  const window = new Set<string>()
  let left = 0, right = -1, best = 0
  const show = (op: string, desc: string, pending = false) => {
    const hi = pending ? right - 1 : right
    frames.push({
      op, desc, stats: { left, right: right < 0 ? '—' : right, '最长长度': best },
      rows: [{
        label: '字符串', cells: [...s], indexes: true, active: [right],
        range: [left + Number(op === 'remove'), hi],
        pointers: right < 0 ? [] : [[left, 'L'], [right, 'R']],
      }, { label: '窗口', cells: [...window], active: pending ? [[...window].indexOf(s[right])] : [] }],
    })
  }
  show('start', '从空窗口出发。右指针每次尝试加入一个新字符。')
  for (const [i, ch] of [...s].entries()) {
    right = i
    show('read', '右端来到 ' + ch + '，先检查窗口中是否已经存在它。', true)
    while (window.has(ch)) {
      show('check', '字符 ' + ch + ' 重复了，收缩窗口左边界。', true)
      window.delete(s[left])
      show('remove', '移除最左边的 ' + s[left] + '。', true)
      left++
      show('left', '左端前进一步，继续检查是否还有重复。', true)
    }
    window.add(ch)
    show('add', '加入 ' + ch + '，现在窗口内字符互不重复。')
    best = Math.max(best, right - left + 1)
    show('update', '窗口长度是 ' + (right - left + 1) + '，目前最长为 ' + best + '。')
  }
  show('end', '所有右端点已检查，返回最长合法窗口长度。')
  return best
}

function prefix({ a, k }: Input, frames: Frame[]) {
  const freq = new Map([[0, 1]])
  let total = 0, count = 0, idx = -1
  function show(op: string, desc: string, key: number | null = null) {
    frames.push({
      op, desc, stats: { K: k, '前缀和': total, '累计区间数': count },
      rows: [{ ...row(a, idx), range: [0, idx - Number(op === 'read')] }, table(freq, key, '和 → 频次')],
    })
  }
  show('start', '空前缀的和为 0，先记一次，才能统计从首项开始的区间。', 0)
  for (const [i, x] of a.entries()) {
    idx = i
    show('read', '把元素 ' + x + ' 纳入当前前缀。')
    total += x
    show('sum', '新的前缀和为 ' + total + '。要使区间和为 ' + k + '，左端前缀和应该是 ' + (total - k) + '。')
    const add = freq.get(total - k) ?? 0
    count += add
    show('update', '前缀和 ' + (total - k) + ' 在此前出现过 ' + add + ' 次，答案增加 ' + add + '。', total - k)
    freq.set(total, (freq.get(total) ?? 0) + 1)
    show('add', '记录当前前缀和，供后续右端点查询。', total)
  }
  show('end', '所有区间的右端点都已计算完毕。')
  return count
}

function stack({ a }: Input, frames: Frame[]) {
  const st: number[] = [], ans: number[] = a.map(() => 0)
  let index = -1
  function show(op: string, desc: string, j = -1) {
    frames.push({
      op, desc, stats: { '当天': index < 0 ? '—' : index, '栈顶下标': st.at(-1) ?? '—', '待处理': st.length },
      rows: [
        { ...row(a, index, '气温'), focus: [j] },
        { label: '下标栈', cells: [...st], active: [st.length - 1] },
        { label: '等待天数', cells: [...ans], active: [j] },
      ],
    })
  }
  show('start', '栈底在左，栈顶在右。等待天数先填 0。')
  for (const [i, x] of a.entries()) {
    index = i
    show('read', '当前温度为 ' + x + '，与栈顶那天比较。')
    while (st.length && a[st[st.length - 1]] < x) {
      const j = st[st.length - 1]
      show('check', x + ' 比 ' + a[j] + ' 更暖，找到了栈顶等待的升温日。', j)
      st.pop()
      show('remove', '弹出下标 ' + j + '。', j)
      ans[j] = i - j
      show('update', '下标 ' + j + ' 对应的等待天数为 ' + i + ' − ' + j + ' = ' + ans[j] + '。', j)
    }
    st.push(i)
    show('add', '轮到今天等待升温，把下标 ' + i + ' 压入栈顶。')
  }
  show('end', '留在栈中的日期没有遇到更高温度，答案保持 0。')
  return ans
}

function lowerBound({ a, k }: Input, frames: Frame[]) {
  let left = 0, right = a.length
  function show(op: string, desc: string, mid = -1) {
    const pointers: Row['pointers'] = [[left, 'L'], [right, 'R']]
    if (mid >= 0) pointers.push([mid, 'M'])
    frames.push({
      op, desc, stats: { '目标值': k, '区间': '[' + left + ', ' + right + ')', mid: mid < 0 ? '—' : mid },
      rows: [{
        label: '有序数组', cells: [...a, '∅'], indexes: true,
        active: [mid], focus: op === 'end' ? [left] : [], range: [left, right - 1], pointers,
      }],
    })
  }
  show('start', '从整个区间开始。∅ 是数组尾部之后的位置，可以作为答案，不能取值。')
  while (left < right) {
    const mid = Math.floor((left + right) / 2)
    show('read', '向下取整得到中点 ' + mid + '，对应元素是 ' + a[mid] + '。', mid)
    show('check', a[mid] + (a[mid] < k ? ' < ' : ' ≥ ') + k + '，中点' + (a[mid] < k ? '不可能是' : '可能是') + '分界。', mid)
    if (a[mid] < k) {
      left = mid + 1
      show('left', '中点及左侧都小于目标，直接跳过。')
    } else {
      right = mid
      show('right', '中点满足条件，把它作为新的右边界，继续向左找。')
    }
  }
  show('end', '左右指针重合，分界位置是 ' + left + '。')
  return left
}

function reverse({ a }: Input, frames: Frame[]) {
  const next = a.map((_, i) => i === a.length - 1 ? -1 : i + 1)
  let prev = -1, cur = 0, nxt = -1
  const val = (i: number) => i < 0 ? '∅' : a[i]
  function show(op: string, desc: string, saved = false) {
    const nodes: Graph['nodes'] = a.map((v, i) => ({
      x: (i + 0.5) * 420 / a.length, y: 50, label: v,
      state: cur === i ? 'active' : i === prev ? 'done' : i === nxt && saved ? 'focus' : undefined,
      pointer: [prev === i && 'P', cur === i && 'C', saved && nxt === i && 'N'].filter(Boolean).join('·'),
    }))
    const edges = next.flatMap((v, i) => v < 0 ? [] : [[i, v]])
    frames.push({
      op, desc, rows: [], stats: { 'P · prev': val(prev), 'C · cur': val(cur), 'N · next': saved ? val(nxt) : '—' },
      graph: { nodes, edges, directed: true, height: 88 },
    })
  }
  show('start', 'P 指向空，C 指向链表头。终点没有出边，∅ 表示空指针。')
  while (cur >= 0) {
    nxt = next[cur]
    show('read', '先用 N 保存后继 ' + val(nxt) + '，准备断开当前节点的出边。', true)
    next[cur] = prev
    show('reverse', '把当前节点的后继改为 ' + val(prev) + '。', true)
    prev = cur
    show('update', 'P 移动到当前节点，它是已反转前缀的新头。', true)
    cur = nxt
    show('next', 'C 移动到刚才保存的后继。', true)
  }
  show('end', '后缀已空，P 指向反转后的头节点。')
  return [...a].reverse()
}

function inorder({ a }: Input, frames: Frame[]) {
  const stack: number[] = [], visited: number[] = []
  function show(op: string, desc: string, at = -1) {
    frames.push({
      op, desc, stats: { '当前节点': a[at] ?? '—', '栈深度': stack.length, '已访问': visited.length },
      graph: tree(a, at, visited), rows: [
        { label: '调用栈', cells: stack.map(i => a[i]), active: [stack.length - 1] },
        { label: '输出', cells: visited.map(i => a[i]) },
      ],
    })
  }
  show('start', '从根节点开始。每一层都遵循左子树、节点本身、右子树的顺序。')
  function visit(i: number) {
    if (i >= a.length) {
      show('read', '遇到空子树，返回上一层。', parentOf(i))
      return
    }
    stack.push(i)
    show('read', '进入以 ' + a[i] + ' 为根的子树，当前调用入栈。', i)
    show('left', '先进入左子树。', i)
    visit(i * 2 + 1)
    visited.push(i)
    show('add', '左子树访问完毕，输出根节点 ' + a[i] + '。', i)
    show('right', '现在递归访问右子树，完成后返回上一层。', i)
    visit(i * 2 + 2)
    stack.pop()
  }
  visit(0)
  show('end', '所有递归调用都已返回，得到中序序列。')
  return visited.map(i => a[i])
}

function heapK({ a, k }: Input, frames: Frame[]) {
  const heap: number[] = []
  let index = -1
  function show(op: string, desc: string, at = 0) {
    frames.push({
      op, desc, stats: { K: k, '堆大小': heap.length, '堆顶': heap[0] ?? '—' },
      graph: tree(heap, at, [], Math.ceil(Math.log2(k + 2))),
      rows: [row(a, index)],
    })
  }
  function swap(i: number, j: number) {
    ;[heap[i], heap[j]] = [heap[j], heap[i]]
  }
  show('start', '空的小根堆准备保留最大的 ' + k + ' 个元素。')
  for (const [i, x] of a.entries()) {
    index = i
    show('read', '读入 ' + x + '。')
    heap.push(x)
    let j = heap.length - 1
    while (j && heap[j] < heap[parentOf(j)]) {
      swap(j, parentOf(j))
      j = parentOf(j)
    }
    show('add', '插入 ' + x + ' 并向上调整，使父节点不大于孩子。', j)
    if (heap.length > k) {
      const remove = heap[0]
      show('check', '元素数量大于 K，将淘汰堆顶的最小值 ' + remove + '。')
      heap[0] = heap.pop()!
      j = 0
      while (j * 2 + 1 < heap.length) {
        let child = j * 2 + 1
        if (child + 1 < heap.length && heap[child + 1] < heap[child]) child++
        if (heap[j] <= heap[child]) break
        swap(child, j)
        j = child
      }
      show('remove', '移除 ' + remove + ' 并向下调整，堆中重新保留 K 个元素。')
    }
  }
  show('end', '最大的 K 个元素中最小的一个，就是第 K 大。')
  return heap[0]
}

function subsets({ a }: Input, frames: Frame[]) {
  const path: number[] = [], ans: number[][] = [], done: number[] = []
  const choices = Array.from({ length: 2 ** (a.length + 1) - 1 }, (_, i) => i ? i % 2 ? '跳' : '选' : '始')
  function show(op: string, desc: string, current: number, i: number) {
    frames.push({
      op, desc, stats: { '层数': i, '已保存': ans.length, '总子集': 2 ** a.length },
      graph: tree(choices, current, done),
      rows: [row(a, i), { label: '路径', cells: [...path] }],
    })
  }
  show('start', '每个节点向左表示跳过，向右表示选择。走到叶子时保存路径。', 0, 0)
  function dfs(i: number, current: number) {
    show('read', i === a.length ? '没有待处理的元素了。' : '这一层决定是否取 ' + a[i] + '。', current, i)
    if (i === a.length) {
      ans.push([...path])
      done.push(current)
      show('save', '保存当前路径的副本 ' + JSON.stringify(path) + '。', current, i)
      return
    }
    show('left', '先跳过 ' + a[i] + '，进入左分支。', current, i)
    dfs(i + 1, current * 2 + 1)
    path.push(a[i])
    show('add', '回到当前层，把 ' + a[i] + ' 放进路径。', current, i)
    show('right', '带着这个选择进入右分支。', current, i)
    dfs(i + 1, current * 2 + 2)
    path.pop()
    done.push(current)
    show('remove', '撤销对 ' + a[i] + ' 的选择，恢复进入本层时的路径。', current, i)
  }
  dfs(0, 0)
  show('end', '所有叶子都已访问，其中也包含空集。', -1, a.length)
  return ans
}

function bfs({ k: n, pairs }: Input, frames: Frame[]) {
  const adj: number[][] = Array.from({ length: n }, () => [])
  for (const [u, v] of pairs) {
    adj[u].push(v)
    adj[v].push(u)
  }
  const q = [0], dist = new Array(n).fill(-1)
  dist[0] = 0
  function show(op: string, desc: string, u = -1, v = -1) {
    const nodes: Graph['nodes'] = dist.map((d, i) => {
      const rad = 2 * Math.PI * i / n
      return {
        label: i, x: 210 - Math.cos(rad) * 158, y: 92 - Math.sin(rad) * 68,
        state: u === i ? 'active' : i === v ? 'focus' : d < 0 ? undefined : 'done',
      }
    })
    frames.push({
      op, desc, stats: { '起点': 0, '终点': n - 1, '已发现': dist.filter(d => d >= 0).length },
      graph: { nodes, edges: pairs, height: 184, focus: [u, v] },
      rows: [{ label: '队列', cells: [...q], active: [0] }, { ...row(dist, v, '距离'), focus: [u] }],
    })
  }
  show('start', '从节点 0 入队，距离为 0。其余位置的 −1 表示还未到达。')
  while (q.length) {
    const u = q.shift()!
    show('read', '取出队首节点 ' + u + '，逐一检查相邻节点。', u)
    for (const v of adj[u]) {
      show('check', '邻居 ' + v + (dist[v] < 0 ? ' 还未访问，可以从这里过去。' : ' 已记录距离，跳过。'), u, v)
      if (dist[v] >= 0) continue
      dist[v] = dist[u] + 1
      show('update', '写入距离 ' + dist[u] + ' + 1 = ' + dist[v] + '，标记为已发现。', u, v)
      q.push(v)
      show('add', '节点 ' + v + ' 加入队尾。', u, v)
    }
  }
  show('end', dist[n - 1] < 0 ? '队列为空，终点不可达，返回 −1。' : '队列为空，读取终点的最短距离。', n - 1)
  return dist[n - 1]
}

function merge({ pairs }: Input, frames: Frame[]) {
  const source = [...pairs].sort(([x, y], [u, v]) => x - u || y - v)
  const ans: number[][] = []
  function show(op: string, desc: string, at = -1) {
    frames.push({
      op, desc, stats: { '区间数': source.length, '已合并为': ans.length, '最新右端': ans.at(-1)?.[1] ?? '—' },
      intervals: { source, merged: ans.map(pair => [...pair]), at }, rows: [],
    })
  }
  show('start', '按起点从小到大排序，准备依次处理各个区间。')
  for (const [i, [left, right]] of source.entries()) {
    show('read', '检查区间 [' + left + ', ' + right + ']。', i)
    const last = ans.at(-1)
    if (!last || left > last[1]) {
      show('check', !last ? '这是首个区间。' : '起点超过已合并的最右端，二者分离。', i)
      ans.push([left, right])
      show('add', '单独加入这个新区间。', i)
    } else {
      show('check', '当前起点不超过最新右端，两段有交集。', i)
      last[1] = Math.max(last[1], right)
      show('update', '保留较大的右端点 ' + last[1] + '。', i)
    }
  }
  show('end', '所有闭区间处理完毕，绿色为合并结果。')
  return ans
}

function rob({ a }: Input, frames: Frame[]) {
  const dp = new Array<number>(a.length + 1).fill(0)
  let i = 0
  function show(op: string, desc: string, skip?: number, take?: number) {
    const last = ['update', 'start', 'end'].includes(op) ? i : i - 1
    frames.push({
      op, desc, stats: { i, '跳过': skip ?? '—', '选择': take ?? '—' },
      rows: [
        { label: '金额', cells: ['—', ...a], active: [i], indexes: true },
        {
          label: 'dp', cells: dp.map((v, j) => j <= last ? v : '·'), indexes: true,
          active: [i], focus: op === 'left' ? [i - 1] : op === 'right' ? [i - 2] : [],
        },
      ],
    })
  }
  show('start', '第 0 列表示前 0 间房，收益为 0。小圆点表示尚未计算。')
  for (const [index, x] of a.entries()) {
    i = index + 1
    show('read', '计算前 ' + i + ' 间房的最大收益，当前金额为 ' + x + '。')
    const skip = dp[i - 1]
    show('left', '不选这间，直接使用前一列的收益 ' + skip + '。', skip)
    const prev = i >= 2 ? dp[i - 2] : 0, take = x + prev
    show('right', '选择这间就要跳过前一间，收益为 ' + x + ' + ' + prev + ' = ' + take + '。', skip, take)
    dp[i] = Math.max(skip, take)
    show('update', '把较大的收益 ' + dp[i] + ' 写入 dp[' + i + ']。', skip, take)
  }
  show('end', '最后一列就是全部房屋能取得的最大收益。')
  return dp[i]
}

function trie({ words, s }: Input, frames: Frame[]) {
  const nodes = ['']
  const links: number[][] = []
  let word = '', prefix = ''
  function show(op: string, desc: string) {
    const coords: Graph['nodes'] = []
    let leaves = 0
    function layout(i: number): number {
      const children = links.filter(edge => edge[0] === i).map(edge => layout(edge[1]))
      const y = children.length ? (children[0] + children[children.length - 1]) / 2 : leaves++
      coords[i] = {
        x: 30 + nodes[i].length * 72, y, label: nodes[i].at(-1) ?? '根',
        state: nodes[i] === prefix ? 'active' : prefix.startsWith(nodes[i]) ? 'done' : undefined,
      }
      return y
    }
    layout(0)
    coords.forEach(c => c.y = (c.y + 0.5) * 184 / leaves)
    frames.push({
      op, desc, stats: { '当前串': word || '—', '已走过': prefix || '根', '查询': s },
      graph: { nodes: coords, edges: [...links], height: 184 },
      rows: [{ label: '词库', cells: words, active: [words.indexOf(word)] }],
    })
  }
  show('start', '创建根节点，它表示空前缀。')
  for (word of words) {
    prefix = ''
    show('read', '从根开始插入 ' + word + '。')
    for (const ch of word) {
      const prev = nodes.indexOf(prefix)
      prefix += ch
      const existed = nodes.includes(prefix)
      if (!existed) {
        links.push([prev, nodes.length])
        nodes.push(prefix)
      }
      show('add', (existed ? '复用已有' : '补上一条新') + '路径，来到前缀 ' + prefix + '。')
    }
  }
  prefix = ''
  word = s
  show('reset', '词库已建立，回到根节点，开始检查查询串 ' + s + '。')
  for (const ch of s) {
    show('check', '检查是否存在字符 ' + ch + ' 对应的下一步。')
    if (!nodes.includes(prefix + ch)) {
      show('missing', '缺少字符 ' + ch + '，没有单词以 ' + s + ' 开头。')
      return false
    }
    prefix += ch
    show('next', '沿已有路径走到 ' + prefix + '。')
  }
  show('end', '查询串全部匹配，前缀存在。')
  return true
}

function single({ a }: Input, frames: Frame[]) {
  let result = 0
  const bits = (v: number) => [...v.toString(2).padStart(8, '0')]
  function show(op: string, desc: string, i = -1, before = result) {
    const x = a[i] ?? 0
    const active = bits(x).flatMap((b, j) => b === '1' ? [j] : [])
    frames.push({
      op, desc, stats: { '原值': before, '当前元素': a[i] ?? '—', '累积结果': result },
      rows: [row(a, i), { label: '原值', cells: bits(before) }, { label: '异或 ⊕', cells: bits(x), active },
        { label: '结果', cells: op === 'read' ? bits(0).map(() => '·') : bits(result), active }],
    })
  }
  show('start', '初始值为 0。每次异或会翻转当前元素中为 1 的那些位。')
  for (const [i, x] of a.entries()) {
    show('read', '取出 ' + x + '，看一下哪些二进制位会翻转。', i)
    const before = result
    result ^= x
    show('update', before + ' ⊕ ' + x + ' = ' + result + '，相同位为零，不同位为一。', i, before)
  }
  show('end', '成对元素已全部抵消，余下的就是只出现一次的数字。')
  return result
}

const algorithms = [twoSum, container, sliding, prefix, stack, lowerBound, reverse, inorder, heapK, subsets, bfs, merge, rob, trie, single]
export function trace(topic: number, input: Input): { frames: Frame[], answer: Output } {
  const frames: Frame[] = []
  const answer = algorithms[topic](input, frames)
  return { frames, answer }
}
