import { useState, type KeyboardEvent } from 'react'
import { ChevronRight, CheckCircle2, Play } from 'lucide-react'
import { runProgram, type Report } from './runner'
import { acmProgram, drills } from './acm'
import { languages, type Language } from './templates'

function Runner({ index, lang }: { index: number, lang: Language }) {
  const item = drills[index]
  const program = acmProgram(index, lang)
  const key = 'leetcoder.academy.acm.' + index + '.' + lang
  const [draft, setDraft] = useState(() => localStorage.getItem(key) ?? acmProgram(index, lang, true))
  const [practice, setPractice] = useState(false)
  const [stdin, setStdin] = useState(item.cases[0][0])
  const [busy, setBusy] = useState(false)
  const [report, setReport] = useState<Report>()
  const [selected, setSelected] = useState(0)
  const [copied, setCopied] = useState('')
  const detail = report?.details[selected]
  const code = practice ? draft : program
  function edit(text: string) {
    setDraft(text)
    localStorage.setItem(key, text)
    setReport(undefined)
  }
  function tab(e: KeyboardEvent<HTMLTextAreaElement>) {
    if (!practice || e.key !== 'Tab' || e.shiftKey) return
    e.preventDefault()
    const el = e.currentTarget
    el.setRangeText('    ', el.selectionStart, el.selectionEnd, 'end')
    edit(el.value)
  }
  async function run(check: boolean) {
    setBusy(true)
    setReport(undefined)
    const cases = check ? item.cases.map(([stdin, stdout]) => ({ stdin, stdout })) : [{ stdin }]
    const out = await runProgram(lang, code, cases)
    setReport(out)
    setSelected(Math.max(0, out.details.findIndex(d => d.status !== 'AC')))
    setBusy(false)
  }
  async function copy() {
    try {
      await navigator.clipboard.writeText(code)
      setCopied('已复制')
    } catch {
      setCopied('请手动复制')
    }
    setTimeout(() => setCopied(''), 1800)
  }
  return <>
    <div className="ac-drill-description">
      <b>{item.task}</b>
      <p>{item.detail}</p>
    </div>
    <div className="ac-drill-body">
      <div>
        <div className="ac-line">
          <div className="ac-modes">
            <button disabled={busy} aria-pressed={!practice} onClick={() => { setReport(undefined); setPractice(false) }}>参考模板</button>
            <button disabled={busy} aria-pressed={practice} onClick={() => { setReport(undefined); setPractice(true) }}>独立练习</button>
          </div>
          <button className="ac-btn" onClick={copy}>{copied || '复制代码'}</button>
        </div>
        <textarea className="ac-write" spellCheck={false} aria-label={practice ? 'ACM 练习代码' : 'ACM 参考代码'}
          readOnly={!practice || busy} value={code} onKeyDown={tab} onChange={e => edit(e.target.value)}/>
        <span>{practice ? '练习草稿保存在本机。' : '在「独立练习」里编写自己的程序。'}本练习不影响题库成绩。</span>
      </div>
      <div className="ac-drill-tests">
        <div className="ac-line">
          <label htmlFor="ac-stdin">标准输入</label>
          <button className="ac-btn" disabled={busy} onClick={() => { setStdin(item.cases[0][0]); setReport(undefined) }}>恢复样例</button>
        </div>
        <textarea id="ac-stdin" spellCheck={false} disabled={busy} value={stdin} onChange={e => { setStdin(e.target.value); setReport(undefined) }}/>
        {stdin === item.cases[0][0] && <div>样例输出<pre>{item.cases[0][1]}</pre></div>}
        <div className="ac-inline">
          <button className="ac-btn ac-border" disabled={busy} onClick={() => run(false)}><Play size={13}/>运行</button>
          <button className="ac-btn ac-primary" disabled={busy} onClick={() => run(true)}><CheckCircle2 size={14}/>检查 {item.cases.length} 组</button>
        </div>
        {busy && <p role="status">正在本地运行…</p>}
        {report && <div className="ac-drill-result" role="status">
          <b>{report.status === 'AC' ? '全部通过' : report.status === 'RUN' ? '运行完成' : report.status}</b>
          {report.details.length > 1 && <div className="ac-inline">
            {report.details.map((d, i) => <button key={i} className="ac-btn" aria-pressed={selected === i}
              onClick={() => setSelected(i)}>{i+1} · {d.status}</button>)}
          </div>}
          {detail && <>
            {report.status !== 'RUN' && <>测试输入<pre>{detail.input}</pre>预期输出<pre>{detail.expected || '（空行）'}</pre></>}
            实际输出<pre>{detail.actual || '（空行）'}</pre>
          </>}
          {(detail?.error || report.error) && <pre>{detail?.error || report.error}</pre>}
        </div>}
      </div>
    </div>
  </>
}

export default function AcmLab({ language }: { language: Language }) {
  const [index, setIndex] = useState(0)
  const [lang, setLang] = useState(language)
  return <div className="ac-lab">
    <div className="ac-line">
      <select value={index} aria-label="专项练习" onChange={e => setIndex(Number(e.target.value))}>
        {drills.map(({ title }, i) => <option key={title} value={i}>{i + 1}. {title}</option>)}
      </select>
      <div className="ac-inline">
        <select value={lang} aria-label="专项语言" onChange={e => setLang(e.target.value as Language)}>
          {Object.entries(languages).map(([key, name]) => <option key={key} value={key}>{name}</option>)}
        </select>
        <button className="ac-btn" disabled={index === drills.length - 1} onClick={() => setIndex(index + 1)}>下一节<ChevronRight size={14}/></button>
      </div>
    </div>
    <Runner key={index + lang} index={index} lang={lang}/>
  </div>
}
