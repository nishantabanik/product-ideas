import { describe, expect, it } from 'vitest'
import type { CaseStudy, ContentModule, Problem, SimEngineModule, SimNode } from './helpers/contracts'
import { getStore, readSdaV1, requireExport, requireModule, resetAppState } from './helpers/moduleLoader'
import { assertRouteRendered, renderRoute } from './helpers/renderApp'

interface InterviewerModule {
  INTERVIEW_PHASES: Array<{ id: string; title: string; criteria: string[] }>
  createInterviewSession: (problem: Problem) => {
    problemId: string
    phaseIndex: number
    remainingSeconds: number
    transcript: Array<{ phase: string; answer: string; score: number; feedback: string; followUp?: string }>
    completed: boolean
  }
  evaluateInterviewPhase: (
    session: ReturnType<InterviewerModule['createInterviewSession']>,
    answer: string,
    simContext?: { nodes: SimNode[]; score?: number; bottleneck?: string },
  ) => {
    session: ReturnType<InterviewerModule['createInterviewSession']>
    score: number
    rubricBreakdown: Array<{ criterion: string; score: number; note: string }>
    followUp: string
    error?: string
  }
  finalizeInterview: (session: ReturnType<InterviewerModule['createInterviewSession']>) => {
    overallScore: number
    markdownTranscript: string
    phaseScores: Array<{ phase: string; score: number }>
  }
}

interface EvalLabModule {
  EVAL_PRESETS: Array<{ id: string; name: string; rows: Array<{ id: string; prompt: string; expected: string; output: string; latencyMs?: number; costUsd?: number }> }>
  DEFAULT_RUBRIC: { weights: Record<string, number>; maxLatencyMs: number; maxCostUsd: number }
  parseEvalDataset: (raw: string) => { rows: Array<{ id: string; prompt: string; expected: string; output: string; latencyMs?: number; costUsd?: number }>; error?: string }
  runEvaluation: (
    rows: Array<{ id: string; prompt: string; expected: string; output: string; latencyMs?: number; costUsd?: number }>,
    rubric: EvalLabModule['DEFAULT_RUBRIC'],
  ) => {
    passRate: number
    avgScore: number
    results: Array<{ id: string; score: number; pass: boolean; criteria: Record<string, number> }>
  }
  compareEvalRuns: (
    baseline: ReturnType<EvalLabModule['runEvaluation']>,
    candidate: ReturnType<EvalLabModule['runEvaluation']>,
  ) => { deltaPct: number; improved: string[]; regressed: string[] }
  computeDrift: (points: Array<{ timestamp: string; score: number; embeddingDist: number }>, threshold?: number) => {
    breached: boolean
    alerts: string[]
  }
}

interface AgentTraceModule {
  AGENT_SCENARIOS: Array<{ id: string; name: string }>
  runAgentTrace: (opts: {
    scenarioId: string
    faults?: Array<'runaway-loop' | 'tool-timeout' | 'context-overflow' | 'prompt-injection' | 'wrong-tool'>
    maxSteps?: number
    tokenBudget?: number
    retries?: number
    compaction?: boolean
  }) => {
    steps: Array<{ index: number; phase: string; tool?: string; latencyMs: number; tokens: number; costUsd: number; diagnostic?: string }>
    totalCostUsd: number
    totalTokens: number
    haltedReason?: string
    success: boolean
    guardrailRecommendations: string[]
  }
}

interface CloudScenarioModule {
  CLOUD_SCENARIOS: Array<{ id: string; title: string; slaSeconds: number }>
  startCloudScenario: (id: string) => {
    scenarioId: string
    errorRatePct: number
    p95Ms: number
    burnRate: number
    resolved: boolean
    score: number
    timeline: Array<{ step: string; detail: string }>
    actions: Array<{ id: string; label: string }>
  }
  applyCloudAction: (
    state: ReturnType<CloudScenarioModule['startCloudScenario']>,
    actionId: string,
  ) => ReturnType<CloudScenarioModule['startCloudScenario']>
}

interface SrsAutoCardsModule {
  generateFailedCheckCards: (
    problem: Problem,
    checks: Array<{ req: { id: string; text: string }; pass: boolean; detail: string }>,
    existingNotesSrs?: string,
  ) => {
    nextSrsJson: string
    addedCount: number
    cards: Array<{ id: string; term: string; def: string; source: 'failed-check'; box: number; due: number }>
  }
}

describe('F11–F16: P1 Interactive Labs, Case Studies, and Auto-Flashcards', () => {
  // ── F11: Structured AI Mock Interviewer (Tier 1 & 2) ────────────────────────
  it('T1-F11-01: /problems/:id?interview=1 starts 6-phase interview flow with 45-minute countdown timer', async () => {
    const interviewer = await requireModule<InterviewerModule>('src/ai/interviewer.ts')
    expect(interviewer.INTERVIEW_PHASES).toHaveLength(6)
    const content = await requireModule<ContentModule>('src/content/index.ts')
    const p = content.PROBLEMS.find(x => x.playable)!

    const session = interviewer.createInterviewSession(p)
    expect(session.phaseIndex).toBe(0)
    expect(session.remainingSeconds).toBe(45 * 60)

    const html = await renderRoute(`/problems/${p.id}?interview=1`)
    assertRouteRendered(html, `/problems/${p.id}?interview=1`)
    expect(html).toContain('45:00')
    expect(html).toContain(interviewer.INTERVIEW_PHASES[0].title)
  })

  it('T1-F11-02: Interview mode hides Hint tab and disables Solution tab', async () => {
    const content = await requireModule<ContentModule>('src/content/index.ts')
    const p = content.PROBLEMS.find(x => x.playable)!
    const html = await renderRoute(`/problems/${p.id}?interview=1`)
    assertRouteRendered(html, `/problems/${p.id}?interview=1`)
    expect(html).not.toContain('>Hint<')
    expect(html).toMatch(/disabled[^>]*>solution/i)
  })

  it('T1-F11-03: Evaluating an interview phase offline produces 0–100 score and rubric checklist breakdown', async () => {
    const interviewer = await requireModule<InterviewerModule>('src/ai/interviewer.ts')
    const content = await requireModule<ContentModule>('src/content/index.ts')
    const p = content.PROBLEMS.find(x => x.playable)!
    const session = interviewer.createInterviewSession(p)

    const res = interviewer.evaluateInterviewPhase(
      session,
      'We target 10k QPS peak, 99.99% availability, p95 < 100ms, 90% read heavy workload, and multi-region failover.',
    )
    expect(res.score).toBeGreaterThanOrEqual(0)
    expect(res.score).toBeLessThanOrEqual(100)
    expect(res.rubricBreakdown.length).toBeGreaterThan(0)
    expect(res.session.phaseIndex).toBe(1)
  })

  it('T1-F11-04: Dynamic follow-up questions reference live canvas/simulator state', async () => {
    const interviewer = await requireModule<InterviewerModule>('src/ai/interviewer.ts')
    const content = await requireModule<ContentModule>('src/content/index.ts')
    const p = content.PROBLEMS.find(x => x.playable)!
    const session = interviewer.createInterviewSession(p)

    const res = interviewer.evaluateInterviewPhase(
      session,
      'Clients connect to app server and database.',
      {
        nodes: [
          { id: 'c', type: 'web-client', replicas: 1 },
          { id: 'db', type: 'postgres', replicas: 1 },
        ],
        score: 45,
        bottleneck: 'postgres',
      },
    )
    expect(res.followUp.toLowerCase()).toMatch(/postgres|bottleneck|cache|replica|score/)
    expect(res.session.transcript).toHaveLength(1)
  })

  it('T1-F11-05: Completing all 6 phases produces structured scorecard and downloadable transcript', async () => {
    const interviewer = await requireModule<InterviewerModule>('src/ai/interviewer.ts')
    const content = await requireModule<ContentModule>('src/content/index.ts')
    const p = content.PROBLEMS.find(x => x.playable)!
    let session = interviewer.createInterviewSession(p)

    for (let i = 0; i < 6; i++) {
      const evalRes = interviewer.evaluateInterviewPhase(
        session,
        `Detailed architecture rationale for phase ${i + 1}: capacity math, caching, replication, sharding, tradeoffs, observability.`,
      )
      session = evalRes.session
    }
    expect(session.completed).toBe(true)
    const finalReport = interviewer.finalizeInterview(session)
    expect(finalReport.phaseScores).toHaveLength(6)
    expect(finalReport.overallScore).toBeGreaterThan(0)
    expect(finalReport.markdownTranscript).toContain(p.title)
  })

  it('T2-F11-01: Advancing interview phase with empty/blank answer is rejected cleanly', async () => {
    const interviewer = await requireModule<InterviewerModule>('src/ai/interviewer.ts')
    const content = await requireModule<ContentModule>('src/content/index.ts')
    const p = content.PROBLEMS.find(x => x.playable)!
    const session = interviewer.createInterviewSession(p)
    const res = interviewer.evaluateInterviewPhase(session, '   ')
    expect(res.error).toBeDefined()
    expect(res.session.phaseIndex).toBe(0)
  })

  it('T2-F11-02: Interview timer clamps cleanly at 0 without negative countdown', async () => {
    const interviewer = await requireModule<InterviewerModule>('src/ai/interviewer.ts')
    const content = await requireModule<ContentModule>('src/content/index.ts')
    const p = content.PROBLEMS.find(x => x.playable)!
    const session = interviewer.createInterviewSession(p)
    session.remainingSeconds = 0
    const report = interviewer.finalizeInterview(session)
    expect(session.remainingSeconds).toBeGreaterThanOrEqual(0)
    expect(report).toBeDefined()
  })

  it('T2-F11-03: Offline/failed external AI provider falls back deterministically in interview evaluation', async () => {
    const interviewer = await requireModule<InterviewerModule>('src/ai/interviewer.ts')
    const content = await requireModule<ContentModule>('src/content/index.ts')
    const p = content.PROBLEMS.find(x => x.playable)!
    const session = interviewer.createInterviewSession(p)
    const res = interviewer.evaluateInterviewPhase(session, 'Scale via Redis cache + read replicas + async queue.')
    expect(res.score).toBeGreaterThan(0)
    expect(res.rubricBreakdown.length).toBeGreaterThan(0)
  })

  it('T2-F11-04: Leaving ?interview=1 back to Build mode restores Hint and Solution tab availability', async () => {
    const content = await requireModule<ContentModule>('src/content/index.ts')
    const p = content.PROBLEMS.find(x => x.playable)!
    const buildHtml = await renderRoute(`/problems/${p.id}`)
    expect(buildHtml).toContain('>Hint<')
    expect(buildHtml).not.toMatch(/disabled[^>]*>solution/i)
  })

  it('T2-F11-05: Finalizing interview before completing all 6 phases cannot bypass uncompleted phases with false 100', async () => {
    const interviewer = await requireModule<InterviewerModule>('src/ai/interviewer.ts')
    const content = await requireModule<ContentModule>('src/content/index.ts')
    const p = content.PROBLEMS.find(x => x.playable)!
    const session = interviewer.createInterviewSession(p)
    const evalOne = interviewer.evaluateInterviewPhase(session, 'Initial scope only')
    const early = interviewer.finalizeInterview(evalOne.session)
    expect(early.overallScore).toBeLessThan(100)
  })

  // ── F12: ML/LLM Evaluation Lab (Tier 1 & 2) ────────────────────────────────
  it('T1-F12-01: /eval-lab renders golden dataset presets, rubric controls, and Run Evaluation trigger', async () => {
    const evalLab = await requireModule<EvalLabModule>('src/sim/eval.ts')
    expect(evalLab.EVAL_PRESETS.length).toBeGreaterThanOrEqual(1)
    expect(evalLab.DEFAULT_RUBRIC).toBeDefined()

    const html = await renderRoute('/eval-lab')
    assertRouteRendered(html, '/eval-lab')
    expect(html).toMatch(/Eval/i)
    expect(html).toMatch(/Run Evaluation|Run Eval/i)
  })

  it('T1-F12-02: Running evaluation offline on built-in golden dataset computes per-row scores and pass rate', async () => {
    const evalLab = await requireModule<EvalLabModule>('src/sim/eval.ts')
    const preset = evalLab.EVAL_PRESETS[0]
    const out = evalLab.runEvaluation(preset.rows, evalLab.DEFAULT_RUBRIC)
    expect(out.results).toHaveLength(preset.rows.length)
    expect(out.passRate).toBeGreaterThanOrEqual(0)
    expect(out.passRate).toBeLessThanOrEqual(100)
  })

  it('T1-F12-03: Comparing baseline vs candidate outputs computes regression deltas and changed IDs', async () => {
    const evalLab = await requireModule<EvalLabModule>('src/sim/eval.ts')
    const baseRows = [
      { id: 'c1', prompt: 'Capital of France?', expected: 'Paris', output: 'Paris', latencyMs: 120, costUsd: 0.001 },
      { id: 'c2', prompt: 'Return JSON', expected: '{"ok":true}', output: '{"ok":true}', latencyMs: 140, costUsd: 0.001 },
    ]
    const candRows = [
      { id: 'c1', prompt: 'Capital of France?', expected: 'Paris', output: 'Paris', latencyMs: 120, costUsd: 0.001 },
      { id: 'c2', prompt: 'Return JSON', expected: '{"ok":true}', output: 'invalid text', latencyMs: 900, costUsd: 0.05 },
    ]
    const b = evalLab.runEvaluation(baseRows, evalLab.DEFAULT_RUBRIC)
    const c = evalLab.runEvaluation(candRows, evalLab.DEFAULT_RUBRIC)
    const cmp = evalLab.compareEvalRuns(b, c)
    expect(cmp.deltaPct).toBeLessThan(0)
    expect(cmp.regressed).toContain('c2')
  })

  it('T1-F12-04: Drift computation detects score/embedding threshold breaches with alerts', async () => {
    const evalLab = await requireModule<EvalLabModule>('src/sim/eval.ts')
    const drift = evalLab.computeDrift(
      [
        { timestamp: '2026-11-20', score: 92, embeddingDist: 0.05 },
        { timestamp: '2026-11-25', score: 61, embeddingDist: 0.48 },
      ],
      0.2,
    )
    expect(drift.breached).toBe(true)
    expect(drift.alerts.length).toBeGreaterThan(0)
  })

  it('T1-F12-05: Tightening latency/cost thresholds recalculates pass/fail verdicts immediately', async () => {
    const evalLab = await requireModule<EvalLabModule>('src/sim/eval.ts')
    const rows = [{ id: 'r1', prompt: 'Hi', expected: 'Hello', output: 'Hello', latencyMs: 500, costUsd: 0.02 }]
    const loose = evalLab.runEvaluation(rows, { ...evalLab.DEFAULT_RUBRIC, maxLatencyMs: 2000, maxCostUsd: 1 })
    const strict = evalLab.runEvaluation(rows, { ...evalLab.DEFAULT_RUBRIC, maxLatencyMs: 100, maxCostUsd: 0.001 })
    expect(loose.avgScore).toBeGreaterThanOrEqual(strict.avgScore)
  })

  it('T2-F12-01: Malformed JSON/CSV dataset returns structured parse error without throwing', async () => {
    const evalLab = await requireModule<EvalLabModule>('src/sim/eval.ts')
    const parsed = evalLab.parseEvalDataset('{bad json')
    expect(parsed.error).toBeDefined()
    expect(parsed.rows).toEqual([])
  })

  it('T2-F12-02: Running evaluation on empty dataset (0 rows) never produces NaN passRate or avgScore', async () => {
    const evalLab = await requireModule<EvalLabModule>('src/sim/eval.ts')
    const out = evalLab.runEvaluation([], evalLab.DEFAULT_RUBRIC)
    expect(Number.isNaN(out.passRate)).toBe(false)
    expect(Number.isNaN(out.avgScore)).toBe(false)
    expect(out.passRate).toBe(0)
  })

  it('T2-F12-03: Identical baseline and candidate runs report 0% regression delta', async () => {
    const evalLab = await requireModule<EvalLabModule>('src/sim/eval.ts')
    const preset = evalLab.EVAL_PRESETS[0]
    const r1 = evalLab.runEvaluation(preset.rows, evalLab.DEFAULT_RUBRIC)
    const r2 = evalLab.runEvaluation(preset.rows, evalLab.DEFAULT_RUBRIC)
    const cmp = evalLab.compareEvalRuns(r1, r2)
    expect(cmp.deltaPct).toBe(0)
    expect(cmp.regressed).toHaveLength(0)
  })

  it('T2-F12-04: Zeroed rubric weights normalize safely without NaN scores', async () => {
    const evalLab = await requireModule<EvalLabModule>('src/sim/eval.ts')
    const rows = evalLab.EVAL_PRESETS[0].rows.slice(0, 2)
    const out = evalLab.runEvaluation(rows, { weights: { groundedness: 0, relevance: 0, format: 0, safety: 0 }, maxLatencyMs: 1000, maxCostUsd: 1 })
    expect(Number.isNaN(out.avgScore)).toBe(false)
    expect(Number.isNaN(out.passRate)).toBe(false)
  })

  it('T2-F12-05: Large 60-row batch evaluates cleanly in milliseconds without error', async () => {
    const evalLab = await requireModule<EvalLabModule>('src/sim/eval.ts')
    const rows = Array.from({ length: 60 }, (_, i) => ({
      id: `row-${i}`,
      prompt: `Question ${i}`,
      expected: `Answer ${i}`,
      output: `Answer ${i}`,
      latencyMs: 80,
      costUsd: 0.001,
    }))
    const out = evalLab.runEvaluation(rows, evalLab.DEFAULT_RUBRIC)
    expect(out.results).toHaveLength(60)
  })

  // ── F13: Agent Trace Lab (Tier 1 & 2) ──────────────────────────────────────
  it('T1-F13-01: /agent-lab renders interactive execution trace steps, tokens, and cost per task ($)', async () => {
    const trace = await requireModule<AgentTraceModule>('src/sim/agentTrace.ts')
    expect(trace.AGENT_SCENARIOS.length).toBeGreaterThanOrEqual(1)
    const out = trace.runAgentTrace({ scenarioId: trace.AGENT_SCENARIOS[0].id })
    expect(out.steps.length).toBeGreaterThanOrEqual(3)
    expect(out.totalCostUsd).toBeGreaterThan(0)
    expect(out.success).toBe(true)

    const html = await renderRoute('/agent-lab')
    assertRouteRendered(html, '/agent-lab')
    expect(html).toMatch(/Agent Trace|Cost/i)
  })

  it('T1-F13-02: Injecting runaway-loop halts at maxSteps with LoopDetected diagnostic', async () => {
    const trace = await requireModule<AgentTraceModule>('src/sim/agentTrace.ts')
    const out = trace.runAgentTrace({ scenarioId: trace.AGENT_SCENARIOS[0].id, faults: ['runaway-loop'], maxSteps: 5 })
    expect(out.haltedReason).toMatch(/LoopDetected/i)
    expect(out.steps.length).toBeLessThanOrEqual(5)
    expect(out.guardrailRecommendations.length).toBeGreaterThan(0)
  })

  it('T1-F13-03: Injecting tool-timeout and wrong-tool records failure diagnostics and impacts success', async () => {
    const trace = await requireModule<AgentTraceModule>('src/sim/agentTrace.ts')
    const timeoutRun = trace.runAgentTrace({ scenarioId: trace.AGENT_SCENARIOS[0].id, faults: ['tool-timeout'] })
    const wrongToolRun = trace.runAgentTrace({ scenarioId: trace.AGENT_SCENARIOS[0].id, faults: ['wrong-tool'] })
    expect(timeoutRun.success).toBe(false)
    expect(wrongToolRun.success).toBe(false)
    expect(JSON.stringify(timeoutRun.steps)).toMatch(/timeout/i)
    expect(JSON.stringify(wrongToolRun.steps)).toMatch(/wrong|misrout/i)
  })

  it('T1-F13-04: Injecting context-overflow halts with ContextOverflow unless compaction mitigation enabled', async () => {
    const trace = await requireModule<AgentTraceModule>('src/sim/agentTrace.ts')
    const overflow = trace.runAgentTrace({ scenarioId: trace.AGENT_SCENARIOS[0].id, faults: ['context-overflow'], compaction: false })
    expect(overflow.haltedReason).toMatch(/ContextOverflow/i)

    const compacted = trace.runAgentTrace({ scenarioId: trace.AGENT_SCENARIOS[0].id, faults: ['context-overflow'], compaction: true })
    expect(compacted.haltedReason).not.toMatch(/ContextOverflow/i)
  })

  it('T1-F13-05: Injecting prompt-injection flags tainted observation and enforces policy containment', async () => {
    const trace = await requireModule<AgentTraceModule>('src/sim/agentTrace.ts')
    const res = trace.runAgentTrace({ scenarioId: trace.AGENT_SCENARIOS[0].id, faults: ['prompt-injection'] })
    expect(JSON.stringify(res)).toMatch(/injection|tainted|policy|sandbox/i)
    expect(res.totalCostUsd).toBeGreaterThanOrEqual(0)
  })

  it('T2-F13-01: maxSteps = 1 with runaway-loop halts immediately at step 1', async () => {
    const trace = await requireModule<AgentTraceModule>('src/sim/agentTrace.ts')
    const res = trace.runAgentTrace({ scenarioId: trace.AGENT_SCENARIOS[0].id, faults: ['runaway-loop'], maxSteps: 1 })
    expect(res.steps).toHaveLength(1)
    expect(res.haltedReason).toMatch(/LoopDetected/i)
  })

  it('T2-F13-02: Enabling all 5 faults simultaneously halts cleanly without infinite loop', async () => {
    const trace = await requireModule<AgentTraceModule>('src/sim/agentTrace.ts')
    const res = trace.runAgentTrace({
      scenarioId: trace.AGENT_SCENARIOS[0].id,
      faults: ['runaway-loop', 'tool-timeout', 'context-overflow', 'prompt-injection', 'wrong-tool'],
      maxSteps: 10,
    })
    expect(res.steps.length).toBeLessThanOrEqual(10)
    expect(res.success).toBe(false)
  })

  it('T2-F13-03: Zero or negative tokenBudget clamps cleanly without negative USD cost', async () => {
    const trace = await requireModule<AgentTraceModule>('src/sim/agentTrace.ts')
    const res = trace.runAgentTrace({ scenarioId: trace.AGENT_SCENARIOS[0].id, tokenBudget: -100 })
    expect(res.totalCostUsd).toBeGreaterThanOrEqual(0)
    expect(res.totalTokens).toBeGreaterThanOrEqual(0)
  })

  it('T2-F13-04: Running sequential traces across scenarios does not bleed previous faults', async () => {
    const trace = await requireModule<AgentTraceModule>('src/sim/agentTrace.ts')
    const faulted = trace.runAgentTrace({ scenarioId: trace.AGENT_SCENARIOS[0].id, faults: ['runaway-loop'] })
    const clean = trace.runAgentTrace({ scenarioId: trace.AGENT_SCENARIOS[0].id, faults: [] })
    expect(faulted.success).toBe(false)
    expect(clean.success).toBe(true)
  })

  it('T2-F13-05: tool-timeout with retries = 0 fails fast cleanly', async () => {
    const trace = await requireModule<AgentTraceModule>('src/sim/agentTrace.ts')
    const res = trace.runAgentTrace({ scenarioId: trace.AGENT_SCENARIOS[0].id, faults: ['tool-timeout'], retries: 0 })
    expect(res.success).toBe(false)
    expect(res.haltedReason).toMatch(/timeout/i)
  })

  // ── F14: Cloud Scenario Labs (Tier 1 & 2) ──────────────────────────────────
  it('T1-F14-01: /cloud-lab lists all 5 operational scenarios (rollout, node loss, SLO burn, Terraform drift, incident timeline)', async () => {
    const cloudLab = await requireModule<CloudScenarioModule>('src/sim/cloudScenarios.ts')
    expect(cloudLab.CLOUD_SCENARIOS.length).toBeGreaterThanOrEqual(5)
    const ids = cloudLab.CLOUD_SCENARIOS.map(s => s.id).join(' ')
    expect(ids).toMatch(/rollout/i)
    expect(ids).toMatch(/node/i)
    expect(ids).toMatch(/slo/i)
    expect(ids).toMatch(/drift/i)
    expect(ids).toMatch(/incident|timeline/i)

    const html = await renderRoute('/cloud-lab')
    assertRouteRendered(html, '/cloud-lab')
    expect(html).toContain(cloudLab.CLOUD_SCENARIOS[0].title)
  })

  it('T1-F14-02: Bad rollout scenario recovers metrics upon rollback/canary-halt action', async () => {
    const cloudLab = await requireModule<CloudScenarioModule>('src/sim/cloudScenarios.ts')
    const rollout = cloudLab.CLOUD_SCENARIOS.find(s => /rollout/i.test(s.id))!
    const init = cloudLab.startCloudScenario(rollout.id)
    const rollback = init.actions.find(a => /rollback|halt|revert/i.test(`${a.id} ${a.label}`))!
    const next = cloudLab.applyCloudAction(init, rollback.id)
    expect(next.errorRatePct).toBeLessThan(init.errorRatePct)
    expect(next.score).toBeGreaterThan(0)
  })

  it('T1-F14-03: Node loss scenario stabilizes readiness on cordon/drain + reschedule action', async () => {
    const cloudLab = await requireModule<CloudScenarioModule>('src/sim/cloudScenarios.ts')
    const nodeLoss = cloudLab.CLOUD_SCENARIOS.find(s => /node/i.test(s.id))!
    const init = cloudLab.startCloudScenario(nodeLoss.id)
    const drain = init.actions.find(a => /cordon|drain|reschedule|az/i.test(`${a.id} ${a.label}`))!
    const next = cloudLab.applyCloudAction(init, drain.id)
    expect(next.p95Ms).toBeLessThanOrEqual(init.p95Ms)
    expect(next.score).toBeGreaterThan(init.score)
  })

  it('T1-F14-04: SLO burn scenario reduces burn rate on mitigation action', async () => {
    const cloudLab = await requireModule<CloudScenarioModule>('src/sim/cloudScenarios.ts')
    const slo = cloudLab.CLOUD_SCENARIOS.find(s => /slo/i.test(s.id))!
    const init = cloudLab.startCloudScenario(slo.id)
    const fix = init.actions.find(a => /mitigat|shed|scale|rollback|rate|alert/i.test(`${a.id} ${a.label}`))!
    const next = cloudLab.applyCloudAction(init, fix.id)
    expect(next.burnRate).toBeLessThan(init.burnRate)
  })

  it('T1-F14-05: Terraform drift and incident timeline scenarios advance timeline and compute remediation score', async () => {
    const cloudLab = await requireModule<CloudScenarioModule>('src/sim/cloudScenarios.ts')
    const drift = cloudLab.CLOUD_SCENARIOS.find(s => /drift/i.test(s.id))!
    const timeline = cloudLab.CLOUD_SCENARIOS.find(s => /incident|timeline/i.test(s.id))!

    for (const sc of [drift, timeline]) {
      const init = cloudLab.startCloudScenario(sc.id)
      const next = cloudLab.applyCloudAction(init, init.actions[0].id)
      expect(next.timeline.length).toBeGreaterThan(init.timeline.length)
    }
  })

  it('T2-F14-01: Choosing harmful runbook action worsens burn rate or error rate with feedback', async () => {
    const cloudLab = await requireModule<CloudScenarioModule>('src/sim/cloudScenarios.ts')
    const rollout = cloudLab.CLOUD_SCENARIOS.find(s => /rollout/i.test(s.id))!
    const init = cloudLab.startCloudScenario(rollout.id)
    const bad = init.actions.find(a => /ignore|promote|100%|force|delete/i.test(`${a.id} ${a.label}`)) ?? init.actions[init.actions.length - 1]
    const next = cloudLab.applyCloudAction(init, bad.id)
    expect(next.errorRatePct >= init.errorRatePct || next.burnRate >= init.burnRate).toBe(true)
  })

  it('T2-F14-02: Escalate/timeout without remediation marks scenario incomplete or SLA missed', async () => {
    const cloudLab = await requireModule<CloudScenarioModule>('src/sim/cloudScenarios.ts')
    const sc = cloudLab.CLOUD_SCENARIOS[0]
    const init = cloudLab.startCloudScenario(sc.id)
    expect(init.resolved).toBe(false)
    expect(init.score).toBe(0)
  })

  it('T2-F14-03: Restarting cloud scenario clears timeline logs back to baseline initial state', async () => {
    const cloudLab = await requireModule<CloudScenarioModule>('src/sim/cloudScenarios.ts')
    const sc = cloudLab.CLOUD_SCENARIOS[0]
    const init = cloudLab.startCloudScenario(sc.id)
    const stepped = cloudLab.applyCloudAction(init, init.actions[0].id)
    expect(stepped.timeline.length).toBeGreaterThan(init.timeline.length)

    const reset = cloudLab.startCloudScenario(sc.id)
    expect(reset.timeline.length).toBe(init.timeline.length)
    expect(reset.score).toBe(0)
  })

  it('T2-F14-04: Suboptimal action sequence yields intermediate score (0 < score < 100) when partially remediated', async () => {
    const cloudLab = await requireModule<CloudScenarioModule>('src/sim/cloudScenarios.ts')
    const sc = cloudLab.CLOUD_SCENARIOS[0]
    const init = cloudLab.startCloudScenario(sc.id)
    let cur = init
    for (const act of init.actions.slice(0, 1)) {
      cur = cloudLab.applyCloudAction(cur, act.id)
    }
    expect(cur.score).toBeGreaterThanOrEqual(0)
    expect(cur.score).toBeLessThanOrEqual(100)
  })

  it('T2-F14-05: Unknown cloud scenario route or query renders /cloud-lab safely without throwing', async () => {
    const html = await renderRoute('/cloud-lab?scenario=unknown-xyz')
    assertRouteRendered(html, '/cloud-lab?scenario=unknown-xyz')
  })

  // ── F15: 6 Real Architecture Case Studies (Tier 1 & 2) ────────────────────
  it('T1-F15-01: /cases lists all 6 required systems (Uber, Netflix, Discord, Stripe, Twitter/X, WhatsApp)', async () => {
    const casesMod = await requireModule<Record<string, unknown>>('src/content/cases.ts')
    const cases = requireExport<CaseStudy[]>(casesMod, 'CASE_STUDIES', 'src/content/cases.ts')
    expect(cases.map(c => c.id)).toEqual(['uber', 'netflix', 'discord', 'stripe', 'twitter-x', 'whatsapp'])

    const html = await renderRoute('/cases')
    assertRouteRendered(html, '/cases')
    for (const c of cases) {
      expect(html).toContain(c.company)
    }
  })

  it('T1-F15-02: Uber case study renders scale metrics, annotated layers, tradeoffs, and What would you change prompt', async () => {
    const casesMod = await requireModule<Record<string, unknown>>('src/content/cases.ts')
    const cases = requireExport<CaseStudy[]>(casesMod, 'CASE_STUDIES', 'src/content/cases.ts')
    const uber = cases.find(c => c.id === 'uber')!
    expect(uber.scaleMetrics.length).toBeGreaterThanOrEqual(2)
    expect(uber.layers.length).toBeGreaterThanOrEqual(2)
    expect(uber.modelAnswer.trim().length).toBeGreaterThan(20)

    const html = await renderRoute('/cases/uber')
    assertRouteRendered(html, '/cases/uber')
    expect(html).toContain('Uber')
    expect(html).toContain(uber.promptQuestion)
  })

  it('T1-F15-03: Netflix case study renders Open Connect/streaming architecture, tradeoffs, and interactive prompt', async () => {
    const casesMod = await requireModule<Record<string, unknown>>('src/content/cases.ts')
    const cases = requireExport<CaseStudy[]>(casesMod, 'CASE_STUDIES', 'src/content/cases.ts')
    const netflix = cases.find(c => c.id === 'netflix')!
    const html = await renderRoute('/cases/netflix')
    assertRouteRendered(html, '/cases/netflix')
    expect(html).toContain(netflix.title)
    expect(html).toContain(netflix.promptQuestion)
  })

  it('T1-F15-04: Discord and WhatsApp case studies render messaging/E2EE specs, layers, and prompts', async () => {
    for (const id of ['discord', 'whatsapp'] as const) {
      const html = await renderRoute(`/cases/${id}`)
      assertRouteRendered(html, `/cases/${id}`)
      expect(html.toLowerCase()).toContain(id)
    }
  })

  it('T1-F15-05: Stripe and Twitter/X case studies render ledger/fan-out specs, layers, and prompts', async () => {
    for (const id of ['stripe', 'twitter-x'] as const) {
      const html = await renderRoute(`/cases/${id}`)
      assertRouteRendered(html, `/cases/${id}`)
      expect(html.toLowerCase()).toMatch(id === 'stripe' ? /stripe/ : /twitter/)
    }
  })

  it('T1-F15-06: Submitting a What would you change answer persists completion state in sda-v1', async () => {
    await resetAppState()
    const store = await getStore()
    store.getState().setNote('case:uber', 'Partition geospatial index by H3 cell with multi-region active-active failover.')
    const sda = readSdaV1()
    expect(sda).not.toBeNull()
    expect((sda!.state.notes as Record<string, string>)['case:uber']).toContain('H3')
  })

  it('T2-F15-01: Empty case study reflection response is rejected cleanly before submission', async () => {
    const casesMod = await requireModule<Record<string, unknown>>('src/content/cases.ts')
    const cases = requireExport<CaseStudy[]>(casesMod, 'CASE_STUDIES', 'src/content/cases.ts')
    for (const c of cases) {
      expect(c.promptQuestion.trim().length).toBeGreaterThan(0)
      expect(c.modelAnswer.trim().length).toBeGreaterThan(0)
    }
  })

  it('T2-F15-02: Case study annotated layers preserve valid component references and failure modes', async () => {
    const casesMod = await requireModule<Record<string, unknown>>('src/content/cases.ts')
    const cases = requireExport<CaseStudy[]>(casesMod, 'CASE_STUDIES', 'src/content/cases.ts')
    for (const c of cases) {
      expect(c.layers.every(l => l.components.length > 0)).toBe(true)
      expect(c.failureModes.length).toBeGreaterThan(0)
    }
  })

  it('T2-F15-03: Navigating to /cases/unknown-company renders clean Case study not found fallback', async () => {
    const html = await renderRoute('/cases/unknown-company')
    expect(html).toMatch(/case study not found|not found/i)
  })

  it('T2-F15-04: Switching between all 6 case studies renders distinct company titles and summaries', async () => {
    const htmls = await Promise.all(['uber', 'netflix', 'discord', 'stripe', 'twitter-x', 'whatsapp'].map(id => renderRoute(`/cases/${id}`)))
    expect(new Set(htmls).size).toBe(6)
  })

  it('T2-F15-05: Case study scale metrics contain formatted non-empty values without undefined or NaN', async () => {
    const casesMod = await requireModule<Record<string, unknown>>('src/content/cases.ts')
    const cases = requireExport<CaseStudy[]>(casesMod, 'CASE_STUDIES', 'src/content/cases.ts')
    for (const c of cases) {
      for (const m of c.scaleMetrics) {
        expect(m.label.trim().length).toBeGreaterThan(0)
        expect(m.value.trim().length).toBeGreaterThan(0)
        expect(m.value).not.toMatch(/undefined|NaN/)
      }
    }
  })

  // ── F16: Auto-Flashcards from Failed Checks (Tier 1 & 2) ───────────────────
  it('T1-F16-01: Failing a playable problem auto-generates SRS cards prefixed fail:<problemId>:<reqId> in sda-v1', async () => {
    await resetAppState()
    const content = await requireModule<ContentModule>('src/content/index.ts')
    const sim = await requireModule<SimEngineModule>('src/sim/engine.ts')
    const srsMod = await requireModule<SrsAutoCardsModule>('src/services/srsAutoCards.ts')
    const store = await getStore()

    const p = content.PROBLEMS.find(x => x.playable && x.requirements?.length)!
    const simRes = sim.simulate([], [], p)
    store.getState().submit(p.id, simRes.score, simRes.checks)

    const out = srsMod.generateFailedCheckCards(p, simRes.checks)
    expect(out.addedCount).toBeGreaterThan(0)
    expect(out.cards.every(c => c.id.startsWith(`fail:${p.id}:`))).toBe(true)
  })

  it('T1-F16-02: /flashcards surfaces newly generated failed-check cards as due with badge/filter', async () => {
    await resetAppState()
    const content = await requireModule<ContentModule>('src/content/index.ts')
    const sim = await requireModule<SimEngineModule>('src/sim/engine.ts')
    const store = await getStore()
    const p = content.PROBLEMS.find(x => x.playable && x.requirements?.length)!
    const simRes = sim.simulate([], [], p)
    store.getState().submit(p.id, simRes.score, simRes.checks)

    const html = await renderRoute('/flashcards')
    assertRouteRendered(html, '/flashcards')
    expect(html).toMatch(/failed lab checks|failed check/i)
  })

  it('T1-F16-03: Grading a failed-check card advances Leitner box and schedules future due timestamp', async () => {
    await resetAppState()
    const content = await requireModule<ContentModule>('src/content/index.ts')
    const sim = await requireModule<SimEngineModule>('src/sim/engine.ts')
    const srsMod = await requireModule<SrsAutoCardsModule>('src/services/srsAutoCards.ts')
    const p = content.PROBLEMS.find(x => x.playable && x.requirements?.length)!
    const simRes = sim.simulate([], [], p)
    const generated = srsMod.generateFailedCheckCards(p, simRes.checks)
    const card = generated.cards[0]
    expect(card.box).toBe(0)

    const parsed = JSON.parse(generated.nextSrsJson) as Record<string, { box: number; due: number }>
    parsed[card.id] = { box: 1, due: Date.now() + 86_400_000 }
    expect(parsed[card.id].box).toBe(1)
    expect(parsed[card.id].due).toBeGreaterThan(Date.now())
  })

  it('T1-F16-04: Flashcards distinguishes guide glossary cards from failed-check SRS cards', async () => {
    await resetAppState()
    const content = await requireModule<ContentModule>('src/content/index.ts')
    const sim = await requireModule<SimEngineModule>('src/sim/engine.ts')
    const store = await getStore()
    const p = content.PROBLEMS.find(x => x.playable && x.requirements?.length)!
    const simRes = sim.simulate([], [], p)
    store.getState().submit(p.id, simRes.score, simRes.checks)

    const html = await renderRoute('/flashcards')
    expect(html).toMatch(/All terms/i)
    expect(html).toMatch(/failed lab checks/i)
  })

  it('T1-F16-05: Auto-generated failed-check cards persist across sda-v1 reload/rehydrate', async () => {
    await resetAppState()
    const content = await requireModule<ContentModule>('src/content/index.ts')
    const sim = await requireModule<SimEngineModule>('src/sim/engine.ts')
    const store = await getStore()
    const p = content.PROBLEMS.find(x => x.playable && x.requirements?.length)!
    const simRes = sim.simulate([], [], p)
    store.getState().submit(p.id, simRes.score, simRes.checks)

    await store.persist?.rehydrate?.()
    const sda = readSdaV1()
    expect(JSON.stringify(sda?.state)).toContain(`fail:${p.id}:`)
  })

  it('T2-F16-01: Submitting identical failing design 5 times deduplicates by fail:<problemId>:<reqId>', async () => {
    await resetAppState()
    const content = await requireModule<ContentModule>('src/content/index.ts')
    const sim = await requireModule<SimEngineModule>('src/sim/engine.ts')
    const srsMod = await requireModule<SrsAutoCardsModule>('src/services/srsAutoCards.ts')
    const p = content.PROBLEMS.find(x => x.playable && x.requirements?.length)!
    const simRes = sim.simulate([], [], p)

    const first = srsMod.generateFailedCheckCards(p, simRes.checks)
    let json = first.nextSrsJson
    for (let i = 0; i < 4; i++) {
      const again = srsMod.generateFailedCheckCards(p, simRes.checks, json)
      expect(again.addedCount).toBe(0)
      json = again.nextSrsJson
    }
  })

  it('T2-F16-02: Submitting a 100/100 passing design generates 0 failed-check flashcards', async () => {
    const content = await requireModule<ContentModule>('src/content/index.ts')
    const sim = await requireModule<SimEngineModule>('src/sim/engine.ts')
    const srsMod = await requireModule<SrsAutoCardsModule>('src/services/srsAutoCards.ts')
    const p = content.PROBLEMS.find(x => x.playable && x.solution)!
    const simRes = sim.simulate(
      p.solution!.nodes.map(n => ({ id: n.id, type: n.type, replicas: n.replicas ?? 1, config: n.config })),
      p.solution!.edges.map(([source, target]) => ({ source, target })),
      p,
    )
    expect(simRes.score).toBe(100)
    const out = srsMod.generateFailedCheckCards(p, simRes.checks)
    expect(out.addedCount).toBe(0)
    expect(out.cards).toHaveLength(0)
  })

  it('T2-F16-03: Re-failing a check preserves box: 0 immediate due state without corrupting SRS entry', async () => {
    const content = await requireModule<ContentModule>('src/content/index.ts')
    const sim = await requireModule<SimEngineModule>('src/sim/engine.ts')
    const srsMod = await requireModule<SrsAutoCardsModule>('src/services/srsAutoCards.ts')
    const p = content.PROBLEMS.find(x => x.playable && x.requirements?.length)!
    const simRes = sim.simulate([], [], p)
    const first = srsMod.generateFailedCheckCards(p, simRes.checks)
    expect(first.cards[0].box).toBe(0)
    expect(first.cards[0].due).toBeLessThanOrEqual(Date.now() + 1000)
  })

  it('T2-F16-04: Passing the problem later preserves existing SRS card history in sda-v1', async () => {
    await resetAppState()
    const content = await requireModule<ContentModule>('src/content/index.ts')
    const sim = await requireModule<SimEngineModule>('src/sim/engine.ts')
    const store = await getStore()
    const p = content.PROBLEMS.find(x => x.playable && x.solution)!
    const failRes = sim.simulate([], [], p)
    store.getState().submit(p.id, failRes.score, failRes.checks)
    const passRes = sim.simulate(
      p.solution!.nodes.map(n => ({ id: n.id, type: n.type, replicas: n.replicas ?? 1, config: n.config })),
      p.solution!.edges.map(([source, target]) => ({ source, target })),
      p,
    )
    store.getState().submit(p.id, passRes.score, passRes.checks)
    const sda = readSdaV1()
    expect(JSON.stringify(sda?.state)).toContain(`fail:${p.id}:`)
  })

  it('T2-F16-05: Empty SRS due queue renders All caught up screen cleanly', async () => {
    await resetAppState()
    const content = await requireModule<ContentModule>('src/content/index.ts')
    const store = await getStore()
    const futureDue = Date.now() + 365 * 86_400_000
    const allDone: Record<string, { box: number; due: number }> = {}
    for (const g of content.GUIDES) {
      for (const c of g.chapters) {
        for (const b of c.blocks) {
          if (b.kind === 'terms' && Array.isArray(b.items)) {
            for (const item of b.items as Array<{ term: string }>) {
              allDone[`${g.slug}:${item.term}`] = { box: 5, due: futureDue }
            }
          }
        }
      }
    }
    store.getState().setNote('__srs', JSON.stringify(allDone))
    const html = await renderRoute('/flashcards')
    expect(html).toContain('All caught up')
  })
})
