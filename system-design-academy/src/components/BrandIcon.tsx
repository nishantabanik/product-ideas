import { useEffect, useState, type ComponentType, type SVGProps } from 'react'
import { ICON_LOADERS, IMAGE_ICONS, INLINE_ICONS } from '../content/brand.generated'

type Svg = ComponentType<SVGProps<SVGSVGElement>>
const cache = new Map<string, Svg>()

/** Renders a component's OFFICIAL icon (AWS/Azure/GCP architecture icon, product logo, or CNCF artwork) unmodified. */
export default function BrandIcon({ icon, size = 24, title }: { icon: string; size?: number; title?: string }) {
  const [loaded, setLoaded] = useState<{ icon: string; component: Svg }>()
  const Comp = cache.get(icon) ?? (loaded?.icon === icon ? loaded.component : undefined)
  useEffect(() => {
    if (cache.has(icon) || !ICON_LOADERS[icon]) return
    let live = true
    ICON_LOADERS[icon]().then(m => { cache.set(icon, m.default); if (live) setLoaded({ icon, component: m.default }) }).catch(() => {})
    return () => { live = false }
  }, [icon])

  if (INLINE_ICONS[icon]) {
    const i = INLINE_ICONS[icon]
    return <svg width={size} height={size} viewBox={`0 0 ${i.w} ${i.h}`} role="img" aria-label={title} dangerouslySetInnerHTML={{ __html: i.body }} />
  }
  if (IMAGE_ICONS[icon]) {
    const i = IMAGE_ICONS[icon]
    return <img src={i.src} alt={title ?? ''} width={size} height={size} draggable={false}
      style={{ width: size, height: size, objectFit: i.left ? 'cover' : 'contain', objectPosition: i.left ? 'left center' : 'center' }} />
  }
  if (Comp) return <Comp width={size} height={size} role="img" aria-label={title} />
  return <span style={{ width: size, height: size }} className="inline-block rounded bg-black/10 animate-pulse" />
}
