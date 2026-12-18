import { lazy, memo, Suspense, useCallback, useEffect, useRef, useState } from 'react'
import { createRoot } from 'react-dom/client'
import {
  Bell,
  BookOpen,
  BrainCircuit,
  ChartNoAxesCombined,
  ChevronDown,
  CheckCircle2,
  Clock3,
  CodeXml,
  House,
  Map,
  Menu,
  Moon,
  PanelLeft,
  Search,
  Settings2,
  Sun,
  Trophy,
  UserRound,
  ArrowRight,
} from 'lucide-react'
import '@fontsource-variable/inter'
import {
  api,
  AppCtx,
  TrainingCtx,
  DeckCtx,
  useDeckName,
  type AppData,
  matches,
  useApp,
  Modal,
  ProblemRow,
  topics,
  ratings,
  Mark,
  Attribution,
  clock,
  type Detail,
  type State,
  type Task,
  type Settings,
} from './shared'
import { Home, Library, Route, Reviews } from './Study'
import { Stats, Exams, Preferences } from './Tools'
import './style.css'
const Academy = lazy(() => import('./academy'))
const Workspace = lazy(() => import('./Workspace'))
const nav = [
  ['home', '今日训练', House],
  ['route', '学习路线', Map],
  ['academy', '算法课堂', BookOpen],
  ['library', '题库', CodeXml],
  ['review', '智能复习', BrainCircuit],
  ['exams', '模拟面试', Trophy],
  ['stats', '学习统计', ChartNoAxesCombined],
  ['settings', '设置', Settings2],
] as const
function go(page: string) {
  location.hash = '/' + page
}
function NotificationSupported() {
  return 'Notification' in window && Notification.permission === 'granted'
}
function path() {
  return location.hash.slice(2) || 'home'
}
type TrainingPlan = { deck: string; tasks: Task[] }

function App() {
  const [data, set] = useState<AppData>()
  const [error, fail] = useState('')
  const [plan, setPlan] = useState<TrainingPlan>()
  const [pending, setPending] = useState('')
  const [saveError, setSaveError] = useState('')
  const writes = useRef(Promise.resolve())
  const revision = useRef(0)

  useEffect(() => {
    if (!saveError) return
    const timer = window.setTimeout(() => setSaveError(''), 4500)
    return () => clearTimeout(timer)
  }, [saveError])

  const refresh = useCallback(async () => {
    const version = revision.current
    try {
      await writes.current
      const next = await api<State>('state')
      // A poll started before a deck switch must not undo the selection.
      if (version !== revision.current) return
      const {
        settings: { deck, ...settings },
        tasks,
        ...rest
      } = next
      set({ ...rest, settings })
      setPlan({ deck, tasks })
      fail('')
    } catch (e) {
      fail(String(e))
    }
  }, [])

  function selectDeck(deck: string) {
    const version = ++revision.current
    setPending(deck)
    setSaveError('')
    // Serialize writes so even rapid changes persist in selection order.
    writes.current = writes.current.then(async () => {
      if (version !== revision.current) return
      try {
        setPlan(await api<TrainingPlan>('deck', { deck }))
      } catch {
        if (version === revision.current) setSaveError('题单保存失败，已恢复上次保存的题单。')
      } finally {
        if (version === revision.current) setPending('')
      }
    })
  }

  const save = useCallback(
    async (prefs: Settings) => {
      const saved = writes.current.then(() => api<void>('settings', prefs))
      writes.current = saved.catch(() => undefined)
      await saved
      await refresh()
    },
    [refresh]
  )

  return (
    <DeckCtx.Provider value={pending || plan?.deck || ''}>
      <TrainingCtx.Provider
        value={{
          tasks: plan?.tasks || [],
          saving: !!pending,
          saveError,
          selectDeck,
        }}
      >
        <Shell data={data} error={error} refresh={refresh} save={save} />
      </TrainingCtx.Provider>
    </DeckCtx.Provider>
  )
}

function ThemeButton() {
  const {
    data: { settings: s },
    save,
  } = useApp()
  const deck = useDeckName()
  return (
    <button
      className="icon"
      title="切换主题"
      onClick={() => save({ ...s, deck, theme: s.theme === 'dark' ? 'light' : 'dark' })}
    >
      {s.theme === 'dark' ? <Sun /> : <Moon />}
    </button>
  )
}

const Shell = memo(function Shell({
  data,
  error,
  refresh,
  save,
}: {
  data?: AppData
  error: string
  refresh: () => Promise<void>
  save: (prefs: Settings) => Promise<void>
}) {
  const [page, url] = useState(path),
    [alert, msg] = useState(''),
    [query, search] = useState(''),
    [modal, open] = useState(''),
    [review, recall] = useState<Task>(),
    [mini, collapse] = useState(false),
    [mobile, drawer] = useState(false)
  const [active, arg, extra] = page.split('/'),
    section = nav.find(([k]) => k === active)
  const toastTimeout = useRef<number>(0)
  const toast = useCallback((m: string) => {
    msg(m)
    clearTimeout(toastTimeout.current)
    toastTimeout.current = window.setTimeout(() => msg(''), 3800)
  }, [])
  useEffect(() => {
    refresh()
    const changed = () => {
      drawer(false)
      open('')
      recall(undefined)
      url(path())
      window.scrollTo(0, 0)
    }
    function keys(e: KeyboardEvent) {
      if ((e.ctrlKey || e.metaKey) && e.key === 'k' && !path().startsWith('solve')) {
        e.preventDefault()
        search('')
        open('search')
      }
    }
    const err = (e: PromiseRejectionEvent) => toast(e.reason?.message || '本地服务未响应')
    window.addEventListener('unhandledrejection', err)
    window.addEventListener('hashchange', changed)
    window.addEventListener('keydown', keys)
    const int = window.setInterval(() => {
      if (!document.hidden || NotificationSupported()) refresh()
    }, 60000)
    return () => {
      window.removeEventListener('hashchange', changed)
      window.removeEventListener('keydown', keys)
      window.removeEventListener('unhandledrejection', err)
      clearInterval(int)
    }
  }, [refresh, toast])
  const started = useRef(Date.now())
  useEffect(() => {
    started.current = Date.now()
  }, [page])
  useEffect(() => {
    if (!data) return
    document.documentElement.dataset.theme = data.settings.theme
    document.title = (section?.[1] || '练习') + ' · LeetCoder'
    if (
      data.settings.notify &&
      'Notification' in window &&
      Notification.permission === 'granted' &&
      localStorage.reminded !== data.today &&
      new Date().toTimeString().slice(0, 5) >= data.settings.reminder
    ) {
      let n = Object.values(data.progress).filter((x) => x.due && x.due <= data.today).length
      if (n) {
        new Notification('LeetCoder · 今日复习', {
          body: `有 ${n} 道题到期，点击回到复习队列。`,
          icon: '/logo.svg',
        }).onclick = () => {
          window.focus()
          go('review')
        }
        localStorage.reminded = data.today
      }
    }
  }, [data, section])
  if (!data)
    return (
      <div className="splash">
        <img src="/logo.svg" />
        {error ? (
          <>
            <span>{error}</span>
            <button onClick={refresh}>重试</button>
          </>
        ) : (
          '载入本地题库…'
        )}
      </div>
    )
  const { problems, progress, settings: s, today, lessons } = data
  const byId = Object.fromEntries(problems.map((p) => [p.id, p]))
  const due = problems
    .filter((p) => (progress[p.id]?.due || '9999') <= today)
    .sort((a, b) => progress[a.id].due!.localeCompare(progress[b.id].due!))
  const task = (t: Task) =>
    t.kind === 'lesson'
      ? go('academy/' + t.id)
      : ['template', 'recall'].includes(t.kind)
        ? recall(t)
        : go('solve/' + t.id + (t.kind === 'review' ? '/retry' : ''))
  const gotoTopic = (i: number) => go('academy/' + i)
  const searchResults = problems.filter((p) => matches(p, query))
  const pageNode = () => {
    switch (active) {
      case 'solve':
        return byId[+arg] ? (
          <Workspace key={page} pid={+arg} examId={Number(extra) || 0} retry={extra === 'retry'} />
        ) : (
          <div className="empty">
            没有找到这道题 <button onClick={() => go('library')}>返回题库</button>
          </div>
        )
      case 'route':
        return <Route />
      case 'academy':
        return (
          <Academy
            topic={topics[+arg] ? +arg : 0}
            onTopic={gotoTopic}
            problems={problems}
            onSolve={(id) => go('solve/' + id)}
            language={s.language}
            completed={Object.keys(lessons).map(Number)}
            onComplete={async (topic) => {
              await api('lesson', {
                topic,
                seconds: Math.min(7200, Math.floor((Date.now() - started.current) / 1000)),
              })
              started.current = Date.now()
              await refresh()
              toast('本课已完成，可以开始练习了')
            }}
          />
        )
      case 'library':
        return <Library key={page} filter={arg} />
      case 'review':
        return <Reviews />
      case 'exams':
        return <Exams topic={arg} />
      case 'stats':
        return <Stats />
      case 'settings':
        return <Preferences />
      default:
        return <Home />
    }
  }
  const content = <Suspense fallback={<div className="splash">正在打开…</div>}>{pageNode()}</Suspense>
  return (
    <AppCtx.Provider value={{ data, byId, due, go, task, toast, refresh, save }}>
      {active === 'solve' ? (
        content
      ) : (
        <div className={'shell ' + (mini ? 'mini ' : '') + (mobile ? 'drawer' : '')}>
          {mobile && <div className="veil" onClick={() => drawer(false)} />}
          <aside className="sidebar">
            <button className="brand" onClick={() => go('home')}>
              <img src="/logo.svg" />
              <strong>
                Leet<span>Coder</span>
              </strong>
            </button>
            <nav>
              {nav.map(([key, text, Icon], i) => (
                <div key={key}>
                  {[0, 4, 7].includes(i) && (
                    <div className="nav-group">{i === 0 ? '学习中心' : i === 4 ? '巩固提升' : '偏好'}</div>
                  )}
                  <button
                    onClick={() => {
                      go(key)
                      drawer(false)
                    }}
                    title={text}
                    className={key === active ? 'selected' : ''}
                  >
                    <Icon size={19} />
                    <span>{text}</span>
                    {key === 'review' && due.length > 0 && <em>{due.length}</em>}
                  </button>
                </div>
              ))}
            </nav>
            <button className="profile" onClick={() => go('settings')} title="本地用户设置">
              <i>
                <UserRound size={19} />
              </i>
              <span>
                <strong>本地用户</strong>
                <small>
                  <i />
                  数据保存在本机
                </small>
              </span>
              <ChevronDown size={15} />
            </button>
          </aside>
          <div className="right">
            <header className="topbar row between">
              <div className="row">
                <button className="icon collapse" onClick={() => collapse(!mini)} title="收起导航">
                  <PanelLeft />
                </button>
                <button className="icon mobile" onClick={() => drawer(true)}>
                  <Menu />
                </button>
                <i className="divider" />
                <span className="bread">{section?.[1]}</span>
              </div>
              <div className="row top-actions">
                <button
                  className="search"
                  onClick={() => {
                    search('')
                    open('search')
                  }}
                >
                  <Search size={16} />
                  <span>搜索题目或知识点</span>
                  <kbd>Ctrl K</kbd>
                </button>
                <ThemeButton />
                <button className="icon" title="消息提醒" onClick={() => open('notices')}>
                  <Bell />
                  {due.length > 0 && <i className="dot" />}
                </button>
              </div>
            </header>
            <main className="page" key={active}>
              {error && <div className="warning">{error}</div>}
              {content}
            </main>
          </div>
        </div>
      )}
      {modal === 'search' && (
        <Modal close={() => open('')} title="搜索题库" wide>
          <input
            className="full"
            placeholder="输入编号、题目名称或知识点"
            value={query}
            autoFocus
            onChange={(e) => search(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && searchResults[0] && go('solve/' + searchResults[0].id)}
          />
          <div className="results">
            {searchResults.slice(0, 30).map((p) => (
              <ProblemRow key={p.id} p={p} />
            ))}
            {!searchResults.length && <div className="empty">没有匹配的题目</div>}
          </div>
        </Modal>
      )}
      {modal === 'notices' && (
        <Modal title="消息提醒" close={() => open('')}>
          <div className="stack">
            {data.exams.find((x) => !x.ended) && (
              <button onClick={() => go('exams')}>
                <Clock3 />
                你有一场考试进行中
                <ArrowRight />
              </button>
            )}
            <div className="note row">
              <CheckCircle2 />
              {due.length ? `今天有 ${due.length} 道题需要复习` : '今天没有到期的复习任务'}
            </div>
            <button onClick={() => go('review')}>
              查看复习队列 <ArrowRight />
            </button>
            <button onClick={() => go('settings')}>管理桌面提醒</button>
          </div>
        </Modal>
      )}
      {review && <Recall task={review} close={() => recall(undefined)} />}
      {alert && (
        <div className="toast" role="status">
          {alert}
        </div>
      )}
    </AppCtx.Provider>
  )
})
function Recall({ task, close }: { task: Task; close: () => void }) {
  const { data, go, refresh, toast } = useApp()
  const [p, set] = useState<Detail>(),
    [show, reveal] = useState(false),
    [text, edit] = useState(''),
    [time, tick] = useState(0)
  useEffect(() => {
    api<Detail>('problem/' + task.id).then(set)
    let t = setInterval(() => {
      if (!document.hidden) tick((x) => x + 1)
    }, 1000)
    return () => clearInterval(t)
  }, [task.id])
  const sol = p?.solutions[0],
    lang = data.settings.language
  return (
    <Modal
      title={(task.kind === 'template' ? '默写核心代码' : '回忆解题思路') + ' · ' + clock(time)}
      close={close}
      wide
    >
      {p && sol && (
        <div className="stack">
          <h3>
            {p.id}. {p.title}
          </h3>
          <Mark text={p.description} />
          <textarea
            rows={6}
            placeholder="先独立写下思路、复杂度或核心代码…"
            value={text}
            onChange={(e) => edit(e.target.value)}
          />
          {show ? (
            <>
              <Mark text={sol.explanation} />
              <pre>{(lang === 'python' ? sol.code : sol[lang]) || sol.code}</pre>
              <Attribution />
              <div className="row wrap">
                {ratings.map((r, i) => (
                  <button
                    key={r}
                    onClick={async () => {
                      let res = await api('recall', { ...task, text, seconds: time, rating: i + 1 })
                      await refresh()
                      close()
                      toast('下次复习 · ' + res.due)
                    }}
                  >
                    {r}
                  </button>
                ))}
              </div>
            </>
          ) : (
            <div className="row">
              <button className="primary" onClick={() => reveal(true)}>
                查看参考解法
              </button>
              <button onClick={() => go('solve/' + task.id + '/retry')}>完整重做</button>
            </div>
          )}
        </div>
      )}
    </Modal>
  )
}
createRoot(document.getElementById('root')!).render(<App />)
