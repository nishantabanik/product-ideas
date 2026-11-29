import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { contrast } from '../../scripts/sync-themes.mjs'
import presets from './presets.json'
import { applyTheme, THEMES, themeSwatch } from './index'

const css = readFileSync(new URL('./presets.css', import.meta.url), 'utf8')

describe('tweakcn themes', () => {
  it('includes exactly the eight requested presets', () => {
    expect(THEMES.map(t => t.id)).toEqual(['starry-night', 'bubblegum', 'tangerine', 'twitter', 'northern-lights', 'midnight-bloom', 'mocha-mousse', 'cosmic-night'])
    expect(Object.keys(presets)).toHaveLength(8)
  })

  for (const theme of THEMES) for (const mode of ['light', 'dark'] as const) {
    it(`${theme.label} / ${mode}: complete tokens and readable text`, () => {
      const v = presets[theme.id][mode]
      const rule = css.split(`:root[data-theme="${theme.id}"][data-mode="${mode}"] {`)[1]?.split('}')[0]
      expect(rule).toBeTruthy()
      const token = (name: string) => {
        const m = rule.match(new RegExp(`--t-${name}: ([^;]+);`))
        expect(m, name).toBeTruthy()
        return m![1]
      }
      expect(token('background')).toBe(v.background)
      expect(token('border')).toBe(v.border)
      expect(token('font-sans')).toBe(v['font-sans'])
      for (const text of ['app-foreground', 'app-muted-foreground', 'app-accent-text']) {
        for (const bg of [v.background, v.card, v.muted]) expect(contrast(token(text), bg), `${text} on ${bg}`).toBeGreaterThanOrEqual(4.5)
      }
      expect(contrast(v.primary, token('app-primary-foreground'))).toBeGreaterThanOrEqual(4.5)
      expect(themeSwatch(theme.id, mode)).toEqual([v.background, v.primary, v.secondary, v.foreground])
    })
  }

  it('applies light/dark without changing unrelated root attributes', () => {
    const classes = new Set<string>()
    const root = { dataset: { theme: '', mode: '', style: 'paper' }, classList: { toggle: (key: string, on: boolean) => on ? classes.add(key) : classes.delete(key) } }
    applyTheme('bubblegum', 'dark', root as unknown as HTMLElement)
    expect(root.dataset).toEqual({ theme: 'bubblegum', mode: 'dark', style: 'paper' })
    expect(classes.has('dark')).toBe(true)
    applyTheme('bubblegum', 'light', root as unknown as HTMLElement)
    expect(classes.has('dark')).toBe(false)
  })
})
