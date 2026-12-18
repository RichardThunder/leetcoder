import remarkMath from 'remark-math'
import rehypeKatex from 'rehype-katex'
import 'katex/dist/katex.min.css'
import { createContext, memo, useContext, useEffect, useMemo, useState, type ReactNode } from 'react'
import { Check, ChevronRight, Clock3, X } from 'lucide-react'
import Markdown from 'react-markdown'
import remarkGfm from 'remark-gfm'

export const topics = [
  '数组与哈希表',
  '双指针',
  '滑动窗口',
  '前缀和与差分',
  '栈与单调栈',
  '二分查找',
  '链表',
  '二叉树',
  '堆与优先队列',
  '回溯',
  '图论',
  '贪心与区间',
  '动态规划',
  '字典树与字符串',
  '位运算与数学',
]
export const themes = [
  '用哈希表记录已知信息，快速完成查找、计数和去重。',
  '从两端或同一端出发，减少重复枚举。',
  '维护窗口内的条件，找到满足要求的连续区间。',
  '用累积值与差分，把区间操作化为简单计算。',
  '维护有序栈，找到下一个更大或更小的元素。',
  '利用单调性，不断缩小答案范围。',
  '画清节点与指针，掌握反转、合并和判环。',
  '从递归和层序遍历出发，拆解路径与子树问题。',
  '维护动态最值，解决前 K 个元素和合并问题。',
  '沿着决策树尝试选择，回退时恢复现场。',
  '从搜索出发，掌握连通性、拓扑排序与最短路。',
  '用排序整理区间，理解局部选择的成立条件。',
  '定义状态、写出转移，再确定初值与遍历顺序。',
  '复用公共前缀，高效组织和匹配字符串。',
  '理解二进制表示与常用数学规律。',
]
export const levels = ['未学习', '不会', '理解', '初步掌握', '熟练', '长期掌握']
export const decks = ['Grind 75', 'Grind 100', 'Grind 135', 'Grind 169', 'Hot 100', '面试经典 150']
export const times = { Easy: 15, Medium: 30, Hard: 45 }
export const difficulty = { Easy: '简单', Medium: '中等', Hard: '困难' }
export const languages = { python: 'Python 3', cpp: 'C++ 20', java: 'Java 17' }
export const ratings = ['完全忘了', '比较困难', '顺利完成', '非常简单']
export const types = {
  lesson: '算法课堂',
  new: '新题',
  review: '重做',
  recall: '思路回忆',
  template: '代码默写',
}
export type Lang = keyof typeof languages
export type Mode = 'function' | 'acm'
export type Task = { id: number; kind: keyof typeof types; minutes: number; done?: boolean }
export type Problem = {
  id: number
  title: string
  en: string
  slug: string
  topic: number
  difficulty: keyof typeof times
  lists: string[]
}
export type Progress = {
  first?: string
  solved?: boolean
  level?: number
  due?: string
  last?: string
  notes?: string
  favorite?: boolean
  mistake?: string
  lastStatus?: string
}
export type Attempt = {
  seq: number
  id: number
  at: string
  day: string
  mode: string
  language: Lang
  status: string
  seconds: number
  hinted: number
  rating: number
  exam: number
  passed: number
  total: number
  tag: string
}
export type Exam = {
  id: number
  kind: string
  ids: number[]
  topic: number
  minutes: number
  ends: number
  start: number
  ended?: number
  notes: Record<number, string>
}
export type Settings = {
  deck: string
  goal: number
  daily: number
  mode: Mode
  language: Lang
  theme: 'light' | 'dark'
  deadline: string
  notify: boolean
  reminder: string
  model: string
  url: string
  key?: string
  hasKey: boolean
  start: string
}
export type State = {
  today: string
  problems: Problem[]
  progress: Record<number, Progress>
  lessons: Record<number, string>
  skipped: Record<number, string>
  attempts: Attempt[]
  activity: { id: number; kind: string; seconds: number; day: string }[]
  tasks: Task[]
  exams: Exam[]
  settings: Settings
}
export type Solution = {
  name: string
  explanation: string
  code: string
  cpp?: string
  java?: string
  time: string
  space: string
}
export type Detail = Problem & {
  description: string
  examples: { args: unknown[]; expected: unknown; stdin: string; stdout: string }[]
  acm: string
  starters: Record<Lang, Record<Mode, string>>
  drafts: Draft[]
  history: (Attempt & { code: string; result: string })[]
  solutions: Solution[]
  hints: string[]
}
export type Draft = {
  id: number
  language: Lang
  mode: Mode
  exam: number
  code: string
  seconds: number
  hinted: boolean
  tries: number
}
export type AppData = Omit<State, 'tasks' | 'settings'> & { settings: Omit<Settings, 'deck'> }
export const AppCtx = createContext<{
  data: AppData
  byId: Record<number, Problem>
  due: Problem[]
  go: (path: string) => void
  refresh: () => Promise<void>
  toast: (msg: string) => void
  task: (t: Task) => void
  save: (s: Settings) => Promise<void>
}>(null!)
export const useApp = () => useContext(AppCtx)
// The route only needs the selection, not the asynchronous task response.
export const DeckCtx = createContext('')
export const TrainingCtx = createContext<{
  tasks: Task[]
  selectDeck: (name: string) => void
  saving: boolean
  saveError: string
}>(null!)
export const useTraining = () => useContext(TrainingCtx)
export const useDeckName = () => useContext(DeckCtx)
export function useDeck() {
  const name = useDeckName()
  const { data } = useApp()
  return useMemo(() => data.problems.filter((p) => p.lists.includes(name)), [data.problems, name])
}
export async function api<T = any>(path: string, body?: unknown): Promise<T> {
  const r = await fetch(
    '/api/' + path,
    body === undefined
      ? {}
      : { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) }
  )
  if (!r.ok) {
    let d = await r.json().catch(() => null)
    throw Error(typeof d?.detail === 'string' ? d.detail : d?.detail?.[0]?.msg || '请求失败，请检查本地服务')
  }
  return r.json()
}
export function dayOffset(day: string, n: number) {
  let d = new Date(day + 'T12:00:00Z')
  d.setUTCDate(d.getUTCDate() + n)
  return d.toISOString().slice(0, 10)
}
export function diff(a: string, b: string) {
  return Math.round((Date.parse(a) - Date.parse(b)) / 86400000)
}
export function clock(sec: number) {
  return [Math.floor(sec / 3600), Math.floor(sec / 60) % 60, sec % 60]
    .slice(sec >= 3600 ? 0 : 1)
    .map((n) => String(n).padStart(2, '0'))
    .join(':')
}
export function pct(a: number, b: number) {
  return b ? Math.round((a * 100) / b) : 0
}
export function stamp(at: string) {
  return new Date(at).toLocaleString('zh-CN', {
    month: 'numeric',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  })
}
export function Mark({ text }: { text: string }) {
  return (
    <div className="markdown">
      <Markdown
        remarkPlugins={[remarkGfm, remarkMath]}
        rehypePlugins={[rehypeKatex]}
        components={{
          img: () => null,
          a: ({ href, children }) => (
            <a href={href} target="_blank" rel="noopener noreferrer">
              {children}
            </a>
          ),
        }}
      >
        {text}
      </Markdown>
    </div>
  )
}
export function Level({ level = 0 }: { level?: number }) {
  return (
    <span className={'level l' + level}>
      <i />
      {levels[level]}
    </span>
  )
}
export function Badge({ p }: { p: Problem }) {
  return <span className={'badge ' + p.difficulty}>{difficulty[p.difficulty]}</span>
}
export function Modal({
  title,
  children,
  close,
  wide = false,
}: {
  title: string
  children: ReactNode
  close: () => void
  wide?: boolean
}) {
  useEffect(() => {
    function k(e: KeyboardEvent) {
      if (e.key === 'Escape') close()
    }
    window.addEventListener('keydown', k)
    return () => window.removeEventListener('keydown', k)
  }, [close])
  return (
    <div
      className="scrim"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) close()
      }}
    >
      <article className={'modal ' + (wide ? 'wide' : '')} role="dialog" aria-modal="true">
        <header className="row between">
          <h2>{title}</h2>
          <button className="icon" onClick={close} aria-label="关闭">
            <X />
          </button>
        </header>
        {children}
      </article>
    </div>
  )
}
export function Empty({ children }: { children: ReactNode }) {
  return <div className="empty">{children}</div>
}
export function Bar({ value }: { value: number }) {
  return (
    <div className="bar">
      <div style={{ width: Math.min(100, value) + '%' }} />
    </div>
  )
}
export const ProblemRow = memo(function ProblemRow({ p }: { p: Problem }) {
  const { go, data } = useApp()
  return (
    <button className="problem-row" onClick={() => go('solve/' + p.id)}>
      <span className="num">{p.id}.</span>
      <b>{p.title}</b>
      <Badge p={p} />
      <span className="tag">{topics[p.topic]}</span>
      <Level level={data.progress[p.id]?.level} />
      <ChevronRight size={16} />
    </button>
  )
})
export function Duration({ minutes }: { minutes: number }) {
  return (
    <span className="duration">
      <Clock3 size={14} />
      {minutes} 分钟
    </span>
  )
}
export function Copy({ text }: { text: string }) {
  const [copied, set] = useState(false)
  return (
    <button
      className="small"
      onClick={async () => {
        await navigator.clipboard.writeText(text)
        set(true)
        setTimeout(() => set(false), 1500)
      }}
    >
      {copied ? (
        <>
          <Check size={14} />
          已复制
        </>
      ) : (
        '复制代码'
      )}
    </button>
  )
}
export function Attribution() {
  return (
    <p className="muted fine">
      题解改编自{' '}
      <a href="https://github.com/doocs/leetcode" target="_blank" rel="noreferrer">
        Doocs
      </a>{' '}
      ·{' '}
      <a href="https://creativecommons.org/licenses/by-sa/4.0/" target="_blank" rel="noreferrer">
        CC BY-SA 4.0
      </a>
    </p>
  )
}

export function matches(p: Problem, raw: string) {
  const q = raw.trim().toLowerCase()
  const number = q.match(/^(?:(?:lc|leetcode)\s*)?#?(\d+)$/)
  if (number) return p.id === +number[1]
  return [p.title, p.en, p.slug, topics[p.topic]].join(' ').toLowerCase().includes(q)
}
