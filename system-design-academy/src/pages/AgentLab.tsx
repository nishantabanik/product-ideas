import { useState } from 'react'
import { Bot } from 'lucide-react'
import { AGENT_SCENARIOS, runAgentTrace, type AgentFault } from '../sim/agentTrace'

const FAULT_OPTIONS: Array<{ id: AgentFault; label: string; hint: string }> = [
  { id: 'runaway-loop', label: 'Runaway Tool Loop', hint: 'Agent repeats failing tool calls until step/budget cap.' },
  { id: 'tool-timeout', label: 'Downstream Tool Timeout', hint: 'External API hangs; tests retry backoff.' },
  { id: 'context-overflow', label: 'Context Window Overflow', hint: 'Long tool outputs exceed context without compaction.' },
  { id: 'prompt-injection', label: 'Indirect Prompt Injection', hint: 'Untrusted retrieved text attempts to hijack tool calls.' },
  { id: 'wrong-tool', label: 'Wrong Tool Selection', hint: 'Planner invokes a destructive or irrelevant tool.' },
]

const SCENARIO_META: Record<string, { level: string; summary: string }> = {
  'research-agent': { level: 'Basic', summary: 'Multi-step web/doc search & synthesis agent — test token budgets and loops.' },
  'support-triage': { level: 'Intermediate', summary: 'Customer ticket classifier & refund tool agent — test wrong-tool & injection guards.' },
  'infra-remediation': { level: 'Advanced', summary: 'Production incident auto-remediation agent — test timeouts, compaction, and safety caps.' },
}

export default function AgentLab() {
  const [scenarioId, setScenarioId] = useState(AGENT_SCENARIOS[0]?.id ?? 'research-agent')
  const [faults, setFaults] = useState<AgentFault[]>([])
  const [maxSteps, setMaxSteps] = useState(8)
  const [tokenBudget, setTokenBudget] = useState(5000)
  const [retries, setRetries] = useState(2)
  const [compaction, setCompaction] = useState(false)

  const trace = runAgentTrace({ scenarioId, faults, maxSteps, tokenBudget, retries, compaction })
  const activeMeta = SCENARIO_META[scenarioId] ?? { level: 'Standard', summary: '' }

  const toggleFault = (fault: AgentFault) => {
    setFaults(prev => (prev.includes(fault) ? prev.filter(f => f !== fault) : [...prev, fault]))
  }

  return (
    <div className="max-w-[1360px] mx-auto px-4 py-6 space-y-5">
      <div className="flex flex-wrap items-center gap-3 border-b border-line pb-4">
        <Bot className="text-accent" size={22} />
        <div>
          <h1 className="font-display text-2xl font-bold">Agent Trace &amp; Fault Injection Workbench</h1>
          <p className="text-sm text-muted">
            Debug Thought / Action / Observation trajectories, inject runaway loops or prompt injections, and tune step &amp; token guardrails.
          </p>
        </div>
      </div>

      <div className="grid sm:grid-cols-3 gap-2 text-xs">
        <div className="card p-2.5 bg-surface-2/60">
          <span className="font-semibold text-accent">Step 1 · Pick an Agent</span>
          <div className="text-muted mt-0.5">Choose a Basic → Advanced agent workflow on the left sidebar.</div>
        </div>
        <div className="card p-2.5 bg-surface-2/60">
          <span className="font-semibold text-accent">Step 2 · Inject Faults</span>
          <div className="text-muted mt-0.5">Toggle runaway loops, timeouts, context overflow, or prompt injection.</div>
        </div>
        <div className="card p-2.5 bg-surface-2/60">
          <span className="font-semibold text-accent">Step 3 · Tune Guardrails</span>
          <div className="text-muted mt-0.5">Cap max steps, token budget, and enable Context Compaction to recover.</div>
        </div>
      </div>

      <div className="grid lg:grid-cols-[320px_1fr] gap-6 items-start">
        <aside className="card p-3 space-y-3 lg:sticky lg:top-20" aria-label="Agent scenarios and guardrails">
          <div className="text-xs font-semibold uppercase tracking-wider text-muted px-1">Agent Scenarios</div>
          <div className="space-y-1.5">
            {AGENT_SCENARIOS.map(sc => {
              const meta = SCENARIO_META[sc.id] ?? { level: 'Standard', summary: '' }
              const active = sc.id === scenarioId
              return (
                <button
                  key={sc.id}
                  type="button"
                  onClick={() => setScenarioId(sc.id)}
                  className={`w-full text-left p-3 rounded-lg border transition ${active ? 'border-accent bg-accent/10' : 'border-line/60 hover:bg-surface-2'}`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-semibold text-xs">{sc.name}</span>
                    <span className="chip text-[10px]">{meta.level}</span>
                  </div>
                  <p className="text-[11px] text-muted mt-1 leading-snug">{meta.summary}</p>
                </button>
              )
            })}
          </div>

          <div className="pt-2 border-t border-line space-y-2.5 text-xs">
            <div className="text-xs font-semibold uppercase tracking-wider text-muted px-1">Guardrail Limits</div>
            <label className="block space-y-1 px-1">
              <span className="font-semibold">Max Steps</span>
              <input
                type="number"
                min={1}
                max={20}
                value={maxSteps}
                onChange={e => setMaxSteps(Number(e.target.value))}
                className="w-full px-2 py-1.5 rounded bg-surface-2 border border-line text-sm"
              />
            </label>
            <label className="block space-y-1 px-1">
              <span className="font-semibold">Token Budget</span>
              <input
                type="number"
                min={0}
                step={500}
                value={tokenBudget}
                onChange={e => setTokenBudget(Number(e.target.value))}
                className="w-full px-2 py-1.5 rounded bg-surface-2 border border-line text-sm"
              />
            </label>
            <label className="block space-y-1 px-1">
              <span className="font-semibold">Retries</span>
              <input
                type="number"
                min={0}
                max={5}
                value={retries}
                onChange={e => setRetries(Number(e.target.value))}
                className="w-full px-2 py-1.5 rounded bg-surface-2 border border-line text-sm"
              />
            </label>
          </div>
        </aside>

        <div className="space-y-5 min-w-0">
          <div className="card p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-line pb-3">
              <div>
                <span className="chip text-[10px]">{activeMeta.level}</span>
                <h2 className="text-lg font-semibold mt-1">{AGENT_SCENARIOS.find(s => s.id === scenarioId)?.name}</h2>
                <p className="text-xs text-muted">{activeMeta.summary}</p>
              </div>
              <label className="flex items-center gap-1.5 cursor-pointer px-3 py-1.5 rounded border border-accent/40 bg-accent/10 text-xs">
                <input type="checkbox" checked={compaction} onChange={e => setCompaction(e.target.checked)} />
                <span>Context Compaction Mitigation</span>
              </label>
            </div>

            <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-2 text-xs">
              {FAULT_OPTIONS.map(opt => (
                <label key={opt.id} className="flex items-start gap-2 cursor-pointer p-2.5 rounded border border-line bg-surface-2/40 hover:bg-surface-2">
                  <input type="checkbox" className="mt-0.5" checked={faults.includes(opt.id)} onChange={() => toggleFault(opt.id)} />
                  <div>
                    <div className="font-medium">{opt.label}</div>
                    <div className="text-[11px] text-muted">{opt.hint}</div>
                  </div>
                </label>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
            <div className="card p-4">
              <div className="text-xs text-muted">Outcome</div>
              <div className={`text-sm font-bold ${trace.success ? 'text-emerald-400' : 'text-rose-400'}`}>
                {trace.haltedReason ?? 'Completed'}
              </div>
            </div>
            <div className="card p-4">
              <div className="text-xs text-muted">Total Tokens</div>
              <div className="text-lg font-bold">{trace.totalTokens.toLocaleString()}</div>
            </div>
            <div className="card p-4">
              <div className="text-xs text-muted">Cost Per Task</div>
              <div className="text-lg font-bold text-emerald-400">
                ${trace.totalCostUsd.toFixed(5)}
              </div>
            </div>
            <div className="card p-4">
              <div className="text-xs text-muted">Steps Executed</div>
              <div className="text-lg font-bold">{trace.steps.length} / {maxSteps}</div>
            </div>
          </div>

          <div className="card p-5 space-y-2">
            <h2 className="font-semibold">Execution Trajectory ({trace.steps.length} steps)</h2>
            {trace.steps.map(st => (
              <div key={st.index} className="p-3 rounded-lg bg-surface-2/60 border border-line text-xs flex flex-wrap justify-between gap-2">
                <div>
                  <span className="font-bold uppercase mr-2 text-accent">#{st.index + 1} {st.phase}</span>
                  {st.tool && <span className="chip text-[10px] mr-2">{st.tool}</span>}
                  <span>{st.diagnostic ?? `${st.phase} step`}</span>
                </div>
                <div className="text-muted">
                  {st.tokens} tok · {st.latencyMs} ms · ${st.costUsd.toFixed(5)}
                </div>
              </div>
            ))}
          </div>

          <div className="card p-5 space-y-2">
            <h2 className="font-semibold text-sm">Guardrail Recommendations</h2>
            <ul className="list-disc pl-5 text-xs text-muted space-y-1">
              {trace.guardrailRecommendations.map((rec, i) => (
                <li key={i}>{rec}</li>
              ))}
            </ul>
          </div>
        </div>
      </div>
    </div>
  )
}
