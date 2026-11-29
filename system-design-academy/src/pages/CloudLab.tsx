import { useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import {
  applyCloudAction,
  CLOUD_SCENARIOS,
  runCloudScenario,
  startCloudScenario,
  type CloudLabState,
  type CloudScenarioKind,
} from '../sim/cloudScenarios'

const SCENARIOS: { id: CloudScenarioKind; label: string }[] = [
  { id: 'rollout', label: 'Canary Rollout' },
  { id: 'node-loss', label: 'AZ / Node Loss' },
  { id: 'slo-burn', label: 'SLO Error-Budget Burn' },
  { id: 'terraform-drift', label: 'Terraform Drift' },
]

export default function CloudLab() {
  const [searchParams] = useSearchParams()
  const queryScenario = searchParams.get('scenario') ?? ''
  const initialScenarioId = CLOUD_SCENARIOS.some(s => s.id === queryScenario)
    ? queryScenario
    : CLOUD_SCENARIOS[0].id

  const [kind, setKind] = useState<CloudScenarioKind>('rollout')
  const [replicas, setReplicas] = useState(3)
  const [autoRollback, setAutoRollback] = useState(true)
  const [hasPdb, setHasPdb] = useState(true)
  const [runbook, setRunbook] = useState<CloudLabState>(() => startCloudScenario(initialScenarioId))

  const activeSpec = CLOUD_SCENARIOS.find(s => s.id === runbook.scenarioId) ?? CLOUD_SCENARIOS[0]
  const res = runCloudScenario(kind, { replicas, hasAutoRollback: autoRollback, hasPdb })

  return (
    <div className="max-w-5xl mx-auto px-4 py-8 space-y-6">
      <div>
        <span className="chip text-xs">P1 Cloud &amp; SRE Lab</span>
        <h1 className="text-3xl font-bold mt-2">Cloud Scenario &amp; Incident Labs</h1>
        <p className="text-sm text-muted mt-1">
          Simulate canary rollouts, AZ node loss, multi-window SLO error-budget burn, Terraform drift detection, and live incident timelines.
        </p>
      </div>

      <section className="card p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-xl font-semibold">{activeSpec.title}</h2>
            <p className="text-sm text-muted">
              SLA target: {activeSpec.slaSeconds}s · Choose a runbook action and observe its impact on the incident timeline.
            </p>
          </div>
          <button
            type="button"
            className="btn btn-ghost text-xs"
            onClick={() => setRunbook(startCloudScenario(runbook.scenarioId))}
          >
            Restart Scenario
          </button>
        </div>
        <div className="flex flex-wrap gap-2">
          {CLOUD_SCENARIOS.map(s => (
            <button
              key={s.id}
              type="button"
              className={`btn ${s.id === runbook.scenarioId ? 'btn-primary' : 'btn-ghost'}`}
              onClick={() => setRunbook(startCloudScenario(s.id))}
            >
              {s.title}
            </button>
          ))}
        </div>
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-sm">
          <div><div className="text-muted">Error rate</div><b>{runbook.errorRatePct}%</b></div>
          <div><div className="text-muted">p95 latency</div><b>{runbook.p95Ms} ms</b></div>
          <div><div className="text-muted">SLO burn rate</div><b>{runbook.burnRate}x</b></div>
          <div><div className="text-muted">Remediation score</div><b>{runbook.score}/100</b></div>
        </div>
        <div className="flex flex-wrap gap-2">
          {runbook.actions.map(action => (
            <button
              key={action.id}
              type="button"
              className="btn btn-ghost text-xs"
              disabled={runbook.resolved}
              onClick={() => setRunbook(current => applyCloudAction(current, action.id))}
            >
              {action.label}
            </button>
          ))}
        </div>
        <ol className="space-y-1 text-xs text-muted">
          {runbook.timeline.map((entry, index) => (
            <li key={`${index}-${entry.step}`}><b>{entry.step}:</b> {entry.detail}</li>
          ))}
        </ol>
        {runbook.resolved && <p className="text-sm text-ok">Incident mitigated · score {runbook.score}</p>}
      </section>

      <div className="flex flex-wrap gap-2">
        {SCENARIOS.map(s => (
          <button
            key={s.id}
            type="button"
            onClick={() => setKind(s.id)}
            className={`px-3.5 py-2 rounded-xl text-xs font-semibold border ${
              kind === s.id ? 'border-cyan-400 bg-cyan-400/15 text-cyan-300' : 'border-white/10 bg-white/5 text-muted'
            }`}
          >
            {s.label}
          </button>
        ))}
      </div>

      <div className="card p-5 flex flex-wrap gap-6 items-center text-xs">
        <label className="flex items-center gap-2">
          <span>Replicas: {replicas}</span>
          <input type="range" min={1} max={6} value={replicas} onChange={e => setReplicas(Number(e.target.value))} />
        </label>
        <label className="flex items-center gap-2 cursor-pointer">
          <input type="checkbox" checked={autoRollback} onChange={e => setAutoRollback(e.target.checked)} />
          <span>Automated Canary Rollback</span>
        </label>
        <label className="flex items-center gap-2 cursor-pointer">
          <input type="checkbox" checked={hasPdb} onChange={e => setHasPdb(e.target.checked)} />
          <span>PodDisruptionBudget (PDB)</span>
        </label>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
        <div className="card p-4">
          <div className="text-xs text-muted">Availability Achieved</div>
          <div className="text-2xl font-bold text-emerald-400">{res.availabilityPct}%</div>
        </div>
        <div className="card p-4">
          <div className="text-xs text-muted">Error Budget Burned</div>
          <div className="text-2xl font-bold text-amber-400">{res.errorBudgetBurnedPct}%</div>
        </div>
        <div className="card p-4">
          <div className="text-xs text-muted">Auto-Mitigated</div>
          <div className={`text-2xl font-bold ${res.autoMitigated ? 'text-emerald-400' : 'text-rose-400'}`}>
            {res.autoMitigated ? 'Yes' : 'No'}
          </div>
        </div>
      </div>

      <div className="card p-5 space-y-3">
        <h2 className="font-semibold">{res.title}</h2>
        <p className="text-sm text-muted">{res.summary}</p>
        <div className="space-y-2 pt-2">
          {res.timeline.map((ev, i) => (
            <div key={i} className="p-3 rounded-lg bg-white/5 border border-white/10 text-xs flex justify-between">
              <div>
                <span className="font-bold text-sky-400 mr-2">T+{ev.minute}m</span>
                <span className="font-semibold mr-2">[{ev.actor}]</span>
                <span>{ev.event}</span>
              </div>
              <span className="uppercase text-[10px] chip">{ev.severity}</span>
            </div>
          ))}
        </div>
      </div>
    </div>
  )
}
