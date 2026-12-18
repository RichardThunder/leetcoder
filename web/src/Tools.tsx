import { useState } from 'react'
import {
  ArrowRight,
  BrainCircuit,
  ChevronRight,
  CodeXml,
  Download,
  GraduationCap,
  Play,
  Save,
  Shuffle,
  Upload,
} from 'lucide-react'
import {
  api,
  clock,
  dayOffset,
  decks,
  diff,
  difficulty,
  Empty,
  languages,
  Modal,
  pct,
  stamp,
  topics,
  useApp,
  useDeckName,
  useDeck,
  type Attempt,
  type Exam,
  type Settings,
} from './shared'

export function Preferences() {
  const { data, save, toast, refresh } = useApp()
  const deck = useDeckName()
  const [s, edit] = useState({ ...data.settings, deck }),
    [file, choose] = useState<File>()
  function change(patch: Partial<Settings>) {
    edit({ ...s, ...patch })
  }
  async function submit() {
    if (s.notify) {
      if (!('Notification' in window) || (await Notification.requestPermission()) !== 'granted') {
        toast('桌面通知未授权，站内提醒仍然可用')
        s.notify = false
      }
    }
    await save(s)
    edit({ ...s, key: undefined, hasKey: s.key === undefined ? s.hasKey : !!s.key })
    toast('设置已保存')
  }
  return (
    <>
      <div className="pagehead">
        <div>
          <h1>设置</h1>
          <p>训练计划和代码仅保存在本机。</p>
        </div>
        <button className="primary" onClick={submit}>
          <Save />
          保存设置
        </button>
      </div>
      <div className="stack">
        <section className="card form">
          <h2>训练偏好</h2>
          <div>
            <label>
              学习题单
              <select value={s.deck} onChange={(e) => change({ deck: e.target.value })}>
                {decks.map((d) => (
                  <option key={d}>{d}</option>
                ))}
              </select>
            </label>
            <label>
              目标面试日期
              <input type="date" value={s.deadline} onChange={(e) => change({ deadline: e.target.value })} />
            </label>
            <label>
              每日时间（分钟）
              <input
                type="number"
                min={15}
                max={720}
                value={s.goal}
                onChange={(e) => change({ goal: +e.target.value })}
              />
            </label>
            <label>
              每日新题（1 至 20 道）
              <input
                type="number"
                min={1}
                max={20}
                value={s.daily}
                onChange={(e) => change({ daily: +e.target.value })}
              />
            </label>
            <label>
              默认语言
              <select
                value={s.language}
                onChange={(e) => change({ language: e.target.value as Settings['language'] })}
              >
                {Object.entries(languages).map(([k, v]) => (
                  <option value={k} key={k}>
                    {v}
                  </option>
                ))}
              </select>
            </label>
            <label>
              练习模式
              <select value={s.mode} onChange={(e) => change({ mode: e.target.value as Settings['mode'] })}>
                <option value="function">函数模式</option>
                <option value="acm">ACM 模式</option>
              </select>
            </label>
            <label>
              外观
              <select
                value={s.theme}
                onChange={(e) => change({ theme: e.target.value as Settings['theme'] })}
              >
                <option value="dark">深色</option>
                <option value="light">浅色</option>
              </select>
            </label>
            <label>
              复习提醒（网页打开时）
              <div className="row">
                <input
                  type="checkbox"
                  checked={s.notify}
                  onChange={(e) => change({ notify: e.target.checked })}
                />
                桌面通知
                <input
                  type="time"
                  value={s.reminder}
                  onChange={(e) => change({ reminder: e.target.value })}
                />
              </div>
            </label>
          </div>
          <p>系统会结合目标日期动态调整每日新题数。时间不足时优先安排复习，减少新题。</p>
        </section>
        <section className="card form">
          <h2>AI 教练</h2>
          <p>
            支持兼容 OpenAI
            的接口。仅主动提问时发送题目、当前代码、相关错误和对话。密钥保存在本机数据库中，不随备份导出。留空时仍可用本地提示与题解。
          </p>
          <div>
            <label>
              接口地址（含 /v1）
              <input
                placeholder="http://localhost:11434/v1"
                value={s.url}
                onChange={(e) => change({ url: e.target.value.trim() })}
              />
            </label>
            <label>
              模型名称
              <input value={s.model} onChange={(e) => change({ model: e.target.value.trim() })} />
            </label>
            <label>
              API 密钥
              <input
                type="password"
                autoComplete="new-password"
                value={s.key ?? ''}
                placeholder={s.hasKey ? '已保存，留空不修改' : '本地模型可留空'}
                onChange={(e) => change({ key: e.target.value || undefined })}
              />
            </label>
            <div className="row">
              {s.hasKey && (
                <button onClick={() => change({ key: '' })}>
                  {s.key === '' ? '保存后清除' : '清除密钥'}
                </button>
              )}
              <button className="primary" onClick={submit}>
                保存设置
              </button>
            </div>
          </div>
        </section>
        <section className="card form">
          <h2>备份与恢复</h2>
          <p>包含学习进度、考试、草稿、提交记录、笔记和 AI 回答。恢复时保留本机模型配置。</p>
          <div className="row wrap">
            <a href="/api/backup" className="btn" download>
              <Download size={17} />
              导出备份
            </a>
            <label className="btn">
              <Upload size={17} />
              从文件恢复
              <input
                type="file"
                hidden
                accept=".json"
                onChange={(e) => {
                  choose(e.target.files?.[0])
                  e.target.value = ''
                }}
              />
            </label>
          </div>
        </section>
      </div>
      {file && (
        <Modal title="恢复学习记录" close={() => choose(undefined)}>
          <p>将从 {file.name} 恢复全部数据，覆盖当前记录。现有数据会自动保存到本地 data 目录。</p>
          <div className="row">
            <button onClick={() => choose(undefined)}>取消</button>
            <button
              className="primary"
              onClick={async () => {
                try {
                  await api('restore', JSON.parse(await file.text()))
                  await refresh()
                  choose(undefined)
                  location.reload()
                } catch (e) {
                  toast(String(e))
                }
              }}
            >
              确认恢复
            </button>
          </div>
        </Modal>
      )}
    </>
  )
}

const kinds = [
  ['专题测试', '专注一个知识点，检验学习效果', 3, 45, GraduationCap],
  ['混合盲测', '隐藏标签，从学过的专题抽题', 3, 60, Shuffle],
  ['笔试模拟', 'ACM 模式，按通过用例比例计分', 3, 90, CodeXml],
  ['技术面试', '先阐述思路，再编码与复盘追问', 2, 45, BrainCircuit],
] as const
export function examScore(exam: Exam, attempts: Attempt[]) {
  return exam.ids.map((id) =>
    Math.max(
      0,
      ...attempts.filter((a) => a.exam === exam.id && a.id === id && a.total).map((a) => a.passed / a.total)
    )
  )
}
export function Exams({ topic }: { topic?: string }) {
  const {
    data: { exams, attempts },
    go,
    refresh,
    byId,
  } = useApp()
  const [kind, select] = useState(0),
    [n, count] = useState(3),
    [mins, duration] = useState(45),
    [t, choose] = useState(Number(topic) || 0),
    [report, show] = useState<Exam>(),
    [busy, wait] = useState(false)
  const active = exams.find((e) => !e.ended)
  async function start() {
    wait(true)
    try {
      const exam =
        active || (await api<Exam>('exam', { kind: kinds[kind][0], topic: t, count: n, minutes: mins }))
      await refresh()
      go('solve/' + exam.ids[0] + '/' + exam.id)
    } finally {
      wait(false)
    }
  }
  return (
    <>
      <div className="pagehead">
        <div>
          <h1>模拟面试</h1>
          <p>计时开始后不能暂停。考试中隐藏题型、题解和 AI 提示。</p>
        </div>
      </div>
      {active ? (
        <div className="card pad stack">
          <h2>{active.kind}进行中</h2>
          <p>
            截止 {new Date(active.ends * 1000).toLocaleTimeString()} · 共 {active.ids.length} 题
          </p>
          <button className="primary" onClick={start}>
            继续答题 <ArrowRight />
          </button>
        </div>
      ) : (
        <>
          <div className="exam-grid">
            {kinds.map(([name, desc, num, time, Icon], i) => (
              <button
                className={'card ' + (kind === i ? 'chosen' : '')}
                key={name}
                onClick={() => {
                  select(i)
                  count(num)
                  duration(time)
                }}
              >
                <Icon />
                <div>
                  <h2>{name}</h2>
                  <p>{desc}</p>
                </div>
              </button>
            ))}
          </div>
          <div className="card filters exam-setup">
            {kind === 0 && (
              <select value={t} onChange={(e) => choose(+e.target.value)}>
                {topics.map((x, i) => (
                  <option key={x} value={i}>
                    {x}
                  </option>
                ))}
              </select>
            )}
            <select value={n} onChange={(e) => count(+e.target.value)}>
              {[1, 2, 3, 4, 5].map((x) => (
                <option key={x} value={x}>
                  {x} 道题
                </option>
              ))}
            </select>
            <select value={mins} onChange={(e) => duration(+e.target.value)}>
              {[15, 30, 45, 60, 90, 120].map((x) => (
                <option key={x} value={x}>
                  {x} 分钟
                </option>
              ))}
            </select>
            <button className="primary" disabled={busy} onClick={start}>
              <Play size={16} />
              开始模拟
            </button>
          </div>
        </>
      )}
      <div className="card">
        <h2 className="pad">历史场次</h2>
        {exams
          .filter((e) => e.ended)
          .map((e) => {
            const scores = examScore(e, attempts)
            return (
              <button className="history-line" key={e.id} onClick={() => show(e)}>
                <b>{e.kind}</b>
                <span>{stamp(new Date(e.start * 1000).toISOString())}</span>
                <span>{e.ids.length} 题</span>
                <strong>
                  {pct(
                    scores.reduce((a, b) => a + b, 0),
                    scores.length
                  )}{' '}
                  分
                </strong>
                <ChevronRight />
              </button>
            )
          })}
        {!exams.some((e) => e.ended) && <Empty>完成一次模拟后，在这里查看得分和逐题复盘。</Empty>}
      </div>
      {report && (
        <Modal title={report.kind + ' · 复盘'} close={() => show(undefined)} wide>
          <div className="stack">
            {report.ids.map((id, i) => {
              let a = attempts.filter((x) => x.id === id && x.exam === report.id)
              return (
                <div className="note stack" key={id}>
                  <b>
                    {id}. {byId[id].title} · {Math.round(examScore(report, attempts)[i] * 100)}%
                  </b>
                  <span>
                    {topics[byId[id].topic]} · {a.length} 次提交 · {a[0]?.status || '未提交'}
                  </span>
                  {report.notes[id] && <pre>{report.notes[id]}</pre>}
                  <div className="row">
                    <button onClick={() => go('solve/' + id + '/retry')}>重做</button>
                    <button onClick={() => go('solve/' + id + '/history')}>历史代码</button>
                    <button onClick={() => go('solve/' + id + '/coach-' + report.id)}>面试追问</button>
                  </div>
                </div>
              )
            })}
          </div>
        </Modal>
      )}
    </>
  )
}

export function Stats() {
  const {
    data: { attempts, progress, problems, today, activity, settings: s, skipped },
  } = useApp()
  const name = useDeckName()
  const deck = useDeck()
  const submissions = attempts.filter((a) => a.mode === 'acm' || a.mode === 'function'),
    passed = submissions.filter((a) => a.status === 'AC'),
    first = new Map<number, Attempt>()
  for (const a of submissions) first.set(a.id, a)
  const independent = (a: Attempt) => a.status === 'AC' && !a.hinted
  const rate = (list: Attempt[], test = (a: Attempt) => a.status === 'AC') =>
    list.length ? pct(list.filter(test).length, list.length) + '%' : '—'
  const days = Array.from({ length: 91 }, (_, i) => dayOffset(today, i - 90))
  const seconds = (day: string) => activity.filter((a) => a.day === day).reduce((a, x) => a + x.seconds, 0)
  const avg = (arr: Attempt[]) =>
    arr.length ? clock(Math.round(arr.reduce((n, a) => n + a.seconds, 0) / arr.length)) : '—'
  const tags: Record<string, number> = {}
  submissions.forEach((a) => {
    if (a.tag) tags[a.tag] = (tags[a.tag] || 0) + 1
  })
  const axes = topics.map((topic, i) => {
    let pool = problems.filter((p) => p.topic === i)
    return { topic, ratio: pct(pool.filter((p) => (progress[p.id]?.level || 0) >= 4).length, pool.length) }
  })
  const point = (i: number, r: number) => [
    150 + r * Math.sin((i * Math.PI * 2) / 15),
    150 - r * Math.cos((i * Math.PI * 2) / 15),
  ]
  const remaining = deck.filter((p) => !progress[p.id]?.first && !skipped[p.topic]).length
  const recent = Object.values(progress).filter((p) => p.first && diff(today, p.first) < 7).length
  const eta = dayOffset(today, Math.max(0, Math.ceil(remaining / (recent >= 7 ? recent / 7 : s.daily)) - 1))
  return (
    <>
      <div className="pagehead">
        <div>
          <h1>学习统计</h1>
          <p>
            {name} 首轮还剩 {remaining} 题 · 按{recent >= 7 ? '近 7 天速度' : '每日目标'}预计 {eta} 完成
          </p>
        </div>
      </div>
      <div className="metrics">
        {[
          ['通过题数', Object.values(progress).filter((p) => p.solved).length],
          ['独立通过率', rate(submissions, independent)],
          ['首次通过率', rate([...first.values()])],
          ['学习时间', Math.round(activity.reduce((a, x) => a + x.seconds, 0) / 60) + ' 分钟'],
          ['提示使用率', rate(submissions, (a) => !!a.hinted)],
          ['ACM 通过率', rate(submissions.filter((a) => a.mode === 'acm'))],
          ...[7, 30].map((n) => [
            n + ' 天后独立通过率',
            rate(
              submissions.filter((a) => diff(a.day, progress[a.id]?.first || a.day) >= n),
              independent
            ),
          ]),
        ].map(([k, v]) => (
          <div className="card" key={k}>
            {k}
            <b>{v}</b>
          </div>
        ))}
      </div>
      <div className="stat-grid">
        <section className="card pad">
          <h2>专题熟练度</h2>
          <svg viewBox="0 0 300 300" className="radar">
            {[25, 50, 75, 100].map((r) => (
              <polygon
                key={r}
                fill="none"
                stroke="var(--line)"
                points={axes.map((_, i) => point(i, r).join(',')).join(' ')}
              />
            ))}
            {axes.map(({ topic, ratio }, i) => (
              <g key={topic}>
                <line x1="150" x2={point(i, 100)[0]} y1="150" y2={point(i, 100)[1]} stroke="var(--line)" />
                <text
                  x={point(i, 123)[0]}
                  y={point(i, 123)[1]}
                  fill="var(--muted)"
                  textAnchor="middle"
                  fontSize="8"
                >
                  {topic.slice(0, 4)}
                  <title>
                    {topic} {ratio}%
                  </title>
                </text>
              </g>
            ))}
            <polygon
              points={axes.map((x, i) => point(i, x.ratio).join(',')).join(' ')}
              stroke="var(--accent)"
              fill="#ff854644"
            />
          </svg>
          <div className="heat-topics">
            {axes.map((x) => (
              <span key={x.topic} style={{ background: `rgba(255,133,70,${0.06 + x.ratio / 170})` }}>
                {x.topic} {x.ratio}%
              </span>
            ))}
          </div>
        </section>
        <div className="stack">
          <section className="card pad stack">
            <h2>学习日历 · 近 13 周</h2>
            <div className="heat">
              {days.map((d) => (
                <i
                  key={d}
                  title={d + ' · ' + Math.round(seconds(d) / 60) + ' 分钟'}
                  style={
                    seconds(d)
                      ? { background: `rgba(255,133,70,${Math.min(1, 0.2 + seconds(d) / (s.goal * 60))})` }
                      : {}
                  }
                />
              ))}
            </div>
            <span className="fine muted">颜色越深，当天有效学习时间越长</span>
          </section>
          <section className="card pad stack">
            <h2>解题耗时</h2>
            <div className="row between">
              {Object.entries(difficulty).map(([k, v]) => (
                <span className={k} key={k}>
                  {v} {avg(passed.filter((a) => problems.find((p) => p.id === a.id)?.difficulty === k))}
                </span>
              ))}
            </div>
            <div className="trend">
              {days.slice(-14).map((d) => {
                const list = passed.filter((a) => a.day === d)
                return (
                  <i
                    key={d}
                    title={d + ' · ' + avg(list)}
                    style={{
                      height:
                        Math.min(100, list.reduce((a, x) => a + x.seconds, 0) / (list.length || 1) / 27) +
                        '%',
                    }}
                  />
                )
              })}
            </div>
            <span className="fine muted">近 14 天通过提交平均耗时 · 分秒</span>
          </section>
          <section className="card pad stack">
            <h2>常见错误</h2>
            {Object.entries(tags)
              .sort((a, b) => b[1] - a[1])
              .slice(0, 6)
              .map(([k, n]) => (
                <div className="row between" key={k}>
                  <span>{k}</span>
                  <b>{n} 次</b>
                </div>
              ))}
            {!Object.keys(tags).length && <span className="muted">暂无错误记录</span>}
          </section>
        </div>
      </div>
    </>
  )
}
