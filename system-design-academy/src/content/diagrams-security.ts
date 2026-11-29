import type { ConceptDiagram } from './types'

const diagram = (id: string, title: string, caption: string, nodes: ConceptDiagram['nodes'], edges: ConceptDiagram['edges']): [string, ConceptDiagram] => [id, { id, title, caption, nodes, edges }]

export const DIAGRAMS_SECURITY: Record<string, ConceptDiagram> = Object.fromEntries([
  diagram('security-threat-model', 'Threat model to verified control', 'Name the asset and boundary, then attach a control and evidence to a concrete risk.', [
    { id: 'asset', type: 'web-client', col: 0, row: 1, label: 'Asset / actor' },
    { id: 'boundary', type: 'api-gateway', col: 1, row: 1, label: 'Trust boundary' },
    { id: 'control', type: 'auth-service', col: 2, row: 1, label: 'Enforcement' },
    { id: 'evidence', type: 'audit-log', col: 3, row: 1, label: 'Evidence' },
  ], [{ from: 'asset', to: 'boundary' }, { from: 'boundary', to: 'control' }, { from: 'control', to: 'evidence' }]),
  diagram('security-software-access', 'Identity to object-level authorization', 'A verified identity reaches a service that authorizes the target object and records sensitive decisions.', [
    { id: 'client', type: 'web-client', col: 0, row: 1 }, { id: 'api', type: 'api-gateway', col: 1, row: 1 },
    { id: 'auth', type: 'auth-service', col: 2, row: 0 }, { id: 'app', type: 'app-server', col: 2, row: 2 },
    { id: 'db', type: 'postgres', col: 3, row: 1 }, { id: 'audit', type: 'audit-log', col: 3, row: 2 },
  ], [{ from: 'client', to: 'api' }, { from: 'api', to: 'auth' }, { from: 'auth', to: 'app' }, { from: 'app', to: 'db' }, { from: 'app', to: 'audit' }]),
  diagram('security-ml-provenance', 'Dataset to approved model', 'Keep data, training, promotion and serving distinct so provenance and authority can be reviewed.', [
    { id: 'data', type: 'dataset-store', col: 0, row: 1 }, { id: 'train', type: 'training-job', col: 1, row: 1 },
    { id: 'registry', type: 'model-registry', col: 2, row: 1 }, { id: 'serve', type: 'model-server', col: 3, row: 1 },
    { id: 'audit', type: 'audit-log', col: 2, row: 2 },
  ], [{ from: 'data', to: 'train' }, { from: 'train', to: 'registry' }, { from: 'registry', to: 'serve' }, { from: 'registry', to: 'audit' }]),
  diagram('security-llm-retrieval', 'Authorize retrieval before generation', 'Apply identity and document permissions before private content enters model context; authorize tools separately.', [
    { id: 'client', type: 'web-client', col: 0, row: 1 }, { id: 'auth', type: 'auth-service', col: 1, row: 1 },
    { id: 'retrieval', type: 'vector-db', col: 2, row: 0 }, { id: 'guard', type: 'guardrail-filter', col: 2, row: 2 },
    { id: 'llm', type: 'llm-gateway', col: 3, row: 1 }, { id: 'tool', type: 'tool-router', col: 4, row: 1 },
  ], [{ from: 'client', to: 'auth' }, { from: 'auth', to: 'retrieval' }, { from: 'retrieval', to: 'guard' }, { from: 'guard', to: 'llm' }, { from: 'llm', to: 'tool' }]),
  diagram('security-agent-authority', 'Constrain delegated agent authority', 'The runtime proposes; the tool boundary authorizes; a human can review higher-impact actions.', [
    { id: 'agent', type: 'agent-runtime', col: 0, row: 1 }, { id: 'router', type: 'tool-router', col: 1, row: 1 },
    { id: 'policy', type: 'guardrail-filter', col: 2, row: 0 }, { id: 'approval', type: 'hitl-gate', col: 2, row: 2 },
    { id: 'audit', type: 'trace-collector', col: 3, row: 1 },
  ], [{ from: 'agent', to: 'router' }, { from: 'router', to: 'policy' }, { from: 'router', to: 'approval' }, { from: 'policy', to: 'audit' }, { from: 'approval', to: 'audit' }]),
  diagram('security-cloud-identity', 'Identity and policy at the workload boundary', 'Federated identity, admission policy, runtime segmentation and audit complement one another.', [
    { id: 'identity', type: 'gcp-iam', col: 0, row: 1 }, { id: 'policy', type: 'opa', col: 1, row: 1 },
    { id: 'workload', type: 'gcp-gke', col: 2, row: 1 }, { id: 'network', type: 'cilium', col: 3, row: 0 },
    { id: 'audit', type: 'gcp-logging', col: 3, row: 2 },
  ], [{ from: 'identity', to: 'policy' }, { from: 'policy', to: 'workload' }, { from: 'workload', to: 'network' }, { from: 'workload', to: 'audit' }]),
  diagram('security-assurance-loop', 'Control, evidence and response loop', 'Detection without ownership and containment is not an incident-response capability.', [
    { id: 'app', type: 'app-server', col: 0, row: 1 }, { id: 'collect', type: 'telemetry-collector', col: 1, row: 1 },
    { id: 'logs', type: 'log-store', col: 2, row: 0 }, { id: 'audit', type: 'audit-log', col: 2, row: 2 },
    { id: 'review', type: 'hitl-gate', col: 3, row: 1 },
  ], [{ from: 'app', to: 'collect' }, { from: 'collect', to: 'logs' }, { from: 'collect', to: 'audit' }, { from: 'logs', to: 'review' }]),
])

export const GUIDE_DIAGRAM_SECURITY: Record<string, string> = {
  'security-foundations': 'security-threat-model',
  'software-security-engineering': 'security-software-access',
  'ml-security-engineering': 'security-ml-provenance',
  'llm-genai-security-engineering': 'security-llm-retrieval',
  'agentic-ai-security-engineering': 'security-agent-authority',
  'cloud-platform-security-engineering': 'security-cloud-identity',
  'security-engineering-assurance': 'security-assurance-loop',
}
