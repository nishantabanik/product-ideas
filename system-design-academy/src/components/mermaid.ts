import { COMPONENTS, COMPONENT_MAP } from '../content/components'
import { layoutPositions } from '../ai/architect'
import type { SavedDesign } from '../store'

/** Keyword hints for labels that don't literally match a component name. */
const HINTS: [RegExp, string][] = [
  [/browser|web ?app|frontend|user|client/i, 'web-client'], [/mobile|ios|android|phone/i, 'mobile-client'],
  [/\blb\b|load ?balanc|nginx|haproxy|alb|elb/i, 'load-balancer'], [/gateway/i, 'api-gateway'], [/cdn|cloudfront|akamai|fastly/i, 'cdn'],
  [/dns|route ?53/i, 'dns'], [/rate ?limit/i, 'rate-limiter'],
  [/redis|memcache|cache/i, 'redis'], [/postgres|pg\b|rds|aurora|sql\b|relational/i, 'postgres'], [/mysql|maria/i, 'mysql'], [/replica/i, 'read-replica'],
  [/cassandra|scylla/i, 'cassandra'], [/dynamo/i, 'dynamodb'], [/mongo|document db/i, 'mongodb'], [/elastic|opensearch|search/i, 'elasticsearch'],
  [/s3|blob|object|bucket|gcs/i, 'object-storage'], [/vector|pinecone|weaviate|qdrant|pgvector/i, 'vector-db'], [/warehouse|bigquery|snowflake|redshift/i, 'data-warehouse'],
  [/kafka|kinesis|stream/i, 'event-stream'], [/pub ?sub|sns|topic/i, 'pubsub'], [/sqs|rabbit|queue/i, 'queue'], [/dlq|dead/i, 'dlq'],
  [/worker|consumer|job/i, 'worker'], [/lambda|function|serverless/i, 'serverless'], [/websocket|socket|realtime/i, 'websocket-gateway'],
  [/auth|login|identity/i, 'auth-service'], [/notif/i, 'notification-service'], [/llm|gpt|claude|model inference/i, 'llm'], [/model/i, 'model-server'],
  [/embed/i, 'embedding-service'], [/feature store/i, 'feature-store'], [/metric|prometheus/i, 'metrics-store'], [/log/i, 'log-store'],
  [/payment|stripe/i, 'payment-gateway'], [/email|smtp|ses/i, 'email-provider'],
  [/service|server|api|backend|app/i, 'app-server'],
]

export function guessType(label: string): string {
  const l = label.toLowerCase().trim()
  const exact = COMPONENTS.find(c => c.label.toLowerCase() === l || c.type === l)
  if (exact) return exact.type
  // real services: "Lambda" → AWS Lambda, "BigQuery" → Google BigQuery, "AKS" → Azure Kubernetes Service…
  const core = (s: string) => s.toLowerCase().replace(/^(amazon|aws|azure|google cloud|google|microsoft|cloud|grafana|apache|hashicorp)\s+/, '').trim()
  const brand = COMPONENTS.find(c => c.group && (core(c.label) === l || core(c.label) === core(l)))
  if (brand) return brand.type
  return HINTS.find(([re]) => re.test(label))?.[1] ?? 'app-server'
}

/**
 * Parses Mermaid `flowchart`/`graph` text (the subset used for architecture diagrams):
 * node shapes [ ], ( ), [( )], (( )), { }, > ], edge forms -->, ---, -.->, ==>, with |labels|, and chains a --> b --> c.
 * A trailing "×N"/"xN" in a label sets replicas. `%% type: <component>` comments are not needed: types are guessed.
 */
export function parseMermaid(src: string): { design: SavedDesign; unknown: string[] } {
  const nodes = new Map<string, { label: string; replicas: number }>()
  const edges: [string, string][] = []
  const shape = /^([A-Za-z0-9_\-.]+)\s*(?:\[\(|\(\(|\[\[|\[\/|\[|\(|\{|>)\s*"?([^"\])}]*?)"?\s*(?:\)\]|\)\)|\]\]|\/\]|\]|\)|\})?$/
  const touch = (tok: string) => {
    const t = tok.trim().replace(/;$/, '')
    if (!t) return null
    const m = t.match(shape)
    const id = (m?.[1] ?? t).replace(/[^A-Za-z0-9_\-.]/g, '')
    if (!id) return null
    if (m?.[2] || !nodes.has(id)) {
      let label = (m?.[2] ?? id).replace(/<br\s*\/?>/gi, ' ').trim()
      let replicas = nodes.get(id)?.replicas ?? 1
      const rep = label.match(/\s*[×x]\s*(\d+)\s*$/i)
      if (rep) { replicas = +rep[1]; label = label.slice(0, rep.index).trim() }
      if (m?.[2] || !nodes.has(id)) nodes.set(id, { label: label || id, replicas })
    }
    return id
  }
  for (let line of src.split('\n')) {
    line = line.replace(/%%.*$/, '').trim()
    if (!line || /^(flowchart|graph|subgraph|end\b|classDef|class |style |linkStyle|direction)/i.test(line)) continue
    const parts = line.split(/\s*(?:-->|---|-\.->|==>|--[^->]*-->|-\.-|==)\s*(?:\|[^|]*\|)?\s*/)
    const ids = parts.map(touch)
    for (let i = 0; i + 1 < ids.length; i++) if (ids[i] && ids[i + 1]) edges.push([ids[i]!, ids[i + 1]!])
  }
  if (!nodes.size) throw new Error('No nodes found. Paste a Mermaid "flowchart LR" diagram.')
  const unknown: string[] = []
  const list = [...nodes.entries()].map(([id, n]) => {
    const type = guessType(n.label)
    if (type === 'app-server' && !/service|server|api|backend|app/i.test(n.label) && !COMPONENT_MAP[n.label]) unknown.push(n.label)
    return { id, type, label: COMPONENT_MAP[type]?.label === n.label ? undefined : n.label, replicas: n.replicas }
  })
  const uniqEdges = [...new Map(edges.map(e => [e.join('>'), e])).values()]
  const pos = layoutPositions(list.map(n => n.id), uniqEdges)
  return {
    unknown,
    design: { nodes: list.map(n => ({ id: n.id, type: n.type, x: pos[n.id].x, y: pos[n.id].y, replicas: n.replicas, ...(n.label ? { label: n.label } : {}) })), edges: uniqEdges },
  }
}
