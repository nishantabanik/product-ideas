export interface SaGateInput {
  replicationMbPerSec: number
  egressPricePerGb: number
  rpoTargetMinutes: number
  rtoTargetMinutes: number
  multiRegionActive: boolean
  monthlyBudgetUsd: number
}

export interface SaGateResult {
  monthlyReplicationTb: number
  monthlyEgressCostUsd: number
  withinBudget: boolean
  rpoFeasible: boolean
  rtoFeasible: boolean
  pass: boolean
  recommendations: string[]
}

export function evaluateSaGate(input: SaGateInput): SaGateResult {
  const secondsPerMonth = 2_592_000
  const monthlyReplicationTb = Number(((input.replicationMbPerSec * secondsPerMonth) / 1_000_000).toFixed(1))
  const monthlyEgressCostUsd = Math.round(monthlyReplicationTb * 1000 * input.egressPricePerGb)
  const withinBudget = monthlyEgressCostUsd <= input.monthlyBudgetUsd
  const rpoFeasible = input.multiRegionActive || input.rpoTargetMinutes >= 5
  const rtoFeasible = input.multiRegionActive || input.rtoTargetMinutes >= 15
  const recommendations: string[] = []
  if (!withinBudget) recommendations.push(`Cross-region egress ($${monthlyEgressCostUsd}/mo) exceeds budget ($${input.monthlyBudgetUsd}/mo) — pin tenant data regionally or compress WAL streams.`)
  if (!rpoFeasible) recommendations.push('RPO < 5m requires active-active or synchronous/continuous cross-region replication.')
  if (!rtoFeasible) recommendations.push('RTO < 15m requires warm-standby or active-active DNS/Anycast failover.')

  return {
    monthlyReplicationTb,
    monthlyEgressCostUsd,
    withinBudget,
    rpoFeasible,
    rtoFeasible,
    pass: withinBudget && rpoFeasible && rtoFeasible,
    recommendations,
  }
}

export interface MigrationScenario {
  id: string
  title: string
  context: string
  steps: { id: string; label: string }[]
  correctOrder: string[]
  whyOrderMatters: string
}

export const BROWNFIELD_MIGRATIONS: MigrationScenario[] = [
  {
    id: 'strangler-cdc',
    title: 'Monolith → Microservices (Zero-Downtime Strangler + CDC)',
    context: 'Move billing writes out of a live 10k RPS monolith without dropping transactions.',
    steps: [
      { id: 'cdc', label: 'Enable WAL CDC stream from Monolith DB -> Kafka -> New Service DB' },
      { id: 'shadow', label: 'Run 100% shadow reads on New Service and verify 0% parity diff' },
      { id: 'canary', label: 'Shift 10% -> 100% writes via API Gateway feature flag (keep rollback)' },
      { id: 'decom', label: 'Decommission old monolith billing write path after soak window' },
    ],
    correctOrder: ['cdc', 'shadow', 'canary', 'decom'],
    whyOrderMatters: 'Shifting writes before CDC + shadow parity causes split-brain data and silent data loss.',
  },
  {
    id: 'db-shard-cutover',
    title: 'Single Postgres → Multi-Shard Cluster',
    context: 'Split a hot 4 TB PostgreSQL primary into 8 shards with zero maintenance window.',
    steps: [
      { id: 'dual', label: 'Deploy shard router + backfill historical rows via logical replication' },
      { id: 'verify', label: 'Continuously checksum primary vs. shards until lag < 100 ms' },
      { id: 'cutover', label: 'Switch reads/writes to shard router behind feature flag' },
      { id: 'retire', label: 'Retire legacy single-node primary after 7-day rollback window' },
    ],
    correctOrder: ['dual', 'verify', 'cutover', 'retire'],
    whyOrderMatters: 'Cutting over before replication lag converges breaks read-your-own-writes consistency.',
  },
  {
    id: 'fde-privatelink',
    title: 'Legacy Public Webhook → Enterprise PrivateLink + DLQ (FDE)',
    context: 'Migrate an enterprise bank customer off public internet webhooks onto PrivateLink.',
    steps: [
      { id: 'vpc', label: 'Provision PrivateLink endpoint + IAM least-privilege policy' },
      { id: 'dlq', label: 'Add Kafka/SQS DLQ + idempotency key deduplication on receiver' },
      { id: 'dual-url', label: 'Dual-test PrivateLink endpoint alongside public URL for 48h' },
      { id: 'revoke', label: 'Disable public ingress SG rule once PrivateLink traffic is 100% green' },
    ],
    correctOrder: ['vpc', 'dlq', 'dual-url', 'revoke'],
    whyOrderMatters: 'Revoking public ingress before PrivateLink + DLQ validation drops live customer webhooks.',
  },
]

export function validateMigrationOrder(scenarioId: string, pickedOrder: string[]): {
  pass: boolean
  firstMismatchIndex: number
} {
  const spec = BROWNFIELD_MIGRATIONS.find(m => m.id === scenarioId) ?? BROWNFIELD_MIGRATIONS[0]
  const firstMismatchIndex = spec.correctOrder.findIndex((id, idx) => pickedOrder[idx] !== id)
  return {
    pass: pickedOrder.length === spec.correctOrder.length && firstMismatchIndex === -1,
    firstMismatchIndex,
  }
}
