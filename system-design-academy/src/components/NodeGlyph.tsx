import { COMPONENT_MAP, CATEGORY_COLOR, GROUP_META } from '../content/components'
import type { ComponentDef } from '../content/types'
import { iconFor } from '../content/icons'
import BrandIcon from './BrandIcon'

/** Shared node visuals: the canvas, palettes and the Learn concept diagrams all render the same tile. */
export const colorOf = (def?: ComponentDef) => def?.group ? GROUP_META[def.group]?.color ?? '#888' : def ? CATEGORY_COLOR[def.category] : '#888'
export const inkOf = (color: string) => `color-mix(in oklab, ${color} 35%, var(--fg))`
export const edgeOf = (color: string) => `color-mix(in oklab, ${color} 75%, var(--line))`
export const kindOf = (def?: ComponentDef) => def?.group ? `${GROUP_META[def.group]?.label.replace('Microsoft ', '').replace(' (OSS)', '')} · ${def.category}` : def?.category ?? '?'
export const defOf = (type: string) => COMPONENT_MAP[type]

/** Official icon on a neutral tile for real services; hex-framed glyph for generic components. */
export default function NodeGlyph({ def, type, size = 40 }: { def?: ComponentDef; type: string; size?: number }) {
  const color = colorOf(def)
  if (def?.icon) return (
    <div className="shrink-0 grid place-items-center rounded-lg bg-white shadow-sm" style={{ width: size, height: size, padding: size * 0.12 }}>
      <BrandIcon icon={def.icon} size={size * 0.76} title={def.label} />
    </div>
  )
  const Icon = iconFor(type)
  return (
    <div className="shrink-0 grid place-items-center" style={{ width: size, height: size, background: `color-mix(in oklab, ${color} 30%, transparent)`, color, clipPath: 'polygon(25% 4%, 75% 4%, 100% 50%, 75% 96%, 25% 96%, 0 50%)' }}>
      <Icon size={size * 0.48} strokeWidth={2} />
    </div>
  )
}
