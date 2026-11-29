import { GUIDES, PROBLEMS } from '../content'
import type { Guide, TrackId } from '../content/types'

export interface GeneratedRoadmap {
  goal: string
  targetTrack: TrackId
  estimatedHours: number
  guides: { slug: string; title: string; tier: string }[]
  problemIds: string[]
}

export function generateAiRoadmap(goal: string, hoursPerWeek = 8): GeneratedRoadmap {
  const lower = goal.toLowerCase()
  let targetTrack: TrackId = 'software'
  if (/agent|mcp|tool|react|autonomous/.test(lower)) targetTrack = 'agentic'
  else if (/cloud|aws|azure|gcp|kubernetes|terraform|sre|landing/.test(lower)) targetTrack = 'cloud'
  else if (/llm|rag|prompt|eval|genai|fine-tun/.test(lower)) targetTrack = 'llm'
  else if (/ml|feature store|drift|mlops|training|recommend/.test(lower)) targetTrack = 'ml'

  const guides = GUIDES.filter(g => g.track === targetTrack).slice(0, 6)
  const problems = PROBLEMS.filter(p => p.track === targetTrack && p.playable).slice(0, 8)
  const estimatedHours = Math.max(hoursPerWeek, guides.length * 2 + problems.length)

  return {
    goal,
    targetTrack,
    estimatedHours,
    guides: guides.map(g => ({ slug: g.slug, title: g.title, tier: g.tier })),
    problemIds: problems.map(p => p.id),
  }
}

export function validateAuthoringGuide(input: Partial<Guide>): { valid: boolean; errors: string[] } {
  const errors: string[] = []
  if (!input.slug?.trim()) errors.push('slug is required')
  if (!input.title?.trim()) errors.push('title is required')
  if (!input.track || !['software', 'ml', 'llm', 'agentic', 'cloud', 'security'].includes(input.track)) {
    errors.push('track must be one of software, ml, llm, agentic, cloud')
  }
  if (!input.chapters || input.chapters.length === 0) errors.push('at least 1 chapter is required')
  return { valid: errors.length === 0, errors }
}

export interface OfflinePack {
  version: number
  exportedAt: string
  track: TrackId
  guideCount: number
  problemCount: number
  guides: Guide[]
}

export function buildOfflinePack(track: TrackId): OfflinePack {
  const guides = GUIDES.filter(g => g.track === track)
  const problemCount = PROBLEMS.filter(p => p.track === track).length
  return {
    version: 1,
    exportedAt: new Date().toISOString(),
    track,
    guideCount: guides.length,
    problemCount,
    guides,
  }
}

export type LocaleCode = 'en' | 'es' | 'de' | 'ja'

const STRINGS: Record<LocaleCode, Record<string, string>> = {
  en: { startLab: 'Start Lab', saveGithub: 'Save PoC to GitHub', roadmaps: 'Roadmaps', problems: 'Problems' },
  es: { startLab: 'Iniciar Laboratorio', saveGithub: 'Guardar PoC en GitHub', roadmaps: 'Rutas', problems: 'Problemas' },
  de: { startLab: 'Labor starten', saveGithub: 'PoC auf GitHub speichern', roadmaps: 'Lernpfade', problems: 'Aufgaben' },
  ja: { startLab: 'ラボを開始', saveGithub: 'GitHubにPoCを保存', roadmaps: 'ロードマップ', problems: '課題' },
}

export function t(key: string, locale: LocaleCode = 'en'): string {
  return STRINGS[locale]?.[key] ?? STRINGS.en[key] ?? key
}

export function ariaLabelForNode(type: string, label?: string, replicas = 1): string {
  return `${label || type}, ${replicas} replica${replicas === 1 ? '' : 's'}`
}
