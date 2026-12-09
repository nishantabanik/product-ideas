import { expect, it } from 'vitest'
import { getStore, requireModule, resetAppState } from './helpers/moduleLoader'
import { renderRoute } from './helpers/renderApp'

it.each(['software', 'ml', 'llm', 'agentic', 'cloud', 'security'])('renders Learn, Fix, and Review links for every %s chapter', async track => {
  const { chapterPractice } = await requireModule<typeof import('../../src/content/coverage/chapter-practice')>(
    'src/content/coverage/chapter-practice.ts',
  )
  const { GUIDES } = await requireModule<typeof import('../../src/content')>('src/content/index.ts')
  await resetAppState()
  for (const guide of GUIDES.filter(item => item.track === track)) {
    const learn = await renderRoute(`/learn/${guide.slug}`)
    for (const chapter of guide.chapters) {
      const practice = chapterPractice(`${guide.slug}/${chapter.id}`)!
      const section = learn.match(new RegExp(`<section\\b[^>]*id="${chapter.id}"[^>]*>[\\s\\S]*?</section>`))
      expect(section?.[0]).toContain(`href="${practice.fixUrl}"`)
      const [fix, review] = await Promise.all([renderRoute(practice.fixUrl), renderRoute(practice.reviewUrl)])
      expect(fix).toContain(`href="${practice.learnUrl}"`)
      expect(review).toContain('Review My Mistakes')
      expect(review).toContain(`href="${practice.fixUrl}"`)
      expect(review).toContain(`href="${practice.learnUrl}"`)
    }
  }
}, 30000)

it('renders saved failure evidence for a scenario and its retry link', async () => {
  await resetAppState()
  const store = await getStore()
  store.getState().setNote('fix-scenario:cache-refill', '0')
  const review = await renderRoute('/flashcards?scenario=cache-refill')
  expect(review).toContain('You chose: Add TTL jitter only')
  expect(review).toContain('Scenario evidence:')
  expect(review).toContain('Reveal diagnosis')
  expect(review).toContain('Retry the fix')
  expect(review).toContain('href="/learn/fix/cache-refill"')
})

it.each([
  'data-pipelines/validation',
  'ml-monitoring-drift-detection/drift-detection',
  'rag-advanced-patterns/rag-query-rewrite',
  'llm-evaluation-evals-lab/eval-regression',
])('reviews the actual rejected choice for computed fixture %s', async key => {
  await resetAppState()
  const { chapterPractice } = await requireModule<typeof import('../../src/content/coverage/chapter-practice')>(
    'src/content/coverage/chapter-practice.ts',
  )
  const practice = chapterPractice(key)!
  if (practice.kind !== 'scenario') throw new Error(`Not a scenario: ${key}`)
  const wrong = practice.scenario.options.findIndex((_, index) => index !== practice.scenario.answer)
  const store = await getStore()
  store.getState().setNote(`fix-scenario:${practice.id}`, String(wrong))
  const review = await renderRoute(practice.reviewUrl)
  expect(review).toContain(`You chose: ${practice.scenario.options[wrong].label}`)
  expect(review).toContain(practice.scenario.options[wrong].evidence)
  expect(review).toContain(`href="${practice.fixUrl}"`)
  expect(review).toContain('Retry the fix')
})

it('scopes simulator evidence and retry to the selected chapter check', async () => {
  await resetAppState()
  const { problemById } = await requireModule<typeof import('../../src/content')>('src/content/index.ts')
  const { simulate } = await requireModule<typeof import('../../src/sim/engine')>('src/sim/engine.ts')
  const problem = problemById('SSA0025')!
  const { nodes, edges } = problem.broken!
  const result = simulate(
    nodes.map(node => ({ ...node, replicas: node.replicas ?? 1 })),
    edges.map(([source, target]) => ({ source, target })),
    problem,
  )
  expect(result.checks.filter(check => !check.pass).length).toBeGreaterThan(1)
  const store = await getStore()
  store.getState().submit(problem.id, result.score, result.checks)

  const context = 'chapter=cdn-edge%2Fhow-cdn-works'
  const review = await renderRoute(`/flashcards?problem=${problem.id}&${context}`)
  expect(review).toContain('1 due')
  expect(review).toContain('Simulator evidence: Missing path')
  expect(review).toContain('route edge misses')
  expect(review).toContain(`href="/problems/FTS0025?${context}"`)
})

it('suggests the nearest guide for an unknown guide slug', async () => {
  await resetAppState()
  const page = await renderRoute('/learn/caching-delivery')
  expect(page).toContain('Guide not found')
  expect(page).toContain('href="/learn/caching"')
})

it.each([
  ['/learn/fix/nope', 'href="/learn"'],
  ['/problems/NOPE', 'href="/problems"'],
  ['/roadmaps/nope', 'href="/roadmaps"'],
  ['/no/such/page', 'href="/"'],
])('bad URL %s offers a way back', async (url, back) => {
  await resetAppState()
  expect(await renderRoute(url)).toContain(back)
})
