// Snapshot the requested tweakcn registry themes locally: no runtime dependency on tweakcn.com.
import { mkdir, writeFile } from 'node:fs/promises'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

export const THEME_NAMES = ['starry-night', 'bubblegum', 'tangerine', 'twitter', 'northern-lights', 'midnight-bloom', 'mocha-mousse', 'cosmic-night']
const root = join(dirname(fileURLToPath(import.meta.url)), '..')

// OKLCH → linear sRGB, clamped to the display gamut, for WCAG contrast checks.
export function luminance(color) {
  const parts = color.match(/^oklch\(\s*([\d.]+)\s+([\d.]+)\s+([\d.]+)/)
  if (!parts) throw new Error(`Expected an OKLCH registry colour: ${color}`)
  const [, L, C, H] = parts.map(Number)
  const a = C * Math.cos(H * Math.PI / 180), b = C * Math.sin(H * Math.PI / 180)
  const l = (L + 0.3963377774 * a + 0.2158037573 * b) ** 3
  const m = (L - 0.1055613458 * a - 0.0638541728 * b) ** 3
  const s = (L - 0.0894841775 * a - 1.2914855480 * b) ** 3
  const rgb = [4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s,
    -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s,
    -0.0041960863 * l - 0.7034186147 * m + 1.7076147010 * s].map(v => Math.min(1, Math.max(0, v)))
  return rgb[0] * 0.2126 + rgb[1] * 0.7152 + rgb[2] * 0.0722
}
export function contrast(a, b) {
  const x = luminance(a), y = luminance(b)
  return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05)
}

function readable(color, surfaces, mode) {
  let current = color
  for (let i = 0; i < 101; i++) {
    if (surfaces.every(bg => contrast(current, bg) >= 4.5)) return current
    current = current.replace(/^oklch\(\s*([\d.]+)/, (_, l) => `oklch(${Math.max(0, Math.min(1, +l + (mode === 'dark' ? 0.01 : -0.01))).toFixed(4)}`)
  }
  throw new Error(`Cannot find readable text for ${color}`)
}

export async function syncThemes() {
  const entries = await Promise.all(THEME_NAMES.map(async id => {
    const url = `https://tweakcn.com/r/themes/${id}.json`
    const r = await fetch(url)
    if (!r.ok) throw new Error(`${url}: ${r.status}`)
    const j = await r.json()
    for (const mode of ['light', 'dark']) {
      for (const key of ['background', 'foreground', 'card', 'muted', 'primary', 'border']) {
        if (!j.cssVars?.[mode]?.[key]) throw new Error(`${id}/${mode}: missing ${key}`)
      }
    }
    return [id, { source: url, theme: j.cssVars.theme ?? {}, light: j.cssVars.light, dark: j.cssVars.dark }]
  }))
  const presets = Object.fromEntries(entries)
  const rules = ['/* Generated from tweakcn registry snapshots by scripts/sync-themes.mjs. Do not edit. */']
  for (const [id, p] of entries) for (const mode of ['light', 'dark']) {
    const v = { ...p.theme, ...p[mode] }
    const surfaces = [v.background, v.card, v.muted]
    const black = 'oklch(0 0 0)', white = 'oklch(1 0 0)'
    const buttonText = contrast(v.primary, v['primary-foreground']) >= 4.5 ? v['primary-foreground']
      : contrast(v.primary, black) >= contrast(v.primary, white) ? black : white
    const adapted = {
      'app-foreground': readable(v.foreground, surfaces, mode),
      'app-muted-foreground': readable(v['muted-foreground'], surfaces, mode),
      'app-accent-text': readable(v.primary, surfaces, mode),
      'app-primary-foreground': buttonText,
    }
    rules.push(`:root[data-theme="${id}"][data-mode="${mode}"] {\n${Object.entries({ ...v, ...adapted }).map(([k, val]) => `  --t-${k}: ${val};`).join('\n')}\n}`)
  }
  await mkdir(join(root, 'src/themes'), { recursive: true })
  await writeFile(join(root, 'src/themes/presets.json'), JSON.stringify(presets, null, 2) + '\n')
  await writeFile(join(root, 'src/themes/presets.css'), rules.join('\n\n') + '\n')
  console.log(`Saved ${entries.length} tweakcn themes × 2 modes with contrast-adjusted text tokens.`)
}

if (process.argv[1] === fileURLToPath(import.meta.url)) await syncThemes()
