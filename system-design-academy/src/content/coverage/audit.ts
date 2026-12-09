import { GUIDES, TRACKS, resolveProblemMode } from '..'
import { aiCoverage } from './ai'
import { cachingDeliveryCoverage } from './caching-delivery'
import { chapterPractice, chapterRepairs, scenarioPractice } from './chapter-practice'
import { cloudSecurityCoverage } from './cloud-security'
import { evaluationRepairs } from './evaluation-repairs'
import { softwareCoverage } from './software'

// Chapter-coverage gate: every Learn chapter needs a working Learn -> Fix -> Review -> Retry loop.
export function auditCoverage() {
  const problems: string[] = []
  const byTrack: Record<string, { covered: number; total: number }> = {}
  const fixUrls = new Set<string>()
  const keys = new Set<string>()
  const slugs = new Set<string>()
  const maps = [softwareCoverage, aiCoverage, cloudSecurityCoverage, cachingDeliveryCoverage]

  for (const guide of GUIDES) {
    if (slugs.has(guide.slug)) problems.push(`duplicate guide slug ${guide.slug}`)
    slugs.add(guide.slug)
    const ids = new Set<string>()
    const row = byTrack[guide.track] ??= { covered: 0, total: 0 }
    for (const chapter of guide.chapters) {
      const key = `${guide.slug}/${chapter.id}`
      keys.add(key)
      row.total++
      if (ids.has(chapter.id)) problems.push(`${key}: duplicate chapter id`)
      ids.add(chapter.id)
      const practice = chapterPractice(key)
      if (!practice) { problems.push(`${key}: no Fix mapping`); continue }
      const before = problems.length
      if (practice.learnUrl !== `/learn/${guide.slug}#${chapter.id}`) problems.push(`${key}: bad learn URL`)
      if (practice.kind === 'scenario') {
        if (practice.fixUrl !== `/learn/fix/${practice.id}`) problems.push(`${key}: bad scenario fix URL`)
        if (practice.reviewUrl !== `/flashcards?scenario=${practice.id}`) problems.push(`${key}: bad scenario review URL`)
        if (scenarioPractice(practice.id)?.learnUrl !== practice.learnUrl) problems.push(`${key}: scenario id does not resolve back`)
        const { options, answer } = practice.scenario
        if (options.length < 2 || !options[answer]) problems.push(`${key}: scenario needs 2+ options and a valid answer`)
        if (options.some(o => !o.label.trim() || !o.evidence.trim())) problems.push(`${key}: option missing label or evidence`)
        if (new Set(options.map(o => o.label)).size !== options.length) problems.push(`${key}: duplicate option labels`)
      } else {
        const { problem, requirement } = practice
        if (resolveProblemMode(problem.fixId)?.mode !== 'fix') problems.push(`${key}: fixId ${problem.fixId} is not a Fix mode`)
        if (!problem.broken || !problem.solution) problems.push(`${key}: simulator problem lacks broken or solution design`)
        if (!requirement.id) problems.push(`${key}: no requirement`)
        const q = `chapter=${encodeURIComponent(key)}`
        if (practice.fixUrl !== `/problems/${problem.fixId}?${q}`) problems.push(`${key}: bad simulator fix URL`)
        if (practice.reviewUrl !== `/flashcards?problem=${problem.id}&${q}`) problems.push(`${key}: bad simulator review URL`)
      }
      if (practice.kind === 'scenario' && fixUrls.has(practice.fixUrl)) problems.push(`${key}: fix URL shared with another chapter`)
      fixUrls.add(practice.fixUrl)
      if (problems.length === before) row.covered++
    }
  }

  // Orphans: entries that point at chapters that no longer exist.
  for (const map of maps) for (const [slug, chapters] of Object.entries(map)) for (const id of Object.keys(chapters)) {
    if (!keys.has(`${slug}/${id}`)) problems.push(`${slug}/${id}: coverage entry for missing chapter`)
  }
  for (const key of [...Object.keys(chapterRepairs), ...Object.keys(evaluationRepairs)]) {
    if (!keys.has(key)) problems.push(`${key}: repair for missing chapter`)
  }

  const total = Object.values(byTrack).reduce((s, t) => s + t.total, 0)
  const covered = Object.values(byTrack).reduce((s, t) => s + t.covered, 0)
  return { total, covered, problems, tracks: TRACKS.map(t => ({ id: t.id, ...(byTrack[t.id] ?? { covered: 0, total: 0 }) })) }
}
