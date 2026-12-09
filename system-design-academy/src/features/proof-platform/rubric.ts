import type { InterviewPhaseId } from '../../ai/interviewer'
import type { SimResult } from '../../sim/engine'

export type TargetRole = 'Cloud SA' | 'Platform SA' | 'AI SA' | 'FDE' | 'Inference' | 'AI Infra'
export type TargetLevel = 'L4/L5 Engineer' | 'L6 Senior/Staff' | 'L7 Principal/Architect'

export interface AdversarialPrompt {
  phase: InterviewPhaseId
  role: TargetRole
  level: TargetLevel
  question: string
  expectedSignals: string[]
}

const ROLE_CHALLENGES: Record<TargetRole, Record<InterviewPhaseId, string>> = {
  'Cloud SA': {
    clarify: 'State exact RPO, RTO, data residency (GDPR/US), and monthly cloud budget before choosing services.',
    'high-level': 'Why choose managed cloud services over self-hosted OSS here, and what is your blast radius?',
    'deep-dive': 'How do you handle cross-AZ/cross-region failover without split-brain writes?',
    'scale-bottlenecks': 'What happens to cross-region egress cost and p95 latency at 3x peak?',
    reliability: 'Walk through how your architecture survives a full primary region outage.',
    'wrap-up': 'Summarize the top cost-vs-reliability trade-off and what alerts page on-call.',
  },
  'Platform SA': {
    clarify: 'Define multi-tenant isolation requirements, noisy-neighbor limits, and SLO error budgets.',
    'high-level': 'Why Kafka over SQS (or vice versa) for your async backbone and replayability?',
    'deep-dive': 'How do you prevent poison-pill payloads or hot partitions from stalling shared workers?',
    'scale-bottlenecks': 'Identify the first component to hit >80% utilization and how autoscaling/backpressure responds.',
    reliability: 'How do circuit breakers, bulkheads, and DLQs contain a downstream 500 storm?',
    'wrap-up': 'Which golden signals (latency, traffic, errors, saturation) prove your platform SLO?',
  },
  'AI SA': {
    clarify: 'Clarify prompt/response token lengths, TTFT/TPOT SLOs, and accuracy vs. cost constraints.',
    'high-level': 'Why route through an LLM Gateway + semantic cache instead of calling model endpoints directly?',
    'deep-dive': 'How do you handle RAG retrieval staleness, chunking, and per-user ACL permissions?',
    'scale-bottlenecks': 'When 32k-context requests spike, how do you protect GPU KV-cache and tail latency?',
    reliability: 'What is your fallback when the primary model provider throttles (HTTP 429) or GPUs OOM?',
    'wrap-up': 'Summarize $/1M tokens, cache hit assumptions, and evaluation guardrails.',
  },
  FDE: {
    clarify: 'Identify customer legacy API rate limits, VPC/PrivateLink constraints, and compliance boundaries.',
    'high-level': 'How do you bridge messy customer on-prem/legacy data into your platform with zero downtime?',
    'deep-dive': 'How do you guarantee idempotent delivery and schema drift handling in customer CDC pipelines?',
    'scale-bottlenecks': 'If one customer sends a 10x burst, how do you isolate other tenants?',
    reliability: 'How do you debug and replay failed customer webhooks via DLQ without data loss?',
    'wrap-up': 'What operational runbook do you hand off to the customer engineering team?',
  },
  Inference: {
    clarify: 'Specify model parameter count, precision (FP16/FP8/INT4), batch size, and TTFT/TPOT targets.',
    'high-level': 'How many GPUs per replica are required for weights + KV-cache headroom?',
    'deep-dive': 'Explain how continuous batching and paged KV-cache improve throughput without hurting TTFT.',
    'scale-bottlenecks': 'At what concurrency does memory bandwidth or KV-cache VRAM become the bottleneck?',
    reliability: 'How do you drain streams and failover if a spot GPU node is preempted mid-generation?',
    'wrap-up': 'Summarize your $/1M-token breakdown and quantization quality trade-off.',
  },
  'AI Infra': {
    clarify: 'Define cluster size, interconnect (NVLink vs. InfiniBand/RoCE), and multi-tenant SLA tiers.',
    'high-level': 'How do you partition GPU pools across training, batch, and latency-sensitive online inference?',
    'deep-dive': 'Explain tensor vs. pipeline parallelism trade-offs across single-node NVLink vs. multi-node.',
    'scale-bottlenecks': 'How do you handle cold-start weight loading (140+ GB) during rapid autoscaling?',
    reliability: 'What happens to checkpointing or serving replicas on NVLink/GPU ECC memory errors?',
    'wrap-up': 'Summarize cluster utilization targets, FinOps chargeback, and failure recovery.',
  },
}

/**
 * Generates an adversarial L4-L7 rubric challenge calibrated to role, level, and live simulator bottlenecks.
 */
export function buildAdversarialChallenge(
  phase: InterviewPhaseId,
  role: TargetRole = 'Cloud SA',
  level: TargetLevel = 'L6 Senior/Staff',
  sim?: SimResult,
): AdversarialPrompt {
  const base = ROLE_CHALLENGES[role][phase]
  const bottleneck = sim?.bottleneck && sim.bottleneck.util > 0.85
    ? ` Live canvas warning: ${sim.bottleneck.type} is at ${Math.round(sim.bottleneck.util * 100)}% utilization — defend how you resolve it.`
    : ''
  const levelPrefix = level === 'L7 Principal/Architect'
    ? '[L7 Principal Defense] '
    : level === 'L6 Senior/Staff'
      ? '[L6 Senior Defense] '
      : '[L4/L5 Engineer] '

  return {
    phase,
    role,
    level,
    question: `${levelPrefix}${base}${bottleneck}`,
    expectedSignals: [
      'Quantifies numbers (QPS, latency, VRAM, or cost)',
      'States explicit trade-off ("X over Y because...")',
      'Addresses failure mode & recovery',
    ],
  }
}

export function scoreAdversarialDefense(answer: string, level: TargetLevel = 'L6 Senior/Staff'): {
  score: number
  passed: boolean
  feedback: string[]
} {
  const text = answer.toLowerCase()
  const hasNumbers = /\d/.test(text)
  const hasTradeoff = /\b(because|instead|trade-?off|versus|vs|over|cost|latency|consistency|availability)\b/.test(text)
  const hasFailure = /\b(fail|outage|retry|dlq|cache|replica|fallback|circuit|rate|rpo|rto|oom)\b/.test(text)

  const score = (hasNumbers ? 35 : 0) + (hasTradeoff ? 35 : 0) + (hasFailure ? 30 : 0)
  const threshold = level === 'L7 Principal/Architect' ? 85 : level === 'L6 Senior/Staff' ? 70 : 50
  const feedback: string[] = []
  if (!hasNumbers) feedback.push('Add concrete numbers (QPS, ms, GB, or $/mo).')
  if (!hasTradeoff) feedback.push('State an explicit trade-off (why X over Y).')
  if (!hasFailure) feedback.push('Explain how this handles a failure mode or spike.')

  return { score, passed: score >= threshold, feedback }
}
