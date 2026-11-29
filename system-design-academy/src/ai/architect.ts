import { COMPONENTS, COMPONENT_MAP, GROUP_META } from '../content/components'
import { fieldsFor } from '../content/configs'
import type { SavedDesign } from '../store'

const catalogue = () => {
  const generic = COMPONENTS.filter(c => !c.group).map(c => `${c.type}: ${c.label} — ${c.description}`).join('\n')
  const brands = Object.entries(GROUP_META).map(([g, m]) => `## ${m.label}\n${COMPONENTS.filter(c => c.group === g).map(c => `${c.type}: ${c.label}`).join('; ')}`).join('\n')
  return `### Generic building blocks (cloud-agnostic)\n${generic}\n\n### Real cloud services & tools (official icons; use these when the user names a cloud or tool)\n${brands}`
}

export const ARCHITECT_SYSTEM = () => `You are a principal software architect. You turn a product description into a production-grade architecture diagram built ONLY from this component catalogue (type: label — description):
${catalogue()}

Optional per-component config keys (use exact option strings):
${['load-balancer', 'redis', 'queue', 'cdn', 'postgres', 'vector-db', 'llm-gateway', 'event-stream', 'api-gateway', 'rate-limiter', 'agent-planner', 'guardrail-filter', 'gitops-controller', 'slo-monitor'].map(t => `${t}: ${fieldsFor(t).map(f => `${f.key}=[${f.options.join('|')}]`).join('; ')}`).join('\n')}

Reply with a short explanation (3-8 bullet points: key decisions, capacity math, trade-offs), then ONE fenced \`\`\`json block exactly like:
{"title":"...","trafficRps":5000,"nodes":[{"id":"client1","type":"web-client","label":"optional custom name","replicas":1,"config":{}}],"edges":[["client1","lb1"]]}
Rules:
- Every node type MUST be from the catalogue; ids are short lowercase unique; start from at least one client; use replicas for horizontal scaling; 5-24 nodes.
- If the user names a cloud (AWS / Azure / GCP) or specific tools (Kubernetes, Kafka, Grafana, GitHub Actions…), use those real-service types instead of generic ones, and stay within that cloud unless asked for multi-cloud.
- EDGE DIRECTION MATTERS: each edge is [from, to] in the direction the request or data travels: client → edge/CDN → gateway/LB → service → cache → database; producer → queue/stream → consumer/worker; app → telemetry collector → metrics/log/trace store → dashboard; CI → registry → deploy target. Never point an edge INTO a client; responses are implied.
- When the user asks to modify an existing diagram, return the FULL updated diagram.`

interface Raw { title?: string; trafficRps?: number; nodes: { id: string; type: string; label?: string; replicas?: number; config?: Record<string, string> }[]; edges: [string, string][] }

/** Extract the JSON block, validate types, and lay nodes out left→right by graph depth. */
export function parseArchitecture(text: string): { design: SavedDesign; title?: string; trafficRps?: number; dropped: string[] } {
  const m = text.match(/```json\s*([\s\S]*?)```/) ?? text.match(/(\{[\s\S]*"nodes"[\s\S]*\})/)
  if (!m) throw new Error('The model did not return a JSON diagram. Try rephrasing.')
  const raw = JSON.parse(m[1]) as Raw
  const dropped = raw.nodes.filter(n => !COMPONENT_MAP[n.type]).map(n => `${n.id} (${n.type})`)
  const nodes = raw.nodes.filter(n => COMPONENT_MAP[n.type])
  const ids = new Set(nodes.map(n => n.id))
  const typeOf = (id: string) => COMPONENT_MAP[nodes.find(n => n.id === id)!.type]
  // Safety net for flow direction: traffic always originates at clients, so flip any edge pointing into one.
  const oriented = (raw.edges ?? []).filter(([a, b]) => ids.has(a) && ids.has(b) && a !== b)
    .map(([a, b]): [string, string] => typeOf(b).category === 'client' && typeOf(a).category !== 'client' ? [b, a] : [a, b])
  const edges = [...new Map(oriented.map(e => [e.join('>'), e])).values()]
  const pos = layoutPositions(nodes.map(n => n.id), edges)
  return {
    title: raw.title, trafficRps: raw.trafficRps, dropped,
    design: {
      nodes: nodes.map(n => ({ id: n.id, type: n.type, x: pos[n.id].x, y: pos[n.id].y, replicas: Math.max(1, Math.min(64, n.replicas ?? 1)), ...(n.label ? { label: n.label } : {}), ...(n.config ? { config: n.config } : {}) })),
      edges,
    },
  }
}

/** Left→right layered layout: column = longest path from a root, rows centred per column. */
export function layoutPositions(ids: string[], edges: [string, string][]): Record<string, { x: number; y: number }> {
  const depth: Record<string, number> = Object.fromEntries(ids.map(id => [id, 0]))
  for (let k = 0; k < ids.length; k++) for (const [a, b] of edges) if (a in depth && b in depth && depth[b] < depth[a] + 1 && depth[a] + 1 < ids.length) depth[b] = depth[a] + 1
  const cols: Record<number, string[]> = {}
  for (const id of ids) (cols[depth[id]] ??= []).push(id)
  const pos: Record<string, { x: number; y: number }> = {}
  for (const [c, list] of Object.entries(cols)) list.forEach((id, i) => { pos[id] = { x: +c * 300, y: (i - (list.length - 1) / 2) * 170 + 300 } })
  return pos
}

export const describeDesign = (d: SavedDesign) => JSON.stringify({ nodes: d.nodes.map(({ id, type, label, replicas, config }) => ({ id, type, label, replicas, config })), edges: d.edges })
