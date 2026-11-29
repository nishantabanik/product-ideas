import { describe, expect, it } from 'vitest'
import { apiRequest, uniqueSuffix, withMockFetch } from './helpers/apiHarness'
import type { ContentModule, Problem, SavedDesign, SimEngineModule, SimResult } from './helpers/contracts'
import { requireModule, resetAppState } from './helpers/moduleLoader'
import { assertRouteRendered, renderRoute } from './helpers/renderApp'

interface GithubPocModule {
  canExportPoc: (opts: { mode: 'lab' | 'sandbox'; score?: number; design: SavedDesign }) => { allowed: boolean; reason?: string }
  buildPocBundle: (opts: {
    projectName: string
    design: SavedDesign
    simResult?: SimResult
    problem?: Problem
    adrMarkdown?: string
  }) => {
    projectName: string
    files: Record<string, string>
    readme: string
  }
}

const SAMPLE_NON_K8S_DESIGN: SavedDesign = {
  nodes: [
    { id: 'c', type: 'web-client', x: 0, y: 0, replicas: 1 },
    { id: 'lb', type: 'load-balancer', x: 200, y: 0, replicas: 1 },
    { id: 'app', type: 'app-server', x: 400, y: 0, replicas: 2 },
    { id: 'db', type: 'postgres', x: 600, y: 0, replicas: 1 },
  ],
  edges: [
    ['c', 'lb'],
    ['lb', 'app'],
    ['app', 'db'],
  ],
}

const SAMPLE_K8S_DESIGN: SavedDesign = {
  nodes: [
    { id: 'c', type: 'web-client', x: 0, y: 0, replicas: 1 },
    { id: 'ing', type: 'k8s-ingress', x: 200, y: 0, replicas: 1 },
    { id: 'k8s', type: 'k8s', x: 400, y: 0, replicas: 2 },
    { id: 'db', type: 'postgres', x: 600, y: 0, replicas: 1 },
  ],
  edges: [
    ['c', 'ing'],
    ['ing', 'k8s'],
    ['k8s', 'db'],
  ],
}

describe('F17: GitHub PoC Save + README.md Bundle & Gate', () => {
  // ── Tier 1 (6 tests) ───────────────────────────────────────────────────────
  it('T1-F17-01: Lab design with score >= 70 satisfies PoC export gate and ProblemPage exposes Save PoC action', async () => {
    const poc = await requireModule<GithubPocModule>('src/services/githubPoc.ts')
    const content = await requireModule<ContentModule>('src/content/index.ts')
    const p = content.PROBLEMS.find(x => x.playable && x.solution)!

    const gate = poc.canExportPoc({
      mode: 'lab',
      score: 85,
      design: {
        nodes: p.solution!.nodes.map(n => ({ ...n, replicas: n.replicas ?? 1 })),
        edges: p.solution!.edges,
      },
    })
    expect(gate.allowed).toBe(true)

    const html = await renderRoute(`/problems/${p.id}`)
    assertRouteRendered(html, `/problems/${p.id}`)
    expect(html).toMatch(/Save PoC|GitHub/i)
  })

  it('T1-F17-02: Sandbox design with >= 1 component satisfies PoC export gate and Sandbox renders Save PoC action', async () => {
    const poc = await requireModule<GithubPocModule>('src/services/githubPoc.ts')
    const gate = poc.canExportPoc({ mode: 'sandbox', design: SAMPLE_NON_K8S_DESIGN })
    expect(gate.allowed).toBe(true)

    const html = await renderRoute('/sandbox')
    assertRouteRendered(html, '/sandbox')
    expect(html).toMatch(/Save PoC|GitHub/i)
  })

  it('T1-F17-03: buildPocBundle generates complete PoC files (README.md with Mermaid & BOM, architecture.json, infra/main.tf, runtime manifest, docs/ADR-001.md)', async () => {
    const poc = await requireModule<GithubPocModule>('src/services/githubPoc.ts')
    const sim = await requireModule<SimEngineModule>('src/sim/engine.ts')
    const simRes = sim.simulate(
      SAMPLE_NON_K8S_DESIGN.nodes.map(n => ({ id: n.id, type: n.type, replicas: n.replicas })),
      SAMPLE_NON_K8S_DESIGN.edges.map(([source, target]) => ({ source, target })),
      { trafficRps: 1000, readRatio: 0.9, requirements: [] },
    )

    const bundle = poc.buildPocBundle({
      projectName: 'url-shortener-poc',
      design: SAMPLE_NON_K8S_DESIGN,
      simResult: simRes,
    })

    expect(bundle.files['README.md']).toBeDefined()
    expect(bundle.files['README.md']).toContain('url-shortener-poc')
    expect(bundle.files['README.md']).toContain('```mermaid')
    expect(bundle.files['architecture.json']).toBeDefined()
    expect(() => JSON.parse(bundle.files['architecture.json']) as unknown).not.toThrow()
    expect(bundle.files['infra/main.tf']).toMatch(/resource\s+"/)
    expect(bundle.files['docs/ADR-001.md']).toMatch(/#\s*ADR/i)
  })

  it('T1-F17-04: POST /api/github/poc pushes generated bundle to GitHub REST API and returns repoUrl and commitSha', async () => {
    const poc = await requireModule<GithubPocModule>('src/services/githubPoc.ts')
    const bundle = poc.buildPocBundle({ projectName: `sda-poc-${uniqueSuffix()}`, design: SAMPLE_NON_K8S_DESIGN })

    const res = await withMockFetch(
      async (url, init) => {
        if (url.includes('api.github.com/user/repos') && init?.method === 'POST') {
          return new Response(JSON.stringify({ full_name: 'tester/sda-poc', html_url: 'https://github.com/tester/sda-poc' }), {
            status: 201,
            headers: { 'content-type': 'application/json' },
          })
        }
        if (url.includes('api.github.com/repos/') && url.includes('/contents/')) {
          return new Response(JSON.stringify({ commit: { sha: 'deadbeef123456' } }), {
            status: 201,
            headers: { 'content-type': 'application/json' },
          })
        }
        return new Response(JSON.stringify({ login: 'tester' }), { status: 200, headers: { 'content-type': 'application/json' } })
      },
      () =>
        apiRequest<{ repoUrl?: string; commitSha?: string }>('POST', '/api/github/poc', {
          body: {
            token: 'ghp_test_token_valid',
            repoName: bundle.projectName,
            files: bundle.files,
          },
        }),
    )

    expect(res.status).toBe(201)
    expect(res.json?.repoUrl).toContain('https://github.com/')
    expect(res.json?.commitSha).toBeTruthy()
  })

  it('T1-F17-05: K8s nodes produce k8s/manifests.yaml whereas non-K8s nodes fall back to docker-compose.yml', async () => {
    const poc = await requireModule<GithubPocModule>('src/services/githubPoc.ts')
    const k8sBundle = poc.buildPocBundle({ projectName: 'k8s-poc', design: SAMPLE_K8S_DESIGN })
    expect(k8sBundle.files['k8s/manifests.yaml']).toBeDefined()
    expect(k8sBundle.files['k8s/manifests.yaml']).toMatch(/kind:\s*(Deployment|Service|Ingress)/)

    const composeBundle = poc.buildPocBundle({ projectName: 'compose-poc', design: SAMPLE_NON_K8S_DESIGN })
    expect(composeBundle.files['docker-compose.yml']).toBeDefined()
    expect(composeBundle.files['docker-compose.yml']).toContain('services:')
  })

  it('T1-F17-06: Local bundle generation works offline with zero GitHub auth required', async () => {
    await resetAppState()
    const poc = await requireModule<GithubPocModule>('src/services/githubPoc.ts')
    const bundle = poc.buildPocBundle({ projectName: 'offline-local-poc', design: SAMPLE_NON_K8S_DESIGN })
    expect(Object.keys(bundle.files).length).toBeGreaterThanOrEqual(5)
    expect(bundle.readme.length).toBeGreaterThan(80)
  })

  // ── Tier 2 (5 tests) ───────────────────────────────────────────────────────
  it('T2-F17-01: Lab design with score < 70 is blocked by canExportPoc with clear explanation', async () => {
    const poc = await requireModule<GithubPocModule>('src/services/githubPoc.ts')
    const gate = poc.canExportPoc({ mode: 'lab', score: 69, design: SAMPLE_NON_K8S_DESIGN })
    expect(gate.allowed).toBe(false)
    expect(gate.reason).toMatch(/70|pass/i)
  })

  it('T2-F17-02: Empty Sandbox (0 nodes) is blocked by canExportPoc with actionable prompt', async () => {
    const poc = await requireModule<GithubPocModule>('src/services/githubPoc.ts')
    const gate = poc.canExportPoc({ mode: 'sandbox', design: { nodes: [], edges: [] } })
    expect(gate.allowed).toBe(false)
    expect(gate.reason).toMatch(/node|component|empty/i)
  })

  it('T2-F17-03: Invalid/expired GitHub token (401 upstream) returns structured 401 error cleanly', async () => {
    const poc = await requireModule<GithubPocModule>('src/services/githubPoc.ts')
    const bundle = poc.buildPocBundle({ projectName: 'bad-auth-poc', design: SAMPLE_NON_K8S_DESIGN })

    const res = await withMockFetch(
      async () =>
        new Response(JSON.stringify({ message: 'Bad credentials' }), {
          status: 401,
          headers: { 'content-type': 'application/json' },
        }),
      () =>
        apiRequest<{ error?: { message: string } }>('POST', '/api/github/poc', {
          body: { token: 'ghp_expired', repoName: bundle.projectName, files: bundle.files },
        }),
    )
    expect(res.status).toBe(401)
    expect(res.json?.error?.message).toMatch(/Bad credentials|token|auth/i)
  })

  it('T2-F17-04: Duplicate repository name (422 upstream) returns clear 422 collision message', async () => {
    const poc = await requireModule<GithubPocModule>('src/services/githubPoc.ts')
    const bundle = poc.buildPocBundle({ projectName: 'existing-repo', design: SAMPLE_NON_K8S_DESIGN })

    const res = await withMockFetch(
      async () =>
        new Response(JSON.stringify({ message: 'Repository creation failed: name already exists on this account' }), {
          status: 422,
          headers: { 'content-type': 'application/json' },
        }),
      () =>
        apiRequest<{ error?: { message: string } }>('POST', '/api/github/poc', {
          body: { token: 'ghp_valid', repoName: bundle.projectName, files: bundle.files },
        }),
    )
    expect(res.status).toBe(422)
    expect(res.json?.error?.message).toMatch(/exists|duplicate|422/i)
  })

  it('T2-F17-05: Upstream 503 outage on /api/github/poc returns 502/503 without losing local bundle generation', async () => {
    const poc = await requireModule<GithubPocModule>('src/services/githubPoc.ts')
    const bundle = poc.buildPocBundle({ projectName: 'fallback-poc', design: SAMPLE_NON_K8S_DESIGN })

    const res = await withMockFetch(
      async () => new Response('Service Unavailable', { status: 503 }),
      () =>
        apiRequest('POST', '/api/github/poc', {
          body: { token: 'ghp_valid', repoName: bundle.projectName, files: bundle.files },
        }),
    )
    expect([502, 503]).toContain(res.status)
    expect(bundle.files['README.md'].length).toBeGreaterThan(50)
  })
})
