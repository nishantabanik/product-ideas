import type { SavedDesign } from '../store'
import { importTerraformHcl as parseTerraform, importKubernetesYaml as parseKubernetes } from '../tools/infraImporters'
import { COMPONENT_MAP } from '../content/components'

export interface ImportResult {
  design: SavedDesign
  warnings: string[]
  error?: string
}

const KNOWN_TF_PREFIXES = [
  'aws_lb', 'aws_alb', 'aws_elb', 'aws_eks', 'aws_ecs', 'aws_instance',
  'aws_rds', 'aws_db', 'aws_elasticache', 'aws_s3', 'aws_sqs', 'aws_sns',
  'aws_cloudfront', 'aws_lambda', 'aws_api_gateway', 'aws_apigatewayv2',
  'aws_dynamodb', 'aws_msk', 'azurerm_lb', 'azurerm_kubernetes_cluster',
  'azurerm_postgresql', 'google_compute_global_forwarding_rule',
  'google_container_cluster', 'google_sql_database_instance', 'google_storage_bucket',
]

const KNOWN_K8S_KINDS = new Set([
  'ingress', 'service', 'deployment', 'replicaset', 'daemonset', 'pod',
  'horizontalpodautoscaler', 'statefulset', 'cronjob', 'job', 'configmap', 'secret',
])

const toSaved = (nodes: { id: string; type: string; x: number; y: number; label?: string; replicas?: number }[], edges: [string, string][]): SavedDesign => ({
  nodes: nodes.map(n => ({ id: n.id, type: n.type, x: n.x, y: n.y, replicas: n.replicas ?? 1, label: n.label })),
  edges,
})

function stripHclCommentsAndStrings(hcl: string): string {
  return hcl
    .replace(/"(?:\\.|[^"\\])*"/g, '""')
    .replace(/#[^\n]*/g, '')
    .replace(/\/\/[^\n]*/g, '')
    .replace(/\/\*[\s\S]*?\*\//g, '')
}

/** Import Terraform HCL into a canvas design, reporting unknown resources as warnings. */
export function importTerraformHcl(hcl: string): ImportResult {
  if (!hcl || !hcl.trim()) return { design: { nodes: [], edges: [] }, warnings: [], error: 'Terraform input is empty' }

  const sanitized = stripHclCommentsAndStrings(hcl)
  const open = (sanitized.match(/\{/g) ?? []).length
  const close = (sanitized.match(/\}/g) ?? []).length
  if (open !== close) return { design: { nodes: [], edges: [] }, warnings: [], error: 'Terraform syntax error: unbalanced braces' }

  const resources = [...hcl.matchAll(/resource\s+"([^"]+)"\s+"([^"]+)"/g)].map(m => m[1].toLowerCase())
  if (resources.length === 0) return { design: { nodes: [], edges: [] }, warnings: [], error: 'No Terraform resource blocks found' }

  const parsed = parseTerraform(hcl)
  const warnings = resources
    .filter(type => !KNOWN_TF_PREFIXES.some(prefix => type.startsWith(prefix)))
    .map(type => `Unrecognized Terraform resource "${type}" mapped to a generic app-server node`)

  return { design: toSaved(parsed.nodes, parsed.edges), warnings }
}

/** Import Kubernetes YAML manifests into a canvas design. */
export function importKubernetesYaml(yamlText: string): ImportResult {
  if (!yamlText || !yamlText.trim()) return { design: { nodes: [], edges: [] }, warnings: [], error: 'Kubernetes YAML is empty' }
  if (!/^\s*kind:/m.test(yamlText)) {
    return { design: { nodes: [], edges: [] }, warnings: [], error: 'Invalid Kubernetes YAML: no "kind" field found' }
  }
  const unclosedBrackets = (yamlText.match(/\[/g) ?? []).length !== (yamlText.match(/\]/g) ?? []).length
  const unclosedBraces = (yamlText.match(/\{/g) ?? []).length !== (yamlText.match(/\}/g) ?? []).length
  if (unclosedBrackets || unclosedBraces) return { design: { nodes: [], edges: [] }, warnings: [], error: 'Invalid YAML: unbalanced brackets' }

  const parsed = parseKubernetes(yamlText)
  const warnings: string[] = []
  const docs = yamlText.split(/^---/m).map(s => s.trim()).filter(Boolean)
  for (const doc of docs) {
    const k = doc.match(/^\s*kind:\s*([A-Za-z0-9_-]+)/m)?.[1]
    if (k && !KNOWN_K8S_KINDS.has(k.toLowerCase())) {
      warnings.push(`Unrecognized Kubernetes kind "${k}" mapped to app-server`)
    }
  }
  for (const node of parsed.nodes) {
    if (!COMPONENT_MAP[node.type]) warnings.push(`Unknown component type "${node.type}" for node "${node.id}"`)
  }
  return { design: toSaved(parsed.nodes, parsed.edges), warnings }
}
