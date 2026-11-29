import type { ProblemDesignNode } from '../content/types'
import type { SavedDesign } from '../store'
import { toMermaidDiagram, toTerraformStub } from '../services/githubPoc'

export interface ImportedTopology {
  nodes: ProblemDesignNode[]
  edges: [string, string][]
  sourceFormat: 'terraform' | 'kubernetes'
}

export function importTerraformHcl(hcl: string): ImportedTopology {
  const matches = [...hcl.matchAll(/resource\s+"([^"]+)"\s+"([^"]+)"/g)]
  const nodes: ProblemDesignNode[] = [{ id: 'client', type: 'web-client', x: 40, y: 200, label: 'Client' }]
  const edges: [string, string][] = []

  matches.forEach((m, idx) => {
    const resType = m[1].toLowerCase()
    const resName = m[2]
    let mapped = 'app-server'
    if (resType.includes('eks')) mapped = 'aws-eks'
    else if (resType.includes('aks') || resType === 'azurerm_kubernetes_cluster') mapped = 'az-aks'
    else if (resType.includes('gke') || resType === 'google_container_cluster') mapped = 'gcp-gke'
    else if (resType.includes('lb') || resType.includes('alb') || resType.includes('elb')) mapped = 'load-balancer'
    else if (resType.includes('api_gateway') || resType.includes('apigateway')) mapped = 'api-gateway'
    else if (resType.includes('dynamodb')) mapped = 'dynamodb'
    else if (resType.includes('rds') || resType.includes('sql') || resType.includes('postgres')) mapped = 'postgres'
    else if (resType.includes('redis') || resType.includes('elasticache')) mapped = 'redis'
    else if (resType.includes('s3') || resType.includes('bucket')) mapped = 'object-storage'
    else if (resType.includes('sqs') || resType.includes('queue')) mapped = 'queue'
    else if (resType.includes('sns') || resType.includes('pubsub')) mapped = 'pubsub'
    else if (resType.includes('kafka') || resType.includes('msk')) mapped = 'event-stream'
    else if (resType.includes('cloudfront') || resType.includes('cdn')) mapped = 'cdn'
    else if (resType.includes('lambda') || resType.includes('function')) mapped = 'serverless'

    const id = `tf_${resName}_${idx}`
    nodes.push({ id, type: mapped, x: 260 + idx * 220, y: 200, label: resName })
    edges.push([idx === 0 ? 'client' : nodes[idx].id, id])
  })

  return { nodes, edges, sourceFormat: 'terraform' }
}

export function importKubernetesYaml(yamlText: string): ImportedTopology {
  const docs = yamlText.split(/^---/m).map(s => s.trim()).filter(Boolean)
  const nodes: ProblemDesignNode[] = [{ id: 'client', type: 'web-client', x: 40, y: 200, label: 'Client' }]
  const edges: [string, string][] = []

  docs.forEach((doc, idx) => {
    const kindMatch = doc.match(/kind:\s*([A-Za-z0-9_-]+)/)
    const nameMatch = doc.match(/name:\s*([A-Za-z0-9_-]+)/)
    const replicasMatch = doc.match(/replicas:\s*(\d+)/)
    const kind = (kindMatch?.[1] ?? 'Deployment').toLowerCase()
    const name = nameMatch?.[1] ?? `k8s_${idx}`
    const replicas = replicasMatch ? Math.max(1, Number(replicasMatch[1])) : 1

    let mapped = 'app-server'
    if (kind === 'ingress' || kind === 'service') mapped = 'load-balancer'
    else if (kind === 'deployment' || kind === 'replicaset' || kind === 'daemonset' || kind === 'pod') mapped = 'k8s'
    else if (kind === 'horizontalpodautoscaler') mapped = 'autoscaler'
    else if (kind === 'statefulset') mapped = 'postgres'
    else if (kind === 'cronjob' || kind === 'job') mapped = 'job-scheduler'
    else if (kind === 'configmap' || kind === 'secret') mapped = 'config-service'

    const id = `k8s_${name}_${idx}`
    nodes.push({ id, type: mapped, x: 260 + idx * 220, y: 200, replicas, label: `${name} (${kindMatch?.[1] ?? 'K8s'})` })
    edges.push([idx === 0 ? 'client' : nodes[idx].id, id])
  })

  return { nodes, edges, sourceFormat: 'kubernetes' }
}

export function exportAsC4PlantUml(design: SavedDesign, title = 'System Context'): string {
  const lines = [
    '@startuml',
    '!include https://raw.githubusercontent.com/plantuml-stdlib/C4-PlantUML/master/C4_Container.puml',
    `title ${title}`,
    '',
  ]
  for (const n of design.nodes) {
    const label = (n.label || n.type).replace(/"/g, "'")
    lines.push(`Container(${n.id.replace(/[^a-zA-Z0-9_]/g, '_')}, "${label}", "${n.type}", "Replicas: ${n.replicas ?? 1}")`)
  }
  lines.push('')
  for (const [from, to] of design.edges) {
    lines.push(`Rel(${from.replace(/[^a-zA-Z0-9_]/g, '_')}, ${to.replace(/[^a-zA-Z0-9_]/g, '_')}, "calls")`)
  }
  lines.push('@enduml')
  return lines.join('\n')
}

export function exportAsAdrMarkdown(opts: {
  id: string
  title: string
  status: string
  context: string
  decision: string
  consequences: string
}): string {
  return [
    `# ${opts.id}: ${opts.title}`,
    '',
    `**Status:** ${opts.status}`,
    '',
    '## Context',
    opts.context,
    '',
    '## Decision',
    opts.decision,
    '',
    '## Consequences',
    opts.consequences,
    '',
  ].join('\n')
}

export { toMermaidDiagram, toTerraformStub }
