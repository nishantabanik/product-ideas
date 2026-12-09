import { renderToStaticMarkup } from 'react-dom/server'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { expect, it } from 'vitest'
import { cacheStampedeReads } from '../src/components/Widgets'
import { resolveProblemMode } from '../src/content'
import GuidePage from '../src/pages/GuidePage'
import { simulate } from '../src/sim/engine'

it('shows the prediction before results and links to the stampede repair scenario', () => {
  const html = renderToStaticMarkup(
    <MemoryRouter initialEntries={['/learn/caching#hot-keys-stampedes']}>
      <Routes><Route path="/learn/:slug" element={<GuidePage />} /></Routes>
    </MemoryRouter>,
  )
  const chapter = html.match(/<section\b[^>]*id="hot-keys-stampedes"[^>]*>[\s\S]*?<\/section>/)?.[0]
  expect(chapter).toContain('Experiment: cache stampede')
  expect(chapter).toContain('Predict: Which change reduces total database reads')
  expect(chapter).not.toContain('Peak per window')
  expect(chapter).toContain('href="/learn/fix/cache-refill"')
  expect(chapter).toContain('Try the fix')
})

it('models jitter spreading reads and coalescing avoiding them', () => {
  expect(cacheStampedeReads(9, 20, 4)).toEqual([
    { strategy: 'Synchronized expiry', peak: 180, total: 180 },
    { strategy: 'TTL jitter', peak: 60, total: 180 },
    { strategy: 'Request coalescing', peak: 9, total: 9 },
  ])
  expect(cacheStampedeReads(1, 50, 8).map(row => row.peak)).toEqual([50, 50, 1])
})

it('does not pass the caching problem with a disconnected cache', () => {
  const problem = resolveProblemMode('SSA0021')!.problem
  const solution = problem.solution!
  const nodes = solution.nodes.map(node => ({ ...node, replicas: node.replicas ?? 1 }))
  const edges = solution.edges.map(([source, target]) => ({ source, target }))
  const disconnected = simulate(nodes, [], problem)
  expect(disconnected.checks.find(check => check.req.id === 'r6')?.pass).toBe(false)
  expect(disconnected.score).toBeLessThan(70)
  expect(simulate(nodes, edges, problem).checks.find(check => check.req.id === 'r6')?.pass).toBe(true)
})
