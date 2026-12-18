import { useState } from 'react'
import {
  ArrowRight,
  BookOpen,
  BrainCircuit,
  Check,
  ChevronDown,
  ChevronRight,
  Clock3,
  CodeXml,
  Flame,
  GraduationCap,
  Layers,
  Play,
  Search,
  Shuffle,
  Timer,
} from 'lucide-react'
import {
  api,
  matches,
  Badge,
  Bar,
  dayOffset,
  decks,
  diff,
  difficulty,
  Duration,
  Empty,
  levels,
  Level,
  pct,
  ProblemRow,
  themes,
  times,
  topics,
  types,
  useApp,
  useTraining,
  useDeckName,
  useDeck,
  type Task,
} from './shared'
import Peak from './Peak'

function DeckSelector() {
  const name = useDeckName()
  const { selectDeck, saving, saveError } = useTraining()
  return (
    <>
      <label className="deck" aria-busy={saving}>
        <Layers size={16} />
        {name}
        <ChevronDown size={15} />
        <select aria-label="切换训练题单" value={name} onChange={(e) => selectDeck(e.target.value)}>
          {decks.map((x) => (
            <option key={x}>{x}</option>
          ))}
        </select>
      </label>
      {saveError && (
        <span className="toast" role="alert">
          {saveError}
        </span>
      )}
    </>
  )
}
export function Home() {
  const {
    data,
    data: { today, progress, lessons, settings: s, activity },
    byId,
    task,
    go,
  } = useApp()
  const name = useDeckName()
  const deck = useDeck()
  const { tasks, saving } = useTraining()
  const day = new Date(today + 'T12:00:00'),
    dayNum = diff(today, s.start) + 1
  const [tab, select] = useState(0)
  const done: Task[] = [
    ...Object.entries(lessons)
      .filter(([, date]) => date === today)
      .map(([id]) => ({ id: +id, kind: 'lesson' as const, done: true, minutes: 15 })),
    ...Object.entries(progress)
      .filter(([, p]) => p.last === today)
      .map(([id, p]) => ({
        id: +id,
        kind: p.first === today ? ('new' as const) : ('review' as const),
        done: true,
        minutes: times[byId[+id].difficulty],
      })),
  ]
  const unfinished = done.filter(
    (t) => t.kind !== 'lesson' && progress[t.id]?.level === 1 && progress[t.id].lastStatus !== '复习'
  )
  const finished = done.filter((t) => !unfinished.includes(t))
  const pending = [...unfinished.map((t) => ({ ...t, done: false, kind: 'new' as const })), ...tasks]
  const all = [...pending, ...finished],
    current = pending[0]
  const shown = [all, pending, finished][tab]
  const topic = current ? (current.kind === 'lesson' ? current.id : byId[current.id].topic) : 0
  const minutes = pending.reduce((a, t) => a + t.minutes, 0)
  const solved = deck.filter((p) => progress[p.id]?.solved).length,
    mastered = deck.filter((p) => (progress[p.id]?.level || 0) >= 4).length
  const percent = pct(solved, deck.length)
  const week = Array.from({ length: 7 }, (_, i) => dayOffset(today, i - ((day.getDay() + 6) % 7)))
  const secs = (d: string) => activity.filter((a) => a.day === d).reduce((a, x) => a + x.seconds, 0)
  const days = new Set([
    ...activity.map((x) => x.day),
    ...data.attempts.map((x) => x.day),
    ...Object.values(lessons),
  ])
  let streak = 0
  const anchor = days.has(today) ? today : dayOffset(today, -1)
  while (days.has(dayOffset(anchor, -streak))) streak++
  const active = data.exams.find((x) => !x.ended)
  return (
    <>
      <div className="pagehead">
        <div>
          <h1>今日训练</h1>
          <p>
            {day.toLocaleDateString('zh-CN', { year: 'numeric', month: 'long', day: 'numeric' })} · 星期
            {'日一二三四五六'[day.getDay()]}
          </p>
        </div>
        <div className="row">
          <span className="streak">
            <Flame size={18} />
            连续学习 <b>{streak}</b> 天
          </span>
          <DeckSelector />
        </div>
      </div>
      {active && (
        <button className="wide-link" onClick={() => go('exams')}>
          <Timer size={18} />
          {active.kind}进行中，继续答题 <ArrowRight />
        </button>
      )}
      <div className="dashboard">
        <section className="hero card">
          <Peak />
          <div className="hero-text">
            <div className="eyebrow">
              <span>DAY {String(dayNum).padStart(2, '0')}</span>
              <i />
              {current ? '专题 ' + String(topic + 1).padStart(2, '0') : '今日任务完成'}
            </div>
            <h2>{current ? topics[topic] : '今天的训练已完成'}</h2>
            <div className="hero-sub">
              {current ? (
                <>
                  <span>
                    <Layers size={16} />
                    {pending.length} 项任务
                  </span>
                  <i />{' '}
                  <span>
                    <Clock3 size={16} />
                    预计 {minutes} 分钟
                  </span>
                </>
              ) : (
                '可以休息一下，或继续挑战新题。'
              )}
            </div>
            <button
              className="primary cta"
              disabled={saving}
              onClick={() => (current ? task(current) : go('library'))}
            >
              <Play size={16} fill="currentColor" />
              {saving ? '正在更新任务…' : current ? (done.length ? '继续训练' : '开始训练') : '自由练习'}
            </button>
          </div>
        </section>
        <section className="card progress-card">
          <div className="row between">
            <h2>题单进度</h2>
            <button className="subtle" onClick={() => go('route')}>
              {name}
              <ChevronRight size={15} />
            </button>
          </div>
          <div className="progress-body">
            <div className="ring">
              <svg viewBox="0 0 126 126">
                <circle cx="63" cy="63" r="54" pathLength="100" stroke="var(--track)" />
                <circle
                  cx="63"
                  cy="63"
                  r="54"
                  pathLength="100"
                  stroke="var(--accent)"
                  strokeDasharray={percent + ' 100'}
                  strokeLinecap="round"
                  transform="rotate(-90 63 63)"
                />
              </svg>
              <div>
                <strong>
                  {percent}
                  <small>%</small>
                </strong>
                <span>完成率</span>
              </div>
            </div>
            <div className="legend">
              {[
                ['已通过', solved],
                ['已熟练', mastered],
                ['待攻克', deck.length - solved],
              ].map(([k, n], i) => (
                <div key={k}>
                  <i className={'swatch sw' + i} />
                  {k}
                  <b>{n}</b>
                </div>
              ))}
            </div>
          </div>
          <div className="difficulty-bars">
            {Object.entries(difficulty).map(([key, label]) => {
              const d = deck.filter((p) => p.difficulty === key),
                n = d.filter((p) => progress[p.id]?.solved).length
              return (
                <div key={key} className={key}>
                  <span>{label}</span> <strong>{n}</strong>/{d.length}
                  <Bar value={pct(n, d.length)} />
                </div>
              )
            })}
          </div>
        </section>
        <section className="card tasks" aria-busy={saving}>
          <div className="row between pad">
            <h2>
              今日任务{' '}
              <small>
                {finished.length} / {all.length}
              </small>
            </h2>
            <button className="subtle" onClick={() => go('route')}>
              学习路线
              <ChevronRight size={15} />
            </button>
          </div>
          <div className="tabs">
            {['全部', '待完成', '已完成'].map((x, i) => (
              <button key={x} className={tab === i ? 'active' : ''} onClick={() => select(i)}>
                {x}
              </button>
            ))}
          </div>
          {shown.map((t) => {
            const lesson = t.kind === 'lesson',
              p = byId[t.id],
              Icon = t.done ? Check : lesson ? BookOpen : t.kind === 'new' ? CodeXml : BrainCircuit
            return (
              <button
                key={t.kind + t.id}
                disabled={saving && !t.done}
                className={'task-row ' + (t.done ? 'completed' : '')}
                onClick={() => task(t)}
              >
                <i className={'task-icon ' + t.kind}>
                  <Icon size={19} />
                </i>
                <div>
                  <b>{lesson ? topics[t.id] + ' · 基础与模板' : p.id + '. ' + p.title}</b>
                  <span>
                    {types[t.kind]}
                    <i />
                    {lesson ? '知识点讲解与演示' : topics[p.topic]}
                  </span>
                </div>
                {!lesson && <Badge p={p} />}
                <Duration minutes={t.minutes} />
                <ChevronRight size={17} />
              </button>
            )
          })}
          {!shown.length && (
            <Empty>{tab === 2 ? '完成第一项任务后，记录会显示在这里。' : '今天的任务都已完成'}</Empty>
          )}
        </section>
        <div className="stack side-stack">
          <section className="card week">
            <div className="row between">
              <h2>本周学习</h2>
              <button className="subtle" onClick={() => go('stats')}>
                统计
                <ChevronRight size={15} />
              </button>
            </div>
            <div className="week-total">
              <strong>{Math.floor(week.reduce((a, d) => a + secs(d), 0) / 60)}</strong> 分钟
              <span>每日目标 {s.goal} 分钟</span>
            </div>
            <div className="columns">
              {week.map((d, i) => (
                <div
                  key={d}
                  className={d === today ? 'current' : ''}
                  title={d + ' · ' + Math.floor(secs(d) / 60) + ' 分钟'}
                >
                  <div>
                    <i style={{ height: Math.min(100, secs(d) / (s.goal * 0.6)) + '%' }} />
                  </div>
                  <span>{'一二三四五六日'[i]}</span>
                </div>
              ))}
            </div>
          </section>
          <button className="card quick" onClick={() => go('review')}>
            <i className="task-icon review">
              <BrainCircuit size={21} />
            </i>
            <span>
              <b>智能复习</b>
              <small>
                {data.problems.filter((p) => (progress[p.id]?.due || '9999') <= today).length} 道题待复习
              </small>
            </span>
            <ChevronRight size={17} />
          </button>
        </div>
      </div>
    </>
  )
}

export function Library({ filter }: { filter?: string }) {
  const {
    data: { problems, progress },
    go,
  } = useApp()
  const name = useDeckName()
  const [text, search] = useState(''),
    [list, choose] = useState(filter === 'deck' ? name : ''),
    [topic, select] = useState(filter && topics[+filter] ? filter : ''),
    [level, status] = useState(''),
    [hard, set] = useState('')
  const shown = problems
    .filter(
      (p) =>
        (!list || p.lists.includes(list)) &&
        (topic === '' || p.topic === +topic) &&
        (!hard || p.difficulty === hard) &&
        (!level ||
          (level === 'star'
            ? progress[p.id]?.favorite
            : level === 'passed'
              ? progress[p.id]?.solved
              : level === 'weak'
                ? (progress[p.id]?.level || 10) < 4
                : (progress[p.id]?.level || 0) === +level)) &&
        matches(p, text)
    )
    .sort((a, b) => a.id - b.id)
  return (
    <>
      <div className="pagehead">
        <div>
          <h1>题库</h1>
          <p>
            共 {problems.length} 道题 · 已通过 {problems.filter((p) => progress[p.id]?.solved).length} 道
          </p>
        </div>
        <button
          className="primary"
          disabled={!shown.length}
          onClick={() => go('solve/' + shown[Math.floor(Math.random() * shown.length)].id)}
        >
          <Shuffle />
          随机一题
        </button>
      </div>
      <div className="card">
        <div className="filters">
          <label className="find">
            <Search />
            <input placeholder="LeetCode 题号或名称" value={text} onChange={(e) => search(e.target.value)} />
          </label>
          <select value={list} onChange={(e) => choose(e.target.value)}>
            <option value="">全部题单</option>
            {decks.map((x) => (
              <option key={x}>{x}</option>
            ))}
          </select>
          <select value={topic} onChange={(e) => select(e.target.value)}>
            <option value="">全部专题</option>
            {topics.map((x, i) => (
              <option key={x} value={i}>
                {x}
              </option>
            ))}
          </select>
          <select value={hard} onChange={(e) => set(e.target.value)}>
            <option value="">全部难度</option>
            {Object.entries(difficulty).map(([k, x]) => (
              <option key={k} value={k}>
                {x}
              </option>
            ))}
          </select>
          <select value={level} onChange={(e) => status(e.target.value)}>
            <option value="">全部状态</option>
            <option value="star">我的收藏</option>
            <option value="weak">我的薄弱项</option>
            <option value="passed">已通过</option>
            {levels.map((x, i) => (
              <option key={x} value={i}>
                {x}
              </option>
            ))}
          </select>
        </div>
        <div className="problem-row head">
          <span>编号</span>
          <span>题目 ({shown.length})</span>
          <span>难度</span>
          <span className="tag">专题</span>
          <span>掌握程度</span>
        </div>
        {shown.map((p) => (
          <ProblemRow key={p.id} p={p} />
        ))}
        {!shown.length && <Empty>暂无匹配的题目，请调整筛选条件。</Empty>}
      </div>
    </>
  )
}

export function Route() {
  const {
    go,
    refresh,
    data: { progress, lessons, skipped },
  } = useApp()
  const name = useDeckName()
  const deck = useDeck()
  const [opened, open] = useState<number>(topics.findIndex((_, i) => !lessons[i]))
  return (
    <>
      <div className="pagehead">
        <div>
          <h1>学习路线</h1>
          <p aria-live="polite">
            已通过 {deck.filter((p) => progress[p.id]?.solved).length} / {deck.length} 题 · 已学{' '}
            {Object.keys(lessons).length} / {topics.length} 个专题 · 通过专题测试可跳过本课
          </p>
        </div>
        <DeckSelector />
      </div>
      <div className="stack">
        {topics.map((title, i) => {
          const ps = deck
              .filter((p) => p.topic === i)
              .sort((a, b) => times[a.difficulty] - times[b.difficulty]),
            solved = ps.filter((p) => progress[p.id]?.solved).length,
            done = lessons[i] && solved === ps.length
          return (
            <section key={title} className="card route-card">
              <button className="route-row" onClick={() => open(i === opened ? -1 : i)}>
                <i className={'task-icon ' + (done ? 'done' : 'lesson')}>
                  {done ? <Check /> : String(i + 1).padStart(2, '0')}
                </i>
                <strong>{title}</strong>
                {lessons[i] && <span className="good">{skipped[i] ? '已跳过' : '已学'}</span>}
                <div>
                  <Bar value={pct(solved, ps.length)} />
                </div>
                <span>
                  {solved} / {ps.length} 题
                </span>
                <ChevronDown className={i === opened ? 'flip' : ''} />
              </button>
              {i === opened && (
                <>
                  <div className="route-info">
                    <p>{themes[i]}</p>
                    <div className="row wrap">
                      <button className="primary" onClick={() => go('academy/' + i)}>
                        <BookOpen />
                        {lessons[i] ? '回顾课堂' : '学习本课'}
                      </button>
                      <button onClick={() => go('exams/' + i)}>
                        <GraduationCap />
                        专题测试
                      </button>
                      <button onClick={() => go('library/' + i)}>专题全部题目</button>
                      {skipped[i] && (
                        <button
                          onClick={async () => {
                            await api('resume', { topic: i })
                            await refresh()
                          }}
                        >
                          恢复每日训练
                        </button>
                      )}
                    </div>
                  </div>
                  {ps.map((p) => (
                    <ProblemRow key={p.id} p={p} />
                  ))}
                  {!ps.length && <Empty>{name} 未收录本专题，可从专题全部题目练习。</Empty>}
                </>
              )}
            </section>
          )
        })}
      </div>
    </>
  )
}

export function Reviews() {
  const {
    due,
    data: { today, progress, problems, attempts },
    task,
  } = useApp()
  const [tab, select] = useState(0)
  const wrong = new Set(attempts.filter((a) => a.tag).map((a) => a.id))
  const weak = problems.filter((p) => (progress[p.id]?.level || 9) < 4)
  const later = problems
    .filter((p) => (progress[p.id]?.due || '') > today)
    .sort((a, b) => progress[a.id].due!.localeCompare(progress[b.id].due!))
  const lists = [due, later, problems.filter((p) => wrong.has(p.id)), weak]
  return (
    <>
      <div className="pagehead">
        <div>
          <h1>智能复习</h1>
          <p>根据作答、提示和自评自动调整复习间隔。连续多日独立通过才能达到长期掌握。</p>
        </div>
      </div>
      <div className="metrics">
        {[
          ['今日到期', due.length],
          [
            '已复习',
            new Set(
              attempts.filter((a) => a.day === today && progress[a.id]?.first !== today).map((a) => a.id)
            ).size,
          ],
          ['未来 7 天', later.filter((p) => diff(progress[p.id].due!, today) <= 7).length],
          ['长期掌握', problems.filter((p) => progress[p.id]?.level === 5).length],
        ].map(([k, v]) => (
          <div className="card" key={k}>
            {k}
            <b>{v}</b>
          </div>
        ))}
      </div>
      <section className="card">
        <div className="tabs">
          {['今日队列', '即将到期', '错题本', '薄弱项'].map((x, i) => (
            <button key={x} className={tab === i ? 'active' : ''} onClick={() => select(i)}>
              {x} {lists[i].length}
            </button>
          ))}
        </div>
        {lists[tab].map((p) => (
          <div key={p.id} className="review-row">
            <div>
              <b>
                {p.id}. {p.title}
              </b>
              <div className="row small-gap fine muted">
                <Level level={progress[p.id]?.level} />
                {tab === 2 ? progress[p.id]?.mistake : progress[p.id]?.due + ' 到期'}
              </div>
            </div>
            <div className="row wrap">
              {(['recall', 'template', 'review'] as const).map((k) => (
                <button className="small" key={k} onClick={() => task({ kind: k, id: p.id, minutes: 5 })}>
                  {types[k]}
                </button>
              ))}
            </div>
          </div>
        ))}
        {!lists[tab].length && (
          <Empty>
            <BrainCircuit size={36} />
            <h3>{['今天的复习已清空', '暂无排期', '还没有错题', '暂无薄弱项'][tab]}</h3>
            提交练习后，系统会安排下一次复习。
          </Empty>
        )}
      </section>
    </>
  )
}
