import type { ConceptDiagram, ConceptEdge, ConceptNode } from './types'

const d = (
  id: string,
  title: string,
  caption: string,
  nodes: ConceptNode[],
  edges: ConceptEdge[],
): [string, ConceptDiagram] => [id, { id, title, caption, nodes, edges }]

export const DIAGRAMS_CLOUD: Record<string, ConceptDiagram> = Object.fromEntries([
  d('k8s-arch-diag', 'Multi-AZ Kubernetes Platform', 'Ingress load balancer routes into service-mesh pods backed by autoscaler and SLO monitoring.', [
    { id: 'c', type: 'web-client', col: 0, row: 1 },
    { id: 'lb', type: 'load-balancer', col: 1, row: 1 },
    { id: 'sm', type: 'service-mesh', col: 2, row: 1 },
    { id: 'app', type: 'app-server', col: 3, row: 1, label: 'K8s Pods' },
    { id: 'slo', type: 'slo-monitor', col: 3, row: 0 },
  ], [
    { from: 'c', to: 'lb' }, { from: 'lb', to: 'sm' }, { from: 'sm', to: 'app' }, { from: 'app', to: 'slo' },
  ]),
  d('tf-state-diag', 'Terraform Remote State & Policy Gate', 'IaC runs pass policy guardrails before acquiring state locks and persisting encrypted state.', [
    { id: 'gf', type: 'guardrail-filter', col: 0, row: 1, label: 'Policy Gate' },
    { id: 'tf', type: 'terraform-state', col: 1, row: 1 },
    { id: 's3', type: 'object-storage', col: 2, row: 1, label: 'Remote State' },
  ], [
    { from: 'gf', to: 'tf' }, { from: 'tf', to: 's3' },
  ]),
  d('gitops-diag', 'GitOps Pull Reconciliation & Canary', 'GitOps controller reconciles cluster state while canary traffic routing watches SLO burn rates.', [
    { id: 'gc', type: 'gitops-controller', col: 0, row: 0 },
    { id: 'tr', type: 'traffic-router', col: 0, row: 2 },
    { id: 'app', type: 'app-server', col: 1, row: 1, label: 'Canary Pods' },
    { id: 'slo', type: 'slo-monitor', col: 2, row: 1 },
  ], [
    { from: 'gc', to: 'app' }, { from: 'tr', to: 'app' }, { from: 'app', to: 'slo' },
  ]),
  d('sre-slo-diag', 'SLO Error-Budget Burn Pipeline', 'Telemetry collectors feed rolling metrics windows into multi-window burn-rate SLO monitors.', [
    { id: 'tc', type: 'telemetry-collector', col: 0, row: 1 },
    { id: 'ms', type: 'metrics-store', col: 1, row: 1 },
    { id: 'slo', type: 'slo-monitor', col: 2, row: 1 },
  ], [
    { from: 'tc', to: 'ms' }, { from: 'ms', to: 'slo' },
  ]),
  d('dr-failover-diag', 'Multi-Region Warm-Standby DR', 'Global DNS and DR failover orchestrator shift traffic and promote replicas on regional outage.', [
    { id: 'dns', type: 'dns', col: 0, row: 1 },
    { id: 'dr', type: 'dr-failover', col: 1, row: 1 },
    { id: 'db', type: 'postgres', col: 2, row: 0, label: 'Primary Region' },
    { id: 'rep', type: 'read-replica', col: 2, row: 2, label: 'DR Standby' },
  ], [
    { from: 'dns', to: 'dr' }, { from: 'dr', to: 'db' }, { from: 'db', to: 'rep', label: 'replicate' },
  ]),
  d('aws-lz-diag', 'AWS Control Tower Landing Zone', 'Control Tower vends isolated accounts governed by Org SCPs, centralised audit logs, and egress control.', [
    { id: 'ct', type: 'control-tower', col: 0, row: 1 },
    { id: 'scp', type: 'org-scp', col: 1, row: 0 },
    { id: 'log', type: 'audit-log', col: 2, row: 0 },
    { id: 'eg', type: 'egress-proxy', col: 1, row: 2 },
  ], [
    { from: 'ct', to: 'scp' }, { from: 'scp', to: 'log' }, { from: 'ct', to: 'eg' },
  ]),
  d('azure-lz-diag', 'Azure CAF Hub-Spoke Landing Zone', 'Management Groups enforce Azure Policy across subscriptions with central Hub Firewall egress.', [
    { id: 'ct', type: 'control-tower', col: 0, row: 1, label: 'Management Groups' },
    { id: 'pol', type: 'org-scp', col: 1, row: 0, label: 'Azure Policy' },
    { id: 'fw', type: 'egress-proxy', col: 1, row: 2, label: 'Hub Firewall' },
    { id: 'app', type: 'app-server', col: 2, row: 1, label: 'Spoke Workload' },
  ], [
    { from: 'ct', to: 'pol' }, { from: 'ct', to: 'fw' }, { from: 'fw', to: 'app' },
  ]),
  d('gcp-lz-diag', 'GCP Shared VPC & Org Policy Landing Zone', 'GCP Folders and Shared VPC host projects enforce Org Policies and central Cloud Audit Logs.', [
    { id: 'ct', type: 'control-tower', col: 0, row: 1, label: 'Org & Folders' },
    { id: 'pol', type: 'org-scp', col: 1, row: 0, label: 'Org Policy + VPC-SC' },
    { id: 'log', type: 'audit-log', col: 2, row: 0, label: 'Cloud Audit Logs' },
    { id: 'app', type: 'app-server', col: 1, row: 2, label: 'Service Project' },
  ], [
    { from: 'ct', to: 'pol' }, { from: 'pol', to: 'log' }, { from: 'ct', to: 'app' },
  ]),
])

export const GUIDE_DIAGRAM_CLOUD: Record<string, string> = {
  'kubernetes-cluster-architecture': 'k8s-arch-diag',
  'iac-terraform-state': 'tf-state-diag',
  'gitops-cicd-pipelines': 'gitops-diag',
  'slo-sre-error-budgets': 'sre-slo-diag',
  'incident-response-oncall': 'sre-slo-diag',
  'multi-region-disaster-recovery': 'dr-failover-diag',
  'cloud-observability-stack': 'sre-slo-diag',
  'finops-cloud-cost-engineering': 'aws-lz-diag',
  'aws-cloud-architecture': 'aws-lz-diag',
  'aws-migration-landing-zone': 'aws-lz-diag',
  'azure-cloud-architecture': 'azure-lz-diag',
  'azure-migration-landing-zone': 'azure-lz-diag',
  'gcp-cloud-architecture': 'gcp-lz-diag',
  'gcp-migration-landing-zone': 'gcp-lz-diag',
  'cloud-zero-trust-security': 'gcp-lz-diag',
}

export const CHAPTER_RULES_CLOUD: Record<string, { test: RegExp; id: string }[]> = {}
