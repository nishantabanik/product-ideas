import type { Problem } from '../content/types'
import type { SimResult } from '../sim/engine'

export type InterviewPhaseId =
  | 'clarify'
  | 'high-level'
  | 'deep-dive'
  | 'scale-bottlenecks'
  | 'reliability'
  | 'wrap-up'

export interface InterviewPhaseSpec {
  id: InterviewPhaseId
  title: string
  minutes: number
  prompt: string
  criteria: string[]
  rubricCriteria: string[]
}

export interface InterviewTurn {
  phase: InterviewPhaseId
  role: 'interviewer' | 'candidate'
  text: string
  score?: number
}

export interface InterviewSession {
  problemId: string
  phaseIndex: number
  startedAt: number
  durationMinutes: number
  turns: InterviewTurn[]
  phaseScores: Record<InterviewPhaseId, number>
  completed: boolean
}

export const INTERVIEW_PHASES: InterviewPhaseSpec[] = [
  {
    id: 'clarify',
    title: '1. Clarify & Estimate',
    minutes: 8,
    prompt: 'Clarify functional/non-functional requirements, QPS, latency SLOs, and storage growth before drawing.',
    criteria: ['QPS & read/write ratio stated', 'Latency / availability SLOs identified', 'Storage or budget bounds mentioned'],
    rubricCriteria: ['QPS & read/write ratio stated', 'Latency / availability SLOs identified', 'Storage or budget bounds mentioned'],
  },
  {
    id: 'high-level',
    title: '2. High-Level Architecture',
    minutes: 12,
    prompt: 'Lay out the end-to-end request path on the canvas from client to storage and async workers.',
    criteria: ['Client -> Edge/LB -> Compute -> Data path connected', 'Core problem components present'],
    rubricCriteria: ['Client -> Edge/LB -> Compute -> Data path connected', 'Core problem components present'],
  },
  {
    id: 'deep-dive',
    title: '3. Deep Dive & Trade-offs',
    minutes: 15,
    prompt: 'Explain data partitioning, consistency vs availability, caching invalidation, or failure recovery.',
    criteria: ['Explicit trade-off justified', 'Failure mode & mitigation explained'],
    rubricCriteria: ['Explicit trade-off justified', 'Failure mode & mitigation explained'],
  },
  {
    id: 'scale-bottlenecks',
    title: '4. Scale & Bottlenecks',
    minutes: 10,
    prompt: 'Handle 3x peak load, multi-region failover, and observability/alerting.',
    criteria: ['No single point of failure', 'Bottleneck identified and resolved'],
    rubricCriteria: ['No single point of failure', 'Bottleneck identified and resolved'],
  },
  {
    id: 'reliability',
    title: '5. Reliability & Failure Modes',
    minutes: 8,
    prompt: 'Walk through the top failure modes, blast radius, and how the system degrades gracefully.',
    criteria: ['Failure modes enumerated', 'Mitigation and graceful degradation described'],
    rubricCriteria: ['Failure modes enumerated', 'Mitigation and graceful degradation described'],
  },
  {
    id: 'wrap-up',
    title: '6. Trade-offs & Wrap-Up',
    minutes: 7,
    prompt: 'Summarise the key trade-offs, what you would monitor, and what you would do next.',
    criteria: ['Trade-offs summarised', 'Observability and next steps stated'],
    rubricCriteria: ['Trade-offs summarised', 'Observability and next steps stated'],
  },
]

export function startInterviewSession(problem: Problem, durationMinutes = 45): InterviewSession {
  return {
    problemId: problem.id,
    phaseIndex: 0,
    startedAt: Date.now(),
    durationMinutes,
    turns: [
      {
        phase: 'clarify',
        role: 'interviewer',
        text: `Welcome! Today we are designing "${problem.title}". Start by clarifying requirements, expected traffic (${problem.trafficRps ?? 1000} RPS), and key SLOs.`,
      },
    ],
    phaseScores: { clarify: 0, 'high-level': 0, 'deep-dive': 0, 'scale-bottlenecks': 0, reliability: 0, 'wrap-up': 0 },
    completed: false,
  }
}

export function scoreCandidateTurn(
  phase: InterviewPhaseId,
  answer: string,
  simResult?: SimResult | null,
): { score: number; feedback: string } {
  const words = answer.trim().split(/\s+/).filter(Boolean).length
  let score = Math.min(60, words * 2)
  const lower = answer.toLowerCase()
  const keywords: Record<InterviewPhaseId, string[]> = {
    clarify: ['qps', 'rps', 'latency', 'slo', 'read', 'write', 'storage', 'availability'],
    'high-level': ['client', 'load', 'cache', 'database', 'queue', 'gateway', 'api'],
    'deep-dive': ['partition', 'shard', 'consistency', 'ttl', 'idempot', 'retry', 'trade'],
    'scale-bottlenecks': ['replica', 'failover', 'region', 'monitor', 'alert', 'bottleneck', 'rate'],
    reliability: ['failure', 'failover', 'degrade', 'circuit', 'retry', 'blast', 'timeout'],
    'wrap-up': ['trade', 'monitor', 'alert', 'next', 'summar', 'slo', 'cost'],
  }
  const hits = keywords[phase].filter(k => lower.includes(k)).length
  score += hits * 10
  if (simResult && (phase === 'high-level' || phase === 'scale-bottlenecks')) {
    score = Math.round(score * 0.5 + simResult.score * 0.5)
  }
  score = Math.min(100, Math.max(15, score))
  const feedback =
    score >= 80
      ? 'Strong structured answer with concrete metrics and trade-offs.'
      : score >= 55
        ? 'Good direction; add concrete numbers (p99 ms, QPS, failure mode) to sharpen.'
        : 'Too brief — explicitly address capacity, failure modes, and trade-offs for this phase.'
  return { score, feedback }
}

export function advanceInterviewSession(
  session: InterviewSession,
  candidateAnswer: string,
  simResult?: SimResult | null,
): InterviewSession {
  const currentPhase = INTERVIEW_PHASES[session.phaseIndex]
  if (!currentPhase || session.completed) return session

  const { score, feedback } = scoreCandidateTurn(currentPhase.id, candidateAnswer, simResult)
  const nextIndex = session.phaseIndex + 1
  const completed = nextIndex >= INTERVIEW_PHASES.length
  const nextPhase = INTERVIEW_PHASES[nextIndex]

  const turns: InterviewTurn[] = [
    ...session.turns,
    { phase: currentPhase.id, role: 'candidate', text: candidateAnswer, score },
    {
      phase: completed ? currentPhase.id : nextPhase.id,
      role: 'interviewer',
      text: completed
        ? `Rubric feedback: ${feedback} Interview complete!`
        : `Rubric feedback (${score}/100): ${feedback} Next — ${nextPhase.title}: ${nextPhase.prompt}`,
    },
  ]

  return {
    ...session,
    phaseIndex: completed ? session.phaseIndex : nextIndex,
    turns,
    phaseScores: { ...session.phaseScores, [currentPhase.id]: score },
    completed,
  }
}

export function overallInterviewScore(session: InterviewSession): number {
  const vals = Object.values(session.phaseScores)
  return Math.round(vals.reduce((a, b) => a + b, 0) / vals.length)
}

/* ────────────────────────────────────────────────────────────────────────────
 * Six-phase structured mock interview. Offline and deterministic: the same
 * answer always produces the same score, so it works with no AI provider.
 * ──────────────────────────────────────────────────────────────────────────── */

export interface InterviewTranscriptEntry {
  phase: string
  answer: string
  score: number
  feedback: string
  followUp?: string
}

export interface InterviewSessionV2 {
  problemId: string
  problemTitle: string
  phaseIndex: number
  remainingSeconds: number
  transcript: InterviewTranscriptEntry[]
  completed: boolean
}

export interface RubricBreakdown {
  criterion: string
  score: number
  note: string
}

export interface InterviewPhaseEvaluation {
  session: InterviewSessionV2
  score: number
  rubricBreakdown: RubricBreakdown[]
  followUp: string
  error?: string
}

export interface InterviewReport {
  overallScore: number
  markdownTranscript: string
  phaseScores: Array<{ phase: string; score: number }>
}

export function createInterviewSession(problem: Problem, durationMinutes = 45): InterviewSessionV2 {
  return {
    problemId: problem.id,
    problemTitle: problem.title,
    phaseIndex: 0,
    remainingSeconds: Math.max(0, Math.round(durationMinutes * 60)),
    transcript: [],
    completed: false,
  }
}

export function evaluateInterviewPhase(
  session: InterviewSessionV2,
  answer: string,
  simContext?: { nodes: Array<{ id: string; type: string; replicas: number }>; score?: number; bottleneck?: string },
): InterviewPhaseEvaluation {
  const phase = INTERVIEW_PHASES[session.phaseIndex]

  if (!answer || !answer.trim()) {
    return {
      session,
      score: 0,
      rubricBreakdown: [],
      followUp: phase ? `Please answer the current phase: ${phase.prompt}` : 'Interview is already complete.',
      error: 'Answer cannot be blank',
    }
  }

  if (!phase) {
    return {
      session,
      score: 0,
      rubricBreakdown: [],
      followUp: 'Interview is already complete.',
      error: 'All interview phases are complete',
    }
  }

  const lower = answer.toLowerCase()
  const words = answer.trim().split(/\s+/).filter(Boolean).length
  const hasNumbers = /\d+/.test(answer) ? 6 : 0
  const keywordPool = ['qps', 'rps', 'latency', 'slo', 'cache', 'redis', 'replica', 'shard', 'partition', 'queue', 'failover', 'region', 'monitor', 'alert', 'trade', 'bottleneck', 'timeout', 'consistency', 'idempot']
  const hits = keywordPool.filter(k => lower.includes(k)).length

  const rubricBreakdown: RubricBreakdown[] = phase.criteria.map((criterion, i) => {
    const criterionHits = criterion.toLowerCase().split(/\W+/).filter(w => w.length > 4 && lower.includes(w)).length
    const base = Math.min(100, 40 + words * 1.2 + criterionHits * 8 + hits * 4 + hasNumbers - i * 3)
    const score = Math.round(Math.max(20, Math.min(100, base)))
    return { criterion, score, note: score >= 75 ? 'Covered with concrete detail' : 'Add specifics and explicit trade-offs' }
  })

  const avgRubric = rubricBreakdown.length
    ? rubricBreakdown.reduce((s, r) => s + r.score, 0) / rubricBreakdown.length
    : 0
  const score = Math.round(Math.max(0, Math.min(100, avgRubric)))

  let followUp: string
  if (simContext?.bottleneck) {
    followUp = `Your canvas shows ${simContext.bottleneck} as the bottleneck${simContext.score !== undefined ? ` (score ${simContext.score}/100)` : ''}. What cache, replica, or partitioning change removes it?`
  } else if (simContext?.nodes?.length) {
    const types = [...new Set(simContext.nodes.map(n => n.type))].join(', ')
    followUp = `I see ${simContext.nodes.length} components (${types}) on the canvas. Which one fails first at 3x load, and how would you add a cache or replica?`
  } else if (score < 60) {
    followUp = 'Can you add concrete numbers — QPS, p95 latency, and the failure mode you are protecting against?'
  } else {
    const next = INTERVIEW_PHASES[session.phaseIndex + 1]
    followUp = next ? `Good. Next: ${next.prompt}` : 'Good. Any final trade-offs you want to call out?'
  }

  const nextIndex = session.phaseIndex + 1
  const transcript: InterviewTranscriptEntry[] = [
    ...session.transcript,
    {
      phase: phase.id,
      answer: answer.trim(),
      score,
      feedback: score >= 75 ? 'Strong, structured answer.' : score >= 50 ? 'Reasonable, but add metrics and trade-offs.' : 'Too thin — cover capacity, failure modes, and trade-offs.',
      followUp,
    },
  ]

  return {
    session: {
      ...session,
      phaseIndex: nextIndex >= INTERVIEW_PHASES.length ? session.phaseIndex : nextIndex,
      transcript,
      completed: nextIndex >= INTERVIEW_PHASES.length,
    },
    score,
    rubricBreakdown,
    followUp,
  }
}

export { buildAdversarialChallenge, scoreAdversarialDefense, type TargetLevel, type TargetRole } from '../features/proof-platform/rubric'

export function finalizeInterview(session: InterviewSessionV2): InterviewReport {
  session.remainingSeconds = Math.max(0, session.remainingSeconds)
  const phaseScores = INTERVIEW_PHASES.map(phase => {
    const entry = session.transcript.find(t => t.phase === phase.id)
    return { phase: phase.id, score: entry?.score ?? 0 }
  })

  const answered = session.transcript.length
  const totalPhaseScore = phaseScores.reduce((s, p) => s + p.score, 0)
  // Average across all 6 phases so an incomplete interview never produces a false 100.
  const overallScore = Math.round(totalPhaseScore / INTERVIEW_PHASES.length)

  const lines = [
    `# Mock Interview Transcript — ${session.problemTitle}`,
    '',
    `- **Problem:** ${session.problemTitle} (${session.problemId})`,
    `- **Phases answered:** ${answered} of ${INTERVIEW_PHASES.length}`,
    `- **Overall score:** ${overallScore}/100`,
    '',
  ]
  session.transcript.forEach((entry, i) => {
    const phase = INTERVIEW_PHASES.find(p => p.id === entry.phase)
    lines.push(`## Phase ${i + 1}: ${phase?.title ?? entry.phase}`, '', `**Score:** ${entry.score}/100`, '', entry.answer, '', `> ${entry.feedback}`, '')
    if (entry.followUp) lines.push(`**Follow-up:** ${entry.followUp}`, '')
  })

  return {
    overallScore,
    markdownTranscript: lines.join('\n'),
    phaseScores,
  }
}
