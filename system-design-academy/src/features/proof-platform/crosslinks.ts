import type { ChaosDrillId } from './chaos'

export interface CrosslinkTarget {
  drillId: ChaosDrillId
  drillLabel: string
  presetId: string
  problemId?: string
}

const RULES: { match: RegExp; target: CrosslinkTarget }[] = [
  {
    match: /cache|redis|cdn|ttl|stampede/i,
    target: { drillId: 'cache-flush', drillLabel: 'Break Cache in War Room', presetId: 'resilient-cloud', problemId: 'SSA0021' },
  },
  {
    match: /rate-limit|throttle|backpressure|load-balanc|gateway|traffic/i,
    target: { drillId: '10x-spike', drillLabel: 'Test 10x Spike in War Room', presetId: 'resilient-cloud', problemId: 'SSA0005' },
  },
  {
    match: /queue|kafka|async|event|stream|dlq|cdc|webhook/i,
    target: { drillId: 'dlq-poison', drillLabel: 'Test Poison-Pill Queue', presetId: 'fde-pipeline' },
  },
  {
    match: /llm|inference|gpu|vram|kv-cache|rag|token|agent|model/i,
    target: { drillId: 'gpu-oom', drillLabel: 'Test GPU OOM in War Room', presetId: 'ai-inference' },
  },
]

export function crosslinksFor(slug: string, track?: string, explicitProblemId?: string): CrosslinkTarget {
  for (const r of RULES) {
    if (r.match.test(slug)) {
      return { ...r.target, problemId: explicitProblemId ?? r.target.problemId }
    }
  }
  if (track === 'llm' || track === 'ml' || track === 'agentic') {
    return { drillId: 'kv-cache-thrash', drillLabel: 'Test AI Cluster in War Room', presetId: 'ai-inference', problemId: explicitProblemId }
  }
  return {
    drillId: 'region-down',
    drillLabel: 'Test Outage in War Room',
    presetId: 'fragile-app',
    problemId: explicitProblemId ?? 'SSA0001',
  }
}
