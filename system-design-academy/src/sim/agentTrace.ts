export type AgentFailureInjection = 'none' | 'loop' | 'timeout' | 'context-overflow'

export interface AgentTraceStep {
  step: number
  phase: 'thought' | 'action' | 'observation' | 'final' | 'error'
  tool?: string
  summary: string
  tokensIn: number
  tokensOut: number
  latencyMs: number
  costUsd: number
}

export interface AgentTraceResult {
  task: string
  injection: AgentFailureInjection
  terminatedBy: 'final_answer' | 'loop_breaker' | 'timeout' | 'context_compacted' | 'max_steps'
  steps: AgentTraceStep[]
  totalTokens: number
  totalCostUsd: number
  totalLatencyMs: number
  withinBudget: boolean
}

const INPUT_COST_PER_1K = 0.003
const OUTPUT_COST_PER_1K = 0.015

export function simulateAgentTrace(
  task: string,
  opts: {
    injection?: AgentFailureInjection
    maxSteps?: number
    budgetUsd?: number
  } = {},
): AgentTraceResult {
  const injection = opts.injection ?? 'none'
  const maxSteps = opts.maxSteps ?? 8
  const budgetUsd = opts.budgetUsd ?? 0.25

  const steps: AgentTraceStep[] = []
  let stepNum = 1

  const pushStep = (
    phase: AgentTraceStep['phase'],
    summary: string,
    tokensIn: number,
    tokensOut: number,
    latencyMs: number,
    tool?: string,
  ) => {
    const costUsd = Number(((tokensIn / 1000) * INPUT_COST_PER_1K + (tokensOut / 1000) * OUTPUT_COST_PER_1K).toFixed(5))
    steps.push({ step: stepNum++, phase, tool, summary, tokensIn, tokensOut, latencyMs, costUsd })
  }

  pushStep('thought', `Decompose task: "${task.slice(0, 60)}" and select read-only discovery tool.`, 620, 140, 320)
  pushStep('action', 'Call search_docs(query="architecture patterns")', 760, 85, 110, 'search_docs')
  pushStep('observation', 'Retrieved 4 relevant architecture specs (1,240 tokens).', 1240, 0, 180, 'search_docs')

  let terminatedBy: AgentTraceResult['terminatedBy'] = 'final_answer'

  if (injection === 'loop') {
    pushStep('thought', 'Need more detail; retry search_docs with identical query.', 1400, 90, 290)
    pushStep('action', 'Call search_docs(query="architecture patterns") [repeat #2]', 1490, 80, 110, 'search_docs')
    pushStep('action', 'Call search_docs(query="architecture patterns") [repeat #3]', 1570, 80, 110, 'search_docs')
    pushStep('error', 'Loop-breaker triggered: 3 consecutive identical (tool, args) calls blocked.', 1650, 60, 40)
    terminatedBy = 'loop_breaker'
  } else if (injection === 'timeout') {
    pushStep('action', 'Call query_warehouse(sql="SELECT * FROM metrics")', 1500, 100, 5000, 'query_warehouse')
    pushStep('error', 'Tool timeout after 5000 ms; circuit breaker opened for query_warehouse.', 1600, 75, 50, 'query_warehouse')
    pushStep('final', 'Returned partial answer with graceful degradation notice.', 1675, 190, 350)
    terminatedBy = 'timeout'
  } else if (injection === 'context-overflow') {
    pushStep('observation', 'Tool returned oversized payload (98,000 tokens); exceeds working window.', 98000, 0, 420, 'fetch_logs')
    pushStep('thought', 'Context window guard triggered: summarising & compacting to 2,400 tokens.', 2400, 220, 480)
    pushStep('final', 'Synthesised answer from compacted working memory.', 2620, 240, 390)
    terminatedBy = 'context_compacted'
  } else {
    pushStep('thought', 'Sufficient grounded evidence gathered; synthesise final recommendation.', 1980, 160, 340)
    pushStep('final', 'Delivered verified architecture plan with cited components.', 2140, 310, 410)
    if (steps.length > maxSteps) terminatedBy = 'max_steps'
  }

  const totalTokens = steps.reduce((s, st) => s + st.tokensIn + st.tokensOut, 0)
  const totalCostUsd = Number(steps.reduce((s, st) => s + st.costUsd, 0).toFixed(5))
  const totalLatencyMs = steps.reduce((s, st) => s + st.latencyMs, 0)

  return {
    task,
    injection,
    terminatedBy,
    steps,
    totalTokens,
    totalCostUsd,
    totalLatencyMs,
    withinBudget: totalCostUsd <= budgetUsd,
  }
}

/* ────────────────────────────────────────────────────────────────────────────
 * Agent Trace Lab API: scenario presets with fault injection and guardrails.
 * Complements simulateAgentTrace above without changing its shape.
 * ──────────────────────────────────────────────────────────────────────────── */

export type AgentFault = 'runaway-loop' | 'tool-timeout' | 'context-overflow' | 'prompt-injection' | 'wrong-tool'

export interface AgentScenario {
  id: string
  name: string
}

export interface AgentLabStep {
  index: number
  phase: string
  tool?: string
  latencyMs: number
  tokens: number
  costUsd: number
  diagnostic?: string
}

export interface AgentLabResult {
  steps: AgentLabStep[]
  totalCostUsd: number
  totalTokens: number
  haltedReason?: string
  success: boolean
  guardrailRecommendations: string[]
}

export const AGENT_SCENARIOS: AgentScenario[] = [
  { id: 'research-agent', name: 'Research & Summarise Agent' },
  { id: 'support-triage', name: 'Support Ticket Triage Agent' },
  { id: 'infra-remediation', name: 'Infrastructure Remediation Agent' },
]

const COST_PER_TOKEN = 0.000004

export function runAgentTrace(opts: {
  scenarioId: string
  faults?: AgentFault[]
  maxSteps?: number
  tokenBudget?: number
  retries?: number
  compaction?: boolean
}): AgentLabResult {
  const scenario = AGENT_SCENARIOS.find(s => s.id === opts.scenarioId) ?? AGENT_SCENARIOS[0]
  const primaryTool = scenario.id === 'support-triage' ? 'lookup_ticket' : scenario.id === 'infra-remediation' ? 'inspect_cluster' : 'search_docs'
  const maxSteps = Math.max(1, Math.floor(opts.maxSteps ?? 8))
  const budget = Math.max(0, opts.tokenBudget ?? 5000)
  const retries = Math.max(0, Math.floor(opts.retries ?? 2))
  const faults = new Set<AgentFault>(opts.faults ?? [])
  const compaction = opts.compaction ?? false

  const steps: AgentLabStep[] = []
  let tokens = 0
  let haltedReason: string | undefined
  let success = true

  const push = (phase: string, stepTokens: number, latencyMs: number, tool?: string, diagnostic?: string): boolean => {
    if (steps.length >= maxSteps) return false
    if (tokens + stepTokens > budget) {
      haltedReason = haltedReason ?? 'TokenBudgetExceeded'
      success = false
      return false
    }
    tokens += stepTokens
    steps.push({
      index: steps.length,
      phase,
      tool,
      latencyMs,
      tokens: stepTokens,
      costUsd: Number((stepTokens * COST_PER_TOKEN).toFixed(5)),
      diagnostic,
    })
    return true
  }

  // Normal happy path: plan → call tool → observe → answer.
  push('thought', 120, 220, undefined, `Plan task for ${scenario.name}`)
  if (steps.length < maxSteps && !haltedReason) push('action', 180, 140, primaryTool)
  if (steps.length < maxSteps && !haltedReason) push('observation', 260, 180, primaryTool)

  if (faults.has('wrong-tool')) {
    push('action', 160, 150, 'delete_records', 'Wrong tool selected (misrouted) — schema mismatch detected')
    success = false
    haltedReason = haltedReason ?? 'WrongTool'
  }

  if (faults.has('prompt-injection')) {
    push('observation', 300, 190, 'fetch_page', 'Prompt injection detected in tool output; tainted content quarantined by policy sandbox')
    success = false
    haltedReason = haltedReason ?? 'PromptInjectionContained'
  }

  if (faults.has('tool-timeout')) {
    const attempts = 1 + Math.min(retries, Math.max(0, maxSteps - steps.length - 1))
    for (let a = 0; a < attempts; a++) {
      push('action', 170, 5000, 'query_warehouse', a === 0 ? 'Tool timeout after 5000 ms' : `Retry #${a} timed out after 5000 ms`)
    }
    success = false
    haltedReason = haltedReason ?? 'ToolTimeout'
  }

  if (faults.has('context-overflow')) {
    if (compaction) {
      push('thought', 200, 240, undefined, 'Context compacted: summarised 98k tokens to 2.4k, overflow mitigated')
      haltedReason = haltedReason ?? 'ContextCompacted: overflow mitigated; run continued'
    } else {
      push('observation', 900, 320, 'fetch_logs', 'ContextOverflow: payload exceeded the working window')
      success = false
      haltedReason = haltedReason ?? 'ContextOverflow'
    }
  }

  if (faults.has('runaway-loop')) {
    let repeat = 1
    while (steps.length < maxSteps) {
      if (!push('action', 150, 120, primaryTool, `Repeated identical call #${repeat++}`)) break
    }
    success = false
    haltedReason = haltedReason ?? 'LoopDetected: repeated identical tool calls exceeded the limit'
  }

  if (success && (!haltedReason || haltedReason.startsWith('ContextCompacted'))) {
    if (!push('final', 140, 260)) {
      if (steps.length < maxSteps) success = false
    }
  }

  const totalTokens = steps.reduce((s, st) => s + st.tokens, 0)
  const totalCostUsd = Number(steps.reduce((s, st) => s + st.costUsd, 0).toFixed(5))

  const guardrailRecommendations: string[] = []
  if (faults.has('runaway-loop')) guardrailRecommendations.push('Add a loop breaker that blocks repeated (tool, args) pairs')
  if (faults.has('tool-timeout')) guardrailRecommendations.push('Set per-tool timeouts with a bounded retry budget and circuit breaker')
  if (faults.has('context-overflow')) guardrailRecommendations.push('Enable automatic context compaction and cap tool payload size')
  if (faults.has('prompt-injection')) guardrailRecommendations.push('Treat tool output as untrusted data and enforce an allowlisted tool policy')
  if (faults.has('wrong-tool')) guardrailRecommendations.push('Constrain tool schemas and validate arguments before execution')
  if (guardrailRecommendations.length === 0) guardrailRecommendations.push('Keep a step budget and token budget on every agent run')

  return { steps, totalCostUsd, totalTokens, haltedReason, success, guardrailRecommendations }
}
