import { useEffect, useMemo, useRef, useState } from 'react'
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom'
import { ArrowLeft, Bookmark, Bot, CheckCircle2, Circle, Clock, GitCompare, Lightbulb, RotateCcw, Send, Timer, Wrench, XCircle } from 'lucide-react'
import { diffDesignDetails, diffDesigns } from '../sim/diff'
import DesignCanvas from '../components/DesignCanvas'
import Calculator from '../components/Calculator'
import Markdownish from '../components/Markdownish'
import ModelPicker from '../components/ModelPicker'
import { ProblemFooterSlot, ProblemResultsSlot, ProblemToolbarSlot } from '../components/ProblemExtensions'
import { guideForProblem, hasReviewableFix, problemById, resolveProblemMode } from '../content'
import { COMPONENT_MAP } from '../content/components'
import { chapterPractice } from '../content/coverage/chapter-practice'
import { useApp, grantBadge, type SavedDesign } from '../store'
import { simulate, type SimResult } from '../sim/engine'
import { chat } from '../ai/providers'
import { formatAriaLiveScore } from '../components/a11y'
import ChaosPanel from '../features/proof-platform/ChaosPanel'
import AdversarialRubricPanel from '../features/proof-platform/AdversarialRubricPanel'
import { PROOF_PLATFORM_FLAGS } from '../features/proof-platform/config'

type LeftTab = 'problem' | 'requirements' | 'hint' | 'reference' | 'calc' | 'notes'
type MainTab = 'canvas' | 'results' | 'solution' | 'coach' | 'war-room'

export default function ProblemPage() {
  const { id = '' } = useParams()
  const [sp, setSp] = useSearchParams()
  const nav = useNavigate()
  const resolved = resolveProblemMode(id)
  const p = resolved?.problem
  const mode: 'build' | 'fix' = sp.get('mode') === 'fix' ? 'fix' : sp.get('mode') === 'build' ? 'build' : (resolved?.mode ?? 'build')
  const interview = sp.get('interview') === '1'
  const cachingPilot = p?.id === 'SSA0021'
  const practice = chapterPractice(sp.get('chapter'))
  const checkpoint = mode === 'fix' && !interview && practice?.kind === 'reuse' && practice.problem.id === p?.id ? practice : undefined
  const { best, designs, saveDesign, submit, lists, toggleList, notes, setNote, award } = useApp()
  const [left, setLeft] = useState<LeftTab>('problem')
  const [selectedTab, setMain] = useState<MainTab>('canvas')
  const [submission, setSubmission] = useState<{ key: string; design: SavedDesign; result: SimResult } | null>(null)
  const [resetKey, setResetKey] = useState(0)
  const [customLoad, setCustomLoad] = useState<SavedDesign | undefined>()
  const live = useRef<{ d: SavedDesign; r: SimResult } | null>(null)
  const storeKey = `${p?.id ?? id}:${mode}`
  const submitted = submission?.key === storeKey ? submission.result : null
  const main = selectedTab === 'results' && !submitted ? 'canvas' : selectedTab
  const initial = useMemo(() => designs[storeKey] ?? (mode === 'fix' && p?.broken ? { nodes: p.broken.nodes.map(n => ({ ...n, replicas: n.replicas ?? 1 })), edges: p.broken.edges } : undefined), [storeKey, mode]) // eslint-disable-line react-hooks/exhaustive-deps
  const [secs, setSecs] = useState(45 * 60)
  useEffect(() => { if (!interview) return; const t = setInterval(() => setSecs(s => Math.max(0, s - 1)), 1000); return () => clearInterval(t) }, [interview])

  if (!p) return <div className="p-16 text-center">Problem not found. <Link to="/problems" className="text-accent">Back</Link></div>
  const guide = guideForProblem(p)
  const fav = (lists.Favorites ?? []).includes(p.id)

  const doSubmit = () => {
    if (!live.current) return
    const { d, r } = live.current
    const result = cachingPilot || checkpoint
      ? simulate(d.nodes, d.edges.map(([source, target]) => ({ source, target })), p)
      : r
    setSubmission({ key: storeKey, design: d, result })
    submit(p.id, result.score, result.checks)
    setMain('results')
    if (interview) grantBadge('interview')
  }

  const handleLoadDesign = (d: SavedDesign) => {
    saveDesign(storeKey, d)
    setCustomLoad(d)
    setResetKey(k => k + 1)
  }

  const leftTabs: [LeftTab, string][] = [['problem', 'Problem'], ['requirements', 'Requirements'], ...(interview ? [] : [['hint', 'Hint'] as [LeftTab, string]]), ['reference', 'Reference'], ['calc', 'Estimate'], ['notes', 'Notes']]
  const leftBody = (palette: React.ReactNode) => (
    <aside className="w-[380px] shrink-0 border-r border-line flex flex-col min-h-0">
      <div className="flex gap-1 px-2 pt-2 border-b border-line overflow-x-auto">
        {leftTabs.map(([k, l]) => <button key={k} onClick={() => setLeft(k)} className={`px-2.5 py-2 text-xs uppercase tracking-wider border-b-2 ${left === k ? 'border-accent text-fg' : 'border-transparent text-muted'}`}>{l}</button>)}
      </div>
      <div className="flex-1 overflow-auto p-4 space-y-4 text-sm">
        {left === 'problem' && <>
          {!p.playable && <div className="card p-3 text-warn text-xs">This problem is in the catalog but its full simulator spec ships in a later content batch. You can still sketch freely.</div>}
          <Markdownish text={p.statement ?? `Design for: ${p.title}. Concepts: ${p.concepts.join(', ')}.`} />
          {p.trafficRps && <div className="flex gap-4 text-xs font-mono text-muted"><span>Traffic {p.trafficRps.toLocaleString()} rps</span>{p.budget && <span>Budget ${p.budget.toLocaleString()}/mo</span>}{p.readRatio != null && <span>Reads {Math.round(p.readRatio * 100)}%</span>}</div>}
          <div className="pt-2 border-t border-line">{palette}</div>
        </>}
        {left === 'requirements' && <ul className="space-y-2">{(p.requirements ?? []).map(r => {
          const c = (submitted ?? live.current?.r)?.checks.find(x => x.req.id === r.id)
          return <li key={r.id} className="flex gap-2">{c?.pass ? <CheckCircle2 size={16} className="text-ok shrink-0 mt-0.5" /> : <Circle size={16} className="text-muted shrink-0 mt-0.5" />}<span>{r.text} <span className="text-muted">· {r.points} pts</span></span></li>
        })}{!p.requirements?.length && <li className="text-muted">No machine-checked requirements yet.</li>}</ul>}
        {left === 'hint' && (p.hint ? <div className="flex gap-2"><Lightbulb className="text-accent shrink-0" size={18} /><Markdownish text={p.hint} /></div> : <p className="text-muted">No hint for this one.</p>)}
        {left === 'reference' && <>
          {p.reference && <Markdownish text={p.reference} />}
          {guide && <Link to={`/learn/${guide.slug}`} className="btn btn-ghost">Open guide: {guide.title}</Link>}
          <div className="flex flex-wrap gap-1.5">{p.concepts.map(c => <span key={c} className="chip">{c}</span>)}</div>
        </>}
        {left === 'calc' && <Calculator />}
        {left === 'notes' && <textarea value={notes[p.id] ?? ''} onChange={e => setNote(p.id, e.target.value)} placeholder="Your notes, assumptions, estimates…" className="w-full h-80 bg-surface-2 rounded-md p-3 outline-none border border-line" />}
      </div>
    </aside>
  )

  return (
    <div className="h-[calc(100vh-3.5rem)] flex flex-col">
      <div className="flex flex-wrap items-center gap-3 px-4 py-2 border-b border-line">
        <Link to={guide ? `/roadmaps/${guide.slug}` : '/problems'} className="text-muted hover:text-fg flex items-center gap-1 text-sm"><ArrowLeft size={15} /> Track</Link>
        <div className="flex items-center gap-1.5 font-mono text-xs">
          <Link to={`/problems/${p.buildId}`} className={`px-2 py-0.5 rounded border ${mode === 'build' ? 'border-accent bg-accent/15 text-accent font-semibold' : 'border-line text-muted hover:text-fg'}`}>
            Build: {p.buildId}
          </Link>
          <Link to={checkpoint?.fixUrl ?? `/problems/${p.fixId}`} className={`px-2 py-0.5 rounded border ${mode === 'fix' ? 'border-accent bg-accent/15 text-accent font-semibold' : 'border-line text-muted hover:text-fg'}`}>
            Fix: {p.fixId}
          </Link>
        </div>
        <h1 className="font-semibold">{p.title}</h1>
        <span className={`chip lvl-${p.level}`}>{p.level}</span>
        {best[p.id] != null && <span className="text-xs font-mono text-muted">Best {best[p.id]}/100</span>}
        <div className="ml-auto flex items-center gap-2">
          <ProblemToolbarSlot problem={p} mode={mode} interviewMode={interview} simResult={submitted} getDesign={() => live.current} onLoadDesign={handleLoadDesign} />
          {interview && <span className={`font-mono text-sm flex items-center gap-1 ${secs < 300 ? 'text-bad' : ''}`}><Timer size={15} />{String(Math.floor(secs / 60)).padStart(2, '0')}:{String(secs % 60).padStart(2, '0')}</span>}
          <div className="flex border border-line rounded-md overflow-hidden text-xs">
            <button onClick={() => nav(`/problems/${p.buildId}`)} className={`px-2.5 py-1.5 ${mode === 'build' && !interview ? 'bg-accent text-accent-fg' : ''}`}>Build</button>
            <button disabled={!p.broken} onClick={() => nav(checkpoint?.fixUrl ?? `/problems/${p.fixId}`)} className={`px-2.5 py-1.5 flex items-center gap-1 disabled:opacity-40 ${mode === 'fix' ? 'bg-accent text-accent-fg' : ''}`}><Wrench size={12} />Fix</button>
            <button onClick={() => setSp(interview ? {} : { interview: '1' })} className={`px-2.5 py-1.5 flex items-center gap-1 ${interview ? 'bg-accent text-accent-fg' : ''}`}><Clock size={12} />Interview</button>
          </div>
          <button onClick={() => toggleList('Favorites', p.id)} className="btn btn-ghost !p-2" title="Save to Favorites"><Bookmark size={15} fill={fav ? 'currentColor' : 'none'} /></button>
        </div>
      </div>
      {checkpoint && <div className="flex flex-wrap gap-x-3 px-4 py-2 border-b border-line text-sm">
        <Link className="text-accent" to={checkpoint.learnUrl}>← {checkpoint.chapter.title}</Link>
        <span>Chapter check: {checkpoint.requirement.text}</span>
      </div>}
      <div className="flex gap-1 px-4 border-b border-line">
        {(['canvas', 'results', 'solution', 'coach', ...(PROOF_PLATFORM_FLAGS.chaosDrills ? ['war-room'] : [])] as MainTab[]).map(t => {
          const disabled = (t === 'results' && !submitted) || (t === 'solution' && interview)
          return <button key={t} disabled={disabled} onClick={() => setMain(t)} className={`px-3 py-2 text-xs uppercase tracking-wider border-b-2 ${disabled ? 'disabled:opacity-40' : ''} ${main === t ? 'border-accent' : 'border-transparent text-muted'}`}>{t === 'coach' ? 'AI Coach' : t === 'war-room' ? 'War Room' : t}</button>
        })}
      </div>
      <div className="flex-1 min-h-0 relative">
        <div className={`absolute inset-0 ${main === 'canvas' ? '' : 'invisible'}`}>
          <DesignCanvas key={storeKey} problem={p} initial={initial} resetKey={resetKey}
            loadDesign={customLoad ?? (mode === 'fix' ? p.broken : undefined)}
            paletteSlot={leftBody}
            onChange={(d, r) => { live.current = { d, r }; saveDesign(storeKey, d) }} />
        </div>
        <div className={main === 'canvas' ? 'hidden' : 'absolute inset-0 z-10 bg-bg'}>
         {main === 'results' && submitted && <Results p={p} mode={mode} r={submitted} budget={p.budget} mine={cachingPilot || checkpoint ? submission?.design : live.current?.d} solution={p.solution} onLoadDesign={handleLoadDesign} cachingPilot={cachingPilot} interview={interview} checkpoint={checkpoint} />}
        {main === 'solution' && <Solution p={p} />}
        {main === 'coach' && <Coach problemText={`${p.title}\n${p.statement ?? ''}\nRequirements:\n${(p.requirements ?? []).map(r => '- ' + r.text).join('\n')}`} getDesign={() => live.current} onDone={() => { grantBadge('ai-coach'); award(5) }} />}
        {main === 'war-room' && PROOF_PLATFORM_FLAGS.chaosDrills && (
          <ChaosPanel
            nodes={(live.current?.d.nodes ?? initial?.nodes ?? []).map(n => ({ id: n.id, type: n.type, replicas: n.replicas ?? 1, config: n.config }))}
            edges={(live.current?.d.edges ?? initial?.edges ?? []).map(([source, target]) => ({ source, target }))}
            trafficRps={p.trafficRps ?? 1000}
            readRatio={p.readRatio ?? 0.9}
            requirements={p.requirements}
          />
        )}
        </div>
      </div>
      <div className="sr-only" aria-live="polite" aria-atomic="true">
        {submitted ? formatAriaLiveScore(submitted.score, submitted.checks.filter(c => c.pass).length, submitted.checks.length) : ''}
      </div>
      <div className="flex items-center gap-3 px-4 py-2 border-t border-line">
        <button className="btn btn-ghost" onClick={() => { setCustomLoad(undefined); saveDesign(storeKey, { nodes: [], edges: [] }); setResetKey(k => k + 1) }}><RotateCcw size={15} />Reset</button>
        <ProblemFooterSlot problem={p} mode={mode} simResult={submitted} getDesign={() => live.current} onLoadDesign={handleLoadDesign} />
        <div className="ml-auto" />
        <button className="btn btn-primary" onClick={doSubmit} disabled={!p.requirements?.length}><Send size={15} />{best[p.id] != null ? 'Submit again' : 'Submit design'}</button>
      </div>
    </div>
  )
}

function Results({ p, mode, r, budget, mine, solution, onLoadDesign, cachingPilot, interview, checkpoint }: { p: NonNullable<ReturnType<typeof problemById>>; mode: 'build' | 'fix'; r: SimResult; budget?: number; mine?: SavedDesign; solution?: NonNullable<ReturnType<typeof problemById>>['solution']; onLoadDesign?: (d: SavedDesign) => void; cachingPilot: boolean; interview: boolean; checkpoint?: Extract<ReturnType<typeof chapterPractice>, { kind: 'reuse' }> }) {
  const [cmp, setCmp] = useState(false)
  const rows = cmp && mine && solution ? diffDesigns(mine, solution) : []
  const details = cmp && mine && solution ? diffDesignDetails(mine, solution) : null
  const tone = { missing: 'text-bad', fewer: 'text-warn', more: 'text-warn', extra: 'text-muted', match: 'text-ok' } as const
  const say = { missing: 'missing', fewer: 'fewer instances', more: 'more instances', extra: 'not in reference', match: 'matches' } as const
  const passed = r.checks.filter(check => check.pass).length
  const canReview = !interview && hasReviewableFix(p) && passed < r.checks.length
  const check = checkpoint && r.checks.find(item => item.req.id === checkpoint.requirement.id)
  return (
    <div className="h-full overflow-auto p-6"><div className="max-w-3xl mx-auto space-y-4">
      <div className="card p-6 flex items-center gap-6">
        <div className="text-6xl font-bold font-display text-accent">{r.score}</div>
        <div><div className="text-muted text-sm">/ 100{(cachingPilot || checkpoint) && ' · Simulation score'}</div><div className="font-semibold">{cachingPilot || checkpoint ? `${passed} of ${r.checks.length} simulated checks passed` : r.score >= 100 ? 'Production ready' : r.score >= 70 ? 'Solved: a few gaps left' : 'Not yet: see the failed checks'}</div>
          <div className="text-xs text-muted font-mono mt-1">${r.totalCost.toLocaleString()}{budget ? ` / $${budget.toLocaleString()}` : ''}/mo · p95 ≈ {r.p95}ms</div></div>
        {solution && mine && <button className="btn btn-ghost ml-auto" onClick={() => setCmp(c => !c)}><GitCompare size={15} />{cmp ? 'Hide comparison' : 'Compare with solution'}</button>}
      </div>
      {cachingPilot && <section className="card space-y-3 p-4 text-sm" aria-label="What this result verifies">
        <p>Scored at the problem’s 20,000 requests/s, independent of the canvas load and chaos controls. Latency and cost are model estimates.</p>
        <p>The checks cover modeled capacity and one cache path. They do not prove production readiness or test cache expiry or failover.</p>
        {r.warnings.length > 0 && <ul className="list-disc space-y-1 pl-5 text-warn">{r.warnings.map(warning => <li key={warning}>{warning}</li>)}</ul>}
      </section>}
      {check && <section className="card p-4 space-y-2">
        <h2 className="font-semibold">Chapter check {check.pass ? 'passed' : 'failed'}: {check.req.text}</h2>
        <p>{check.detail}</p>
        {!cachingPilot && <p className="text-sm text-muted">Scored under the exercise’s baseline workload, independent of live load and chaos controls.</p>}
      </section>}
      {canReview && <Link className="btn btn-primary" to={check && !check.pass && checkpoint ? checkpoint.reviewUrl : `/flashcards?problem=${encodeURIComponent(p.id)}`}>
        {cachingPilot ? 'Review my caching mistakes' : 'Review my mistakes'}
      </Link>}
      <ProblemResultsSlot problem={p} mode={mode} design={mine} simResult={r} onLoadDesign={onLoadDesign} />
      {cmp && (
        <div className="card p-4"><div className="font-semibold mb-1">Your design vs the reference</div>
          <p className="text-xs text-muted mb-3">By component type and total instances. A different design can still be valid if every check passes.</p>
          <table className="w-full text-sm"><thead className="text-xs text-muted"><tr><th className="text-left py-1">Component</th><th>You</th><th>Reference</th><th className="text-left">Status</th></tr></thead>
            <tbody>{rows.map(x => <tr key={x.type} className="border-t border-line"><td className="py-1.5">{x.label}</td><td className="text-center font-mono">{x.mine || '—'}</td><td className="text-center font-mono">{x.ref || '—'}</td><td className={tone[x.status]}>{say[x.status]}</td></tr>)}</tbody></table>
          {details && details.edges.some(e => e.status !== 'match') && (
            <div className="mt-4 pt-3 border-t border-line">
              <div className="text-xs font-semibold text-muted mb-2">Connections</div>
              <table className="w-full text-xs"><tbody>{details.edges.filter(e => e.status !== 'match').map(e => <tr key={e.key} className="border-t border-line/60"><td className="py-1">{e.fromLabel} → {e.toLabel}</td><td className="text-center font-mono">{e.mine || '—'}</td><td className="text-center font-mono">{e.ref || '—'}</td><td className={tone[e.status]}>{e.status}</td></tr>)}</tbody></table>
            </div>
          )}
          {details && details.config.length > 0 && (
            <div className="mt-4 pt-3 border-t border-line">
              <div className="text-xs font-semibold text-muted mb-2">Settings</div>
              <table className="w-full text-xs"><tbody>{details.config.map(c => <tr key={`${c.type}:${c.setting}`} className="border-t border-line/60"><td className="py-1">{c.label} · {c.setting}</td><td className="font-mono">{c.mine}</td><td className="font-mono">{c.ref}</td></tr>)}</tbody></table>
            </div>
          )}
        </div>
      )}
      {r.checks.map(c => (
        <div key={c.req.id} className="card p-4 flex gap-3">
          {c.pass ? <CheckCircle2 className="text-ok shrink-0" /> : <XCircle className="text-bad shrink-0" />}
          <div className="flex-1"><div className="font-medium">{c.req.text}</div><div className="text-sm text-muted">{c.detail}</div></div>
          <div className="font-mono text-sm">{c.earned}/{c.req.points}</div>
        </div>
      ))}
      <div className="card p-4"><div className="font-semibold mb-2">Load per component</div>
        <table className="w-full text-sm font-mono"><tbody>{Object.values(r.nodes).sort((a, b) => b.util - a.util).map(n => (
          <tr key={n.id} className="border-t border-line"><td className="py-1.5">{COMPONENT_MAP[n.type]?.label} <span className="text-muted">{n.id}</span></td><td>{Math.round(n.inRps).toLocaleString()} rps</td>
            <td className={n.util > 1 ? 'text-bad' : n.util > 0.85 ? 'text-warn' : ''}>{n.capacity > 1e8 ? '—' : `${(n.util * 100).toFixed(0)}%`}</td><td>${n.cost}</td></tr>))}</tbody></table>
      </div>
    </div></div>
  )
}

function Solution({ p }: { p: NonNullable<ReturnType<typeof problemById>> }) {
  const [show, setShow] = useState(false)
  if (!p.solution) return <div className="p-10 text-center text-muted">Reference solution ships with this problem's content batch.</div>
  if (!show) return <div className="p-10 text-center space-y-3"><p className="text-muted">Try it on your own first: peeking costs nothing but learning.</p><button className="btn btn-primary" onClick={() => setShow(true)}>Reveal solution</button></div>
  return (
    <div className="h-full flex flex-col">
      <details open className="border-b border-line"><summary className="px-4 py-2 cursor-pointer text-xs uppercase tracking-wider text-muted">Solution walkthrough</summary>
        <div className="px-4 pb-3 text-sm max-w-5xl max-h-[34vh] overflow-auto resize-y"><Markdownish text={p.solution.explain} /></div></details>
      <div className="flex-1 min-h-0"><DesignCanvas problem={p} initial={{ nodes: p.solution.nodes.map(n => ({ ...n, replicas: n.replicas ?? 1 })), edges: p.solution.edges }} paletteSlot={() => null} /></div>
    </div>
  )
}

function Coach({ problemText, getDesign, onDone }: { problemText: string; getDesign: () => { d: SavedDesign; r: SimResult } | null; onDone: () => void }) {
  const [msgs, setMsgs] = useState<{ role: 'user' | 'assistant'; content: string }[]>([])
  const [input, setInput] = useState('')
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState('')
  const describe = () => {
    const cur = getDesign(); if (!cur) return 'Empty canvas.'
    const lab = (id: string) => `${COMPONENT_MAP[cur.d.nodes.find(n => n.id === id)?.type ?? '']?.label ?? id}(${id})`
    return `Components: ${cur.d.nodes.map(n => `${lab(n.id)}×${n.replicas}`).join(', ')}\nEdges: ${cur.d.edges.map(([a, b]) => `${lab(a)}→${lab(b)}`).join(', ')}\nSimulator: score ${cur.r.score}/100, cost $${cur.r.totalCost}, p95 ${cur.r.p95}ms. Checks: ${cur.r.checks.map(c => `${c.pass ? 'PASS' : 'FAIL'} ${c.req.text} (${c.detail})`).join('; ')}`
  }
  const send = async (text: string) => {
    setBusy(true); setErr('')
    const next = [...msgs, { role: 'user' as const, content: text }]
    setMsgs(next)
    try {
      const reply = await chat([
        { role: 'system', content: `You are a senior staff engineer coaching a candidate on a system design problem. Be Socratic, concise, concrete with numbers. Never just dump the full answer; point at the single most important gap first.\n\nPROBLEM:\n${problemText}\n\nCURRENT DESIGN:\n${describe()}` },
        ...next,
      ])
      setMsgs([...next, { role: 'assistant', content: reply }]); onDone()
    } catch (e) { setErr((e as Error).message) } finally { setBusy(false) }
  }
  return (
    <div className="h-full flex flex-col max-w-3xl mx-auto p-4">
      {PROOF_PLATFORM_FLAGS.adversarialRubric && (
        <AdversarialRubricPanel simResult={getDesign()?.r} onSendToCoach={send} />
      )}
      <div className="flex-1 overflow-auto space-y-3">
        {!msgs.length && <div className="card p-6 text-center space-y-3"><Bot className="mx-auto text-accent" size={32} /><p className="text-sm text-muted">Your AI coach sees your canvas and the simulator output. Configure a provider in <Link className="text-accent" to="/settings">Settings</Link>.</p>
          <div className="flex flex-wrap gap-2 justify-center">{['Review my design', 'What would an interviewer push back on?', 'Where is my bottleneck and why?'].map(q => <button key={q} className="btn btn-ghost text-xs" onClick={() => send(q)}>{q}</button>)}</div></div>}
        {msgs.map((m, i) => <div key={i} className={`card p-3 text-sm ${m.role === 'user' ? 'ml-12' : 'mr-12'}`}><Markdownish text={m.content} /></div>)}
        {busy && <div className="text-sm text-muted">Thinking…</div>}
        {err && <div className="text-sm text-bad">{err}</div>}
      </div>
      <form className="flex gap-2 pt-3 items-center" onSubmit={e => { e.preventDefault(); if (input.trim()) { send(input); setInput('') } }}>
        <ModelPicker />
        <input value={input} onChange={e => setInput(e.target.value)} placeholder="Ask your coach…" className="flex-1 bg-surface border border-line rounded-md px-3 py-2 outline-none" />
        <button className="btn btn-primary" disabled={busy}><Send size={15} /></button>
      </form>
    </div>
  )
}
