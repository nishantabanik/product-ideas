import { useMemo, useState } from 'react'
import { Download, Pencil, Trash2 } from 'lucide-react'
import { useApp } from '../store'
import { PROBLEMS } from '../content'
import type { AdrRecord, AdrSimSnapshot } from '../content/types'
import { simulate } from '../sim/engine'
import { exportAdrMarkdown, validateAdr } from '../components/exporters'

const STATUSES: AdrRecord['status'][] = ['Proposed', 'Accepted', 'Deprecated', 'Superseded']
const asText = (v?: string | string[]) => (Array.isArray(v) ? v.join('\n') : (v ?? ''))

export default function AdrWriter() {
  const rawAdrs = useApp(s => s.adrs)
  const adrs = useMemo(() => (Array.isArray(rawAdrs) ? rawAdrs.filter((a): a is AdrRecord => Boolean(a && typeof a === 'object' && a.id)) : []), [rawAdrs])
  const designs = useApp(s => s.designs)
  const saveAdr = useApp(s => s.saveAdr)
  const deleteAdr = useApp(s => s.deleteAdr)

  const [editingId, setEditingId] = useState<string | null>(null)
  const [title, setTitle] = useState('Adopt Event-Driven Saga for Order Checkout')
  const [status, setStatus] = useState<AdrRecord['status']>('Accepted')
  const [linkedTargetId, setLinkedTargetId] = useState('sandbox')
  const [context, setContext] = useState('2PC locks degrade throughput across microservices.')
  const [drivers, setDrivers] = useState('High checkout throughput; zero lost order transitions.')
  const [optionsConsidered, setOptionsConsidered] = useState('Two-phase commit (2PC) vs Orchestrated Saga vs Outbox Choreography')
  const [decision, setDecision] = useState('Use orchestrated Saga with idempotent compensating actions.')
  const [consequences, setConsequences] = useState('Eventual consistency; requires durable saga state store.')
  const [simSnapshot, setSimSnapshot] = useState<AdrSimSnapshot | undefined>(undefined)
  const [stamp, setStamp] = useState(() => new Date().toISOString())
  const [statusMsg, setStatusMsg] = useState('')

  const activeId = editingId ?? `ADR-${String(adrs.length + 1).padStart(3, '0')}`
  const draftRecord: AdrRecord = {
    id: activeId,
    title,
    status,
    date: stamp.slice(0, 10),
    linkedTargetId: linkedTargetId || undefined,
    problemId: linkedTargetId && linkedTargetId !== 'sandbox' ? linkedTargetId : undefined,
    context,
    drivers,
    optionsConsidered,
    alternatives: optionsConsidered,
    decision,
    consequences,
    simSnapshot,
    updatedAt: stamp,
  }

  const validation = validateAdr(draftRecord)
  const markdown = exportAdrMarkdown(draftRecord)

  const attachSnapshot = () => {
    const key = linkedTargetId === 'sandbox' ? 'sandbox' : `${linkedTargetId}:build`
    const saved = designs?.[key] ?? (linkedTargetId !== 'sandbox' ? designs?.[`${linkedTargetId}:fix`] : undefined)
    if (!saved || !saved.nodes.length) {
      setStatusMsg('No saved canvas nodes found for the selected target yet.')
      return
    }
    const prob = linkedTargetId !== 'sandbox' ? PROBLEMS.find(p => p.id === linkedTargetId) : undefined
    const res = simulate(
      saved.nodes,
      saved.edges.map(([source, target]) => ({ source, target })),
      prob ?? { trafficRps: 1000, readRatio: 0.9, requirements: [] },
    )
    setSimSnapshot({ score: res.score, p95: Math.round(res.p95), totalCost: Math.round(res.totalCost) })
    setStatusMsg(`Attached snapshot: ${res.score}/100 · p95 ${Math.round(res.p95)}ms · $${Math.round(res.totalCost)}/mo`)
  }

  const handleSave = () => {
    if (!validation.valid) {
      setStatusMsg(validation.errors.join('; '))
      return
    }
    const now = new Date().toISOString()
    setStamp(now)
    saveAdr({ ...draftRecord, date: now.slice(0, 10), updatedAt: now })
    setEditingId(activeId)
    setStatusMsg(`Saved ${activeId} to workspace`)
  }

  const loadForEdit = (a: AdrRecord) => {
    setEditingId(a.id)
    setTitle(a.title ?? '')
    setStatus(STATUSES.includes(a.status) ? a.status : 'Proposed')
    setLinkedTargetId(a.linkedTargetId ?? a.problemId ?? '')
    setContext(a.context ?? '')
    setDrivers(asText(a.drivers))
    setOptionsConsidered(asText(a.optionsConsidered) || asText(a.alternatives))
    setDecision(a.decision ?? '')
    setConsequences(a.consequences ?? '')
    setSimSnapshot(a.simSnapshot)
    setStamp(typeof a.updatedAt === 'string' && a.updatedAt ? a.updatedAt : new Date().toISOString())
    setStatusMsg(`Editing ${a.id}`)
  }

  const downloadMarkdown = () => {
    const blob = new Blob([markdown], { type: 'text/markdown' })
    const a = document.createElement('a')
    a.href = URL.createObjectURL(blob)
    a.download = `${activeId.toLowerCase()}.md`
    a.click()
    setTimeout(() => URL.revokeObjectURL(a.href), 5000)
  }

  return (
    <div className="max-w-5xl mx-auto px-4 py-8 space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <span className="chip text-xs">P2 Architecture Tooling</span>
          <h1 className="text-3xl font-bold mt-2">ADR &amp; Design Doc Writer</h1>
          <p className="text-sm text-muted mt-1">
            Author structured MADR Architecture Decision Records linked to labs or sandbox designs and export clean Markdown.
          </p>
        </div>
        {editingId && (
          <button type="button" className="btn btn-ghost text-xs" onClick={() => { setEditingId(null); setSimSnapshot(undefined); setStatusMsg('') }}>
            + New ADR
          </button>
        )}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="card p-5 space-y-3 text-xs">
          <label className="block space-y-1">
            <span className="text-muted">Title</span>
            <input value={title} onChange={e => setTitle(e.target.value)} className="w-full px-3 py-2 rounded bg-black/30 border border-white/15 text-sm" placeholder="ADR Title" />
          </label>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            <label className="block space-y-1">
              <span className="text-muted">Status</span>
              <select value={status} onChange={e => setStatus(e.target.value as AdrRecord['status'])} className="w-full px-3 py-2 rounded bg-black/30 border border-white/15">
                {STATUSES.map(st => <option key={st} value={st}>{st}</option>)}
              </select>
            </label>
            <label className="block space-y-1">
              <span className="text-muted">Linked design target</span>
              <select value={linkedTargetId} onChange={e => setLinkedTargetId(e.target.value)} className="w-full px-3 py-2 rounded bg-black/30 border border-white/15">
                <option value="">None</option>
                <option value="sandbox">Sandbox</option>
                {PROBLEMS.slice(0, 60).map(p => (
                  <option key={p.id} value={p.id}>{p.id} — {p.title}</option>
                ))}
              </select>
            </label>
          </div>
          <label className="block space-y-1">
            <span className="text-muted">Context</span>
            <textarea rows={3} value={context} onChange={e => setContext(e.target.value)} className="w-full p-2.5 rounded bg-black/30 border border-white/15" placeholder="Context..." />
          </label>
          <label className="block space-y-1">
            <span className="text-muted">Drivers</span>
            <textarea rows={2} value={drivers} onChange={e => setDrivers(e.target.value)} className="w-full p-2.5 rounded bg-black/30 border border-white/15" placeholder="Decision drivers..." />
          </label>
          <label className="block space-y-1">
            <span className="text-muted">Options Considered</span>
            <textarea rows={2} value={optionsConsidered} onChange={e => setOptionsConsidered(e.target.value)} className="w-full p-2.5 rounded bg-black/30 border border-white/15" placeholder="Options considered..." />
          </label>
          <label className="block space-y-1">
            <span className="text-muted">Decision</span>
            <textarea rows={3} value={decision} onChange={e => setDecision(e.target.value)} className="w-full p-2.5 rounded bg-black/30 border border-white/15" placeholder="Decision..." />
          </label>
          <label className="block space-y-1">
            <span className="text-muted">Consequences</span>
            <textarea rows={2} value={consequences} onChange={e => setConsequences(e.target.value)} className="w-full p-2.5 rounded bg-black/30 border border-white/15" placeholder="Consequences..." />
          </label>
          <div className="flex flex-wrap items-center gap-2 pt-1">
            <button type="button" onClick={handleSave} className="btn btn-primary text-xs">Save {activeId} to Workspace</button>
            {linkedTargetId && (
              <button type="button" onClick={attachSnapshot} className="btn btn-ghost text-xs">Attach Sim Snapshot</button>
            )}
            <button type="button" onClick={downloadMarkdown} className="btn btn-ghost text-xs"><Download size={13} /> Export .md</button>
          </div>
          {!validation.valid && (
            <div role="alert" className="text-bad">{validation.errors.join(' · ')}</div>
          )}
          {statusMsg && <div className="text-muted">{statusMsg}</div>}
        </div>

        <div className="card p-5 space-y-3">
          <div className="text-xs font-semibold">Markdown Preview</div>
          <pre className="p-3 rounded bg-black/40 border border-white/10 text-xs whitespace-pre-wrap max-h-[420px] overflow-auto">{markdown}</pre>
          {adrs.length > 0 && (
            <div className="pt-3 border-t border-white/10 space-y-2">
              <div className="text-xs font-semibold">Saved ADRs ({adrs.length})</div>
              {adrs.map(a => (
                <div key={a.id} className="flex items-center justify-between gap-2 text-xs text-muted rounded border border-white/10 px-2.5 py-1.5">
                  <span className="truncate">{a.id}: {a.title ?? 'Untitled'} ({a.status ?? 'Proposed'})</span>
                  <div className="flex items-center gap-1 shrink-0">
                    <button type="button" className="btn btn-ghost !p-1 text-xs" title="Edit ADR" onClick={() => loadForEdit(a)}><Pencil size={12} /></button>
                    <button type="button" className="btn btn-ghost !p-1 text-xs text-bad" title="Delete ADR" onClick={() => { deleteAdr(a.id); if (editingId === a.id) setEditingId(null) }}><Trash2 size={12} /></button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  )
}
