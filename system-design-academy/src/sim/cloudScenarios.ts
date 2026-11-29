export type CloudScenarioKind = 'rollout' | 'node-loss' | 'slo-burn' | 'terraform-drift'

export interface CloudTimelineEvent {
  minute: number
  actor: string
  event: string
  severity: 'info' | 'warn' | 'critical' | 'resolved'
}

export interface CloudScenarioResult {
  kind: CloudScenarioKind
  title: string
  sloTargetPct: number
  availabilityPct: number
  errorBudgetBurnedPct: number
  autoMitigated: boolean
  summary: string
  timeline: CloudTimelineEvent[]
}

export function runCloudScenario(
  kind: CloudScenarioKind,
  opts: {
    replicas?: number
    canaryPct?: number
    hasAutoRollback?: boolean
    hasPdb?: boolean
  } = {},
): CloudScenarioResult {
  const replicas = opts.replicas ?? 3
  const canaryPct = opts.canaryPct ?? 10
  const autoRollback = opts.hasAutoRollback ?? true
  const hasPdb = opts.hasPdb ?? true

  if (kind === 'rollout') {
    const burned = autoRollback ? Number((canaryPct * 0.12).toFixed(2)) : Number((canaryPct * 0.95).toFixed(2))
    return {
      kind,
      title: 'Canary Rollout with Automated SLO Gate',
      sloTargetPct: 99.9,
      availabilityPct: Number((100 - burned * 0.01).toFixed(3)),
      errorBudgetBurnedPct: burned,
      autoMitigated: autoRollback,
      summary: autoRollback
        ? `Canary at ${canaryPct}% detected elevated 5xx and rolled back automatically in 2m.`
        : `Without auto-rollback, bad canary at ${canaryPct}% burned ${burned}% of monthly error budget.`,
      timeline: [
        { minute: 0, actor: 'Argo Rollouts', event: `Shifted ${canaryPct}% traffic to v2 canary`, severity: 'info' },
        { minute: 1, actor: 'SLO Monitor', event: '5m burn rate crossed 14.4x threshold', severity: 'warn' },
        {
          minute: 2,
          actor: autoRollback ? 'Argo Rollouts' : 'On-Call IC',
          event: autoRollback ? 'Auto-aborted canary and restored 100% traffic to v1' : 'Manual rollback still pending',
          severity: autoRollback ? 'resolved' : 'critical',
        },
      ],
    }
  }

  if (kind === 'node-loss') {
    const survived = replicas >= 2 && hasPdb
    return {
      kind,
      title: 'Availability Zone / Worker Node Loss',
      sloTargetPct: 99.95,
      availabilityPct: survived ? 99.98 : 98.4,
      errorBudgetBurnedPct: survived ? 1.5 : 42.0,
      autoMitigated: survived,
      summary: survived
        ? `PodDisruptionBudget + ${replicas} replicas across AZs absorbed node loss with zero dropped user sessions.`
        : 'Single replica or missing PDB caused service outage during node drain.',
      timeline: [
        { minute: 0, actor: 'Cloud Provider', event: 'AZ-b node terminated unexpectedly', severity: 'critical' },
        { minute: 1, actor: 'Kube Scheduler', event: survived ? 'Healthy replicas in AZ-a/AZ-c serving 100% traffic' : 'Zero healthy pods remaining', severity: survived ? 'info' : 'critical' },
        { minute: 3, actor: 'Karpenter', event: 'Provisioned replacement node and rescheduled pod', severity: 'resolved' },
      ],
    }
  }

  if (kind === 'slo-burn') {
    return {
      kind,
      title: 'Multi-Window SLO Error Budget Burn',
      sloTargetPct: 99.9,
      availabilityPct: 99.72,
      errorBudgetBurnedPct: 28.0,
      autoMitigated: autoRollback,
      summary: 'Downstream dependency latency spike triggered 14.4x 1h/5m burn alert; error budget policy froze feature deploys.',
      timeline: [
        { minute: 0, actor: 'Prometheus', event: 'p99 latency jumped from 80 ms to 950 ms', severity: 'warn' },
        { minute: 4, actor: 'Alertmanager', event: 'Page fired: 14.4x burn rate on 1h & 5m windows', severity: 'critical' },
        { minute: 8, actor: 'Circuit Breaker', event: 'Opened circuit to degraded dependency; served cached fallback', severity: 'resolved' },
      ],
    }
  }

  return {
    kind: 'terraform-drift',
    title: 'Out-of-Band Terraform Drift Detection',
    sloTargetPct: 99.9,
    availabilityPct: 99.99,
    errorBudgetBurnedPct: 0,
    autoMitigated: true,
    summary: 'Scheduled drift check detected manual security group edit in console and opened remediation PR.',
    timeline: [
      { minute: 0, actor: 'Console User', event: 'Opened port 22 on prod security group manually', severity: 'warn' },
      { minute: 15, actor: 'Terraform CI', event: 'Scheduled `terraform plan` detected ingress rule drift', severity: 'critical' },
      { minute: 16, actor: 'Policy Bot', event: 'Reverted manual ingress rule and notified #platform-sec', severity: 'resolved' },
    ],
  }
}

/* ────────────────────────────────────────────────────────────────────────────
 * Cloud Scenario Lab API: interactive runbooks with scored remediation.
 * ──────────────────────────────────────────────────────────────────────────── */

export interface CloudLabAction {
  id: string
  label: string
}

export interface CloudLabTimelineEntry {
  step: string
  detail: string
}

export interface CloudLabState {
  scenarioId: string
  errorRatePct: number
  p95Ms: number
  burnRate: number
  resolved: boolean
  score: number
  timeline: CloudLabTimelineEntry[]
  actions: CloudLabAction[]
}

export interface CloudScenarioSpec {
  id: string
  title: string
  slaSeconds: number
}

export const CLOUD_SCENARIOS: CloudScenarioSpec[] = [
  { id: 'canary-rollout', title: 'Bad Canary Rollout', slaSeconds: 300 },
  { id: 'node-loss', title: 'Node / AZ Loss', slaSeconds: 180 },
  { id: 'slo-burn', title: 'SLO Error-Budget Burn', slaSeconds: 600 },
  { id: 'terraform-drift', title: 'Terraform Drift Detected', slaSeconds: 900 },
  { id: 'incident-timeline', title: 'Live Incident Timeline', slaSeconds: 1200 },
]

interface ScenarioShape {
  errorRatePct: number
  p95Ms: number
  burnRate: number
  actions: CloudLabAction[]
  initial: CloudLabTimelineEntry[]
}

const SCENARIO_DATA: Record<string, ScenarioShape> = {
  'canary-rollout': {
    errorRatePct: 8.5,
    p95Ms: 940,
    burnRate: 12.2,
    actions: [
      { id: 'rollback-canary', label: 'Rollback canary and restore full traffic to v1' },
      { id: 'promote-100', label: 'Force-promote canary to 100% traffic' },
    ],
    initial: [{ step: 'Deploy', detail: 'Argo Rollouts shifted 10% of traffic to v2 canary' }],
  },
  'node-loss': {
    errorRatePct: 4.2,
    p95Ms: 1200,
    burnRate: 6.4,
    actions: [
      { id: 'cordon-drain-reschedule', label: 'Cordon, drain, and reschedule pods across remaining AZs' },
      { id: 'ignore-node', label: 'Ignore the alert and wait for self-healing' },
    ],
    initial: [{ step: 'Alert', detail: 'AZ-b node terminated; pending pods detected' }],
  },
  'slo-burn': {
    errorRatePct: 3.1,
    p95Ms: 950,
    burnRate: 14.4,
    actions: [
      { id: 'shed-load-scale', label: 'Shed low-priority traffic and scale the degraded dependency' },
      { id: 'ignore-burn', label: 'Ignore the burn alert until the next business day' },
    ],
    initial: [{ step: 'Alert', detail: 'Multi-window burn rate crossed 14.4x' }],
  },
  'terraform-drift': {
    errorRatePct: 0,
    p95Ms: 120,
    burnRate: 0.4,
    actions: [
      { id: 'open-remediation-pr', label: 'Open a remediation PR to revert out-of-band changes' },
      { id: 'ignore-drift', label: 'Ignore drift and let the next apply handle it' },
    ],
    initial: [{ step: 'Detect', detail: 'Scheduled terraform plan found a manual security-group edit' }],
  },
  'incident-timeline': {
    errorRatePct: 6.0,
    p95Ms: 880,
    burnRate: 9.0,
    actions: [
      { id: 'page-oncall-rollback', label: 'Page on-call and roll back the last release' },
      { id: 'ignore-incident', label: 'Ignore and wait for the incident to resolve itself' },
    ],
    initial: [{ step: 'Detect', detail: 'Synthetic probe failures in eu-west-1' }],
  },
}

export function startCloudScenario(id: string): CloudLabState {
  const fallback = CLOUD_SCENARIOS[0]
  const resolvedId = SCENARIO_DATA[id] ? id : fallback.id
  const data = SCENARIO_DATA[resolvedId]
  return {
    scenarioId: resolvedId,
    errorRatePct: data.errorRatePct,
    p95Ms: data.p95Ms,
    burnRate: data.burnRate,
    resolved: false,
    score: 0,
    timeline: [...data.initial],
    actions: data.actions,
  }
}

export function applyCloudAction(state: CloudLabState, actionId: string): CloudLabState {
  const good: Record<string, Partial<CloudLabState> & { detail: string }> = {
    'rollback-canary': { errorRatePct: 0.4, p95Ms: 210, burnRate: 0.6, resolved: true, score: 90, detail: 'Canary rolled back; error rate fell below 0.5%' },
    'cordon-drain-reschedule': { errorRatePct: 0.3, p95Ms: 320, burnRate: 0.9, resolved: true, score: 85, detail: 'Pods rescheduled to healthy AZs; readiness stabilised' },
    'shed-load-scale': { errorRatePct: 0.6, p95Ms: 240, burnRate: 1.2, resolved: true, score: 88, detail: 'Load shed and dependency scaled; burn rate reduced' },
    'open-remediation-pr': { resolved: true, score: 80, detail: 'Remediation PR opened and drift reverted' },
    'page-oncall-rollback': { errorRatePct: 0.5, p95Ms: 260, burnRate: 0.8, resolved: true, score: 82, detail: 'On-call paged and release rolled back' },
  }
  const harmful: Record<string, Partial<CloudLabState> & { detail: string }> = {
    'promote-100': { errorRatePct: 31.0, p95Ms: 1900, burnRate: 28.0, score: 0, detail: 'Canary promoted to 100%; error rate spiked' },
    'ignore-node': { errorRatePct: 18.0, p95Ms: 2400, burnRate: 22.0, score: 0, detail: 'Node loss left unresolved; capacity degraded' },
    'ignore-burn': { burnRate: 26.0, errorRatePct: 9.0, score: 0, detail: 'Burn alert ignored; error budget nearly exhausted' },
    'ignore-drift': { burnRate: 3.0, score: 0, detail: 'Drift left in place; next apply may overwrite manual changes' },
    'ignore-incident': { errorRatePct: 14.0, p95Ms: 1600, burnRate: 18.0, score: 0, detail: 'Incident ignored; user impact widened' },
  }

  const action = state.actions.find(a => a.id === actionId)
  const goodResult = good[actionId]
  const badResult = harmful[actionId]

  if (goodResult) {
    const { detail, ...metrics } = goodResult
    return { ...state, ...metrics, timeline: [...state.timeline, { step: 'Mitigate', detail }] }
  }
  if (badResult) {
    const { detail, ...metrics } = badResult
    return { ...state, ...metrics, timeline: [...state.timeline, { step: 'Harmful action', detail }] }
  }
  return {
    ...state,
    timeline: [...state.timeline, { step: 'Action', detail: `Applied ${action?.label ?? actionId}` }],
  }
}
