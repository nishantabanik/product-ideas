import { describe, expect, it } from 'vitest'
import type { ContentModule, Problem, SimEngineModule } from './helpers/contracts'
import { getStore, requireModule, resetAppState } from './helpers/moduleLoader'
import { renderRoute } from './helpers/renderApp'

const focus = '/flashcards?focus=caching'

describe('Caching mistake review', () => {
  it('offers a labeled practice example and repair link on a fresh account', async () => {
    await resetAppState()
    const html = await renderRoute(focus)
    expect(html).toContain('Review My Mistakes')
    expect(html).toContain('No failed checks recorded for this lab yet.')
    expect(html).toContain('Practice example')
    expect(html).toContain('href="/problems/FTS0021"')
  })

  it('prioritizes the cache check from the real simulator and leaves default Review intact', async () => {
    await resetAppState()
    const { PROBLEMS } = await requireModule<ContentModule>('src/content/index.ts')
    const { simulate } = await requireModule<SimEngineModule>('src/sim/engine.ts')
    const store = await getStore()
    const unrelated = PROBLEMS.find(p => p.id !== 'SSA0021' && p.playable && p.requirements?.length)!
    const unrelatedResult = simulate([], [], unrelated)
    store.getState().submit(unrelated.id, unrelatedResult.score, unrelatedResult.checks)

    const lab = PROBLEMS.find(p => p.id === 'SSA0021')!
    const broken = lab.broken!
    const result = simulate(
      broken.nodes.map(n => ({ ...n, replicas: n.replicas ?? 1 })),
      broken.edges.map(([source, target]) => ({ source, target })),
      lab,
    )
    store.getState().submit(lab.id, result.score, result.checks)
    const cacheCheck = result.checks.find(c => c.req.id === 'r2')!
    expect(cacheCheck.pass).toBe(false)

    const focused = await renderRoute(focus)
    expect(focused).toContain('Use an in-memory cache')
    expect(focused).toContain(cacheCheck.detail)
    expect(focused).toContain('Reveal diagnosis')
    expect(focused).toContain('Retry the fix')
    expect(focused).toContain('href="/problems/FTS0021"')
    expect(focused).not.toContain(unrelated.title)
    expect(focused).not.toContain('All terms')

    const normal = await renderRoute('/flashcards')
    expect(normal).toContain('All terms')
    expect(normal).toContain(unrelated.title)
    expect(normal).not.toContain('Reveal diagnosis')
  })

  it('distinguishes scheduled checks from a lab with no recorded failures', async () => {
    await resetAppState()
    const store = await getStore()
    store.getState().setNote('__srs', JSON.stringify({
      'fail:SSA0021:r2': { box: 1, due: Date.now() + 864e5 },
    }))
    const html = await renderRoute(focus)
    expect(html).toContain('No caching mistakes are due right now.')
    expect(html).toContain('Practice example')
  })

  it('links every Learn guide to its eligible Fix exercises', async () => {
    const { GUIDES, labsFor, resolveProblemMode } = await requireModule<ContentModule>('src/content/index.ts')
    for (const guide of GUIDES) {
      const html = await renderRoute(`/learn/${guide.slug}`)
      const fixes = labsFor(guide).filter(lab => lab.playable && lab.broken && lab.requirements?.length && lab.fixId !== lab.buildId)
      expect(html.includes('href="#fix-practice"'), guide.slug).toBe(fixes.length > 0)
      for (const lab of fixes) {
        expect(html).toContain(`href="/problems/${lab.fixId}"`)
        expect(resolveProblemMode(lab.fixId!)).toMatchObject({ problem: { id: lab.id }, mode: 'fix' })
      }
    }
  })

  it('scopes review and retry to a non-caching exercise', async () => {
    await resetAppState()
    const { PROBLEMS } = await requireModule<ContentModule>('src/content/index.ts')
    const { simulate } = await requireModule<SimEngineModule>('src/sim/engine.ts')
    const store = await getStore()
    const submit = (lab: Problem) => {
      const result = simulate([], [], lab)
      store.getState().submit(lab.id, result.score, result.checks)
    }
    const lab = PROBLEMS.find(problem => problem.id === 'SSA0001')!
    submit(PROBLEMS.find(problem => problem.id === 'SSA0021')!)
    submit(lab)

    const html = await renderRoute(`/flashcards?problem=${lab.id}`)
    expect(html).toContain('Review My Mistakes')
    expect(html).toContain(lab.title)
    expect(html).toContain('Simulator evidence:')
    expect(html).toContain(`href="/problems/${lab.fixId}"`)
    expect(html).toContain('Retry the fix')
    expect(html).not.toContain('The Same Read 50,000 Times')
  })
})
