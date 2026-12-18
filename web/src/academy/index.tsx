import { useEffect, useMemo, useRef, useState } from 'react'
import type { KeyboardEvent, ReactNode } from 'react'
import {
  ArrowLeft, ArrowRight, BookOpen, Braces, Check, CheckCircle2, ChevronRight, CircleAlert,
  Code2, Copy, Expand, LayoutList, Lightbulb, Pause, Pencil, Play, RotateCcw, Sparkles,
  StepBack, StepForward, Terminal, Waypoints, X,
} from 'lucide-react'
import { lessons, type Lesson } from './lessons'
import { executable, languages, template, type Language } from './templates'
import { parseInput, trace } from './trace'
import Visualize from './Visualize'
import AcmLab from './AcmLab'
import { runProgram, type Report } from './runner'
import './academy.css'

interface Props {
  topic: number
  onTopic: (topic: number) => void
  problems: { id: number, title: string, topic: number, difficulty: string }[]
  onSolve: (id: number) => void
  language: Language
  onComplete: (topic: number) => void
  completed: number[]
}

const ranks: Record<string, number> = { Easy: 0, Medium: 1, Hard: 2 }
const difficulty: Record<string, string> = { Easy: '简单', Medium: '中等', Hard: '困难' }
const pad = (n: number) => String(n + 1).padStart(2, '0')

function Dialog({ title, children, close }: { title: string, children: ReactNode, close: () => void }) {
  const ref = useRef<HTMLDialogElement>(null)
  useEffect(() => {
    const dialog = ref.current!
    dialog.showModal()
    return () => dialog.close()
  }, [])
  return <dialog ref={ref} className="ac-dialog" onCancel={close}
    onClick={e => { if (e.currentTarget === e.target) close() }} aria-label={title}>
    <div>
      <div className="ac-line">
        <h3>{title}</h3>
        <button className="ac-btn ac-icon" aria-label="关闭" onClick={close}><X size={17}/></button>
      </div>
      {children}
    </div>
  </dialog>
}

function CopyButton({ text }: { text: string }) {
  const [copied, setCopied] = useState('')
  useEffect(() => {
    if (copied) {
      const t = setTimeout(() => setCopied(''), 2000)
      return () => clearTimeout(t)
    }
  }, [copied])
  async function copy() {
    try {
      await navigator.clipboard.writeText(text)
      setCopied('已复制')
    } catch {
      setCopied('请手动复制')
    }
  }
  return <button className="ac-btn" onClick={copy} title="复制代码">
    {copied ? <Check size={14}/> : <Copy size={14}/>}{copied || '复制'}
  </button>
}

const keyword = /^(def|for|in|while|if|not|return|else|class|int|bool|void|auto|const|true|false|new|static|long|None|True|False|null|nullptr|import|from|using|public)$/
const builtins = /^(vector|string|Map|List|Integer|Set|String|unordered_map|unordered_set|int|bool|enumerate|range|len|list|set|max|min|str|print|dict|Arrays|Math)$/
function highlight(line: string) {
  return line.split(/(\b[a-zA-Z_]\w*\b|\b\d+\b)/g).map((t, i, tokens) => {
    const kind = keyword.test(t) ? 'keyword' : builtins.test(t) ? 'type' : /^\d+$/.test(t) ? 'value' :
      /^\w+$/.test(t) && tokens[i + 1]?.startsWith('(') ? 'fn' : ''
    return kind ? <span key={i} className={'ac-' + kind}>{t}</span> : t
  })
}

function Code({ lines, mark, diff }: { lines: string[], mark?: number, diff?: number[] }) {
  const ref = useRef<HTMLDivElement>(null)
  useEffect(() => {
    const code = ref.current
    if (!code || mark === undefined) return
    const el = code.children[mark] as HTMLElement
    if (!el) return
    const { offsetTop: top, offsetHeight: height } = el
    if (top < code.scrollTop || top + height > code.scrollTop + code.clientHeight) {
      code.scrollTop = Math.max(0, top - code.clientHeight / 2)
    }
  }, [mark, lines])
  return <div className="ac-code" tabIndex={0} aria-label="示例源代码" ref={ref}>
    {lines.map((line, i) => (
      <div key={i} className={mark === i ? 'ac-executing' : diff?.includes(i) ? 'ac-diff' : ''}>
        <span className="ac-number" aria-hidden="true">{i + 1}</span>{highlight(line)}
      </div>
    ))}
  </div>
}

function Recall({ code, lesson, lang }: { code: string, lesson: Lesson, lang: Language }) {
  const [show, setShow] = useState(false)
  const key = 'leetcoder.academy.' + lesson.topic + '.' + lang
  const [draft, setDraft] = useState(() => localStorage.getItem(key) ?? '')
  function edit(text: string) {
    setDraft(text)
    localStorage.setItem(key, text)
  }
  function keyboard(e: KeyboardEvent<HTMLTextAreaElement>) {
    const el = e.currentTarget
    if (e.key === 'Tab' && !e.shiftKey && !e.ctrlKey && !e.altKey) {
      e.preventDefault()
      el.setRangeText('    ', el.selectionStart, el.selectionEnd, 'end')
      edit(el.value)
    } else if (e.key === 'Enter') {
      e.preventDefault()
      const line = el.value.slice(0, el.selectionStart).split('\n').pop() || ''
      const spaces = (line.match(/^\s*/)?.[0] ?? '') + (/[:{]\s*$/.test(line) ? '    ' : '')
      el.setRangeText('\n' + spaces, el.selectionStart, el.selectionEnd, 'end')
      edit(el.value)
    }
  }
  const normalize = (s: string) => s.trimEnd().replaceAll('\t', '    ')
  const written = normalize(draft).split('\n')
  const reference = code.split('\n')
  const diff = reference.flatMap((line, i) => written[i] === undefined || line !== normalize(written[i]) ? [i] : [])
  const match = !diff.length && written.length === reference.length
  return <div className="ac-twin">
    <div className="ac-pane">
      <div className="ac-strip">
        <b><Pencil size={15}/>独立默写</b>
        <span>草稿保存在本机</span>
      </div>
      <textarea className="ac-write" spellCheck={false} value={draft} aria-label="默写模板"
        onChange={e => edit(e.target.value)} onKeyDown={keyboard}
        placeholder={reference.find(line => line.includes('solve(')) + '\n\n在这里写下完整模板…'} />
      <div className="ac-strip">
        <span>{draft.length} 字符 · Tab 缩进</span>
        <button className="ac-btn ac-primary" onClick={() => setShow(!show)}>{show ? '隐藏模板' : '对照模板'}</button>
      </div>
    </div>
    <div className="ac-pane">
      {show ? <>
        <div className="ac-strip"><b><Code2 size={16}/>参考模板</b><CopyButton text={code}/></div>
        <Code lines={reference} diff={diff}/>
        <div className="ac-footnote">{match ? '默写与模板一致。' : '高亮表示文本有差异，变量名或写法不同也会被标出。这里只对照文本，代码正确性请到配套练习验证。'}</div>
      </> : <div className="ac-prompt">
        <Lightbulb size={28}/>
        <h3>{lesson.recall}</h3>
        <p>先回忆解题步骤，再独立写出 {languages[lang]} 模板。完成后打开对照，检查边界和状态更新顺序。</p>
      </div>}
    </div>
  </div>
}

function FullProgram({ full, output, lang, topic }: { full: string, output: string, lang: Language, topic: number }) {
  const [busy, setBusy] = useState(false)
  const [result, setResult] = useState<Report>()
  async function run() {
    setBusy(true)
    setResult(await runProgram(lang, full, [{ stdin: '' }], examples[topic]))
    setBusy(false)
  }
  return <>
    <div className="ac-strip">
      <span>含当前输入的完整程序</span>
      <div className="ac-inline">
        <CopyButton text={full}/>
        <button className="ac-btn ac-primary" disabled={busy} onClick={run}><Play size={13}/>{busy ? '运行中…' : '本地运行'}</button>
      </div>
    </div>
    <Code lines={full.split('\n')}/>
    <div className="ac-result">预期输出 <code>{output}</code></div>
    {result && <div className="ac-result" role="status">
      {result.status === 'RUN' ? <>实际输出 <code>{result.details[0]?.actual}</code></> :
        <pre>{result.error || result.details[0]?.error || result.status}</pre>}
    </div>}
  </>
}

function Demo({ topic, lang, setLang }: { topic: number, lang: Language, setLang: (v: Language) => void }) {
  const lesson = lessons[topic]
  const [raw, setRaw] = useState(lesson.input)
  const [editing, setEditing] = useState(false)
  const [draft, setDraft] = useState(raw)
  const [error, setError] = useState('')
  const [at, setAt] = useState(0)
  const [playing, setPlaying] = useState(false)
  const [speed, setSpeed] = useState(1)
  const [showFull, setFull] = useState(false)
  const [recall, setRecall] = useState(false)
  const input = useMemo(() => parseInput(topic, raw), [topic, raw])
  const { frames, answer } = useMemo(() => trace(topic, input), [topic, input])
  const { lines, marks, code } = useMemo(() => template(topic, lang), [topic, lang])
  const full = useMemo(() => executable(topic, lang, input), [topic, lang, input])
  const end = frames.length - 1
  const frame = frames[at]
  const output = JSON.stringify(answer)
  const percent = at / end * 100
  useEffect(() => {
    if (playing && at < end) {
      const interval = setTimeout(() => setAt(at + 1), 1300 / speed)
      return () => clearTimeout(interval)
    }
    if (at >= end) setPlaying(false)
  }, [at, end, playing, speed])
  function seek(value: number) {
    setPlaying(false)
    setAt(Math.max(0, Math.min(value, end)))
  }
  function toggle() {
    if (at === end) setAt(0)
    setPlaying(v => !v)
  }
  function keyboard(e: KeyboardEvent<HTMLDivElement>) {
    if (e.target !== e.currentTarget) return
    if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') {
      e.preventDefault()
      seek(at + (e.key === 'ArrowRight' ? 1 : -1))
    }
    if (e.key === ' ') {
      e.preventDefault()
      toggle()
    }
  }
  function apply() {
    try {
      parseInput(topic, draft)
      seek(0)
      setRaw(draft.trim())
      setEditing(false)
    } catch (e) {
      setError((e as Error).message)
    }
  }
  return <div className="ac-box ac-demo">
    <div className="ac-toolbar">
      <div className="ac-modes">
        <button aria-pressed={!recall} onClick={() => setRecall(false)}><Waypoints size={16}/>逐步推演</button>
        <button aria-pressed={recall} onClick={() => { setPlaying(false); setRecall(true) }}><Braces size={16}/>默写模板</button>
      </div>
      <div className="ac-inline">
        <select value={lang} aria-label="模板语言" onChange={e => setLang(e.target.value as Language)}>
          {Object.entries(languages).map(([k, text]) => <option key={k} value={k}>{text}</option>)}
        </select>
        {!recall && <button className="ac-btn" onClick={() => { setPlaying(false); setFull(true) }}>
          <Expand size={14}/>完整示例
        </button>}
      </div>
    </div>
    {recall ? <Recall key={lang} code={code} lesson={lesson} lang={lang}/> :
      <div className="ac-twin">
        <div className="ac-pane" onKeyDown={keyboard} tabIndex={0} aria-label="算法推演，左右箭头切换步骤，空格播放或暂停">
          <div className="ac-strip">
            <span className="ac-input-preview">输入 <code title={raw}>{raw}</code></span>
            <button className="ac-btn" onClick={() => { setPlaying(false); setDraft(raw); setError(''); setEditing(true) }}>
              <Pencil size={13}/>修改输入
            </button>
          </div>
          <Visualize frame={frame}/>
          <div className="ac-caption" aria-live="polite">
            <div><strong>{at === end ? '结果' : pad(at)}</strong><span>{frame.desc}</span></div>
            {at === end && <code>{output}</code>}
          </div>
          <div className="ac-controls">
            <div className="ac-inline">
              <input type="range" min={0} max={end} value={at} aria-label="推演进度" onChange={e => seek(Number(e.target.value))}
                style={{ background: 'linear-gradient(to right, var(--accent) ' + percent + '%, var(--line) ' + percent + '%)' }}/>
              <span>{at + 1} / {frames.length}</span>
            </div>
            <div className="ac-line">
              <button className="ac-btn ac-icon" aria-label="重置" title="重置" onClick={() => seek(0)}><RotateCcw size={16}/></button>
              <div className="ac-inline">
                <button className="ac-btn ac-icon" aria-label="上一步" title="上一步" disabled={at === 0} onClick={() => seek(at - 1)}><StepBack size={17}/></button>
                <button className="ac-btn ac-primary ac-play" onClick={toggle}>
                  {playing ? <Pause size={15} fill="currentColor"/> : <Play size={15} fill="currentColor"/>}
                  {playing ? '暂停' : at === end ? '重播' : '播放'}
                </button>
                <button className="ac-btn ac-icon" aria-label="下一步" title="下一步" disabled={at === end} onClick={() => seek(at + 1)}><StepForward size={17}/></button>
              </div>
              <select aria-label="播放速度" value={speed} onChange={e => setSpeed(Number(e.target.value))}>
                {[.5, 1, 1.5, 2, 3].map(s => <option key={s} value={s}>{s}×</option>)}
              </select>
            </div>
          </div>
        </div>
        <div className="ac-pane">
          <div className="ac-strip">
            <b><Code2 size={16}/>{languages[lang]} 模板</b>
            <CopyButton text={code}/>
          </div>
          <Code lines={lines} mark={marks[frame.op]}/>
          <div className="ac-footnote"><strong>套用模板</strong>{lesson.adapt}</div>
        </div>
      </div>}
    {editing && <Dialog title="修改演示输入" close={() => setEditing(false)}>
      <form className="ac-form" onSubmit={e => { e.preventDefault(); apply() }}>
        <label htmlFor="ac-user-input">{lesson.format}</label>
        <input id="ac-user-input" autoFocus maxLength={160} value={draft}
          onChange={e => { setDraft(e.target.value); setError('') }}/>
        {error && <div role="alert">{error}</div>}
        <div className="ac-line">
          <button type="button" className="ac-btn" onClick={() => { setDraft(lesson.input); setError('') }}>恢复默认输入</button>
          <button className="ac-btn ac-primary" type="submit">重新推演</button>
        </div>
      </form>
    </Dialog>}
    {showFull && <Dialog title={lesson.example + ' · ' + languages[lang]} close={() => setFull(false)}>
      <FullProgram full={full} output={output} topic={topic} lang={lang}/>
    </Dialog>}
  </div>
}

function Checkpoint({ lesson }: { lesson: Lesson }) {
  const [selected, setSelected] = useState<number>()
  return <div className="ac-box ac-check">
    <h3><CheckCircle2 size={17}/>随堂自测</h3>
    <p>{lesson.question}</p>
    <div className="ac-choices">
      {lesson.options.map((option, i) => (
        <button key={i} onClick={() => setSelected(i)}
          className={selected === i ? selected === lesson.correct ? 'ac-right' : 'ac-wrong' : ''}>
          <b>{'ABC'[i]}</b>{option}
          {selected === i && (selected === lesson.correct ? <Check size={15}/> : <X size={15}/>)}
        </button>
      ))}
    </div>
    {selected !== undefined && <p role="status">{selected === lesson.correct ? '回答正确。' : '再想一想。'}{lesson.reason}</p>}
  </div>
}

// Start each exercise set with the demonstration or its closest variant.
const examples = [1, 11, 3, 560, 739, 35, 206, 94, 215, 78, 542, 56, 198, 208, 136]
function Practice({ problems, onSolve, topic }: Props) {
  const [all, setAll] = useState(false)
  const order = (p: Props['problems'][number]) => p.id === examples[topic] ? -1 : ranks[p.difficulty]
  const tasks = problems.filter(p => p.topic === topic).sort((a, b) => order(a) - order(b))
  if (!tasks.length) return null
  return <div className="ac-box ac-practice">
    <div className="ac-line">
      <h3><BookOpen size={17}/>配套练习 <small>{tasks.length} 题</small></h3>
      {tasks.length > 5 && <button className="ac-btn" onClick={() => setAll(!all)}>{all ? '收起' : '全部练习'}<ChevronRight size={14}/></button>}
    </div>
    {tasks.slice(0, all ? tasks.length : 5).map(p => (
      <button className="ac-task" key={p.id} onClick={() => onSolve(p.id)}>
        <span>{p.id}.</span>
        <b>{p.title}</b>
        <span className={'ac-' + p.difficulty}>{difficulty[p.difficulty] || p.difficulty}</span>
        <ChevronRight size={15}/>
      </button>
    ))}
  </div>
}

export default function Academy(props: Props) {
  const { topic, onTopic, language, completed, onComplete } = props
  const [open, setOpen] = useState(false)
  const [acm, setAcm] = useState(false)
  const [lang, setLang] = useState(language)
  const lesson = lessons[topic]
  const done = completed.includes(topic)
  const last = topic === lessons.length - 1
  return <div className="ac-root">
    <div className="ac-line ac-header">
      <div>
        <h1>算法课堂</h1>
        <div className="ac-completion">已完成 {completed.length} / {lessons.length} 课
          <span><i style={{ width: (completed.length / lessons.length * 100) + '%' }}/></span>
        </div>
      </div>
      <div className="ac-inline ac-navigation">
        <button className="ac-btn ac-border" onClick={() => setAcm(true)}><Terminal size={16}/>ACM 输入输出</button>
        <button className="ac-btn ac-icon" onClick={() => onTopic(topic - 1)} title="上一课" aria-label="上一课" disabled={topic === 0}><ArrowLeft size={16}/></button>
        <button className="ac-btn ac-border" onClick={() => setOpen(true)}><LayoutList size={16}/>课程目录</button>
        <button className="ac-btn ac-icon" onClick={() => onTopic(topic + 1)} title="下一课" aria-label="下一课" disabled={last}><ArrowRight size={16}/></button>
      </div>
    </div>
    {acm && <Dialog title="ACM 输入输出专项" close={() => setAcm(false)}><AcmLab language={lang}/></Dialog>}
    {open && <Dialog title="课程目录" close={() => setOpen(false)}>
      <div className="ac-chapters">
        {lessons.map((item, i) => (
          <button key={i} aria-current={i === topic ? 'step' : undefined} onClick={() => { setOpen(false); onTopic(i) }}>
            <small>{pad(i)}</small>
            <span>{item.topic}<em>{item.example}</em></span>
            {completed.includes(i) ? <CheckCircle2 size={16}/> : <ChevronRight size={15}/>}
          </button>
        ))}
      </div>
    </Dialog>}
    <div className="ac-summary">
      <div className="ac-line">
        <div className="ac-inline">
          <span className="ac-order">{pad(topic)}</span>
          <h2>{lesson.topic}</h2>
          {done && <CheckCircle2 size={17} color="var(--green)"/>}
        </div>
        <div className="ac-cost"><span>时间 <code>{lesson.time}</code></span><span>空间 <code>{lesson.space}</code></span></div>
      </div>
      <p><b>{lesson.example}</b><span> · </span>{lesson.pattern}</p>
    </div>
    <Demo key={topic} topic={topic} lang={lang} setLang={setLang}/>
    <div className="ac-box ac-guide">
      <h3><Lightbulb size={18}/>{lesson.invariant}</h3>
      <p>{lesson.proof}</p>
      <div>
        <section><h4><CircleAlert size={15}/>易错反例</h4><p>{lesson.caution}</p></section>
        <section><h4><Sparkles size={15}/>举一反三</h4><p>{lesson.extension}</p></section>
      </div>
    </div>
    <div className="ac-bottom">
      <Checkpoint key={'quiz-' + topic} lesson={lesson}/>
      <Practice key={'practice-' + topic} {...props}/>
    </div>
    <div className="ac-line ac-footer">
      <button className="ac-btn ac-border" disabled={done} onClick={() => onComplete(topic)}>
        <CheckCircle2 size={16}/>{done ? '本课已完成' : '标记本课完成'}
      </button>
      {!last && <button className="ac-btn ac-primary" onClick={() => onTopic(topic + 1)}>
        下一课 · {lessons[topic + 1].topic}<ArrowRight size={16}/>
      </button>}
    </div>
  </div>
}
