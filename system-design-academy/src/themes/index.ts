import presets from './presets.json'

export type PresetName = keyof typeof presets
export type ColorTheme = PresetName | 'legacy'
export type ColorMode = 'light' | 'dark'

export const THEMES: { id: PresetName; label: string }[] = [
  { id: 'starry-night', label: 'Starry Night' },
  { id: 'bubblegum', label: 'Bubblegum' },
  { id: 'tangerine', label: 'Tangerine' },
  { id: 'twitter', label: 'Twitter' },
  { id: 'northern-lights', label: 'Northern Lights' },
  { id: 'midnight-bloom', label: 'Midnight Bloom' },
  { id: 'mocha-mousse', label: 'Mocha Mousse' },
  { id: 'cosmic-night', label: 'Cosmic Night' },
]

export function themeSwatch(theme: PresetName, mode: ColorMode) {
  const v = presets[theme][mode]
  return [v.background, v.primary, v.secondary, v.foreground]
}

export function applyTheme(theme: ColorTheme, mode: ColorMode, root = document.documentElement) {
  root.dataset.theme = theme
  root.dataset.mode = mode
  root.classList.toggle('dark', mode === 'dark')
}
