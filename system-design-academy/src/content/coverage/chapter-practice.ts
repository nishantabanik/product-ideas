import { GUIDES, hasReviewableFix, problemById } from '..'
import { aiCoverage } from './ai'
import { cachingDeliveryCoverage, cachingDeliveryDiagnoses, cachingDeliveryScenarios } from './caching-delivery'
import { cloudSecurityCoverage } from './cloud-security'
import { evaluationRepairs } from './evaluation-repairs'
import type { RepairCase, RepairOption } from './repair-case'
import { agenticRepairsA } from './repairs-agentic-a'
import { agenticRepairsB } from './repairs-agentic-b'
import { cloudRepairs } from './repairs-cloud'
import { llmRepairsA } from './repairs-llm-a'
import { llmRepairsB } from './repairs-llm-b'
import { mlRepairsA } from './repairs-ml-a'
import { mlRepairsB } from './repairs-ml-b'
import { securityRepairsA } from './repairs-security-a'
import { securityRepairsB } from './repairs-security-b'
import { softwareRepairsA } from './repairs-software-a'
import { softwareRepairsB } from './repairs-software-b'
import { softwareRepairsC } from './repairs-software-c'
import { softwareRepairsD } from './repairs-software-d'
import { softwareCoverage } from './software'

export const chapterRepairs: Record<string, RepairCase> = {
  ...softwareRepairsA, ...softwareRepairsB, ...softwareRepairsC, ...softwareRepairsD,
  ...mlRepairsA, ...mlRepairsB, ...llmRepairsA, ...llmRepairsB,
  ...agenticRepairsA, ...agenticRepairsB, ...cloudRepairs, ...securityRepairsA, ...securityRepairsB,
}

const cachingScenarioChapters = new Map(
  Object.entries(cachingDeliveryCoverage).flatMap(([slug, chapters]) =>
    Object.entries(chapters).flatMap(([id, entry]) =>
      entry.startsWith('scenario:') ? [[entry.slice('scenario:'.length), `${slug}/${id}`] as const] : [],
    ),
  ),
)

function scenarioForChapter(key: string, title: string) {
  const evaluated = evaluationRepairs[key]
  const authored = chapterRepairs[key]
  if (!evaluated && !authored) return

  let setup: string
  let options: RepairOption[]
  if (evaluated) {
    setup = evaluated.setup
    options = [...evaluated.options]
  } else {
    const [prompt, repair, repairEvidence, alternative, alternativeEvidence] = authored
    setup = prompt
    options = [
      { label: repair, evidence: repairEvidence, pass: true },
      { label: alternative, evidence: alternativeEvidence, pass: false },
    ]
  }
  // Keep the option order stable for a saved attempt without always showing the repair first.
  const parity = [...key].reduce((sum, char) => sum + char.charCodeAt(0), 0) % 2
  if (parity) options.reverse()
  return { title, setup, options, answer: options.findIndex(option => option.pass) }
}

export function chapterPractice(key: string | null) {
  if (!key) return
  const [slug, chapterId] = key.split('/')
  const guide = GUIDES.find(item => item.slug === slug)
  const chapter = guide?.chapters.find(item => item.id === chapterId)
  if (!guide || !chapter || key !== `${slug}/${chapterId}`) return
  const entry = cachingDeliveryCoverage[slug]?.[chapterId] ?? (
    guide.track === 'software' ? softwareCoverage[slug]?.[chapterId]
      : ['ml', 'llm', 'agentic'].includes(guide.track) ? aiCoverage[slug]?.[chapterId]
        : ['cloud', 'security'].includes(guide.track) ? cloudSecurityCoverage[slug]?.[chapterId]
          : undefined
  )
  if (!entry) return

  const learnUrl = `/learn/${slug}#${chapterId}`
  const [kind, id, checkId] = entry.split(':')
  const newScenario = scenarioForChapter(key, chapter.title)
  const scenario = kind === 'scenario' ? cachingDeliveryScenarios[id] : newScenario
  if (scenario) {
    const scenarioId = kind === 'scenario' ? id : `${slug}--${chapterId}`
    return {
      kind: 'scenario', id: scenarioId, scenario, chapter, learnUrl,
      evaluated: Boolean(evaluationRepairs[key]),
      fixUrl: `/learn/fix/${scenarioId}`,
      reviewUrl: `/flashcards?scenario=${scenarioId}`,
    } as const
  }
  if (kind === 'reuse') {
    const problem = problemById(id)
    const requirement = problem?.requirements?.find(check => check.id === checkId)
    if (!problem || !hasReviewableFix(problem) || !requirement) return
    const diagnosis = cachingDeliveryDiagnoses[key] ?? problem.hint ?? problem.reference
    const context = `chapter=${encodeURIComponent(key)}`
    return {
      kind, problem, requirement, diagnosis, chapter, learnUrl,
      fixUrl: `/problems/${problem.fixId}?${context}`,
      reviewUrl: `/flashcards?problem=${problem.id}&${context}`,
    } as const
  }
}

export function scenarioPractice(id: string) {
  const key = cachingScenarioChapters.get(id) ?? id.replace('--', '/')
  const practice = chapterPractice(key)
  if (practice?.kind === 'scenario' && practice.id === id) return practice
}
