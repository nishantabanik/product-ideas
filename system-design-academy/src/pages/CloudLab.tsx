import { useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { CheckCircle2, Cloud, ShieldAlert } from 'lucide-react'
import {
  applyCloudAction,
  CLOUD_SCENARIOS,
  runCloudScenario,
  startCloudScenario,
  type CloudLabState,
  type CloudScenarioKind,
} from '../sim/cloudScenarios'
import BrownfieldAndSaGate from '../features/proof-platform/BrownfieldAndSaGate'
import { PROOF_PLATFORM_FLAGS } from '../features/proof-platform/config'

const SCENARIOS: { id: CloudScenarioKind; label: string; level: string; summary: string; goal: string }[] = [
  { id: 'rollout', label: 'Canary Rollout', level: 'Basic', summary: 'A new release is throwing 5xx errors during progressive traffic shift.', goal: 'Keep availability >= 99.9% by enabling Automated Canary Rollback.' },
  { id: 'node-loss', label: 'AZ / Node Loss', level: 'Basic', summary: 'One Availability Zone goes dark and pods must reschedule safely.', goal: 'Run >= 3 replicas with a PodDisruptionBudget (PDB) enabled.' },
  { id: 'slo-burn', label: 'SLO Error-Budget Burn', level: 'Intermediate', summary: 'Multi-window burn-rate alerts detect rapid monthly error-budget depletion.', goal: 'Scale replicas + enable rollback so error budget burn stays low.' },
  { id: 'terraform-drift', label: 'Terraform Drift', level: 'Advanced', summary: 'Manual console edits diverged live infra from GitOps Terraform state.', goal: 'Detect drift early and remediate via PR before next apply.' },
]

const INCIDENT_DIFFICULTY: Record<string, { level: string; summary: string }> = {
  'canary-rollout': { level: 'Basic', summary: 'Bad canary deploy spiking HTTP 500s — pick the safe rollback action.' },
  'node-loss': { level: 'Basic', summary: 'Worker node failure — cordon, drain, and reschedule safely.' },
  'slo-burn': { level: 'Intermediate', summary: 'Fast SLO burn — shed low-priority traffic and scale replicas.' },
  'terraform-drift': { level: 'Advanced', summary: 'Out-of-band security group drift — open remediation PR.' },
  'incident-timeline': { level: 'Advanced', summary: 'Full multi-actor outage — page on-call and restore SLA.' },
}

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
  const activeKind = SCENARIOS.find(s => s.id === kind) ?? SCENARIOS[0]
  const res = runCloudScenario(kind, { replicas, hasAutoRollback: autoRollback, hasPdb })

  return (
    <div className="max-w-[1360px] mx-auto px-4 py-6 space-y-5">
      <div className="flex flex-wrap items-center gap-3 border-b border-line pb-4">
        <Cloud className="text-accent" size={22} />
        <div>
          <h1 className="font-display text-2xl font-bold">Cloud Scenario &amp; Incident Workbench</h1>
          <p className="text-sm text-muted">
            Practice real-world SRE &amp; Cloud Architect incident response: triage live alerts, tune Kubernetes/Terraform safeguards, and pass SLA targets.
          </p>
        </div>
      </div>

      <div className="grid sm:grid-cols-3 gap-2 text-xs">
        <div className="card p-2.5 bg-surface-2/60">
          <span className="font-semibold text-accent">Step 1 · Pick an Incident</span>
          <div className="text-muted mt-0.5">Choose a Basic → Advanced incident on the left sidebar.</div>
        </div>
        <div className="card p-2.5 bg-surface-2/60">
          <span className="font-semibold text-accent">Step 2 · Execute Runbook</span>
          <div className="text-muted mt-0.5">Pick the safe mitigation action before the SLA timer expires.</div>
        </div>
        <div className="card p-2.5 bg-surface-2/60">
          <span className="font-semibold text-accent">Step 3 · Tune Resilience</span>
          <div className="text-muted mt-0.5">Adjust replicas, Auto-Rollback, and PDB to hit 99.9%+ availability.</div>
        </div>
      </div>

      <div className="grid lg:grid-cols-[320px_1fr] gap-6 items-start">
        <aside className="card p-3 space-y-3 lg:sticky lg:top-20" aria-label="Cloud incidents and simulators">
          <div className="text-xs font-semibold uppercase tracking-wider text-muted px-1">Live Incident Runbooks</div>
          <div className="space-y-1.5">
            {CLOUD_SCENARIOS.map(s => {
              const meta = INCIDENT_DIFFICULTY[s.id] ?? { level: 'Intermediate', summary: '' }
              const active = s.id === runbook.scenarioId
              return (
                <button
                  key={s.id}
                  type="button"
                  onClick={() => setRunbook(startCloudScenario(s.id))}
                  className={`w-full text-left p-2.5 rounded-lg border transition ${active ? 'border-accent bg-accent/10' : 'border-line/60 hover:bg-surface-2'}`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-semibold text-xs">{s.title}</span>
                    <span className="chip text-[10px]">{meta.level}</span>
                  </div>
                  <p className="text-[11px] text-muted mt-1 leading-snug">{meta.summary}</p>
                </button>
              )
            })}
          </div>

          <div className="text-xs font-semibold uppercase tracking-wider text-muted px-1 pt-2 border-t border-line">Infrastructure Simulators</div>
          <div className="space-y-1.5">
            {SCENARIOS.map(s => {
              const active = kind === s.id
              return (
                <button
                  key={s.id}
                  type="button"
                  onClick={() => setKind(s.id)}
                  className={`w-full text-left p-2.5 rounded-lg border transition ${active ? 'border-accent bg-accent/10' : 'border-line/60 hover:bg-surface-2'}`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-semibold text-xs">{s.label}</span>
                    <span className="chip text-[10px]">{s.level}</span>
                  </div>
                  <p className="text-[11px] text-muted mt-1 leading-snug">{s.summary}</p>
                </button>
              )
            })}
          </div>
        </aside>

        <div className="space-y-6 min-w-0">
          <section className="card p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-line pb-3">
              <div>
                <div className="flex items-center gap-2">
                  <span className="chip text-[10px]">Incident Runbook</span>
                  <span className="text-xs font-mono text-muted">SLA: {activeSpec.slaSeconds}s</span>
                </div>
                <h2 className="text-lg font-semibold mt-1">{activeSpec.title}</h2>
                <p className="text-xs text-muted">{INCIDENT_DIFFICULTY[activeSpec.id]?.summary}</p>
              </div>
              <button type="button" className="btn btn-ghost text-xs" onClick={() => setRunbook(startCloudScenario(runbook.scenarioId))}>
                Restart Scenario
              </button>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-sm">
              <div className="card p-2.5 bg-surface-2/40"><div className="text-xs text-muted">Error rate</div><b>{runbook.errorRatePct}%</b></div>
              <div className="card p-2.5 bg-surface-2/40"><div className="text-xs text-muted">p95 latency</div><b>{runbook.p95Ms} ms</b></div>
              <div className="card p-2.5 bg-surface-2/40"><div className="text-xs text-muted">SLO burn rate</div><b>{runbook.burnRate}x</b></div>
              <div className="card p-2.5 bg-surface-2/40"><div className="text-xs text-muted">Remediation score</div><b>{runbook.score}/100</b></div>
            </div>

            <div className="flex flex-wrap gap-2">
              {runbook.actions.map(action => (
                <button
                  key={action.id}
                  type="button"
                  className="btn btn-primary text-xs !py-1.5"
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
            {runbook.resolved && (
              <div className="flex items-center gap-2 text-sm text-good font-medium">
                <CheckCircle2 size={16} /> Incident mitigated · score {runbook.score}/100
              </div>
            )}
          </section>

          <section className="card p-5 space-y-4">
            <div className="border-b border-line pb-3">
              <div className="flex items-center gap-2">
                <span className="chip text-[10px]">{activeKind.level}</span>
                <span className="text-xs text-muted">Goal: {activeKind.goal}</span>
              </div>
              <h2 className="text-lg font-semibold mt-1">{activeKind.label} Simulator</h2>
            </div>

            <div className="flex flex-wrap gap-6 items-center text-xs bg-surface-2/50 p-3 rounded-lg">
              <label className="flex items-center gap-2">
                <span>Replicas: <b>{replicas}</b></span>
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
                <div className={`text-2xl font-bold flex items-center gap-1.5 ${res.autoMitigated ? 'text-emerald-400' : 'text-rose-400'}`}>
                  {!res.autoMitigated && <ShieldAlert size={18} />}
                  {res.autoMitigated ? 'Yes' : 'No'}
                </div>
              </div>
            </div>

            <div className="space-y-2">
              <h3 className="font-semibold text-sm">{res.title}</h3>
              <p className="text-xs text-muted">{res.summary}</p>
              <div className="space-y-2 pt-1">
                {res.timeline.map((ev, i) => (
                  <div key={i} className="p-3 rounded-lg bg-surface-2/60 border border-line text-xs flex justify-between gap-2">
                    <div>
                      <span className="font-bold text-accent mr-2">T+{ev.minute}m</span>
                      <span className="font-semibold mr-2">[{ev.actor}]</span>
                      <span>{ev.event}</span>
                    </div>
                    <span className="uppercase text-[10px] chip shrink-0">{ev.severity}</span>
                  </div>
                ))}
              </div>
            </div>
          </section>

          {PROOF_PLATFORM_FLAGS.saGateAndDossier && <BrownfieldAndSaGate />}
        </div>
      </div>
    </div>
  )
}
