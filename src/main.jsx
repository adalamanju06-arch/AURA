import React, { useEffect, useState, useRef } from 'react'
import { createRoot } from 'react-dom/client'
import Markdown from 'react-markdown'
import {
  LayoutDashboard,
  Bot,
  Layers,
  FlaskConical,
  Database,
  Settings,
  PanelLeft,
  ChevronRight,
  Search,
  Bell,
  Plus,
  CalendarDays,
  ChevronDown,
  CircleCheck,
  Cpu,
  ArrowRight,
  X,
  Upload,
  Activity,
  Download,
  Play,
  Trash2,
  ShieldCheck,
  SlidersHorizontal,
  RefreshCw,
} from 'lucide-react'
import '@fontsource-variable/inter'
import './style.css'
import { AgentIcon, Network } from './Network'
import { samples } from './demo'
import { Connection, SignOut, disconnect, hybrid, request } from './connection'

const pages = {
  Dashboard: LayoutDashboard,
  Workforce: Bot,
  'Task Center': Layers,
  'Model Lab': FlaskConical,
  'Memory Center': Database,
  Approvals: ShieldCheck,
  Settings,
}
const statusNames = {
  Running: 'In progress',
  Approval: 'Needs approval',
  Completed: 'Completed',
  Queued: 'Queued',
  Failed: 'Failed',
}
const format = (n) => (n >= 1000 ? (n / 1000).toFixed(1) + 'K' : n)
const ago = (t) => {
  let minutes = Math.max(0, Math.floor((Date.now() / 1000 - t) / 60))
  return minutes < 1
    ? 'Just now'
    : minutes < 60
      ? minutes + 'm ago'
      : minutes < 1440
        ? Math.floor(minutes / 60) + 'h ago'
        : Math.floor(minutes / 1440) + 'd ago'
}
async function api(path, body, method) {
  const r = await request(path, {
    method: method || (body ? 'POST' : 'GET'),
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  })
  if (!r.ok) {
    const data = await r.json().catch(() => ({}))
    throw Error(
      typeof data.detail === 'string' ? data.detail : data.detail?.[0]?.msg || 'Request failed',
    )
  }
  return r.json()
}
function Status({ s }) {
  return (
    <span className={'status ' + s}>
      <i />
      {statusNames[s]}
    </span>
  )
}
function Modal({ title, close, children, wide = false }) {
  const ref = useRef()
  useEffect(() => {
    const el = ref.current
    el.showModal()
    return () => el.close()
  }, [])
  return (
    <dialog
      className={wide ? 'wide' : ''}
      ref={ref}
      onCancel={close}
      onClick={(e) => {
        if (e.target === ref.current) close()
      }}
    >
      <div className="dialogbody">
        <div className="row">
          <h2>{title}</h2>
          <button className="bare push" aria-label="Close" onClick={close}>
            <X />
          </button>
        </div>
        {children}
      </div>
    </dialog>
  )
}
function Trend({ values, index }) {
  const top = Math.max(1, ...values),
    low = Math.min(...values)
  const path = values
    .map((n, i) => [(i * 106) / (values.length - 1), 34 - ((n - low) * 28) / Math.max(1, top - low)])
    .reduce((p, [x, y], i, arr) => {
      if (!i) return 'M0 ' + y
      const [px, py] = arr[i - 1],
        m = (px + x) / 2
      return p + ' C' + m + ' ' + py + ' ' + m + ' ' + y + ' ' + x + ' ' + y
    }, '')
  return (
    <svg viewBox="-2 0 110 48" className="trend" aria-hidden="true">
      <defs>
        <linearGradient id={'g' + index} x1="0" x2="0" y1="0" y2="1">
          <stop stopColor="currentColor" stopOpacity=".29" />
          <stop offset="1" stopColor="currentColor" stopOpacity="0" />
        </linearGradient>
      </defs>
      <path d={path + ' L106 48 H0 Z'} fill={'url(#g' + index + ')'} />
      <path d={path} stroke="currentColor" strokeWidth="2" fill="none" strokeLinecap="round" />
    </svg>
  )
}
function Metrics({ tasks, agents, days, go, examples }) {
  const buckets = Array.from({ length: 14 }, () => [])
  tasks.forEach((t) =>
    buckets[
      Math.min(13, Math.max(0, 13 - Math.floor(((Date.now() / 1000 - t.created) * 14) / (86400 * days))))
    ].push(t),
  )
  const active = (t) => ['Running', 'Queued'].includes(t.status)
  const done = (t) => t.status === 'Completed'
  const total = (ts) => ts.reduce((n, t) => n + t.tokens, 0)
  const demoTrends = [
    [2, 3, 3, 5, 4, 4, 6, 5, 7, 7, 6, 8, 8, 10],
    [1, 4, 3, 6, 4, 7, 5, 6, 8, 5, 6, 8, 7, 10],
    [1, 2, 4, 2, 5, 5, 4, 7, 5, 7, 8, 7, 9, 11],
    [2, 4, 3, 6, 4, 3, 5, 7, 4, 6, 8, 6, 7, 10],
  ]
  const cards = [
    [
      Bot,
      'Total agents',
      agents.length,
      'purple',
      'Workforce',
      (b) => new Set(b.flatMap((t) => t.team)).size,
    ],
    [
      Layers,
      'Active tasks',
      tasks.filter(active).length,
      'blue',
      'Running',
      (b) => b.filter(active).length,
    ],
    [
      CircleCheck,
      'Completed',
      tasks.filter(done).length,
      'mint',
      'Completed',
      (b) => b.filter(done).length,
    ],
    [Cpu, 'Tokens used', total(tasks), 'orange', 'Model Lab', total],
  ]
  return (
    <div className="metrics">
      {cards.map(([Icon, label, value, tone, page, count], i) => (
        <button className={'panel metric ' + tone} key={label} onClick={() => go(page)}>
          <div className="row">
            <span className="glyph">
              <Icon />
            </span>
            {label}
          </div>
          <div className="row">
            <strong title={value.toLocaleString()}>{format(value)}</strong>
            <Trend index={i} values={examples ? demoTrends[i] : buckets.map(count)} />
          </div>
        </button>
      ))}
    </div>
  )
}
function Feed({ tasks, open, more, all = false }) {
  const logs = tasks.flatMap((t) => t.logs.map((l) => ({ ...l, task: t }))).sort((a, b) => b.at - a.at)
  return (
    <section className="panel feed">
      <div className="panelhead">
        <h2>Recent activity</h2>
        {!all && (
          <button className="link push" onClick={more}>
            View all <ArrowRight />
          </button>
        )}
      </div>
      <div className="timeline">
        {logs.slice(0, all ? 100 : 5).map(({ task, agent, detail, at }, i) => (
          <button key={i} onClick={() => open(task.id)}>
            <AgentIcon name={agent} />
            <span className="feedtext">
              <b>{agent} Agent</b>
              <small>{detail}</small>
            </span>
            <time>{ago(at)}</time>
          </button>
        ))}
        {!logs.length && <div className="empty">Agent updates will appear here as tasks run.</div>}
      </div>
    </section>
  )
}
function TaskList({ tasks, open, more }) {
  const [limit, setLimit] = useState(20)
  return (
    <section className="panel tasks">
      {more && (
        <div className="panelhead">
          <h2>Recent tasks</h2>
          <button className="link push" onClick={more}>
            View all <ArrowRight />
          </button>
        </div>
      )}
      <div className="taskrow headings">
        <span>Task name</span>
        <span>Status</span>
        <span>Agents</span>
        <span>Tokens</span>
        <span>Created</span>
      </div>
      {tasks.slice(0, more ? 5 : limit).map((t) => (
        <button className="taskrow" key={t.id} onClick={() => open(t.id)}>
          <span className="taskname">
            <AgentIcon name={t.current || t.team.at(-1) || 'Manager'} />
            <b>{t.title}</b>
          </span>
          <span>
            <Status s={t.status} />
          </span>
          <span className="team">
            {t.team.slice(0, 3).map((n) => (
              <AgentIcon key={n} name={n} size={14} />
            ))}
            {t.team.length > 3 && ' +' + (t.team.length - 3)}
          </span>
          <span>{format(t.tokens)}</span>
          <span>
            {ago(t.created)}
            <ChevronRight size={15} />
          </span>
        </button>
      ))}
      {!tasks.length && <div className="empty">No tasks to show.</div>}
      {!more && limit < tasks.length && (
        <button className="link more" onClick={() => setLimit(limit + 20)}>
          Show more
        </button>
      )}
    </section>
  )
}

function rankModels(models, benchmarks) {
  const score = (name) => {
    const runs = benchmarks.filter((b) => b.model === name)
    const rate = runs.filter((b) => b.correct).length / runs.length
    return {
      rate: runs.length ? rate : -1,
      seconds: runs.reduce((sum, b) => sum + b.seconds, 0) / (runs.length || 1),
    }
  }
  return [...models].sort((a, b) => score(b).rate - score(a).rate || score(a).seconds - score(b).seconds)
}

function NewTask({ data, models, submit, initial, defaultModel }) {
  const [file, setFile] = useState(null),
    [busy, setBusy] = useState(false),
    [err, setErr] = useState('')
  const [model, setModel] = useState(
    models.includes(defaultModel) ? defaultModel : rankModels(models, data.benchmarks)[0] || 'Demo',
  )
  const [web, allowWeb] = useState(false)
  async function send(e) {
    e.preventDefault()
    const form = new FormData(e.currentTarget)
    if (!form.get('prompt').trim()) return setErr('Enter a task description.')
    if (file?.size > 5242880) return setErr('Choose a file up to 5 MB.')
    setBusy(true)
    try {
      const content = file
        ? await new Promise((resolve, reject) => {
            const r = new FileReader()
            r.onload = () => resolve(r.result.split(',')[1])
            r.onerror = () => reject(Error('Cannot read file.'))
            r.readAsDataURL(file)
          })
        : ''
      await submit({
        prompt: form.get('prompt'),
        assigned: form.getAll('assigned'),
        model,
        query: form.get('query') || '',
        allow_search: form.has('allow_search'),
        memory: form.get('memory') || '',
        export: form.has('export'),
        filename: file?.name || '',
        content,
      })
    } catch (error) {
      setErr(error.message)
      setBusy(false)
    }
  }
  return (
    <form onSubmit={send}>
      <label>
        Task description
        <textarea
          name="prompt"
          autoFocus
          required
          maxLength="4000"
          placeholder="What would you like your agents to do?"
          defaultValue={initial?.prompt}
        />
      </label>
      <label className="upload">
        <Upload size={17} />
        {file?.name || 'Attach a file · up to 5 MB'}
        <input type="file" hidden onChange={(e) => setFile(e.target.files[0])} />
      </label>
      <small>Text, code, CSV, PDF, DOCX, PPTX or an image with a vision model</small>
      <label>
        Task model
        <select value={model} onChange={(e) => setModel(e.target.value)}>
          {[...models, 'Demo'].map((m) => (
            <option key={m}>{m}</option>
          ))}
        </select>
      </label>
      {model === 'Demo' && (
        <p className="notice">Demo simulates agent handoffs without generating an AI response.</p>
      )}
      {model !== 'Demo' && (
        <>
          <label className="check">
            <input type="checkbox" checked={web} onChange={(e) => allowWeb(e.target.checked)} />
            Include web research
          </label>
          {web && (
            <>
              <label>
                Search query
                <input
                  name="query"
                  required
                  maxLength={300}
                  placeholder="Only this query goes to search providers"
                />
              </label>
              <label className="check">
                <input type="checkbox" name="allow_search" required />
                Allow sending this query to external search providers
              </label>
            </>
          )}
        </>
      )}
      <details>
        <summary>Assign additional specialists</summary>
        <div className="checks">
          {data.agents
            .filter(
              (a) =>
                !['Planning', 'Manager', 'Reporting', 'Verification', 'Execution', 'Vision'].includes(
                  a.name,
                ),
            )
            .map((a) => (
              <label className="check" key={a.name}>
                <input type="checkbox" name="assigned" value={a.name} />
                {a.name}
              </label>
            ))}
        </div>
      </details>
      {data.memory.length > 0 && (
        <label>
          Reference saved memory
          <select name="memory" defaultValue={initial?.memory}>
            <option value="">None</option>
            {data.memory.map((m) => (
              <option key={m.id} value={m.id}>
                {m.title}
              </option>
            ))}
          </select>
        </label>
      )}
      <label className="check">
        <input type="checkbox" name="export" defaultChecked={initial?.export} />
        Request approval to save a local Markdown export
      </label>
      <small>
        Agents can draft content and code. They cannot execute code, publish or send messages.
      </small>
      {err && <p className="error">{err}</p>}
      <button className="primary" disabled={busy}>
        <Play size={15} />
        {busy ? 'Starting…' : 'Run task'}
      </button>
    </form>
  )
}

function Verification({ review }) {
  const titles = {
    verified: 'Checked with exact arithmetic',
    undefined: 'Calculation is undefined',
    passed: 'Model review passed',
    flagged: 'Model review flagged an issue',
    unverified: 'Review incomplete',
  }
  const warning = !['verified', 'passed'].includes(review.status)
  return (
    <details className={warning ? 'notice' : 'verification'} open={warning}>
      <summary>{titles[review.status]}</summary>
      {review.requirement && <p>Requested “{review.requirement}”</p>}
      {review.evidence && <p>Draft excerpt “{review.evidence}”</p>}
      <p>{review.detail}</p>
    </details>
  )
}

function TaskDetail({ task: t, mutate, rerun, saved }) {
  async function downloadSlides() {
    try {
      const r = await request('tasks/' + t.id + '/slides')
      if (!r.ok) throw Error('Could not download this presentation.')
      const link = document.createElement('a')
      link.href = URL.createObjectURL(await r.blob())
      link.download = 'aura-' + t.id.slice(0, 8) + '.pptx'
      link.click()
      setTimeout(() => URL.revokeObjectURL(link.href), 30000)
    } catch (err) {
      setError(err.message)
    }
  }
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  async function action(path, body) {
    setBusy(true)
    try {
      await mutate(path, body)
    } catch (err) {
      setError(err.message)
    } finally {
      setBusy(false)
    }
  }
  return (
    <div className="detail">
      <div className="row">
        <Status s={t.status} />
        <small>
          {t.model} · {t.tokens.toLocaleString()} tokens
        </small>
      </div>
      <h3>{t.prompt}</h3>
      {t.filename && <small>Attachment · {t.filename}</small>}
      {t.sample && <p className="notice">Sample task. Create a new run to work with this objective.</p>}
      {t.current && (
        <p className="row">
          <Activity size={15} />
          {t.current} Agent is working
        </p>
      )}
      {t.error && <p className="error">{t.error}</p>}
      {t.verification && t.result && <Verification review={t.verification} />}
      {!t.verification && t.warning && (
        <p className="notice">
          The verifier still flagged issues after revision. Review its feedback below.
        </p>
      )}
      {t.result && (
        <article>
          <Markdown components={{ img: ({ alt }) => <span>{alt}</span> }}>{t.result}</Markdown>
        </article>
      )}
      {t.status === 'Approval' && !t.sample && (
        <div className="notice">
          <p>Save this result to data/exports/{t.id}.md on the server?</p>
          <div className="row">
            {[true, false].map((v) => (
              <button
                key={String(v)}
                className={v ? 'primary' : 'secondary'}
                disabled={busy}
                onClick={() => action('tasks/' + t.id + '/decision', { approve: v })}
              >
                {v ? 'Approve export' : 'Decline'}
              </button>
            ))}
          </div>
        </div>
      )}
      {t.exported && <p>Saved to data/exports/{t.id}.md</p>}
      <div className="row wrap">
        {t.status === 'Completed' && !t.sample && (
          <>
            <button
              className="secondary"
              disabled={saved || busy}
              onClick={() => action('memory/' + t.id, {})}
            >
              <Database />
              {saved ? 'Saved in memory' : 'Save to memory'}
            </button>
            <a
              className="secondary"
              download={'aura-' + t.id.slice(0, 8) + '.md'}
              href={'data:text/markdown;charset=utf-8,' + encodeURIComponent(t.result)}
            >
              <Download />
              Markdown
            </a>
            <button className="secondary" onClick={downloadSlides}>
              <Download />
              PowerPoint
            </button>
          </>
        )}
        {(!['Running', 'Queued', 'Approval'].includes(t.status) || t.sample) && (
          <button className="secondary" onClick={rerun}>
            <RefreshCw />
            New run
          </button>
        )}
      </div>
      {error && <p className="error">{error}</p>}
      <h3>Agent handoffs</h3>
      {t.logs.map((log, i) => (
        <details key={i}>
          <summary>
            {log.agent} · {log.detail}
          </summary>
          <small>
            {new Date(log.at * 1000).toLocaleTimeString()} {log.model}{' '}
            {log.tokens ? log.tokens + ' tokens' : ''}
          </small>
          {log.body && <pre>{log.body}</pre>}
        </details>
      ))}
    </div>
  )
}

function AgentForm({ agent, models, save, data }) {
  const [err, setErr] = useState('')
  return (
    <form
      onSubmit={async (e) => {
        e.preventDefault()
        const body = Object.fromEntries(new FormData(e.currentTarget))
        if (!agent && data.agents.some((a) => a.name === body.name.trim()))
          return setErr('Choose a unique agent name.')
        try {
          await save(body)
        } catch (error) {
          setErr(error.message)
        }
      }}
    >
      <label>
        Name
        <input
          required
          name="name"
          readOnly={!!agent}
          defaultValue={agent?.name}
          minLength={2}
          maxLength={31}
        />
      </label>
      <label>
        Responsibilities
        <textarea required name="role" minLength={3} maxLength={600} defaultValue={agent?.role} />
      </label>
      {agent?.name === 'Execution' ? (
        <small>Only local exports with your approval are supported.</small>
      ) : (
        <label>
          Preferred model
          <select name="model" defaultValue={agent?.model}>
            <option value="">Use task model</option>
            {models.map((m) => (
              <option key={m}>{m}</option>
            ))}
          </select>
        </label>
      )}
      {err && <p className="error">{err}</p>}
      <button className="primary">Save agent</button>
    </form>
  )
}

function Lab({ models, data, mutate }) {
  const [running, setRunning] = useState(''),
    [err, setErr] = useState('')
  return (
    <div className="columns lab">
      <form
        className="panel padded"
        onSubmit={async (e) => {
          e.preventDefault()
          setErr('')
          const form = new FormData(e.currentTarget)
          try {
            for (const model of models) {
              setRunning(model)
              await mutate('benchmarks', {
                model,
                prompt: form.get('prompt'),
                expected: form.get('expected'),
              })
            }
          } catch (error) {
            setErr(error.message)
          } finally {
            setRunning('')
          }
        }}
      >
        <h2>Compare installed models</h2>
        <small>
          {models.join(' · ') || 'No local models found. Start Ollama and refresh in Settings.'}
        </small>
        <label>
          Benchmark prompt
          <input name="prompt" required defaultValue="How many minutes are in four hours?" />
        </label>
        <label>
          Expected answer
          <input name="expected" required defaultValue="240" />
        </label>
        <small>Compares exact answers ignoring case. Local inference has no API fee.</small>
        <button className="primary" disabled={!!running || !models.length}>
          {running ? 'Testing ' + running + '…' : 'Run benchmark'}
        </button>
        {err && <p className="error">{err}</p>}
      </form>
      <section className="panel padded">
        <h2>Benchmark results</h2>
        {!data.benchmarks.length && <p>Run a benchmark to see responses, timing and token usage.</p>}
        {data.benchmarks.map((b) => (
          <details key={b.id}>
            <summary>
              {b.model} · {b.correct ? 'Match' : 'Mismatch'} · {b.seconds}s · {b.tokens} tokens
            </summary>
            <p>{b.prompt}</p>
            <small>Expected {b.expected}</small>
            <pre>{b.answer}</pre>
          </details>
        ))}
      </section>
    </div>
  )
}

function App() {
  const [page, setPage] = useState('Dashboard'),
    [modal, setModal] = useState(null),
    [collapsed, collapse] = useState(false)
  const [data, setData] = useState({ agents: [], tasks: [], memory: [], benchmarks: [] }),
    [models, setModels] = useState([])
  const [online, setOnline] = useState(false),
    [query, setQuery] = useState(''),
    [filter, setFilter] = useState('All')
  const [days, setDays] = useState(7),
    [examples, setExamples] = useState(hybrid ? localStorage.samples === 'true' : localStorage.samples !== 'false')
  const [defaultModel, chooseModel] = useState(localStorage.preferred || '')
  const [error, setError] = useState('')
  const version = useRef(0)
  async function refresh() {
    const request = ++version.current
    try {
      const snapshot = await api('state')
      if (request === version.current) {
        setData(snapshot)
        setOnline(true)
      }
    } catch {
      setOnline(false)
    }
  }
  async function refreshModels() {
    try {
      setModels(await api('models'))
    } catch {
      setModels([])
    }
  }
  useEffect(() => {
    refresh()
    refreshModels()
    const timer = setInterval(refresh, 3500)
    const shortcut = (e) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault()
        setQuery('')
        setModal({ kind: 'search' })
      }
      if (e.key === 'Escape' && window.innerWidth <= 850) collapse(false)
    }
    window.addEventListener('keydown', shortcut)
    return () => {
      clearInterval(timer)
      window.removeEventListener('keydown', shortcut)
    }
  }, [])
  async function mutate(path, body, method) {
    const result = await api(path, body, method)
    await refresh()
    return result
  }
  function showExamples(v) {
    localStorage.samples = String(v)
    setExamples(v)
  }
  function go(p) {
    if (['Workforce', 'Model Lab', 'Settings'].includes(p)) refreshModels()
    setPage(statusNames[p] ? 'Task Center' : p)
    setQuery('')
    setFilter(statusNames[p] ? p : 'All')
    setModal(null)
    if (window.innerWidth <= 850) collapse(false)
    window.scrollTo(0, 0)
  }
  const tasks = examples ? [...data.tasks, ...samples] : data.tasks
  const recent = tasks.filter((t) => t.created > Date.now() / 1000 - days * 86400)
  const active = new Set(
    tasks.filter((t) => t.status === 'Running').flatMap((t) => [t.current, 'Manager']),
  )
  const waiting = tasks.filter((t) => t.status === 'Approval')
  const failed = tasks.filter((t) => t.status === 'Failed')
  const open = (id) => setModal({ kind: 'detail', id })
  const edit = (name) => setModal({ kind: 'agent', name })
  const create = async (initial) => {
    await refreshModels()
    setModal({ kind: 'new', initial })
  }
  const close = () => setModal(null)
  const matching = tasks.filter((t) => t.prompt.toLowerCase().includes(query.toLowerCase()))
  const selected = tasks.find((t) => t.id === modal?.id)
  const nav = (p) => {
    const Icon = pages[p]
    return (
      <button className={page === p ? 'selected' : ''} key={p} onClick={() => go(p)} title={p}>
        <Icon />
        <span>{p}</span>
        {p === 'Approvals' && !!waiting.length && <em>{waiting.length}</em>}
      </button>
    )
  }
  const dash = page === 'Dashboard'
  const search = (
    <div className="field">
      <Search />
      <input
        placeholder="Search tasks…"
        autoFocus={modal?.kind === 'search'}
        value={query}
        onChange={(e) => setQuery(e.target.value)}
      />
    </div>
  )
  return (
    <div className={'shell ' + (collapsed ? 'collapsed' : '')}>
      <aside>
        <div className="brand">
          <img src="/aura.svg" /> <span>AURA</span>
          <button className="bare mobile push" onClick={() => collapse(false)}>
            <X />
          </button>
        </div>
        <nav>
          <small>Workspace</small>
          {['Dashboard', 'Task Center', 'Workforce', 'Approvals'].map(nav)}
          <small>Intelligence</small>
          {['Model Lab', 'Memory Center'].map(nav)}
        </nav>
        <nav className="bottom">{nav('Settings')}</nav>
        <button className="system" onClick={() => go('Settings')}>
          <i className={online ? '' : 'off'} />
          <span>
            {online ? 'System online' : 'Connecting…'}
            <small>
              {models.length
                ? models.length + ' local model' + (models.length > 1 ? 's' : '')
                : 'Demo available'}
            </small>
          </span>
          <Activity />
        </button>
      </aside>
      {collapsed && <button className="shade" aria-label="Close menu" onClick={() => collapse(false)} />}
      <div className="workspace">
        <header>
          <button className="bare" aria-label="Toggle navigation" onClick={() => collapse(!collapsed)}>
            <PanelLeft />
          </button>
          <span className="sep" />
          <span className="crumb">Workspace</span>
          <ChevronRight className="crumb" size={15} />
          <b>{page}</b>
          {examples && (
            <button className="sample push" title="Hide sample data" onClick={() => showExamples(false)}>
              Sample data <X size={13} />
            </button>
          )}
          <button
            aria-label="Search tasks"
            className={'quick ' + (!examples ? 'push' : '')}
            onClick={() => {
              setQuery('')
              setModal({ kind: 'search' })
            }}
          >
            <Search /> <span>Search tasks...</span>
            <kbd>Ctrl K</kbd>
          </button>
          <button
            aria-label="Notifications"
            className={'bare bell ' + (waiting.length || failed.length ? 'dot' : '')}
            onClick={() => setModal({ kind: 'notifications' })}
          >
            <Bell />
          </button>
          <span className="sep" />
          <button className="avatar" aria-label="Workspace settings" onClick={() => go('Settings')}>
            AD
          </button>
          {hybrid && <SignOut />}
        </header>
        <main>
          {!online && <div className="notice row">Connecting to the AURA server…
            {hybrid && <button className="link push" onClick={disconnect}>Change key</button>}
          </div>}
          {error && (
            <button className="error" onClick={() => setError('')}>
              {error} ×
            </button>
          )}
          <div className="titlebar row">
            <h1>{dash ? 'Workforce overview' : page}</h1>
            {dash && (
              <div className="range push">
                <CalendarDays />
                <select aria-label="Date range" value={days} onChange={(e) => setDays(+e.target.value)}>
                  {[1, 7, 30, 90].map((d) => (
                    <option key={d} value={d}>
                      {d === 1 ? 'Last 24 hours' : 'Last ' + d + ' days'}
                    </option>
                  ))}
                </select>
                <ChevronDown />
              </div>
            )}
            {page === 'Workforce' ? (
              <button className="primary push" onClick={() => edit()}>
                <Plus />
                New agent
              </button>
            ) : (
              page !== 'Settings' &&
              page !== 'Model Lab' && (
                <button className={'primary ' + (!dash ? 'push' : '')} onClick={() => create()}>
                  <Plus />
                  New task
                </button>
              )
            )}
          </div>
          {dash && (
            <>
              <Metrics tasks={recent} days={days} agents={data.agents} go={go} examples={examples} />
              <div className="columns">
                <Network open={edit} active={active} expand={() => setModal({ kind: 'network' })} />
                <Feed tasks={recent} open={open} more={() => setModal({ kind: 'activity' })} />
              </div>
              <TaskList tasks={recent} open={open} more={() => go('Task Center')} />
            </>
          )}
          {page === 'Task Center' && (
            <>
              <div className="row filters">
                {search}
                <select
                  aria-label="Filter status"
                  value={filter}
                  onChange={(e) => setFilter(e.target.value)}
                >
                  <option value="All">All statuses</option>
                  {Object.entries(statusNames).map(([value, name]) => (
                    <option key={value} value={value}>
                      {name} ({tasks.filter((t) => t.status === value).length})
                    </option>
                  ))}
                </select>
              </div>
              <TaskList
                tasks={matching.filter(
                  (t) =>
                    filter === 'All' ||
                    (filter === 'Running'
                      ? ['Running', 'Queued'].includes(t.status)
                      : t.status === filter),
                )}
                open={open}
              />
            </>
          )}
          {page === 'Approvals' && <TaskList tasks={waiting} open={open} />}
          {page === 'Workforce' && (
            <div className="cards">
              {data.agents.map((a) => (
                <button key={a.name} className="panel padded agent" onClick={() => edit(a.name)}>
                  <div className="row">
                    <AgentIcon name={a.name} />
                    <h2>{a.name}</h2>
                    <SlidersHorizontal className="push" size={16} />
                  </div>
                  <p>{a.role}</p>
                  <small>{a.name === 'Execution' ? 'Approval required' : a.model || 'Task model'}</small>
                </button>
              ))}
            </div>
          )}
          {page === 'Model Lab' && <Lab {...{ models, mutate, data }} />}
          {page === 'Memory Center' && (
            <section className="panel padded">
              <p>Save completed results from Task Center to use as context for future tasks.</p>
              {data.memory.map((m) => (
                <details key={m.id}>
                  <summary>{m.title}</summary>
                  <pre>{m.result}</pre>
                  <div className="row">
                    <button className="secondary" onClick={() => create({ memory: m.id })}>
                      Use in new task
                    </button>
                    <button
                      className="secondary"
                      onClick={() =>
                        mutate('memory/' + m.id, null, 'DELETE').catch((e) => setError(e.message))
                      }
                    >
                      <Trash2 />
                      Remove from memory
                    </button>
                  </div>
                </details>
              ))}
            </section>
          )}
          {page === 'Settings' && (
            <section className="panel padded settings">
              <h2>Local workspace</h2>
              <p>Level 2 · Approval required for saving generated files to the exports folder.</p>
              <label className="check">
                <input
                  type="checkbox"
                  checked={examples}
                  onChange={(e) => showExamples(e.target.checked)}
                />
                Show sample tasks and activity
              </label>
              <label>
                Default model
                <select
                  value={defaultModel}
                  onChange={(e) => {
                    localStorage.preferred = e.target.value
                    chooseModel(e.target.value)
                  }}
                >
                  <option value="">Automatic · benchmark ranking</option>
                  {models.map((m) => (
                    <option key={m}>{m}</option>
                  ))}
                </select>
              </label>
              <small>
                Automatic uses the highest exact match rate, then the fastest average response. Without
                benchmarks it uses the first installed model.
              </small>
              <p>
                {models.length
                  ? 'Ollama · ' + models.join(', ')
                  : 'Start Ollama with an installed model for AI responses. Demo is available offline.'}
              </p>
              <button className="secondary" onClick={refreshModels}>
                <RefreshCw />
                Refresh models
              </button>
            </section>
          )}
        </main>
      </div>

      {modal?.kind === 'new' && (
        <Modal title="New task" close={close}>
          <NewTask
            {...{ data, models, defaultModel }}
            initial={modal.initial}
            submit={async (value) => {
              const res = await mutate('tasks', value)
              showExamples(false)
              open(res.id)
            }}
          />
        </Modal>
      )}
      {modal?.kind === 'agent' && (
        <Modal title={modal.name ? modal.name + ' Agent' : 'New agent'} close={close}>
          <AgentForm
            agent={data.agents.find((a) => a.name === modal.name)}
            {...{ data, models }}
            save={async (a) => {
              await mutate('agents', a)
              close()
            }}
          />
        </Modal>
      )}
      {selected && (
        <Modal wide title="Task details" close={close}>
          <TaskDetail
            task={selected}
            mutate={mutate}
            rerun={() => create(selected)}
            saved={data.memory.some((m) => m.id === selected.id)}
          />
        </Modal>
      )}
      {modal?.kind === 'activity' && (
        <Modal title="Activity history" close={close}>
          <Feed all tasks={recent} open={open} />
        </Modal>
      )}
      {modal?.kind === 'notifications' && (
        <Modal title="Notifications" close={close}>
          {![...waiting, ...failed].length && <p>You’re all caught up.</p>}
          {[...waiting, ...failed].map((t) => (
            <button className="result" key={t.id} onClick={() => open(t.id)}>
              <b>{t.title}</b>
              <Status s={t.status} />
            </button>
          ))}
        </Modal>
      )}
      {modal?.kind === 'search' && (
        <Modal title="Search tasks" close={close}>
          {search}
          {!matching.length && <p>No matching tasks.</p>}
          {matching.slice(0, 12).map((t) => (
            <button className="result" key={t.id} onClick={() => open(t.id)}>
              <b>{t.title}</b>
              <Status s={t.status} />
            </button>
          ))}
        </Modal>
      )}
      {modal?.kind === 'network' && (
        <Modal title="Workforce" wide close={close}>
          <Network full active={active} open={edit} expand={close} />
        </Modal>
      )}
    </div>
  )
}
createRoot(document.getElementById('root')).render(<Connection><App /></Connection>)
