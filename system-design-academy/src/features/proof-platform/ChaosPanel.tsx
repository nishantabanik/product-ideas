import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { AlertTriangle, BookOpen, CheckCircle2, ExternalLink, Flame, ShieldAlert, Sliders } from 'lucide-react'
import { COMPONENT_MAP } from '../../content/components'
import type { Requirement } from '../../content/types'
import type { SimEdge, SimNode } from '../../sim/engine'
import { applyQuickFixes, CHAOS_DRILLS, runChaosDrill, type ChaosDrillId, type QuickFixId } from './chaos'

interface ChaosPanelProps {
  nodes: SimNode[]
  edges: SimEdge[]
  trafficRps: number
  readRatio: number
  requirements?: Requirement[]
  initialDrill?: ChaosDrillId
  showStandaloneLink?: boolean
  onClose?: () => void
}

const QUICK_FIXES: { id: QuickFixId; label: string }[] = [
  { id: 'scale-2x', label: '+ 2x Replicas' },
  { id: 'add-limiter', label: '+ Rate Limiter' },
  { id: 'add-cache', label: '+ Redis Cache' },
  { id: 'add-queue', label: '+ Kafka / DLQ' },
]

export default function ChaosPanel({
  nodes,
  edges,
  trafficRps,
  readRatio,
  requirements = [],
  initialDrill = 'region-down',
  showStandaloneLink = true,
  onClose,
}: ChaosPanelProps) {
  const [drillId, setDrillId] = useState<ChaosDrillId>(initialDrill)
  const [quickFixes, setQuickFixes] = useState<QuickFixId[]>([])
  const [selectedNodeId, setSelectedNodeId] = useState<string | null>(null)
  const [showLearn, setShowLearn] = useState(true)

  const toggleFix = (id: QuickFixId) =>
    setQuickFixes(prev => (prev.includes(id) ? prev.filter(x => x !== id) : [...prev, id]))

  const effective = useMemo(
    () => (quickFixes.length ? applyQuickFixes(nodes, edges, quickFixes) : { nodes, edges }),
    [nodes, edges, quickFixes],
  )

  const baseResult = useMemo(
    () => runChaosDrill(nodes, edges, { trafficRps, readRatio, requirements }, drillId),
    [nodes, edges, trafficRps, readRatio, requirements, drillId],
  )

  const result = useMemo(
    () => runChaosDrill(effective.nodes, effective.edges, { trafficRps, readRatio, requirements }, drillId),
    [effective, trafficRps, readRatio, requirements, drillId],
  )

  const inspectedNode = result.allNodes.find(n => n.id === selectedNodeId) ?? result.blastRadius[0] ?? result.allNodes[0]

  return (
    <div className="p-4 space-y-4 overflow-auto h-full">
      <div className="flex flex-wrap items-center gap-2 border-b border-line pb-3">
        <Flame size={18} className="text-bad" />
        <div>
          <h2 className="font-display font-bold text-base">5-Minute War Room — Live Chaos Drills</h2>
          <p className="text-xs text-muted">Inject production faults, inspect delicate nodes, and test live mitigations.</p>
        </div>
        <div className="ml-auto flex items-center gap-2">
          {showStandaloneLink && (
            <Link to="/war-room" className="btn btn-ghost text-xs !py-1 !px-2.5">
              Full War Room <ExternalLink size={12} />
            </Link>
          )}
          {onClose && (
            <button type="button" onClick={onClose} className="btn btn-ghost text-xs !py-1 !px-2">
              Close
            </button>
          )}
        </div>
      </div>

      <div className="grid sm:grid-cols-3 gap-2 text-xs">
        <div className="card p-2.5 bg-surface-2/60">
          <span className="font-semibold text-accent">Step 1 · Target</span>
          <div className="text-muted mt-0.5">Select a preset above or use your live diagram.</div>
        </div>
        <div className="card p-2.5 bg-surface-2/60">
          <span className="font-semibold text-accent">Step 2 · Inject Fault</span>
          <div className="text-muted mt-0.5">Click any chaos card to see what breaks first.</div>
        </div>
        <div className="card p-2.5 bg-surface-2/60">
          <span className="font-semibold text-accent">Step 3 · Test Mitigations</span>
          <div className="text-muted mt-0.5">Toggle quick fixes below or edit full topology in Sandbox.</div>
        </div>
      </div>

      {!nodes.length ? (
        <div className="card p-6 text-center text-sm text-muted">
          Add components (starting with a Client) to the canvas to run a chaos drill.
        </div>
      ) : (
        <>
          <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-2">
            {CHAOS_DRILLS.map(d => {
              const active = d.id === drillId
              return (
                <button
                  key={d.id}
                  type="button"
                  onClick={() => setDrillId(d.id)}
                  className={`text-left card p-3 transition ${active ? 'border-accent bg-surface-2' : 'hover:border-line'}`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-semibold text-sm">{d.title}</span>
                    {active && <span className="chip text-[10px]">Active</span>}
                  </div>
                  <p className="text-xs text-muted mt-1">{d.summary}</p>
                  <div className="flex flex-wrap gap-1 mt-2">
                    {d.roles.map(r => (
                      <span key={r} className="text-[10px] px-1.5 py-0.5 rounded bg-surface-2 text-muted">{r}</span>
                    ))}
                  </div>
                </button>
              )
            })}
          </div>

          <div className="card p-3 flex flex-wrap items-center gap-2 text-xs">
            <span className="font-semibold flex items-center gap-1.5 text-muted">
              <Sliders size={14} className="text-accent" /> Try Live Mitigations (What-If):
            </span>
            {QUICK_FIXES.map(f => {
              const active = quickFixes.includes(f.id)
              return (
                <button
                  key={f.id}
                  type="button"
                  onClick={() => toggleFix(f.id)}
                  className={`px-2.5 py-1 rounded-md border transition ${active ? 'bg-accent text-accent-fg border-accent' : 'border-line hover:bg-surface-2'}`}
                >
                  {f.label}
                </button>
              )
            })}
            {quickFixes.length > 0 && (
              <button type="button" onClick={() => setQuickFixes([])} className="ml-auto text-muted hover:text-fg underline">
                Reset fixes
              </button>
            )}
          </div>

          <div className={`card p-4 border ${result.survived ? 'border-good/50' : 'border-bad/50'}`}>
            <div className="flex flex-wrap items-center gap-3">
              {result.survived
                ? <CheckCircle2 className="text-good" size={20} />
                : <ShieldAlert className="text-bad" size={20} />}
              <div className="flex-1 min-w-[220px]">
                <div className="font-semibold text-sm">
                  {result.survived ? 'System Survived Chaos Drill' : 'Blast Radius Detected — Degradation Under Fault'}
                </div>
                <div className="text-xs text-muted">{result.drill.faultEffect}</div>
                {!result.survived && (
                  <div className="text-xs text-bad mt-1">
                    Why it failed:{' '}
                    {result.blastRadius.length > 0
                      ? `${result.blastRadius.map(n => `${n.type} (${Math.round(n.util * 100)}% load)`).join(', ')} overloaded.`
                      : `p95 latency reached ${Math.round(result.faulted.p95)} ms (SLO <= ${result.latencySloMs} ms).`}
                    {result.mitigations.find(m => !m.present) ? ` Next fix: ${result.mitigations.find(m => !m.present)!.hint}` : ''}
                  </div>
                )}
              </div>
              <div className="ml-auto text-right">
                <div className="text-xs text-muted">
                  Resilience Score
                  {quickFixes.length > 0 && baseResult.resilienceScore !== result.resilienceScore && (
                    <span className="ml-1 text-good font-mono">
                      ({baseResult.resilienceScore} → {result.resilienceScore})
                    </span>
                  )}
                </div>
                <div className="text-xl font-mono font-bold">{result.resilienceScore}/100</div>
              </div>
            </div>
          </div>

          <div className="grid sm:grid-cols-3 gap-3 text-sm">
            <div className="card p-3">
              <div className="text-xs text-muted">p95 Latency (Baseline → Fault)</div>
              <div className="font-mono font-semibold mt-1">
                {Math.round(result.baseline.p95)} ms →{' '}
                <span className={result.faulted.p95 > result.latencySloMs ? 'text-bad' : 'text-good'}>
                  {Math.round(result.faulted.p95)} ms
                </span>
                <span className="text-[11px] text-muted ml-1">(SLO &le; {result.latencySloMs} ms)</span>
              </div>
            </div>
            <div className="card p-3">
              <div className="text-xs text-muted">Overloaded Nodes (Blast Radius)</div>
              <div className="font-mono font-semibold mt-1">
                {result.blastRadius.length === 0
                  ? <span className="text-good">0 overloaded</span>
                  : <span className="text-bad">{result.blastRadius.length} overloaded</span>}
              </div>
            </div>
            <div className="card p-3">
              <div className="text-xs text-muted">Estimated Monthly Cost</div>
              <div className="font-mono font-semibold mt-1">${Math.round(result.baseline.totalCost).toLocaleString()}/mo</div>
            </div>
          </div>

          <div className="card p-3 space-y-3">
            <div className="flex items-center justify-between">
              <div className="text-xs font-semibold uppercase tracking-wider text-muted">
                Live Node Health Map (Click any node to inspect)
              </div>
              <span className="text-[11px] text-muted">{result.allNodes.length} components</span>
            </div>
            <div className="flex flex-wrap gap-2">
              {result.allNodes.map(n => {
                const isSel = inspectedNode?.id === n.id
                const tone = n.status === 'overloaded'
                  ? 'border-bad/70 text-bad bg-bad/10'
                  : n.status === 'warn'
                    ? 'border-warn/70 text-warn bg-warn/10'
                    : 'border-good/50 text-good bg-good/10'
                return (
                  <button
                    key={n.id}
                    type="button"
                    onClick={() => setSelectedNodeId(n.id)}
                    className={`px-2.5 py-1.5 rounded-md border text-xs font-mono transition ${tone} ${isSel ? 'ring-2 ring-accent' : ''}`}
                  >
                    {n.type} · {Math.round(n.util * 100)}%
                  </button>
                )
              })}
            </div>
            {inspectedNode && (
              <div className="rounded-md bg-surface-2 p-3 text-xs space-y-1">
                <div className="flex flex-wrap items-center justify-between gap-2 font-semibold">
                  <span>{COMPONENT_MAP[inspectedNode.type]?.label ?? inspectedNode.type} ({inspectedNode.id})</span>
                  <span className="font-mono">
                    {Math.round(inspectedNode.inRps)} / {Math.round(inspectedNode.capacity)} rps ({Math.round(inspectedNode.util * 100)}% util)
                  </span>
                </div>
                <p className="text-muted">
                  {COMPONENT_MAP[inspectedNode.type]?.description ?? 'System component.'}{' '}
                  {inspectedNode.status === 'overloaded'
                    ? 'This node is saturated under fault — increase replicas or place a cache/rate-limiter upstream.'
                    : inspectedNode.status === 'warn'
                      ? 'Running hot (>75% utilization) — add headroom before traffic grows.'
                      : 'Healthy headroom under this fault.'}
                </p>
              </div>
            )}
          </div>

          <div className="grid md:grid-cols-2 gap-3">
            <div className="card p-3 space-y-2">
              <div className="text-xs font-semibold uppercase tracking-wider text-muted">Architecture Resilience Checklist</div>
              <div className="space-y-1.5 text-xs">
                {result.mitigations.map(m => (
                  <div key={m.label} className="flex items-start gap-2">
                    {m.present
                      ? <CheckCircle2 size={14} className="text-good shrink-0 mt-0.5" />
                      : <AlertTriangle size={14} className="text-warn shrink-0 mt-0.5" />}
                    <div>
                      <span className="font-medium">{m.label}</span>
                      {!m.present && <span className="text-muted"> — {m.hint}</span>}
                    </div>
                  </div>
                ))}
              </div>
            </div>

            <div className="card p-3 space-y-2">
              <button
                type="button"
                onClick={() => setShowLearn(v => !v)}
                className="w-full flex items-center justify-between text-xs font-semibold uppercase tracking-wider text-muted"
              >
                <span className="flex items-center gap-1.5"><BookOpen size={14} className="text-accent" /> Why This Happens &amp; How Architects Fix It</span>
                <span>{showLearn ? 'Hide' : 'Show'}</span>
              </button>
              {showLearn && (
                <div className="text-xs space-y-2 pt-1">
                  <p><b className="text-fg">Real-world risk:</b> <span className="text-muted">{result.drill.whyItMatters}</span></p>
                  <p><b className="text-fg">Production fix:</b> <span className="text-muted">{result.drill.howArchitectsFix}</span></p>
                </div>
              )}
            </div>
          </div>
        </>
      )}
    </div>
  )
}
