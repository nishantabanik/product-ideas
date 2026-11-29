import { useState } from 'react'
import { AGENT_SCENARIOS, runAgentTrace, type AgentFault } from '../sim/agentTrace'

const FAULT_OPTIONS: Array<{ id: AgentFault; label: string }> = [
  { id: 'runaway-loop', label: 'Runaway Tool Loop' },
  { id: 'tool-timeout', label: 'Downstream Tool Timeout' },
  { id: 'context-overflow', label: 'Context Window Overflow' },
  { id: 'prompt-injection', label: 'Indirect Prompt Injection' },
  { id: 'wrong-tool', label: 'Wrong Tool Selection' },
]

export default function AgentLab() {
  const [scenarioId, setScenarioId] = useState(AGENT_SCENARIOS[0]?.id ?? 'research-agent')
  const [faults, setFaults] = useState<AgentFault[]>([])
  const [maxSteps, setMaxSteps] = useState(8)
  const [tokenBudget, setTokenBudget] = useState(5000)
  const [retries, setRetries] = useState(2)
  const [compaction, setCompaction] = useState(false)

  const trace = runAgentTrace({ scenarioId, faults, maxSteps, tokenBudget, retries, compaction })

  const toggleFault = (fault: AgentFault) => {
    setFaults(prev => (prev.includes(fault) ? prev.filter(f => f !== fault) : [...prev, fault]))
  }

  return (
    <div className="max-w-5xl mx-auto px-4 py-8 space-y-6">
      <div>
        <span className="chip text-xs">P1 Agentic AI Lab</span>
        <h1 className="text-3xl font-bold mt-2">Agent Trace &amp; Fault Injection Lab</h1>
        <p className="text-sm text-muted mt-1">
          Inspect Thought / Action / Observation trajectories, inject loops, timeouts, context overflows, prompt injections, or wrong tools, and track cost per task.
        </p>
      </div>

      <div className="card p-5 space-y-4">
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          <label className="text-xs space-y-1">
            <span className="font-semibold">Scenario</span>
            <select
              value={scenarioId}
              onChange={e => setScenarioId(e.target.value)}
              className="w-full px-3 py-2 rounded-lg bg-black/30 border border-white/15 text-sm"
            >
              {AGENT_SCENARIOS.map(sc => (
                <option key={sc.id} value={sc.id}>{sc.name}</option>
              ))}
            </select>
          </label>
          <div className="grid grid-cols-3 gap-2 text-xs">
            <label className="space-y-1">
              <span className="font-semibold">Max Steps</span>
              <input
                type="number"
                min={1}
                max={20}
                value={maxSteps}
                onChange={e => setMaxSteps(Number(e.target.value))}
                className="w-full px-2 py-1.5 rounded bg-black/30 border border-white/15 text-sm"
              />
            </label>
            <label className="space-y-1">
              <span className="font-semibold">Token Budget</span>
              <input
                type="number"
                min={0}
                step={500}
                value={tokenBudget}
                onChange={e => setTokenBudget(Number(e.target.value))}
                className="w-full px-2 py-1.5 rounded bg-black/30 border border-white/15 text-sm"
              />
            </label>
            <label className="space-y-1">
              <span className="font-semibold">Retries</span>
              <input
                type="number"
                min={0}
                max={5}
                value={retries}
                onChange={e => setRetries(Number(e.target.value))}
                className="w-full px-2 py-1.5 rounded bg-black/30 border border-white/15 text-sm"
              />
            </label>
          </div>
        </div>

        <div className="flex flex-wrap gap-3 text-xs">
          {FAULT_OPTIONS.map(opt => (
            <label key={opt.id} className="flex items-center gap-1.5 cursor-pointer px-2.5 py-1.5 rounded border border-white/10 bg-white/5">
              <input
                type="checkbox"
                checked={faults.includes(opt.id)}
                onChange={() => toggleFault(opt.id)}
              />
              <span>{opt.label}</span>
            </label>
          ))}
          <label className="flex items-center gap-1.5 cursor-pointer px-2.5 py-1.5 rounded border border-sky-400/30 bg-sky-400/10">
            <input
              type="checkbox"
              checked={compaction}
              onChange={e => setCompaction(e.target.checked)}
            />
            <span>Context Compaction Mitigation</span>
          </label>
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
          <div key={st.index} className="p-3 rounded-lg bg-white/5 border border-white/10 text-xs flex flex-wrap justify-between gap-2">
            <div>
              <span className="font-bold uppercase mr-2 text-sky-400">#{st.index + 1} {st.phase}</span>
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
  )
}
