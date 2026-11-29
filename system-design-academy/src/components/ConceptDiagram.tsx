import { Fragment, useId, useLayoutEffect, useRef, useState } from 'react'
import type { ConceptDiagram } from '../content/diagrams'
import { COMPONENT_MAP, GROUP_META } from '../content/components'
import NodeGlyph, { colorOf, edgeOf, inkOf } from './NodeGlyph'

const W = 176
const H = 60
const STEP_X = 244
const STEP_Y = 108
/** Room under the last row for edges routed below the cards. */
const BELOW_GUTTER = 46
/** Below this the labels stop being readable, so the figure scrolls instead. */
const MIN_SCALE = 0.6

type Pt = { x: number; y: number }
const centre = (n: ConceptDiagram['nodes'][number]): Pt => ({ x: n.col * STEP_X + W / 2, y: n.row * STEP_Y + H / 2 })

/** Where the line from `a` to `b` crosses the border of the box around `a`. */
function border(a: Pt, b: Pt): Pt {
  const dx = b.x - a.x
  const dy = b.y - a.y
  const tx = dx ? W / 2 / Math.abs(dx) : Infinity
  const ty = dy ? H / 2 / Math.abs(dy) : Infinity
  const t = Math.min(tx, ty)
  return { x: a.x + dx * t, y: a.y + dy * t }
}

const groupOf = (type: string) => {
  const def = COMPONENT_MAP[type]
  if (!def?.group) return def?.category ?? 'component'
  const label = (GROUP_META[def.group]?.label ?? def.group).replace('Microsoft ', '').replace(' (OSS)', '')
  return ({ 'Platform & DevOps': 'DevOps', 'Data & Messaging': 'Data', 'CI/CD & GitOps': 'CI/CD' } as Record<string, string>)[label] ?? label
}

/**
 * A read-only architecture diagram built from the same components as the canvas palette.
 * Edges flow from the source to the target, matching the drag-direction rule in the Sandbox.
 * The whole figure scales down to fit its column so nothing is cut off on narrow screens.
 */
export default function ConceptDiagramView({ diagram, compact = false }: { diagram: ConceptDiagram; compact?: boolean }) {
  const uid = useId().replace(/:/g, '')
  const box = useRef<HTMLDivElement>(null)
  const [scale, setScale] = useState(1)
  const byId = Object.fromEntries(diagram.nodes.map(n => [n.id, n]))
  const cols = Math.max(...diagram.nodes.map(n => n.col))
  const rows = Math.max(...diagram.nodes.map(n => n.row))
  const width = cols * STEP_X + W
  const below = diagram.edges.some(e => e.route === 'below')
  const height = rows * STEP_Y + H + (below ? BELOW_GUTTER : 0)

  useLayoutEffect(() => {
    const el = box.current
    if (!el) return
    const fit = () => setScale(Math.max(MIN_SCALE, Math.min(1, (el.clientWidth - 24) / width)))
    fit()
    const ro = new ResizeObserver(fit)
    ro.observe(el)
    return () => ro.disconnect()
  }, [width])

  const paths = diagram.edges.flatMap((e, i) => {
    const from = byId[e.from]
    const to = byId[e.to]
    if (!from || !to) return []
    if (e.route === 'below') {
      const sx = from.col * STEP_X + W / 2
      const sy = from.row * STEP_Y + H
      const ex = to.col * STEP_X + W / 2
      const ey = to.row * STEP_Y + H
      const cy = Math.max(sy, ey) + 38
      return [{ key: `${e.from}-${e.to}-${i}`, d: `M ${sx} ${sy} C ${sx} ${cy} ${ex} ${cy} ${ex} ${ey}`, label: e.label ? { x: (sx + ex) / 2, y: cy - 7, text: e.label } : null }]
    }
    const a = centre(from)
    const b = centre(to)
    const start = border(a, b)
    const end = border(b, a)
    // Pull the arrowhead back from the border so it does not sit under the card shadow.
    const dx = end.x - start.x
    const dy = end.y - start.y
    const len = Math.hypot(dx, dy) || 1
    const tip = { x: end.x - (dx / len) * 2, y: end.y - (dy / len) * 2 }
    const mx = (start.x + tip.x) / 2
    const my = (start.y + tip.y) / 2
    const bend = Math.min(26, len / 4)
    const control = Math.abs(dy) < 2 || Math.abs(dx) < 2 ? { x: mx, y: my } : { x: mx, y: my - bend }
    const label = e.label ? { x: (start.x + 2 * control.x + tip.x) / 4, y: (start.y + 2 * control.y + tip.y) / 4 - 5, text: e.label } : null
    return [{ key: `${e.from}-${e.to}-${i}`, d: `M ${start.x} ${start.y} Q ${control.x} ${control.y} ${tip.x} ${tip.y}`, label }]
  })

  return (
    <figure className="space-y-2" aria-label={diagram.title}>
      <div ref={box} className="rounded-2xl border border-line bg-surface overflow-x-auto">
        <div className="mx-auto p-3" style={{ width: width * scale + 24 }}>
          <div style={{ height: height * scale }}>
            <div className="relative origin-top-left" style={{ width, height, transform: `scale(${scale})` }}>
              <svg className="absolute inset-0 pointer-events-none" width={width} height={height} aria-hidden>
                <defs>
                  <marker id={`arrow-${uid}`} viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse">
                    <path d="M 0 0 L 10 5 L 0 10 z" fill="var(--muted)" />
                  </marker>
                </defs>
                {paths.map(p => (
                  <path key={p.key} d={p.d} fill="none" stroke="var(--muted)" strokeWidth={1.5} strokeOpacity={0.55} markerEnd={`url(#arrow-${uid})`} className="sda-diagram-edge" />
                ))}
              </svg>
              {diagram.nodes.map(n => {
                const def = COMPONENT_MAP[n.type]
                const color = colorOf(def)
                return (
                  <div key={n.id} className="absolute rounded-xl border-2 flex items-center gap-2 px-2.5 overflow-hidden"
                    style={{ left: n.col * STEP_X, top: n.row * STEP_Y, width: W, height: H, borderColor: edgeOf(color), background: `color-mix(in oklab, ${color} 12%, var(--surface))` }}
                    title={def ? `${def.label} — ${def.description}` : n.type}>
                    <NodeGlyph def={def} type={n.type} size={compact ? 24 : 28} />
                    <div className="min-w-0">
                      <div className="text-[8px] font-semibold tracking-[0.12em] uppercase truncate" style={{ color: inkOf(color) }}>{groupOf(n.type)}</div>
                      <div className="text-[11.5px] font-semibold leading-tight truncate" style={{ color: inkOf(color) }}>{n.label || def?.label || n.type}</div>
                    </div>
                  </div>
                )
              })}
              {/* Labels live above the cards: a gap is only ~40px wide, so a label may overhang a card edge. */}
              <svg className="absolute inset-0 pointer-events-none" width={width} height={height} aria-hidden>
                {paths.filter(p => p.label).map(p => (
                  <text key={`label-${p.key}`} x={p.label!.x} y={p.label!.y} textAnchor="middle" fontSize={9.5} fill="var(--muted)" stroke="var(--surface)" strokeWidth={4} paintOrder="stroke" style={{ fontFamily: 'var(--font-mono, ui-monospace)' }}>{p.label!.text}</text>
                ))}
              </svg>
            </div>
          </div>
        </div>
      </div>
      <figcaption className="text-xs text-muted leading-relaxed"><span className="font-semibold text-fg">{diagram.title}.</span> {diagram.caption}</figcaption>
    </figure>
  )
}

/** Four-icon preview for guide cards: the same tiles, no edges, no interaction. */
export function DiagramStrip({ diagram }: { diagram: ConceptDiagram }) {
  return (
    <div className="flex items-center gap-1 mt-3" aria-hidden>
      {diagram.nodes.slice(0, 4).map((n, i) => {
        const def = COMPONENT_MAP[n.type]
        const color = colorOf(def)
        return (
          <Fragment key={n.id}>
            {i > 0 && <span className="text-muted text-[10px] px-0.5">→</span>}
            <span className="grid place-items-center rounded-md border p-0.5" style={{ borderColor: edgeOf(color), background: `color-mix(in oklab, ${color} 12%, var(--surface))` }} title={def?.label}>
              <NodeGlyph def={def} type={n.type} size={16} />
            </span>
          </Fragment>
        )
      })}
      {diagram.nodes.length > 4 && <span className="text-[10px] text-muted ml-0.5">+{diagram.nodes.length - 4}</span>}
    </div>
  )
}
