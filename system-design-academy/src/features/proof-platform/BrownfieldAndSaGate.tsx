import { useState } from 'react'
import { CheckCircle2, GitBranch, ShieldCheck, XCircle } from 'lucide-react'
import { BROWNFIELD_MIGRATIONS, evaluateSaGate, validateMigrationOrder } from './sa-gate'

export default function BrownfieldAndSaGate() {
  const [repMb, setRepMb] = useState(120)
  const [rpo, setRpo] = useState(5)
  const [rto, setRto] = useState(15)
  const [activeActive, setActiveActive] = useState(true)
  const [budget, setBudget] = useState(8000)

  const gate = evaluateSaGate({
    replicationMbPerSec: repMb,
    egressPricePerGb: 0.02,
    rpoTargetMinutes: rpo,
    rtoTargetMinutes: rto,
    multiRegionActive: activeActive,
    monthlyBudgetUsd: budget,
  })

  const [migId, setMigId] = useState(BROWNFIELD_MIGRATIONS[0].id)
  const [picked, setPicked] = useState<string[]>([])
  const scenario = BROWNFIELD_MIGRATIONS.find(m => m.id === migId) ?? BROWNFIELD_MIGRATIONS[0]
  const validation = picked.length === scenario.correctOrder.length ? validateMigrationOrder(migId, picked) : null

  const toggleStep = (id: string) => {
    setPicked(prev => (prev.includes(id) ? prev.filter(x => x !== id) : [...prev, id]))
  }

  return (
    <div className="space-y-6 pt-4 border-t border-line">
      <section className="card p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <ShieldCheck className="text-accent" size={18} />
            <h2 className="text-lg font-semibold">Senior SA Gate — Multi-Region RPO/RTO &amp; Egress FinOps</h2>
          </div>
          <span className={`chip font-mono text-xs ${gate.pass ? 'text-good' : 'text-bad'}`}>
            {gate.pass ? 'GATE PASS' : 'NEEDS ADJUSTMENT'}
          </span>
        </div>

        <div className="grid sm:grid-cols-2 lg:grid-cols-5 gap-3 text-xs">
          <label className="card p-2.5 space-y-1">
            <span className="text-muted">Replication MB/s</span>
            <input type="number" value={repMb} onChange={e => setRepMb(Number(e.target.value) || 0)} className="w-full bg-surface-2 border border-line rounded px-2 py-1 font-mono" />
          </label>
          <label className="card p-2.5 space-y-1">
            <span className="text-muted">RPO Target (min)</span>
            <input type="number" value={rpo} onChange={e => setRpo(Number(e.target.value) || 0)} className="w-full bg-surface-2 border border-line rounded px-2 py-1 font-mono" />
          </label>
          <label className="card p-2.5 space-y-1">
            <span className="text-muted">RTO Target (min)</span>
            <input type="number" value={rto} onChange={e => setRto(Number(e.target.value) || 0)} className="w-full bg-surface-2 border border-line rounded px-2 py-1 font-mono" />
          </label>
          <label className="card p-2.5 space-y-1">
            <span className="text-muted">Egress Budget ($/mo)</span>
            <input type="number" value={budget} onChange={e => setBudget(Number(e.target.value) || 0)} className="w-full bg-surface-2 border border-line rounded px-2 py-1 font-mono" />
          </label>
          <label className="card p-2.5 flex items-center gap-2 cursor-pointer">
            <input type="checkbox" checked={activeActive} onChange={e => setActiveActive(e.target.checked)} />
            <span>Active-Active Multi-Region</span>
          </label>
        </div>

        <div className="flex flex-wrap gap-4 text-xs font-mono">
          <span>Monthly Replication: <b>{gate.monthlyReplicationTb} TB/mo</b></span>
          <span>Estimated Egress Bill: <b className={gate.withinBudget ? 'text-good' : 'text-bad'}>${gate.monthlyEgressCostUsd.toLocaleString()}/mo</b></span>
        </div>
        {gate.recommendations.length > 0 && (
          <ul className="list-disc pl-5 text-xs text-warn space-y-1">
            {gate.recommendations.map(r => <li key={r}>{r}</li>)}
          </ul>
        )}
      </section>

      <section className="card p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <GitBranch className="text-accent" size={18} />
            <h2 className="text-lg font-semibold">Zero-Downtime Brownfield Migration Drills</h2>
          </div>
          <button type="button" onClick={() => setPicked([])} className="btn btn-ghost text-xs !py-1">Reset Order</button>
        </div>

        <div className="flex flex-wrap gap-2">
          {BROWNFIELD_MIGRATIONS.map(m => (
            <button
              key={m.id}
              type="button"
              onClick={() => { setMigId(m.id); setPicked([]) }}
              className={`px-3 py-1.5 rounded-md border text-xs ${migId === m.id ? 'bg-accent text-accent-fg border-accent' : 'border-line hover:bg-surface-2'}`}
            >
              {m.title}
            </button>
          ))}
        </div>

        <p className="text-xs text-muted">{scenario.context} Click the 4 steps in safe cutover order:</p>

        <div className="grid sm:grid-cols-2 gap-2">
          {[...scenario.steps].reverse().map(step => {
            const idx = picked.indexOf(step.id)
            return (
              <button
                key={step.id}
                type="button"
                onClick={() => toggleStep(step.id)}
                className={`text-left card p-3 text-xs flex items-start gap-2 transition ${idx >= 0 ? 'border-accent bg-surface-2' : 'hover:border-line'}`}
              >
                <span className="font-mono font-bold text-accent w-5">{idx >= 0 ? `#${idx + 1}` : '·'}</span>
                <span>{step.label}</span>
              </button>
            )
          })}
        </div>

        {validation && (
          <div className={`flex items-center gap-2 text-xs p-3 rounded border ${validation.pass ? 'border-good/50 text-good' : 'border-bad/50 text-bad'}`}>
            {validation.pass ? <CheckCircle2 size={15} /> : <XCircle size={15} />}
            <span>
              {validation.pass
                ? 'Zero-downtime cutover verified! No data loss or split-brain risk.'
                : `Unsafe cutover at step #${validation.firstMismatchIndex + 1}. ${scenario.whyOrderMatters}`}
            </span>
          </div>
        )}
      </section>
    </div>
  )
}
