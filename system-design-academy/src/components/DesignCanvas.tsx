import { useCallback, useEffect, useMemo, useRef, useState, type DragEvent, type KeyboardEvent as ReactKeyboardEvent } from 'react'
import {
  ReactFlow, ReactFlowProvider, getNodesBounds, getViewportForBounds, Background, Controls, MiniMap, Handle, Position, addEdge, useEdgesState, useNodesState, useReactFlow, getBezierPath, BaseEdge,
  useInternalNode, ConnectionMode,
  type Connection, type Edge, type EdgeProps, type InternalNode, type Node, type NodeProps,
} from '@xyflow/react'
import '@xyflow/react/dist/style.css'
import { ArrowLeftRight, ChevronRight, Copy, Download, Info, LayoutGrid, Pencil, Plus, Redo2, Search, Skull, SlidersHorizontal, Trash2, Undo2, Upload, X, Zap } from 'lucide-react'
import { COMPONENTS, COMPONENT_MAP, CATEGORY_COLOR, GROUP_META } from '../content/components'
import { BRAND_GROUPS, ICON_LOADERS } from '../content/brand.generated'
import NodeGlyph, { colorOf, edgeOf, inkOf, kindOf } from './NodeGlyph'
import BrandIcon from './BrandIcon'
import { defaultsFor, fieldsFor } from '../content/configs'
import type { Problem, ComponentDef } from '../content/types'
import { simulate, type SimResult } from '../sim/engine'
import { grantBadge, useApp, type SavedDesign } from '../store'
import { exportDesign, type ExportFormat } from './exporters'
import { parseMermaid } from './mermaid'
import { layoutPositions } from '../ai/architect'
import { canvasKeyboardStep } from './a11y'
import { t } from '../i18n'

type NData = {
  type: string; replicas: number; label?: string; config?: Record<string, string>
  util?: number; rps?: number; dead?: boolean
  act?: { replicas: (d: number) => void; details: () => void; info: () => void }
  showInfo?: boolean
}
type FNode = Node<NData>
const ID_PREFIX: Record<string, string> = { client: 'client', compute: 'server', networking: 'net', database: 'db', messaging: 'msg', reliability: 'rel' }
const short = (t: string) => ({ 'web-client': 'client', 'mobile-client': 'client', 'app-server': 'server', 'load-balancer': 'balancer', postgres: 'postgresql', redis: 'redis', queue: 'queue', cdn: 'cdn', 'api-gateway': 'gateway' } as Record<string, string>)[t] ?? t.replace(/-/g, '')

const fmt = (n: number) => n >= 1e6 ? `${(n / 1e6).toFixed(1)}M` : n >= 1e4 ? `${Math.round(n / 1e3)}K` : Math.round(n).toLocaleString()

/** Provider/stack colour for real services (AWS orange, Azure blue…), category colour for generic components. */

/** The two-row stat footer under each node, tailored by component type. */
function footer(d: NData, def?: ComponentDef): [string, string][] {
  const cfg = { ...defaultsFor(d.type), ...d.config }
  const rps = d.rps ?? 0
  const cap = def ? def.capacityRps * Math.max(1, d.replicas) : 0
  const t = def?.base ?? d.type // real services report like their generic base
  switch (def?.category) {
    case 'client': return []
    case 'database': {
      if (t === 'object-storage') return [['REQ/S', fmt(rps)], ['CLASS', cfg.class ?? '']]
      if (t === 'vector-db') return [['QPS', `${fmt(rps)} / ${fmt(cap)}`], ['INDEX', `${cfg.index} · ${cfg.shards} shard(s)`]]
      if (t === 'redis' || t === 'semantic-cache') return [['HIT', `${Math.round((def.hitRatio ?? 0.9) * 100)}%`], ['TTL', `${cfg.ttl ?? '1h'}${cfg.jitter === 'Enabled' ? ' ±jitter' : ''}`]]
      return [['LOAD', `${fmt(rps)} / ${fmt(cap)}/s`], [cfg.role ? 'ROLE' : 'REGION', cfg.role ?? cfg.region ?? '—'], ...(cfg.maxConn ? [['CONN', cfg.maxConn] as [string, string]] : [])]
    }
    case 'messaging': return [['RATE', `${fmt(rps)}/s`], cfg.partitions ? ['PARTITIONS', cfg.partitions] : ['DLQ', cfg.dlq === 'Enabled' ? 'on' : 'off']]
    case 'reliability':
      if (t === 'dr-region') return [['RPO', cfg.rpo], ['RTO', cfg.rto]]
      return [['COST', `$${(def.costPerMonth * Math.max(1, d.replicas)).toLocaleString()}/mo`]]
    case 'networking':
      if (t === 'cdn') return [['HIT', `${Math.round((def.hitRatio ?? 0.9) * 100)}%`], ['TTL', cfg.ttl]]
      if (t === 'load-balancer') return [['RPS', `${fmt(rps)} / ${fmt(cap)}`], ['ALGO', `${cfg.layer === 'Layer 4' ? 'L4' : 'L7'} · ${cfg.algorithm}`]]
      if (t === 'rate-limiter') return [['ALGO', cfg.algorithm], ['SCOPE', cfg.scope]]
      return [['RPS', cap >= 1e8 ? fmt(rps) : `${fmt(rps)} / ${fmt(cap)}`]]
    default: return [['RPS', cap >= 1e8 ? fmt(rps) : `${fmt(rps)} / ${fmt(cap)}`], ['SIZE', (cfg.instance ?? cfg.accelerator ?? cfg.memory ?? '—').split(' (')[0]]]
  }
}

/** Connection points on all four sides. In loose mode any of them can start or end a link, and the link points
 *  from where the drag STARTED to where it ENDED, so A→B or B→A follows the user's gesture. */
const HANDLES = [Position.Left, Position.Right, Position.Top, Position.Bottom]

function SysNode({ id, data, selected }: NodeProps<FNode>) {
  const def = COMPONENT_MAP[data.type]
  const color = colorOf(def)
  const u = data.util ?? 0
  const over = u > 1
  const rows = footer(data, def)
  const showBar = def && def.capacityRps < 1e8 && def.category !== 'client'
  return (
    <div className={`relative rounded-2xl border-2 w-[240px] ${data.dead ? 'opacity-40 grayscale' : ''}`}
      style={{ borderColor: edgeOf(color), background: `color-mix(in oklab, ${color} 16%, var(--surface))`, boxShadow: selected ? `0 0 0 4px ${color}44, 0 8px 30px -8px ${color}88` : `0 6px 20px -12px ${color}` }}>
      {HANDLES.map(p => <Handle key={p} id={p} type="source" position={p} aria-label={`Connect ${id} (${p})`} className="sda-handle" style={{ background: p === Position.Right ? '#f5c26b' : 'var(--bg)', border: `2px solid ${p === Position.Right ? 'var(--bg)' : color}`, width: 12, height: 12 }} />)}
      <div className="flex items-center gap-2.5 px-3 pt-2.5 pb-2" style={{ borderLeft: `5px solid ${color}`, borderRadius: '14px 0 0 0' }}>
        <NodeGlyph def={def} type={data.type} />
        <div className="min-w-0 flex-1">
          <div className="text-[9px] font-semibold tracking-[0.16em] uppercase truncate" style={{ color: inkOf(color) }}>{kindOf(def)}</div>
          <div className="text-[13px] font-semibold leading-tight truncate" style={{ color: inkOf(color) }} title={data.label || def?.label}>{data.label || def?.label || data.type}</div>
          <div className="mt-0.5 inline-block text-[10px] font-mono px-1.5 rounded text-fg" style={{ background: 'var(--node-footer-bg, rgba(0,0,0,.25))' }}>{id}{data.replicas > 1 ? ` ×${data.replicas}` : ''}</div>
        </div>
        <div className="flex items-center gap-1 nodrag">
          <button title="Info" onClick={e => { e.stopPropagation(); data.act?.info() }} className="w-6 h-6 grid place-items-center rounded-full hover:bg-black/20 text-muted"><Info size={14} /></button>
          <button title="Details" onClick={e => { e.stopPropagation(); data.act?.details() }} className="w-6 h-6 grid place-items-center rounded-full hover:bg-black/20 text-muted"><SlidersHorizontal size={14} /></button>
        </div>
      </div>
      {rows.length > 0 && (
        <div className="px-3 py-1.5 text-[10px] font-mono uppercase border-t space-y-0.5" style={{ borderColor: `${color}55`, background: over ? 'color-mix(in oklab, #ef4444 22%, var(--surface))' : 'var(--node-footer-bg, rgba(0,0,0,.18))', borderRadius: showBar ? 0 : '0 0 14px 14px' }}>
          {[rows.slice(0, 2), rows.slice(2)].filter(r => r.length).map((r, i) => (
            <div key={i} className="flex justify-between gap-2" style={{ color: over && i === 0 ? 'var(--status-bad, #fca5a5)' : undefined }}>{r.map(([k, v]) => <span key={k} className="truncate"><span className="text-muted">{k}:</span> {v}</span>)}</div>
          ))}
        </div>
      )}
      {showBar && (
        <div className="h-[18px] rounded-b-[14px] overflow-hidden relative text-[9px] font-mono" style={{ background: 'var(--node-footer-bg, rgba(0,0,0,.3))' }}>
          <div className="h-full transition-all" style={{ width: `${Math.min(100, u * 100)}%`, background: over ? '#ef4444' : u > 0.85 ? '#f59e0b' : '#22c55e', opacity: 0.55 }} />
          <span className="absolute inset-0 flex items-center justify-between px-3"><span>UTIL</span><span>{(u * 100).toFixed(0)}%</span></span>
        </div>
      )}
      {data.showInfo && def && (
        <div className="absolute left-0 top-full mt-2 z-50 w-[260px] card p-3 text-xs nodrag" onClick={e => e.stopPropagation()}>
          <div className="font-semibold mb-1" style={{ color: inkOf(color) }}>{def.label}</div>
          <p className="text-muted mb-2">{def.description}</p>
          <div className="grid grid-cols-3 gap-1 font-mono">
            <div><div className="text-muted text-[9px]">CAPACITY</div>{def.capacityRps >= 1e8 ? '—' : `${fmt(def.capacityRps)}/s`}</div>
            <div><div className="text-muted text-[9px]">LATENCY</div>{def.latencyMs}ms</div>
            <div><div className="text-muted text-[9px]">COST</div>${def.costPerMonth}/mo</div>
          </div>
        </div>
      )}
    </div>
  )
}

/** Point where the line from the node's centre toward (tx,ty) leaves the node's rectangle. */
function borderPoint(n: InternalNode, tx: number, ty: number) {
  const w = n.measured.width ?? 240, h = n.measured.height ?? 90
  const cx = n.internals.positionAbsolute.x + w / 2, cy = n.internals.positionAbsolute.y + h / 2
  const dx = tx - cx, dy = ty - cy
  if (!dx && !dy) return { x: cx, y: cy, pos: Position.Right }
  const s = Math.min(Math.abs((w / 2) / (dx || 1e-9)), Math.abs((h / 2) / (dy || 1e-9)))
  const x = cx + dx * s, y = cy + dy * s
  const pos = Math.abs(dx) * h > Math.abs(dy) * w ? (dx > 0 ? Position.Right : Position.Left) : (dy > 0 ? Position.Bottom : Position.Top)
  return { x, y, pos }
}

/** Floating, direction-aware edge: always drawn source → target (the drag's start → end), whatever handles were
 *  used or wherever the nodes move. Marching dashes + a packet dot + arrowhead all flow toward the target. */
function FlowEdge({ id, source, target, data, selected }: EdgeProps<Edge<{ rps?: number; color?: string }>>) {
  const s = useInternalNode(source), t = useInternalNode(target)
  if (!s || !t) return null
  const sc = { x: s.internals.positionAbsolute.x + (s.measured.width ?? 240) / 2, y: s.internals.positionAbsolute.y + (s.measured.height ?? 90) / 2 }
  const tc = { x: t.internals.positionAbsolute.x + (t.measured.width ?? 240) / 2, y: t.internals.positionAbsolute.y + (t.measured.height ?? 90) / 2 }
  const a = borderPoint(s, tc.x, tc.y), b = borderPoint(t, sc.x, sc.y)
  const [path, lx, ly] = getBezierPath({ sourceX: a.x, sourceY: a.y, sourcePosition: a.pos, targetX: b.x, targetY: b.y, targetPosition: b.pos })
  const color = data?.color ?? 'var(--accent)'
  const arrowAngle = { [Position.Left]: 0, [Position.Right]: 180, [Position.Top]: 90, [Position.Bottom]: -90 }[b.pos]
  const rps = data?.rps ?? 0
  const dur = rps > 0 ? Math.max(0.6, 2.4 - Math.log10(rps + 1) * 0.45) : 2.4
  return (
    <g className="sda-edge">
      <BaseEdge id={id} path={path} style={{ stroke: color, strokeOpacity: 0.3, strokeWidth: selected ? 5 : 3 }} />
      <path d={path} className="sda-edge-path" fill="none" style={{ stroke: color, strokeWidth: selected ? 2.5 : 1.8 }} />
      <path d="M -16 -10 L 0 0 L -16 10" transform={`translate(${b.x} ${b.y}) rotate(${arrowAngle})`} fill="none" stroke={color} strokeWidth={5} strokeLinecap="round" strokeLinejoin="round" />
      <circle r={4} className="sda-dot" fill={color} style={{ filter: `drop-shadow(0 0 4px ${color})` }}>
        <animateMotion dur={`${dur}s`} repeatCount="indefinite" path={path} />
      </circle>
      {rps > 0 && <foreignObject x={lx - 28} y={ly - 10} width={56} height={20} style={{ overflow: 'visible' }}>
        <div className="text-[10px] font-mono text-center rounded bg-surface border border-line px-1">{fmt(rps)}/s</div>
      </foreignObject>}
    </g>
  )
}
const nodeTypes = { sys: SysNode }
const edgeTypes = { flow: FlowEdge }

type AnyDesign = SavedDesign | Problem['broken'] | undefined
export function toFlow(d?: AnyDesign): { nodes: FNode[]; edges: Edge[] } {
  if (!d) return { nodes: [], edges: [] }
  return {
    nodes: d.nodes.map(n => ({ id: n.id, type: 'sys', position: { x: n.x, y: n.y }, data: { type: n.type, replicas: n.replicas ?? 1, label: n.label, config: n.config } })),
    edges: d.edges.map(([s, t]) => ({ id: `${s}-${t}`, source: s, target: t, type: 'flow' })),
  }
}

function PaletteItem({ c, hl, onAdd }: { c: ComponentDef; hl?: boolean; onAdd: (t: string) => void }) {
  const color = colorOf(c)
  return (
    <div draggable onDragStart={e => e.dataTransfer.setData('application/sda', c.type)} onClick={() => onAdd(c.type)}
      className="flex items-center gap-2.5 px-2.5 py-2 rounded-xl border-2 cursor-grab hover:brightness-110 transition"
      style={{ borderColor: hl ? edgeOf(color) : `color-mix(in oklab, ${color} 40%, var(--line))`, background: `color-mix(in oklab, ${color} ${hl ? 22 : 10}%, var(--surface))` }}
      title={`${c.label}${c.base ? ` · behaves like ${COMPONENT_MAP[c.base]?.label}` : ''}\n${c.capacityRps < 1e8 ? `${c.capacityRps} rps · ` : ''}${c.latencyMs}ms · $${c.costPerMonth}/mo`}>
      <NodeGlyph def={c} type={c.type} size={32} />
      <div className="min-w-0"><div className="text-sm font-semibold truncate" style={{ color: inkOf(color) }}>{c.label}</div><div className="text-[11px] text-muted truncate">{c.description}</div></div>
      <Plus size={15} className="ml-auto shrink-0" style={{ color: inkOf(color) }} />
    </div>
  )
}

const CATS = ['client', 'compute', 'networking', 'database', 'messaging', 'reliability'] as const
/** Generic blocks sit on top: you learn the concept first, then the vendor service that implements it. */
const SECTION_TREE: { title: string; children: { key: string; label: string; color: string; icon?: string; items: ComponentDef[] }[] }[] = [
  { title: 'Generic icons', children: CATS.map(cat => ({ key: cat, label: cat, color: CATEGORY_COLOR[cat], items: COMPONENTS.filter(c => !c.group && c.category === cat) })) },
  { title: 'Cloud', children: BRAND_GROUPS.filter(g => g.parent === 'Cloud').map(g => ({ key: g.id, label: g.label, color: g.color, icon: g.icon, items: COMPONENTS.filter(c => c.group === g.id) })) },
  { title: 'Platform & DevOps', children: BRAND_GROUPS.filter(g => g.parent === 'Stacks').map(g => ({ key: g.id, label: g.label, color: g.color, items: COMPONENTS.filter(c => c.group === g.id) })) },
]

function Palette({ required, onAdd }: { required: string[]; onAdd: (t: string) => void }) {
  const [q, setQ] = useState('')
  const [open, setOpen] = useState<Record<string, boolean>>({ 'Generic icons': true, Cloud: true, 'Platform & DevOps': true })
  const toggle = (k: string) => setOpen(o => ({ ...o, [k]: !o[k] }))
  const ql = q.toLowerCase()
  const filtered = q ? COMPONENTS.filter(c => `${c.label} ${c.description} ${c.type} ${c.group ? GROUP_META[c.group]?.label : ''}`.toLowerCase().includes(ql)) : null
  return (
    <div className="space-y-3">
      <div className="flex items-center gap-2 border border-line rounded-md px-2"><Search size={14} className="text-muted" /><input value={q} onChange={e => setQ(e.target.value)} placeholder={`Search ${COMPONENTS.length} components (e.g. Lambda, Grafana)`} className="bg-transparent py-1.5 text-sm outline-none w-full" /></div>
      {filtered ? <div className="space-y-1.5">{filtered.slice(0, 120).map(c => <PaletteItem key={c.type} c={c} onAdd={onAdd} />)}{!filtered.length && <div className="text-xs text-muted">No match.</div>}</div> : <>
        {required.length > 0 && <div className="rounded-xl p-2 border-2 border-accent/70 space-y-1.5"><div className="chip border-0 px-1">Required components</div>{required.map(t => COMPONENT_MAP[t] && <PaletteItem key={t} c={COMPONENT_MAP[t]} hl onAdd={onAdd} />)}</div>}
        {SECTION_TREE.map(sec => (
          <div key={sec.title} className="space-y-1.5">
            <button onClick={() => toggle(sec.title)} className="w-full flex items-center gap-2 text-[11px] uppercase tracking-[0.18em] text-muted font-semibold pt-1">
              <ChevronRight size={13} className={`transition ${open[sec.title] ? 'rotate-90' : ''}`} />{sec.title}<span className="normal-case tracking-normal">({sec.children.reduce((s, c) => s + c.items.length, 0)})</span>
            </button>
            {open[sec.title] && sec.children.map(ch => (
              <div key={ch.key}>
                <button onClick={() => toggle(ch.key)} className="w-full flex items-center gap-2 px-3 py-2.5 border border-line rounded-md text-xs uppercase tracking-[0.14em]" style={{ borderLeft: `4px solid ${ch.color}` }}>
                  {ch.icon ? <span className="w-6 h-6 shrink-0 rounded bg-white grid place-items-center"><BrandIcon icon={ch.icon} size={20} title={ch.label} /></span> : <span className="w-2.5 h-2.5 rounded-full" style={{ background: ch.color }} />}{ch.label}<span className="text-muted normal-case tracking-normal">({ch.items.length})</span><ChevronRight size={14} className={`ml-auto transition ${open[ch.key] ? 'rotate-90' : ''}`} />
                </button>
                {open[ch.key] && (
                  <div className="mt-1.5 space-y-2 pl-1">
                    {(ch.key in GROUP_META ? CATS.filter(cat => ch.items.some(c => c.category === cat)) : [null]).map(cat => (
                      <div key={cat ?? 'all'} className="space-y-1.5">
                        {cat && <div className="text-[10px] uppercase tracking-[0.18em] text-muted px-1 pt-1">{cat}</div>}
                        {ch.items.filter(c => !cat || c.category === cat).map(c => <PaletteItem key={c.type} c={c} onAdd={onAdd} />)}
                      </div>
                    ))}
                  </div>
                )}
              </div>
            ))}
          </div>
        ))}
      </>}
    </div>
  )
}

function DetailsPanel({ node, onClose, onChange, onDuplicate, onDelete }: {
  node: FNode; onClose: () => void; onChange: (patch: Partial<NData>) => void; onDuplicate: () => void; onDelete: () => void
}) {
  const def = COMPONENT_MAP[node.data.type]
  const color = colorOf(def)
  const cfg = { ...defaultsFor(node.data.type), ...node.data.config }
  return (
    <div data-noexport className="absolute right-3 top-3 bottom-3 w-[340px] z-20 rounded-3xl border-2 flex flex-col overflow-hidden" style={{ borderColor: edgeOf(color), background: 'var(--surface)' }}>
      <div className="flex items-center gap-3 p-4 border-b border-line">
        <NodeGlyph def={def} type={node.data.type} size={44} />
        <div className="min-w-0 flex-1">
          <div className="flex items-baseline gap-2"><span className="font-semibold text-lg truncate" style={{ color: inkOf(color) }}>{node.data.label || def?.label}</span><span className="font-mono text-xs text-muted">{node.id}</span></div>
          <div className="text-[11px] tracking-[0.2em] uppercase font-semibold" style={{ color: inkOf(color) }}>{kindOf(def)}</div>
          {def?.base && <div className="text-[11px] text-muted">Simulates as {COMPONENT_MAP[def.base]?.label}</div>}
        </div>
        <button onClick={onClose} className="w-8 h-8 grid place-items-center rounded-full border border-line"><X size={16} /></button>
      </div>
      <div className="flex-1 overflow-auto p-4 space-y-4">
        <label className="block"><div className="text-[11px] tracking-[0.18em] uppercase text-muted mb-1">Display name</div>
          <input value={node.data.label ?? ''} placeholder={def?.label} onChange={e => onChange({ label: e.target.value || undefined })} className="w-full bg-bg border border-line rounded-full px-4 py-2 text-sm" /></label>
        {def && def.capacityRps < 1e8 && def.category !== 'client' && (
          <label className="block"><div className="text-[11px] tracking-[0.18em] uppercase text-muted mb-1">Instances / replicas</div>
            <div className="flex items-center gap-2"><input type="range" min={1} max={64} value={node.data.replicas} onChange={e => onChange({ replicas: +e.target.value })} className="flex-1 accent-[var(--accent)]" /><span className="font-mono w-10 text-right">×{node.data.replicas}</span></div>
            <div className="text-xs text-muted mt-1">Capacity {fmt(def.capacityRps * node.data.replicas)} rps · ${(def.costPerMonth * node.data.replicas).toLocaleString()}/mo</div></label>
        )}
        {fieldsFor(node.data.type).map(f => (
          <label key={f.key} className="block">
            <div className="text-[11px] tracking-[0.18em] uppercase text-muted mb-1">{f.label}</div>
            <select value={cfg[f.key]} onChange={e => onChange({ config: { ...node.data.config, [f.key]: e.target.value } })} className="w-full bg-bg border border-line rounded-full px-4 py-2 text-sm">
              {f.options.map(o => <option key={o}>{o}</option>)}
            </select>
            {f.help && <p className="text-xs text-muted mt-1.5 leading-relaxed">{f.help}</p>}
          </label>
        ))}
      </div>
      <div className="flex gap-2 p-3 border-t border-line">
        <button className="btn btn-ghost flex-1 justify-center" onClick={onDuplicate}><Copy size={14} />Duplicate</button>
        <button className="btn btn-ghost flex-1 justify-center text-bad" onClick={onDelete}><Trash2 size={14} />Delete</button>
      </div>
    </div>
  )
}

interface Props {
  problem?: Problem
  initial?: SavedDesign
  onChange?: (d: SavedDesign, r: SimResult) => void
  /** Render the palette into an external slot (left panel); if absent it's shown inline. */
  paletteSlot?: (palette: React.ReactNode) => React.ReactNode
  resetKey?: number
  loadDesign?: AnyDesign
  exportName?: string
}

function Inner({ problem, initial, onChange, paletteSlot, resetKey, loadDesign, exportName }: Props) {
  const init = useMemo(() => toFlow(initial), []) // eslint-disable-line react-hooks/exhaustive-deps
  const [nodes, setNodes, onNodesChange] = useNodesState<FNode>(init.nodes)
  const [edges, setEdges, onEdgesChange] = useEdgesState<Edge>(init.edges)
  const [load, setLoad] = useState(1)
  const [dead, setDead] = useState<Record<string, true>>({})
  const [chaos, setChaos] = useState(false)
  const [detailsId, setDetailsId] = useState<string | null>(null)
  const [infoId, setInfoId] = useState<string | null>(null)
  const [menu, setMenu] = useState<{ id: string; x: number; y: number } | null>(null)
  const [edgeMenu, setEdgeMenu] = useState<{ id: string; x: number; y: number } | null>(null)
  const locale = useApp(s => s.locale)
  const [renaming, setRenaming] = useState<string | null>(null)
  const [exportOpen, setExportOpen] = useState(false)
  const [busy, setBusy] = useState('')
  const [connectingFrom, setConnectingFrom] = useState<string | undefined>(undefined)
  const [a11yStatus, setA11yStatus] = useState('')
  const [historyCounts, setHistoryCounts] = useState({ past: 0, future: 0 })
  const rf = useReactFlow()
  const wrap = useRef<HTMLDivElement>(null)

  useEffect(() => { if (resetKey) { const f = toFlow(loadDesign); setNodes(f.nodes); setEdges(f.edges); setDead({}); setDetailsId(null); setTimeout(() => rf.fitView({ maxZoom: 1, padding: 0.2 }), 50) } }, [resetKey]) // eslint-disable-line react-hooks/exhaustive-deps

  const nextId = useCallback((type: string, taken: FNode[]) => {
    const base = short(type) || ID_PREFIX[COMPONENT_MAP[type]?.category ?? 'compute']
    let i = 1; while (taken.some(n => n.id === `${base}${i}`)) i++
    return `${base}${i}`
  }, [])
  const add = useCallback((type: string, pos?: { x: number; y: number }) => {
    setNodes(ns => {
      const p = pos ?? { x: 80 + (ns.length % 4) * 280, y: 60 + Math.floor(ns.length / 4) * 170 }
      return [...ns, { id: nextId(type, ns), type: 'sys', position: p, data: { type, replicas: 1 } }]
    })
  }, [setNodes, nextId])
  const patch = (id: string, p: Partial<NData>) => setNodes(ns => ns.map(n => n.id === id ? { ...n, data: { ...n.data, ...p } } : n))
  const duplicate = (id: string) => setNodes(ns => {
    const src = ns.find(n => n.id === id); if (!src) return ns
    return [...ns.map(n => ({ ...n, selected: false })), { ...src, id: nextId(src.data.type, ns), selected: true, position: { x: src.position.x + 40, y: src.position.y + 60 }, data: { ...src.data, config: src.data.config ? { ...src.data.config } : undefined } }]
  })
  const remove = (id: string) => { setNodes(ns => ns.filter(n => n.id !== id)); setEdges(es => es.filter(e => e.source !== id && e.target !== id)); if (detailsId === id) setDetailsId(null) }

  const onDrop = (e: DragEvent) => {
    e.preventDefault()
    const t = e.dataTransfer.getData('application/sda'); if (!t) return
    add(t, rf.screenToFlowPosition({ x: e.clientX, y: e.clientY }))
  }
  // Direction = drag gesture: the node you start from is the source, the node you drop on is the target.
  const onConnect = useCallback((c: Connection) => {
    if (!c.source || !c.target || c.source === c.target) return
    setEdges(es => es.some(e => e.source === c.source && e.target === c.target) ? es
      : addEdge({ id: `${c.source}-${c.target}`, source: c.source, target: c.target, type: 'flow' }, es))
  }, [setEdges])
  const reverseEdge = (id: string) => setEdges(es => es.map(e => e.id !== id ? e : { ...e, id: `${e.target}-${e.source}`, source: e.target, target: e.source, sourceHandle: null, targetHandle: null }))

  const design: SavedDesign = useMemo(() => ({
    nodes: nodes.map(n => ({ id: n.id, type: n.data.type, x: Math.round(n.position.x), y: Math.round(n.position.y), replicas: n.data.replicas, ...(n.data.label ? { label: n.data.label } : {}), ...(n.data.config ? { config: n.data.config } : {}) })),
    edges: edges.map(e => [e.source, e.target] as [string, string]),
  }), [nodes, edges])
  const sim = useMemo(() => {
    const live = design.nodes.filter(n => !dead[n.id])
    const liveEdges = design.edges.filter(([s, t]) => !dead[s] && !dead[t]).map(([source, target]) => ({ source, target }))
    return simulate(live, liveEdges, problem ?? { trafficRps: 1000, readRatio: 0.9, requirements: [] }, (problem?.trafficRps ?? 1000) * load)
  }, [design, dead, load, problem])
  const lastSaved = useRef('')
  useEffect(() => {
    const key = JSON.stringify(design) + sim.score + sim.totalCost
    if (key === lastSaved.current) return
    lastSaved.current = key
    onChange?.(design, sim)
  }, [design, sim]) // eslint-disable-line react-hooks/exhaustive-deps

  /* ---- undo / redo: snapshot the design once it settles (so a drag is one step) ---- */
  const past = useRef<SavedDesign[]>([])
  const future = useRef<SavedDesign[]>([])
  const lastSnap = useRef<string>(JSON.stringify(design))
  const applying = useRef(false)
  useEffect(() => {
    const json = JSON.stringify(design)
    if (json === lastSnap.current) return
    const timer = setTimeout(() => {
      if (applying.current) { applying.current = false; lastSnap.current = json; return }
      past.current = [...past.current.slice(-79), JSON.parse(lastSnap.current)]
      future.current = []
      lastSnap.current = json
      setHistoryCounts({ past: past.current.length, future: 0 })
    }, 350)
    return () => clearTimeout(timer)
  }, [design])
  const replaceDesign = (d: SavedDesign) => { const f = toFlow(d); setNodes(f.nodes); setEdges(f.edges) }
  const applyDesign = (d: SavedDesign) => { applying.current = true; replaceDesign(d) }
  const undo = () => {
    const prev = past.current.pop()
    if (!prev) return
    future.current.push(JSON.parse(lastSnap.current))
    applyDesign(prev)
    setHistoryCounts({ past: past.current.length, future: future.current.length })
  }
  const redo = () => {
    const next = future.current.pop()
    if (!next) return
    past.current.push(JSON.parse(lastSnap.current))
    applyDesign(next)
    setHistoryCounts({ past: past.current.length, future: future.current.length })
  }
  useEffect(() => {
    const h = (e: KeyboardEvent) => {
      const el = e.target as HTMLElement
      if (el.closest('input, textarea, select, [contenteditable="true"]') || !wrap.current?.isConnected || !wrap.current.offsetParent) return
      const mod = e.metaKey || e.ctrlKey
      if (mod && e.key.toLowerCase() === 'z') { e.preventDefault(); if (e.shiftKey) redo(); else undo() }
      else if (mod && e.key.toLowerCase() === 'y') { e.preventDefault(); redo() }
    }
    window.addEventListener('keydown', h); return () => window.removeEventListener('keydown', h)
  })
  const onCanvasKeyDown = (e: ReactKeyboardEvent<HTMLDivElement>) => {
    const el = e.target as HTMLElement
    const isTextInput = Boolean(el.closest('input, textarea, select, [contenteditable="true"]'))
    if (isTextInput) return
    const kbdKeys = ['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'Escape', 'Enter', 'c', 'C', '[', ']', 'Delete', 'Backspace']
    if (!kbdKeys.includes(e.key)) return
    const selectedNodeId = nodes.find(n => n.selected)?.id
    const res = canvasKeyboardStep({ design, selectedNodeId, connectingFrom }, e.key, isTextInput)
    if (res.cancelled) {
      e.preventDefault()
      setConnectingFrom(undefined)
      setNodes(ns => ns.map(n => (n.id === res.selectedNodeId ? n : { ...n, selected: false })))
      setA11yStatus('Cancelled canvas selection or connection.')
      return
    }
    if (res.selectedNodeId !== selectedNodeId) {
      setNodes(ns => ns.map(n => ({ ...n, selected: n.id === res.selectedNodeId })))
      if (res.selectedNodeId) setA11yStatus(`Selected ${res.selectedNodeId}`)
    }
    if (res.connectingFrom !== connectingFrom) {
      setConnectingFrom(res.connectingFrom)
      if (res.connectingFrom) setA11yStatus(`Connecting from ${res.connectingFrom}. Select target and press Enter or c.`)
    }
    if (res.design.nodes.length !== design.nodes.length) {
      e.preventDefault()
      e.stopPropagation()
      const kept = new Set(res.design.nodes.map(n => n.id))
      setNodes(ns => ns.filter(n => kept.has(n.id)))
      setEdges(es => es.filter(ed => kept.has(ed.source) && kept.has(ed.target)))
      if (detailsId && !kept.has(detailsId)) setDetailsId(null)
      setA11yStatus(`Removed node ${selectedNodeId ?? ''}.`)
      return
    }
    if (res.design.edges.length !== design.edges.length) {
      e.preventDefault()
      const [src, dst] = res.design.edges[res.design.edges.length - 1]
      setEdges(es => addEdge({ id: `${src}-${dst}`, source: src, target: dst, type: 'flow' }, es))
      setA11yStatus(`Connected ${src} to ${dst}.`)
      return
    }
    const moved = res.design.nodes.find((n, idx) => {
      const prev = design.nodes[idx]
      return prev && (prev.x !== n.x || prev.y !== n.y)
    })
    if (moved) {
      e.preventDefault()
      setNodes(ns => ns.map(n => (n.id === moved.id ? { ...n, position: { x: moved.x, y: moved.y } } : n)))
      setA11yStatus(`Moved ${moved.id} to ${moved.x}, ${moved.y}.`)
    }
  }
  const autoLayout = () => {
    const pos = layoutPositions(nodes.map(n => n.id), edges.map(e => [e.source, e.target] as [string, string]))
    setNodes(ns => ns.map(n => ({ ...n, position: pos[n.id] ?? n.position })))
    setTimeout(() => rf.fitView({ maxZoom: 1, padding: 0.2, duration: 300 }), 50)
  }
  const [importOpen, setImportOpen] = useState(false)
  const [mermaidOpen, setMermaidOpen] = useState(false)
  const [mermaidText, setMermaidText] = useState('')
  const [mermaidErr, setMermaidErr] = useState('')
  const importMermaid = () => {
    try {
      const { design: d, unknown } = parseMermaid(mermaidText)
      replaceDesign(d); setMermaidOpen(false); setMermaidText('')
      setBusy(unknown.length ? `Imported. Guessed "Application Server" for: ${unknown.slice(0, 4).join(', ')}${unknown.length > 4 ? '…' : ''} (change via Details)` : `Imported ${d.nodes.length} components`)
      setTimeout(() => { setBusy(''); rf.fitView({ maxZoom: 1, padding: 0.2 }) }, 2500)
    } catch (e) { setMermaidErr((e as Error).message) }
  }

  const viewNodes = nodes.map(n => ({
    ...n, data: {
      ...n.data, util: sim.nodes[n.id]?.util, rps: sim.nodes[n.id]?.inRps, dead: !!dead[n.id], showInfo: infoId === n.id,
      act: { replicas: (d: number) => patch(n.id, { replicas: Math.max(1, Math.min(64, n.data.replicas + d)) }), details: () => setDetailsId(n.id), info: () => setInfoId(i => i === n.id ? null : n.id) },
    },
  }))
  const viewEdges = edges.map(e => {
    const src = nodes.find(n => n.id === e.source)
    const color = colorOf(src ? COMPONENT_MAP[src.data.type] : undefined)
    return { ...e, type: 'flow', data: { rps: sim.edgeRps[`${e.source}->${e.target}`], color } }
  })

  const killRandom = () => {
    const candidates = nodes.filter(n => COMPONENT_MAP[n.data.type]?.category !== 'client' && !dead[n.id])
    if (!candidates.length) return
    const victim = candidates[Math.floor(Math.random() * candidates.length)]
    setDead(d => ({ ...d, [victim.id]: true })); setChaos(true)
  }
  useEffect(() => { if (chaos && Object.keys(dead).length && sim.checks.length && sim.checks.every(c => c.pass)) grantBadge('chaos') }, [chaos, dead, sim])

  const doExport = async (fmt: ExportFormat) => {
    setExportOpen(false); setDetailsId(null); setInfoId(null)
    const el = wrap.current?.querySelector<HTMLElement>('.react-flow__viewport')
    if (!el) return
    // React Flow's documented export recipe: render the viewport with a transform that fits every node
    const b = getNodesBounds(rf.getNodes())
    const width = Math.min(4000, Math.max(800, Math.round(b.width + 160))), height = Math.min(3000, Math.max(450, Math.round(b.height + 160)))
    const vp = getViewportForBounds(b, width, height, 0.2, 2, 0.08)
    setBusy('Exporting…')
    try {
      // Wait for official icon chunks before capturing; otherwise an immediate export can contain loading tiles.
      await Promise.all(design.nodes.map(n => ICON_LOADERS[COMPONENT_MAP[n.type]?.icon ?? '']?.()))
      await new Promise(r => setTimeout(r, 50))
      await exportDesign(fmt, el, design, exportName ?? problem?.id ?? 'architecture', setBusy, { width, height, transform: `translate(${vp.x}px, ${vp.y}px) scale(${vp.zoom})` })
    } catch (e) { alert(`Export failed: ${(e as Error).message}`) } finally { setBusy('') }
  }
  const importJson = () => {
    const i = document.createElement('input'); i.type = 'file'; i.accept = '.json'
    i.onchange = async () => { const f = i.files?.[0]; if (!f) return; replaceDesign(JSON.parse(await f.text()) as SavedDesign) }
    i.click()
  }

  const palette = <Palette required={problem?.required ?? []} onAdd={t => add(t)} />
  const budget = problem?.budget
  const detailsNode = nodes.find(n => n.id === detailsId)
  return (
    <div className="flex h-full min-h-0" onClick={() => { setMenu(null); setEdgeMenu(null); setExportOpen(false); setImportOpen(false) }}>
      {paletteSlot ? paletteSlot(palette) : <aside className="w-64 xl:w-80 shrink-0 border-r border-line p-3 overflow-auto">{palette}</aside>}
      <div className="flex-1 flex flex-col min-w-0">
        <div className="flex flex-wrap items-center gap-3 px-3 py-2 border-b border-line text-xs">
          <label className="flex items-center gap-2 min-w-0"><Zap size={14} className="text-accent" />Load ×{load.toFixed(1)}
            <input type="range" min={0.5} max={3} step={0.1} value={load} onChange={e => setLoad(+e.target.value)} className="w-20 xl:w-32 accent-[var(--accent)]" />
          </label>
          <span className="font-mono text-muted">{Math.round((problem?.trafficRps ?? 1000) * load).toLocaleString()} rps in</span>
          <button className="btn btn-ghost !py-1 !px-2 text-xs" onClick={killRandom}><Skull size={13} /> Chaos</button>
          {Object.keys(dead).length > 0 && <button className="btn btn-ghost !py-1 !px-2 text-xs" onClick={() => setDead({})}>Revive all</button>}
          <div className="ml-auto flex flex-wrap justify-end gap-2 items-center min-w-0">
            {busy && <span className="text-accent">{busy}</span>}
            <button className="btn btn-ghost !py-1 !px-2 text-xs" title="Undo (⌘Z)" disabled={!historyCounts.past} onClick={undo}><Undo2 size={13} /></button>
            <button className="btn btn-ghost !py-1 !px-2 text-xs" title="Redo (⇧⌘Z)" disabled={!historyCounts.future} onClick={redo}><Redo2 size={13} /></button>
            <button className="btn btn-ghost !py-1 !px-2 text-xs" title="Auto-layout" disabled={!nodes.length} onClick={autoLayout}><LayoutGrid size={13} /> Tidy</button>
            <div className="relative">
              <button className="btn btn-ghost !py-1 !px-2 text-xs" onClick={e => { e.stopPropagation(); setImportOpen(o => !o) }}><Upload size={13} /> Import</button>
              {importOpen && (
                <div className="card absolute right-0 mt-1 w-56 p-1 z-50" onClick={e => e.stopPropagation()}>
                  <button className="w-full text-left px-3 py-2 rounded hover:bg-surface-2 text-sm" onClick={() => { setImportOpen(false); importJson() }}>JSON file (.json)</button>
                  <button className="w-full text-left px-3 py-2 rounded hover:bg-surface-2 text-sm" onClick={() => { setImportOpen(false); setMermaidErr(''); setMermaidOpen(true) }}>Paste Mermaid diagram</button>
                </div>
              )}
            </div>
            <div className="relative">
              <button className="btn btn-primary !py-1 !px-2 text-xs" onClick={e => { e.stopPropagation(); setExportOpen(o => !o) }}><Download size={13} /> Export</button>
              {exportOpen && (
                <div className="card absolute right-0 mt-1 w-56 p-1 z-50" onClick={e => e.stopPropagation()}>
                  {([['png', 'PNG image'], ['jpeg', 'JPEG image'], ['pdf', 'PDF document'], ['gif', 'Animated GIF (flowing edges)'], ['md', 'Markdown + Mermaid'], ['json', 'JSON (re-importable)']] as [ExportFormat, string][]).map(([f, l]) => (
                    <button key={f} onClick={() => doExport(f)} className="w-full text-left px-3 py-2 rounded hover:bg-surface-2 text-sm flex justify-between"><span>{l}</span><span className="font-mono text-muted">.{f === 'jpeg' ? 'jpg' : f}</span></button>
                  ))}
                </div>
              )}
            </div>
            <button className="btn btn-ghost !py-1 !px-2 text-xs" title="Delete selected" onClick={() => { const ids = new Set(nodes.filter(n => n.selected).map(n => n.id)); setNodes(ns => ns.filter(n => !n.selected)); setEdges(es => es.filter(e => !e.selected && !ids.has(e.source) && !ids.has(e.target))) }}><Trash2 size={13} /></button>
          </div>
        </div>
        <div
          ref={wrap}
          tabIndex={0}
          role="region"
          aria-label={t('canvas.region', locale)}
          onKeyDown={onCanvasKeyDown}
          className="flex-1 relative grid-bg outline-none focus-visible:ring-2 focus-visible:ring-accent"
          onDragOver={e => e.preventDefault()}
          onDrop={onDrop}
        >
          <div className="sr-only" aria-live="polite" aria-atomic="true">{a11yStatus}</div>
          <ReactFlow nodes={viewNodes} edges={viewEdges} nodeTypes={nodeTypes} edgeTypes={edgeTypes} onNodesChange={onNodesChange} onEdgesChange={onEdgesChange} onConnect={onConnect}
            connectionMode={ConnectionMode.Loose} connectionRadius={36}
            onNodeContextMenu={(e, n) => { e.preventDefault(); const r = wrap.current!.getBoundingClientRect(); setEdgeMenu(null); setMenu({ id: n.id, x: e.clientX - r.left, y: e.clientY - r.top }) }}
            onEdgeContextMenu={(e, ed) => { e.preventDefault(); const r = wrap.current!.getBoundingClientRect(); setMenu(null); setEdgeMenu({ id: ed.id, x: e.clientX - r.left, y: e.clientY - r.top }) }}
            onNodeDoubleClick={(_, n) => setDetailsId(n.id)}
            onPaneClick={() => { setInfoId(null); setMenu(null); setEdgeMenu(null) }}
            fitView fitViewOptions={{ maxZoom: 1, padding: 0.2 }} minZoom={0.15} deleteKeyCode={['Backspace', 'Delete']} proOptions={{ hideAttribution: true }}>
            <Background gap={24} color="transparent" />
            <Controls />
            <MiniMap pannable zoomable style={{ background: 'var(--surface)', width: 150, height: 96 }} nodeColor={n => colorOf(COMPONENT_MAP[(n.data as NData).type])} />
          </ReactFlow>
          {!nodes.length && <div className="absolute inset-0 grid place-items-center pointer-events-none text-muted text-sm text-center px-8">Drag components from the library onto the canvas. To connect, drag from any dot on one component to another: traffic flows from where you start to where you drop.<br />Right-click a component or a connection for more options.</div>}
          {edgeMenu && (() => {
            const ed = edges.find(x => x.id === edgeMenu.id); if (!ed) return null
            const oppositeExists = edges.some(x => x.id !== ed.id && x.source === ed.target && x.target === ed.source)
            const name = (id: string) => nodes.find(n => n.id === id)?.data.label || COMPONENT_MAP[nodes.find(n => n.id === id)?.data.type ?? '']?.label || id
            return (
              <div data-noexport className="card absolute z-40 w-60 p-1 text-sm" style={{ left: edgeMenu.x, top: edgeMenu.y }} onClick={e => e.stopPropagation()}>
                <div className="px-3 py-1.5 text-xs text-muted truncate">{name(ed.source)} → {name(ed.target)}</div>
                <button disabled={oppositeExists} title={oppositeExists ? 'A connection in the opposite direction already exists' : undefined} className="w-full flex items-center gap-2 px-3 py-2 rounded hover:bg-surface-2 disabled:opacity-40" onClick={() => { reverseEdge(ed.id); setEdgeMenu(null) }}><ArrowLeftRight size={14} />Reverse direction</button>
                <button className="w-full flex items-center gap-2 px-3 py-2 rounded hover:bg-surface-2 text-bad" onClick={() => { setEdges(es => es.filter(x => x.id !== ed.id)); setEdgeMenu(null) }}><Trash2 size={14} />Delete connection</button>
              </div>
            )
          })()}
          {menu && (() => {
            const n = nodes.find(x => x.id === menu.id); if (!n) return null
            return (
              <div data-noexport className="card absolute z-40 w-48 p-1 text-sm" style={{ left: menu.x, top: menu.y }} onClick={e => e.stopPropagation()}>
                {renaming === n.id ? (
                  <input autoFocus defaultValue={n.data.label || COMPONENT_MAP[n.data.type]?.label} onKeyDown={e => { if (e.key === 'Enter') { patch(n.id, { label: (e.target as HTMLInputElement).value || undefined }); setRenaming(null); setMenu(null) } if (e.key === 'Escape') setRenaming(null) }}
                    onBlur={e => { patch(n.id, { label: e.target.value || undefined }); setRenaming(null); setMenu(null) }} className="w-full bg-bg border border-line rounded px-2 py-1.5" />
                ) : <>
                  <button className="w-full flex items-center gap-2 px-3 py-2 rounded hover:bg-surface-2" onClick={() => setRenaming(n.id)}><Pencil size={14} />Rename</button>
                  <button className="w-full flex items-center gap-2 px-3 py-2 rounded hover:bg-surface-2" onClick={() => { setDetailsId(n.id); setMenu(null) }}><SlidersHorizontal size={14} />Details</button>
                  <button className="w-full flex items-center gap-2 px-3 py-2 rounded hover:bg-surface-2" onClick={() => { duplicate(n.id); setMenu(null) }}><Copy size={14} />Duplicate</button>
                  <button className="w-full flex items-center gap-2 px-3 py-2 rounded hover:bg-surface-2 text-bad" onClick={() => { remove(n.id); setMenu(null) }}><Trash2 size={14} />Delete</button>
                </>}
              </div>
            )
          })()}
          {detailsNode && <DetailsPanel node={detailsNode} onClose={() => setDetailsId(null)} onChange={p => patch(detailsNode.id, p)} onDuplicate={() => duplicate(detailsNode.id)} onDelete={() => remove(detailsNode.id)} />}
          {mermaidOpen && (
            <div data-noexport className="absolute inset-0 z-30 bg-black/50 grid place-items-center p-6" onClick={() => setMermaidOpen(false)}>
              <div className="card w-full max-w-2xl p-5 space-y-3" onClick={e => e.stopPropagation()}>
                <div className="font-semibold">Import a Mermaid diagram</div>
                <p className="text-xs text-muted">Paste a <code>flowchart</code> / <code>graph</code>. Labels become components (e.g. "Redis", "Kafka", "S3", "API ×4" sets 4 replicas). This replaces the current canvas; ⌘Z undoes it.</p>
                <textarea autoFocus value={mermaidText} onChange={e => setMermaidText(e.target.value)} rows={12} spellCheck={false}
                  placeholder={'flowchart LR\n  user[Browser] --> lb[Load Balancer]\n  lb --> api["API ×4"] --> cache[(Redis)] --> db[(PostgreSQL)]'}
                  className="w-full font-mono text-xs bg-bg border border-line rounded p-3" />
                {mermaidErr && <div className="text-xs text-bad">{mermaidErr}</div>}
                <div className="flex justify-end gap-2"><button className="btn btn-ghost" onClick={() => setMermaidOpen(false)}>Cancel</button><button className="btn btn-primary" disabled={!mermaidText.trim()} onClick={importMermaid}>Import to canvas</button></div>
              </div>
            </div>
          )}
        </div>
        <div className="flex flex-wrap items-center gap-4 px-3 py-2 border-t border-line text-xs font-mono">
          <span>Cost <b className={budget && sim.totalCost > budget ? 'text-bad' : 'text-ok'}>${sim.totalCost.toLocaleString()}</b>{budget ? ` / $${budget.toLocaleString()}` : ''}/mo</span>
          {budget && <span className="w-32 h-1.5 bg-line rounded overflow-hidden"><span className="block h-full" style={{ width: `${Math.min(100, (sim.totalCost / budget) * 100)}%`, background: sim.totalCost > budget ? '#ef4444' : 'var(--accent)' }} /></span>}
          <span>p95 ≈ <b>{sim.p95}ms</b></span>
          {sim.bottleneck && <span>Hottest: <b className={sim.bottleneck.util > 1 ? 'text-bad' : ''}>{COMPONENT_MAP[sim.bottleneck.type]?.label} {(sim.bottleneck.util * 100).toFixed(0)}%</b></span>}
          {problem?.requirements && problem.requirements.length > 0 && <span>Live score <b className="text-accent">{sim.score}/100</b></span>}
          {sim.warnings.map(w => <span key={w} className="text-warn">⚠ {w}</span>)}
        </div>
      </div>
    </div>
  )
}

export default function DesignCanvas(p: Props) {
  return <ReactFlowProvider><Inner {...p} /></ReactFlowProvider>
}
