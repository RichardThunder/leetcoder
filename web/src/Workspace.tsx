import { useState, useRef, useEffect, lazy, Suspense } from 'react'
import {
  ArrowRight,
  BookOpen,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ChevronUp,
  ExternalLink,
  Lightbulb,
  LoaderCircle,
  Maximize2,
  Minimize2,
  Pause,
  Play,
  RotateCcw,
  Save,
  Send,
  Sparkles,
  Star,
  Timer,
  Upload,
} from 'lucide-react'
import {
  api,
  Attribution,
  Badge,
  clock,
  Copy,
  Empty,
  languages,
  Mark,
  Modal,
  ratings,
  stamp,
  times,
  topics,
  useApp,
  useDeck,
  useTraining,
  type Detail,
  type Draft,
  type Exam,
  type Lang,
  type Mode,
} from './shared'
const Code = lazy(() => import('./Editor'))
type Result = {
  status: string
  passed: number
  total: number
  runtime: number
  details: { input: string; actual: string; expected: string; log?: string; status: string; error?: string }[]
  error: string
  seq?: number
  rating?: number
  due?: string
}
const labels: Record<string, string> = {
  AC: '通过',
  WA: '答案错误',
  CE: '编译错误',
  RE: '运行异常',
  TLE: '运行超时',
  MLE: '内存超限',
  OLE: '输出超限',
  ERROR: '判题失败',
  RUN: '运行完成',
}
function newDraft(p: Detail, language: Lang, mode: Mode, exam: number): Draft {
  return {
    language,
    mode,
    exam,
    id: p.id,
    code: p.starters[language][mode],
    hinted: false,
    tries: 0,
    seconds: 0,
  }
}
const serialize = (obj: unknown) => JSON.stringify(obj)
export default function Workspace({ pid, examId, retry }: { pid: number; examId: number; retry: boolean }) {
  const { data, go, refresh } = useApp()
  const [p, set] = useState<Detail>(),
    [error, fail] = useState('')
  const exam = data.exams.find((x) => x.id === examId)
  useEffect(() => {
    api<Detail>('problem/' + pid + '?exam=' + examId)
      .then(set)
      .catch((e) => fail(e.message))
    return () => {
      refresh()
    }
  }, [pid, examId])
  if (error || !p || (examId && !exam))
    return (
      <div className="splash">
        {error || '正在载入题目…'}
        <button onClick={() => go('library')}>返回题库</button>
      </div>
    )
  if (exam?.ended)
    return (
      <div className="splash">
        <h2>本场考试已结束</h2>
        <button className="primary" onClick={() => go('exams')}>
          查看成绩与复盘
        </button>
      </div>
    )
  return <Desk p={p} exam={exam} retry={retry} />
}
function Desk({ p, exam, retry }: { p: Detail; exam?: Exam; retry: boolean }) {
  const {
    data,
    data: { settings: s },
    byId,
    go,
    refresh,
    toast,
  } = useApp()
  const deck = useDeck()
  const { tasks } = useTraining()
  const pid = p.id,
    eid = exam?.id || 0,
    acmOnly = exam?.kind === '笔试模拟',
    interview = exam?.kind === '技术面试'
  const state = data.progress[pid] || {}
  const reviewId = Number(location.hash.split('/coach-')[1])
  const interviewReport = data.exams.find((e) => e.id === reviewId && e.ended)
  const reviewedAttempt = p.history.find((h) => h.exam === reviewId)
  const preferenceKey = 'leet.editor.' + [pid, eid, s.mode, s.language].join('.')
  const last = sessionStorage.getItem(preferenceKey)?.split(',')
  const preferredLang = last && Object.hasOwn(languages, last[0]) ? (last[0] as Lang) : s.language
  const preferredMode = acmOnly
    ? 'acm'
    : last && (last[1] === 'acm' || last[1] === 'function')
      ? last[1]
      : s.mode
  const trail = exam?.ids || (deck.some((x) => x.id === pid) ? deck : data.problems).map((x) => x.id)
  const at = trail.indexOf(pid)
  const target = (id: number) => go('solve/' + id + (exam ? '/' + eid : ''))
  const drafts = useRef(p.drafts)
  const original = (lang: Lang, mode: Mode) =>
    drafts.current.find((x) => x.language === lang && x.mode === mode) || newDraft(p, lang, mode, eid)
  const [d, setDraft] = useState(() =>
    retry ? newDraft(p, preferredLang, preferredMode, eid) : original(preferredLang, preferredMode)
  )
  const [busy, wait] = useState(''),
    [paused, pause] = useState(false),
    [focus, expand] = useState(false),
    [modal, open] = useState(''),
    [saved, saving] = useState('已保存')
  const [tab, choose] = useState(
    location.hash.endsWith('/history') ? '历史' : location.hash.includes('/coach') ? 'AI 教练' : '题目'
  )
  const [bottom, select] = useState('测试用例'),
    [which, example] = useState(0),
    [custom, input] = useState(''),
    [expected, output] = useState('')
  const [assisted, assistance] = useState(false),
    [res, result] = useState<Result>(),
    [ri, index] = useState(0),
    [hint, more] = useState(0),
    [note, editNote] = useState(state.notes || ''),
    [history, read] = useState(p.history),
    [compare, diff] = useState<string>()
  const [width, resize] = useState(40),
    [height, adjust] = useState(32),
    [hidden, fold] = useState(false),
    [idea, explain] = useState(exam?.notes[pid] || ''),
    [unlocked, unlock] = useState(!interview || !!exam?.notes[pid]),
    [left, tick] = useState(exam ? Math.max(0, Math.ceil(exam.ends - Date.now() / 1000)) : 0)
  const delta = useRef(0),
    dirty = useRef(false),
    current = useRef(d),
    alive = useRef(true),
    pending = useRef(Promise.resolve()),
    resetClock = useRef(false)
  const action = useRef<(submit: boolean) => void>(() => {})
  const [chat, talk] = useState<{ q: string; a: string }[]>([]),
    [question, ask] = useState(
      location.hash.includes('/coach') ? '请模拟面试，根据这道题向我追问复杂度和变形题。' : ''
    ),
    [thinking, think] = useState(false)
  function update(patch: Partial<Draft>) {
    const next = { ...current.current, ...patch }
    current.current = next
    setDraft(next)
    dirty.current = true
  }
  function flush(exit = false) {
    if (!dirty.current) return pending.current
    const b = { ...current.current, delta: delta.current }
    delta.current = 0
    dirty.current = false
    if (exit) {
      navigator.sendBeacon('/api/draft', new Blob([serialize(b)], { type: 'application/json' }))
      return pending.current
    }
    saving('保存中')
    pending.current = pending.current
      .then(() => api('draft', b))
      .then(() => saving('已保存'))
      .catch(() => {
        delta.current += b.delta
        dirty.current = true
        saving('保存失败')
      })
    return pending.current
  }
  useEffect(() => {
    if (retry) window.history.replaceState(null, '', '#/solve/' + pid)
    const leave = () => flush(true)
    const int = setInterval(() => flush(), 5000)
    window.addEventListener('pagehide', leave)
    return () => {
      alive.current = false
      clearInterval(int)
      window.removeEventListener('pagehide', leave)
      flush()
    }
  }, [])
  useEffect(() => {
    let t = setTimeout(() => flush(), 450)
    return () => clearTimeout(t)
  }, [d.code, d.hinted])
  useEffect(() => {
    const t = setInterval(() => {
      if (exam) {
        const sec = Math.max(0, Math.ceil(exam.ends - Date.now() / 1000))
        tick(sec)
        if (!sec) {
          clearInterval(t)
          refresh()
          return
        }
      }
      if (!paused && !busy && !document.hidden && !resetClock.current) {
        delta.current++
        update({ seconds: current.current.seconds + 1 })
      }
    }, 1000)
    return () => clearInterval(t)
  }, [paused, busy, exam?.ends])
  useEffect(() => {
    if (exam || res?.status === 'AC') return
    if (d.seconds === { Easy: 5, Medium: 10, Hard: 15 }[p.difficulty] * 60)
      toast('还没有思路？可以先打开第一级提示。')
    if (d.seconds === times[p.difficulty] * 60) toast('达到本题目标用时，建议回顾思路后独立重写。')
  }, [d.seconds])
  const acm = d.mode === 'acm'
  async function change(lang: Lang, mode: Mode) {
    await flush()
    drafts.current = [
      ...drafts.current.filter((x) => x.language !== d.language || x.mode !== d.mode),
      current.current,
    ]
    const next = original(lang, mode)
    sessionStorage.setItem(preferenceKey, [lang, mode].join(','))
    current.current = next
    setDraft(next)
    resetClock.current = false
    pause(false)
    diff(undefined)
    result(undefined)
    select('测试用例')
    example(0)
    input('')
    output('')
    choose('题目')
    more(0)
  }
  async function mark(key: string, value: boolean | string) {
    await api('mark', { id: pid, key, value })
    await refresh()
    if (key === 'notes') toast('笔记已保存')
  }
  const sample = p.examples[which]
  const inputText = sample ? (acm ? sample.stdin : serialize(sample.args)) : custom
  const outputText = sample ? (acm ? sample.stdout : serialize(sample.expected)) : expected
  async function run(submit: boolean) {
    if (busy || !unlocked || compare !== undefined) return
    wait(submit ? '提交' : '运行')
    fold(false)
    try {
      let cases
      if (!submit) {
        if (sample) cases = p.examples
        else if (acm) cases = [{ stdin: custom, ...(expected ? { stdout: expected } : {}) }]
        else
          try {
            cases = [{ args: JSON.parse(custom), ...(expected ? { expected: JSON.parse(expected) } : {}) }]
          } catch {
            throw Error('请输入 JSON，例如 [[2,7,11,15],9]，预期输出可留空')
          }
      }
      await flush()
      const out = await api<Result>('judge', { ...current.current, cases })
      if (!alive.current) {
        refresh()
        return
      }
      result(out)
      select('运行结果')
      index(
        Math.max(
          0,
          out.details.findIndex((x) => x.status !== 'AC' && x.status !== 'RUN')
        )
      )
      if (out.seq) {
        const ok = out.status === 'AC'
        assistance(!!d.hinted)
        if (ok) {
          resetClock.current = true
          pause(true)
        }
        update({ tries: ok ? 0 : d.tries + 1, hinted: d.hinted })
        await refresh()
        if (!exam) read((await api<Detail>('problem/' + pid)).history)
      }
    } catch (e) {
      toast((e as Error).message)
    } finally {
      wait('')
    }
  }
  action.current = run
  function switchTab(k: string) {
    choose(k)
    if (k === '题解' && !resetClock.current) update({ hinted: true })
  }
  function reset() {
    update(newDraft(p, d.language, d.mode, eid))
    resetClock.current = false
    pause(false)
    result(undefined)
    select('测试用例')
    choose('题目')
    diff(undefined)
    more(0)
    open('')
  }
  async function request(q: string) {
    if (thinking || !q.trim()) return
    if (!resetClock.current) update({ hinted: true })
    think(true)
    try {
      const response = await api('coach', {
        id: pid,
        language: reviewedAttempt?.language || d.language,
        code: reviewedAttempt?.code || d.code,
        question:
          q + (interviewReport?.notes[pid] ? '\n我在面试中的思路：' + interviewReport.notes[pid] : ''),
        result: serialize(res || {}).slice(0, 5000),
        conversation: serialize(chat).slice(-7500),
      })
      talk((x) => [...x, { q, a: response.answer }])
      ask('')
    } finally {
      think(false)
    }
  }
  function startResize(e: React.PointerEvent, side = false) {
    const rect = (e.currentTarget.parentElement as HTMLElement).getBoundingClientRect()
    const move = (ev: PointerEvent) =>
      side
        ? resize(Math.max(24, Math.min(70, (100 * (ev.clientX - rect.x)) / rect.width)))
        : adjust(Math.min(70, Math.max(15, (100 * (rect.bottom - ev.clientY)) / rect.height)))
    const stop = () => {
      window.removeEventListener('pointermove', move)
      window.removeEventListener('pointerup', stop)
      document.body.classList.remove('dragging')
    }
    document.body.classList.add('dragging')
    window.addEventListener('pointermove', move)
    window.addEventListener('pointerup', stop)
  }
  const view = res?.details[ri]
  const next = trail[at + 1]
  const follow = tasks.find((t) => t.kind === 'new' && t.id !== pid)
  const desc = (
    <>
      <div className="row between">
        <h1>
          {pid}. {p.title}
        </h1>
        {!exam && (
          <button className="icon" onClick={() => mark('favorite', !state.favorite)} title="收藏">
            <Star
              color={state.favorite ? 'var(--accent)' : undefined}
              fill={state.favorite ? 'currentColor' : 'none'}
            />
          </button>
        )}
      </div>
      <div className="row wrap">
        <Badge p={p} />
        {!exam && (
          <>
            <button className="subtle" onClick={() => go('academy/' + p.topic)}>
              {topics[p.topic]} <BookOpen size={14} />
            </button>
            <a
              className="subtle"
              href={'https://leetcode.cn/problems/' + p.slug + '/'}
              target="_blank"
              rel="noreferrer"
            >
              LeetCode #{p.id} <ExternalLink size={14} />
            </a>
          </>
        )}
      </div>
      <Mark text={p.description} />
      {acm && (
        <div className="note">
          <h3>ACM 输入输出格式</h3>
          <p className="preline">{p.acm}</p>
        </div>
      )}
      {p.examples.map((x, i) => (
        <div key={i}>
          <h3>示例 {i + 1}</h3>
          <pre>
            输入{'\n'}
            {acm ? x.stdin : serialize(x.args) + '\n'}
            {'\n'}输出{'\n'}
            {acm ? x.stdout : serialize(x.expected)}
          </pre>
        </div>
      ))}
      {!acm && (
        <p className="muted fine">输入为按函数参数顺序排列的 JSON 数组。标准库和题目所需的节点类型已预载。</p>
      )}
      {interview && (
        <div className="stack note">
          <h3>先讲清你的思路</h3>
          <textarea
            rows={5}
            placeholder="描述算法、边界及时间和空间复杂度"
            value={idea}
            onChange={(e) => explain(e.target.value)}
          />
          <button
            className="primary"
            disabled={!idea.trim()}
            onClick={async () => {
              await api('exam/update', { id: eid, pid, note: idea })
              unlock(true)
              toast('思路已记录，可以开始编码')
            }}
          >
            {unlocked ? '更新思路' : '开始编码'}
          </button>
        </div>
      )}
    </>
  )
  return (
    <div className={'desk ' + (focus ? 'focused' : '')}>
      <header className="desk-head row between">
        <div className="row small-gap">
          <button className="icon" onClick={() => go(exam ? 'exams' : 'home')} title="返回首页">
            <img src="/logo.svg" width="30" />
          </button>
          <button className="subtle" onClick={() => go(exam ? 'exams' : 'library')}>
            {exam ? exam.kind : '题库'}
          </button>
          <i className="divider" />
          {exam ? (
            <div className="row small-gap">
              {trail.map((id) => (
                <button
                  className={'small ' + (id === pid ? 'primary' : '')}
                  onClick={() => target(id)}
                  key={id}
                  title={byId[id].title}
                >
                  #{id}
                </button>
              ))}
            </div>
          ) : (
            <>
              <button className="icon" title="上一题" disabled={!at} onClick={() => target(trail[at - 1])}>
                <ChevronLeft />
              </button>
              <button className="icon" title="下一题" disabled={!next} onClick={() => target(next)}>
                <ChevronRight />
              </button>
            </>
          )}
        </div>
        <div className="row small-gap">
          <button
            className="timer"
            disabled={!!exam}
            onClick={() => {
              if (resetClock.current) {
                open('reset')
                return
              }
              pause(!paused)
            }}
          >
            <Timer />
            {clock(exam ? left : d.seconds)}
            {!exam && (paused ? <Play /> : <Pause />)}
          </button>
          {exam && (
            <button className="small" onClick={() => open('end')}>
              交卷
            </button>
          )}
        </div>
        <div className="row small-gap">
          <button
            title="Ctrl + Enter"
            disabled={!!busy || !unlocked || compare !== undefined}
            onClick={() => run(false)}
          >
            {busy === '运行' ? <LoaderCircle className="spin" /> : <Play />}运行
          </button>
          <button
            className="primary"
            disabled={!!busy || !unlocked || compare !== undefined}
            title="Ctrl + Shift + Enter"
            onClick={() => run(true)}
          >
            {busy === '提交' ? <LoaderCircle className="spin" /> : <Upload />}提交
          </button>
          <button className="icon" title="专注模式" onClick={() => expand(!focus)}>
            {focus ? <Minimize2 /> : <Maximize2 />}
          </button>
        </div>
      </header>
      <div className="panes">
        {!focus && (
          <>
            <section className="left-pane pane" style={{ width: width + '%' }}>
              <div className="tabs">
                {(exam ? ['题目'] : ['题目', '提示', '题解', '历史', '笔记', 'AI 教练']).map((k) => (
                  <button key={k} onClick={() => switchTab(k)} className={tab === k ? 'active' : ''}>
                    {k === 'AI 教练' && <Sparkles size={14} />}
                    {k}
                  </button>
                ))}
              </div>
              <div className="pane-scroll stack" key={tab}>
                {tab === '题目' && desc}
                {tab === '提示' && (
                  <>
                    <h2>分级提示</h2>
                    <p className="muted">查看提示后，这次练习将记为辅助完成。</p>
                    {p.hints.slice(0, hint).map((x, i) => (
                      <div className="note" key={i}>
                        <h3>提示 {i + 1}</h3>
                        {i === 3 ? <pre>{x}</pre> : <Mark text={x} />}
                      </div>
                    ))}
                    {hint < p.hints.length ? (
                      <button
                        onClick={() => {
                          more(hint + 1)
                          update({ hinted: true })
                        }}
                      >
                        <Lightbulb />
                        展开第 {hint + 1} 级提示
                      </button>
                    ) : (
                      <button onClick={() => switchTab('题解')}>查看完整题解</button>
                    )}
                  </>
                )}
                {tab === '题解' && <Solutions p={p} lang={d.language} />}
                {tab === '历史' && (
                  <>
                    {!history.length && <Empty>还没有提交记录</Empty>}
                    {history.map((h) => (
                      <details className="note" key={h.seq}>
                        <summary>
                          <b className={h.status === 'AC' ? 'good' : 'bad'}>{h.status}</b> ·{' '}
                          {languages[h.language]} ·{' '}
                          {h.mode === 'acm' ? 'ACM' : h.mode === 'function' ? '函数' : '复习'} · {stamp(h.at)}
                        </summary>
                        <p>
                          用时 {clock(h.seconds)} {h.tag}
                        </p>
                        <pre>{h.code || '未填写'}</pre>
                        {h.tag && (
                          <pre>
                            {Object.entries(JSON.parse(h.result))
                              .filter(([, v]) => v)
                              .map(([k, v]) => k + ' ' + v)
                              .join('\n')}
                          </pre>
                        )}
                        <div className="row wrap">
                          <button
                            onClick={() => {
                              diff(h.code)
                              update({ hinted: true })
                            }}
                          >
                            对比当前代码
                          </button>
                          <Copy text={h.code} />
                        </div>
                      </details>
                    ))}
                  </>
                )}
                {tab === '笔记' && (
                  <>
                    <h2>解题笔记</h2>
                    <textarea
                      rows={12}
                      placeholder="写下识别特征、不变量、边界条件和易错点…"
                      value={note}
                      onChange={(e) => editNote(e.target.value)}
                    />
                    <button onClick={() => mark('notes', note)}>
                      <Save />
                      保存笔记
                    </button>
                    <Mark text={note} />
                  </>
                )}
                {tab === 'AI 教练' && (
                  <>
                    <h2>AI 教练</h2>
                    {!s.url || !s.model ? (
                      <>
                        <div className="note">尚未连接模型。可先使用本地分级提示和解法推荐。</div>
                        <button onClick={() => go('settings')}>配置模型</button>
                        <button onClick={() => switchTab('提示')}>查看提示</button>
                        <button onClick={() => switchTab('题解')}>比较解法</button>
                      </>
                    ) : (
                      <>
                        <p className="muted fine">
                          提问会将本题、{interviewReport ? '本场面试的思路与提交' : '当前代码'}
                          及相关提交记录发送到你设置的模型。
                        </p>
                        <div className="row wrap">
                          {['帮我定位代码错误', '推荐好记、不易错的解法', '请模拟面试追问'].map((q) => (
                            <button key={q} className="small" disabled={thinking} onClick={() => request(q)}>
                              {q}
                            </button>
                          ))}
                        </div>
                        {chat.map((x, i) => (
                          <div key={i}>
                            <div className="note">{x.q}</div>
                            <Mark text={x.a} />
                          </div>
                        ))}
                        <textarea
                          rows={4}
                          placeholder="输入你的问题…"
                          value={question}
                          onChange={(e) => ask(e.target.value)}
                        />
                        <button
                          className="primary"
                          disabled={thinking || !question.trim()}
                          onClick={() => request(question)}
                        >
                          {thinking ? '分析中…' : '发送问题'}
                          <Send />
                        </button>
                      </>
                    )}
                  </>
                )}
              </div>
            </section>
            <div className="splitter" onPointerDown={(e) => startResize(e, true)} />
          </>
        )}
        <section className="right-pane pane">
          <header className="row between editor-head">
            <div className="row small-gap">
              <select
                disabled={!!busy}
                value={d.language}
                onChange={(e) => change(e.target.value as Lang, d.mode)}
              >
                {Object.entries(languages).map(([k, v]) => (
                  <option value={k} key={k}>
                    {v}
                  </option>
                ))}
              </select>
              <select
                value={d.mode}
                disabled={acmOnly || !!busy}
                onChange={(e) => change(d.language, e.target.value as Mode)}
              >
                <option value="function">函数模式</option>
                <option value="acm">ACM 模式</option>
              </select>
            </div>
            <div className="row small-gap">
              <span className="muted fine">{saved}</span>
              {compare !== undefined ? (
                <button className="small" onClick={() => diff(undefined)}>
                  退出对比
                </button>
              ) : (
                <button className="icon" disabled={!!busy} title="重置代码" onClick={() => open('reset')}>
                  <RotateCcw />
                </button>
              )}
            </div>
          </header>
          <div className="editorbox">
            {!unlocked ? (
              <Empty>请先在题目下方提交解题思路</Empty>
            ) : (
              <Suspense fallback={<Empty>正在加载本地编辑器…</Empty>}>
                <Code
                  lang={d.language}
                  key={d.language + d.mode}
                  dark={s.theme === 'dark'}
                  code={d.code}
                  old={compare}
                  readonly={!!busy}
                  onRun={(submit) => action.current(submit)}
                  onChange={(code) => {
                    if (resetClock.current) {
                      resetClock.current = false
                      pause(false)
                      update({ seconds: 0 })
                    }
                    update({ code })
                    saving('待保存')
                  }}
                />
              </Suspense>
            )}
          </div>
          <div className="splitter horizontal" onPointerDown={(e) => startResize(e)} />
          <div className="console" style={{ height: hidden ? 44 : height + '%' }}>
            <div className="row between">
              <div className="tabs">
                {['测试用例', '运行结果'].map((k) => (
                  <button
                    key={k}
                    onClick={() => {
                      select(k)
                      fold(false)
                    }}
                    className={k === bottom ? 'active' : ''}
                  >
                    {k}
                  </button>
                ))}
              </div>
              <button className="icon" title="折叠测试面板" onClick={() => fold(!hidden)}>
                {hidden ? <ChevronUp /> : <ChevronDown />}
              </button>
            </div>
            {!hidden && (
              <div className="console-body stack">
                {busy ? (
                  <div className="row">
                    <LoaderCircle className="spin" />
                    本地隔离环境正在{busy}…
                  </div>
                ) : bottom === '测试用例' ? (
                  <>
                    <div className="row wrap">
                      {[...p.examples.map((_, i) => '示例 ' + (i + 1)), '自定义'].map((k, i) => (
                        <button
                          key={k}
                          className={'small ' + (which === i ? 'on' : '')}
                          onClick={() => example(i)}
                        >
                          {k}
                        </button>
                      ))}
                    </div>
                    <label>
                      {acm ? '标准输入' : '参数列表 · JSON 数组'}
                      <textarea
                        rows={acm ? 3 : 2}
                        onChange={(e) => {
                          if (sample) example(p.examples.length)
                          input(e.target.value)
                        }}
                        value={inputText}
                      />
                    </label>
                    <label>
                      预期输出{!sample && '（选填）'}
                      <textarea
                        rows={2}
                        onChange={(e) => {
                          if (sample) {
                            input(inputText)
                            example(p.examples.length)
                          }
                          output(e.target.value)
                        }}
                        value={outputText}
                      />
                    </label>
                  </>
                ) : res ? (
                  <>
                    <div className="row wrap">
                      <h2 className={['AC', 'RUN'].includes(res.status) ? 'good' : 'bad'}>
                        {labels[res.status] || res.status}
                      </h2>
                      <span>
                        {res.seq ? '提交' : '运行'} · {res.passed} / {res.total} 通过 · {res.runtime} ms
                      </span>
                      {res.seq && res.status === 'AC' && (next || follow) && (
                        <button className="small" onClick={() => target(!exam && follow ? follow.id : next)}>
                          {!exam && follow ? '下一项训练' : '下一题'}
                          <ArrowRight />
                        </button>
                      )}
                    </div>
                    {res.seq && res.status === 'AC' && !exam && (
                      <>
                        <div className="row wrap">
                          {ratings.map((x, i) => (
                            <button
                              className={'small ' + (res.rating === i + 1 ? 'on' : '')}
                              key={x}
                              onClick={async () => {
                                const r = await api('rate', { seq: res.seq, rating: i + 1 })
                                result({ ...res, due: r.due, rating: r.rating })
                                refresh()
                              }}
                            >
                              {x}
                            </button>
                          ))}
                        </div>
                        <span className="muted fine">
                          下次复习 {res.due}
                          {assisted ? ' · 已使用辅助，最高记为比较困难' : ''}
                        </span>
                      </>
                    )}
                    {res.error && <pre className="bad">{res.error}</pre>}
                    <div className="row wrap">
                      {res.details.map((x, i) => (
                        <button
                          key={i}
                          className={
                            'small ' +
                            (ri === i ? 'on ' : '') +
                            (x.status === 'AC' ? 'good' : x.status === 'RUN' ? '' : 'bad')
                          }
                          onClick={() => index(i)}
                        >
                          #{i + 1} {x.status}
                        </button>
                      ))}
                    </div>
                    {view && (
                      <>
                        {view.error && view.error !== res.error && <pre className="bad">{view.error}</pre>}
                        <pre>
                          输入{'\n'}
                          {view.input}
                          {'\n'}实际输出{'\n'}
                          {view.actual}
                          {view.status !== 'RUN' ? '\n预期输出\n' + view.expected : ''}
                          {view.log ? '\n调试输出\n' + view.log : ''}
                        </pre>
                      </>
                    )}
                  </>
                ) : (
                  <Empty>点击运行或提交后，在这里查看结果。</Empty>
                )}
              </div>
            )}
          </div>
        </section>
      </div>
      {modal && (
        <Modal title={modal === 'end' ? '确认交卷' : '重新开始本题'} close={() => open('')}>
          <p>
            {modal === 'end'
              ? '按已经提交的结果计分，未提交的题目记为零分。'
              : '当前语言和模式的草稿会恢复为初始模板，已提交的代码仍可在历史中找到。'}
          </p>
          <div className="row">
            <button onClick={() => open('')}>取消</button>
            <button
              className="primary"
              onClick={async () => {
                if (modal === 'end') {
                  await flush()
                  await api('exam/update', { id: eid, end: true })
                  await refresh()
                  go('exams')
                } else reset()
              }}
            >
              确认
            </button>
          </div>
        </Modal>
      )}
    </div>
  )
}
function Solutions({ p, lang }: { p: Detail; lang: Lang }) {
  const { data } = useApp()
  const options = p.solutions
    .map((sol) => {
      const code = (lang === 'python' ? sol.code : sol[lang]) || sol.code
      const lines = code.split('\n').filter((l) => l.trim()).length
      const branches = code.match(/\b(if|else|elif|while|for|switch|case)\b/g)?.length || 0
      const errors = data.attempts.filter((x) => x.id === p.id && x.tag).map((x) => x.tag)
      const penalty = errors.filter(
        (tag) =>
          (tag.includes('边界') && code.includes('mid')) || (tag.includes('指针') && code.includes('left'))
      ).length
      const cost =
        (sol.name.includes('小规模') ? 1000 : 0) +
        (!sol.time ? 20 : 0) +
        (/\^2|²|!|2\^|n\s*\*\s*n/.test(sol.time) ? 100 : 0) +
        lines +
        branches * 2 +
        penalty * 3
      return { sol, code, lines, branches, cost }
    })
    .sort((a, b) => a.cost - b.cost)
  const [i, show] = useState(0),
    { sol, code, lines, branches } = options[i]
  return (
    <>
      <h2>解法对照</h2>
      <p className="muted fine">
        本地推荐参考复杂度、代码行数、控制分支和历史错误。可在 AI 教练中进一步比较。
      </p>
      {options.map(({ sol: s }, j) => (
        <button key={j} className={'solution-choice ' + (j === i ? 'on' : '')} onClick={() => show(j)}>
          <b>{s.name}</b>
          {!j && <span>推荐</span>}
        </button>
      ))}
      <div className="note">
        {sol.time && <Mark text={'时间 $' + sol.time + '$ · 空间 $' + sol.space + '$'} />}
        <small>
          {lines} 行代码 · {branches} 处条件或循环
        </small>
      </div>
      <Mark text={sol.explanation} />
      <div className="row between">
        <h3>{languages[lang === 'python' || sol[lang] ? lang : 'python']} · 函数模式</h3>
        <Copy text={code} />
      </div>
      <pre>{code}</pre>
      <Attribution />
    </>
  )
}
