import { describe, expect, it } from 'vitest'
import { apiRequest, invokeCfPages, invokeCfWorker, invokeVercelEdge, uniqueSuffix } from './helpers/apiHarness'
import type { ContentModule, SimEngineModule } from './helpers/contracts'
import { getStore, readSdaV1, requireModule, resetAppState } from './helpers/moduleLoader'
import { assertRouteRendered, renderRoute, stripTags } from './helpers/renderApp'

describe('F26 (R5): Backend API, Deployment Adapters, and Anonymous Local-First Default', () => {
  // ── Tier 1 (7 tests) ───────────────────────────────────────────────────────
  it('T1-F26-01: GET /api/health returns 200 and CF/Vercel adapters + existing proxy routes work cleanly', async () => {
    const health = await apiRequest<{ ok: boolean; mode: string; version: string }>('GET', '/api/health')
    expect(health.status).toBe(200)
    expect(health.json?.ok).toBe(true)

    const unauthCopilot = await apiRequest('POST', '/api/copilot/chat', { body: { messages: [] } })
    expect(unauthCopilot.status).toBe(401)

    const badRelay = await apiRequest('POST', '/api/relay?url=https://example.com/bad', { body: {} })
    expect(badRelay.status).toBe(400)

    const workerRes = await invokeCfWorker(new Request('http://localhost/api/health'), {
      ASSETS: { fetch: async () => new Response('asset', { status: 200 }) },
    })
    expect(workerRes.status).toBe(200)

    const pagesRes = await invokeCfPages(new Request('http://localhost/api/health'))
    expect(pagesRes.status).toBe(200)

    const vercelRes = await invokeVercelEdge(new Request('http://localhost/api/health'))
    expect(vercelRes.status).toBe(200)
  })

  it('T1-F26-02: Auth lifecycle (register -> me -> logout -> login) issues and revokes session tokens cleanly', async () => {
    const handle = `arch_${uniqueSuffix()}`
    const password = 'StrongPassword123!'

    const reg = await apiRequest<{ token: string; user: { id: string; handle: string } }>('POST', '/api/auth/register', {
      body: { handle, password, email: `${handle}@example.com` },
    })
    expect(reg.status).toBe(201)
    expect(reg.json?.token).toBeTruthy()
    expect(reg.json?.user.handle).toBe(handle)

    const me = await apiRequest<{ user: { handle: string } }>('GET', '/api/auth/me', {
      headers: { authorization: `Bearer ${reg.json!.token}` },
    })
    expect(me.status).toBe(200)
    expect(me.json?.user.handle).toBe(handle)

    const logout = await apiRequest('POST', '/api/auth/logout', {
      headers: { authorization: `Bearer ${reg.json!.token}` },
    })
    expect(logout.status).toBe(200)

    const afterLogoutMe = await apiRequest('GET', '/api/auth/me', {
      headers: { authorization: `Bearer ${reg.json!.token}` },
    })
    expect(afterLogoutMe.status).toBe(401)

    const login = await apiRequest<{ token: string; user: { handle: string } }>('POST', '/api/auth/login', {
      body: { handle, password },
    })
    expect(login.status).toBe(200)
    expect(login.json?.token).toBeTruthy()
  })

  it('T1-F26-03: Cloud sync (PUT /api/sync -> GET /api/sync) persists and restores full user snapshot', async () => {
    const handle = `sync_${uniqueSuffix()}`
    const reg = await apiRequest<{ token: string }>('POST', '/api/auth/register', {
      body: { handle, password: 'StrongPassword123!' },
    })
    const token = reg.json!.token

    const snapshot = {
      best: { SSA0001: 95 },
      designs: { 'SSA0001:build': { nodes: [{ id: 'c', type: 'web-client', x: 0, y: 0, replicas: 1 }], edges: [] } },
      chaptersRead: { 'servers-compute/ch1': true },
      quiz: { 'servers-compute/ch1/0': true },
      lists: { Favorites: ['SSA0001'] },
      notes: { SSA0001: 'Scale out app tier' },
      xp: 320,
      weekXp: 150,
      badges: { 'first-design': '2026-11-26' },
      adrs: [{ id: 'adr-1', title: 'Cache-aside', status: 'Accepted', context: 'c', drivers: 'd', optionsConsidered: 'o', decision: 'dec', consequences: 'cons', updatedAt: '2026-11-26T00:00:00Z' }],
    }

    const put = await apiRequest<{ snapshot: typeof snapshot }>('PUT', '/api/sync', {
      headers: { authorization: `Bearer ${token}` },
      body: snapshot,
    })
    expect(put.status).toBe(200)

    const get = await apiRequest<{ snapshot: typeof snapshot }>('GET', '/api/sync', {
      headers: { authorization: `Bearer ${token}` },
    })
    expect(get.status).toBe(200)
    expect(get.json?.snapshot.best.SSA0001).toBe(95)
    expect(get.json?.snapshot.chaptersRead['servers-compute/ch1']).toBe(true)
    expect(get.json?.snapshot.adrs).toHaveLength(1)
  })

  it('T1-F26-04: Community solutions (publish, list, upvote, comment) work end-to-end and /community renders', async () => {
    const h1 = `pub_${uniqueSuffix()}`
    const h2 = `rev_${uniqueSuffix()}`
    const u1 = await apiRequest<{ token: string }>('POST', '/api/auth/register', { body: { handle: h1, password: 'StrongPassword123!' } })
    const u2 = await apiRequest<{ token: string }>('POST', '/api/auth/register', { body: { handle: h2, password: 'StrongPassword123!' } })

    const pub = await apiRequest<{ solution: { id: string; upvotes: number } }>('POST', '/api/solutions', {
      headers: { authorization: `Bearer ${u1.json!.token}` },
      body: {
        problemId: 'SSA0001',
        title: 'Multi-AZ Read-Through Redis Design',
        summary: 'Achieves 100/100 under 40ms p95',
        score: 100,
        design: { nodes: [{ id: 'c', type: 'web-client', x: 0, y: 0, replicas: 1 }], edges: [] },
      },
    })
    expect(pub.status).toBe(201)
    const solId = pub.json!.solution.id

    const list = await apiRequest<{ solutions: Array<{ id: string }> }>('GET', '/api/solutions?problemId=SSA0001')
    expect(list.status).toBe(200)
    expect(list.json?.solutions.some(s => s.id === solId)).toBe(true)

    const up = await apiRequest<{ upvotes: number }>('POST', `/api/solutions/${solId}/upvote`, {
      headers: { authorization: `Bearer ${u2.json!.token}` },
    })
    expect(up.status).toBe(200)
    expect(up.json?.upvotes).toBeGreaterThanOrEqual(1)

    const cmt = await apiRequest<{ comment: { id: string; text: string } }>('POST', `/api/solutions/${solId}/comments`, {
      headers: { authorization: `Bearer ${u2.json!.token}` },
      body: { text: 'Great cache hit ratio calculation!' },
    })
    expect(cmt.status).toBe(201)

    const comments = await apiRequest<{ comments: Array<{ text: string }> }>('GET', `/api/solutions/${solId}/comments`)
    expect(comments.status).toBe(200)
    expect(comments.json?.comments.some(c => c.text.includes('cache hit ratio'))).toBe(true)

    const html = await renderRoute('/community')
    assertRouteRendered(html, '/community')
  })

  it('T1-F26-05: Opt-in weekly leaderboard lists opted-in users sorted by weekXp', async () => {
    const h = `lead_${uniqueSuffix()}`
    const reg = await apiRequest<{ token: string }>('POST', '/api/auth/register', { body: { handle: h, password: 'StrongPassword123!' } })
    await apiRequest('PUT', '/api/sync', {
      headers: { authorization: `Bearer ${reg.json!.token}` },
      body: { best: { SSA0001: 100 }, designs: {}, chaptersRead: {}, quiz: {}, lists: {}, notes: {}, xp: 450, weekXp: 450, badges: {} },
    })
    const opt = await apiRequest('POST', '/api/leaderboard/opt-in', {
      headers: { authorization: `Bearer ${reg.json!.token}` },
      body: { optIn: true },
    })
    expect(opt.status).toBe(200)

    const board = await apiRequest<{ entries: Array<{ handle: string; weekXp: number }> }>('GET', '/api/leaderboard')
    expect(board.status).toBe(200)
    const entry = board.json?.entries.find(e => e.handle === h)
    expect(entry).toBeDefined()
    expect(entry!.weekXp).toBe(450)
  })

  it('T1-F26-06: Shareable public profile (/api/profiles/:handle, /u/:handle) and certificates (/api/certificates/:id) resolve cleanly', async () => {
    const h = `pubprof_${uniqueSuffix()}`
    const reg = await apiRequest<{ token: string }>('POST', '/api/auth/register', { body: { handle: h, password: 'StrongPassword123!' } })
    await apiRequest('PUT', '/api/sync', {
      headers: { authorization: `Bearer ${reg.json!.token}` },
      body: {
        best: { SSA0001: 100 },
        designs: {},
        chaptersRead: { 'servers-compute/ch1': true },
        quiz: {},
        lists: {},
        notes: {},
        xp: 200,
        weekXp: 200,
        badges: { 'first-design': '2026-11-26', perfect: '2026-11-26' },
      },
    })

    const prof = await apiRequest<{ handle: string; xp: number; certificates: Array<{ id: string }> }>('GET', `/api/profiles/${h}`)
    expect(prof.status).toBe(200)
    expect(prof.json?.handle).toBe(h)
    expect(prof.json?.xp).toBe(200)

    if (prof.json?.certificates.length) {
      const cert = await apiRequest<{ id: string; handle: string }>('GET', `/api/certificates/${prof.json.certificates[0].id}`)
      expect(cert.status).toBe(200)
      expect(cert.json?.handle).toBe(h)
    }

    const html = await renderRoute(`/u/${h}`)
    assertRouteRendered(html, `/u/${h}`)
  })

  it('T1-F26-07: Anonymous local-first default works across /, /learn, /problems/SSA0001, and /me with zero forced auth', async () => {
    await resetAppState()
    const content = await requireModule<ContentModule>('src/content/index.ts')
    const sim = await requireModule<SimEngineModule>('src/sim/engine.ts')
    const store = await getStore()

    const homeHtml = await renderRoute('/')
    assertRouteRendered(homeHtml, '/')
    expect(homeHtml).toMatch(/local-first|no sign-up/i)

    const p = content.problemById('SSA0001')!
    const res = sim.simulate(
      p.solution!.nodes.map(n => ({ id: n.id, type: n.type, replicas: n.replicas ?? 1, config: n.config })),
      p.solution!.edges.map(([source, target]) => ({ source, target })),
      p,
    )
    store.getState().submit(p.id, res.score, res.checks)

    const sda = readSdaV1()
    expect(sda).not.toBeNull()
    expect((sda!.state.best as Record<string, number>).SSA0001).toBe(100)
    const meHtml = await renderRoute('/me')
    assertRouteRendered(meHtml, '/me')
    expect(stripTags(meHtml)).toContain('1/')
  })

  // ── Tier 2 (5 tests) ───────────────────────────────────────────────────────
  it('T2-F26-01: Duplicate handle registration returns 409 Conflict and wrong password login returns 401', async () => {
    const h = `dup_${uniqueSuffix()}`
    const first = await apiRequest('POST', '/api/auth/register', { body: { handle: h, password: 'StrongPassword123!' } })
    expect(first.status).toBe(201)

    const dup = await apiRequest('POST', '/api/auth/register', { body: { handle: h, password: 'StrongPassword123!' } })
    expect(dup.status).toBe(409)

    const badPass = await apiRequest('POST', '/api/auth/login', { body: { handle: h, password: 'WrongPassword!' } })
    expect(badPass.status).toBe(401)
  })

  it('T2-F26-02: Protected endpoints reject unauthenticated requests with 401 Unauthorized', async () => {
    const endpoints: Array<[string, string, unknown]> = [
      ['PUT', '/api/sync', { best: {} }],
      ['GET', '/api/sync', undefined],
      ['POST', '/api/solutions', { problemId: 'SSA0001', title: 'Test', design: { nodes: [], edges: [] } }],
      ['POST', '/api/leaderboard/opt-in', { optIn: true }],
      ['POST', '/api/classrooms', { name: 'Test', assignedProblemIds: ['SSA0001'] }],
    ]
    for (const [method, path, body] of endpoints) {
      const res = await apiRequest(method, path, { body })
      expect(res.status, `Expected 401 for ${method} ${path}, got ${res.status}`).toBe(401)
    }
  })

  it('T2-F26-03: Monotonic sync conflict resolution keeps higher cloud best scores and union of read chapters/badges', async () => {
    const h = `mono_${uniqueSuffix()}`
    const reg = await apiRequest<{ token: string }>('POST', '/api/auth/register', { body: { handle: h, password: 'StrongPassword123!' } })
    const token = reg.json!.token

    await apiRequest('PUT', '/api/sync', {
      headers: { authorization: `Bearer ${token}` },
      body: {
        best: { SSA0001: 100 },
        designs: {},
        chaptersRead: { 'servers-compute/ch1': true },
        quiz: {},
        lists: { Favorites: ['SSA0001'] },
        notes: {},
        xp: 500,
        weekXp: 500,
        badges: { perfect: '2026-11-26' },
      },
    })

    const downgradedSync = await apiRequest<{
      snapshot: { best: Record<string, number>; chaptersRead: Record<string, boolean>; badges: Record<string, string>; xp: number }
    }>('PUT', '/api/sync', {
      headers: { authorization: `Bearer ${token}` },
      body: {
        best: { SSA0001: 40, SSA0002: 85 },
        designs: {},
        chaptersRead: { 'caching/ch1': true },
        quiz: {},
        lists: { Favorites: ['SSA0002'] },
        notes: {},
        xp: 120,
        weekXp: 120,
        badges: { 'first-design': '2026-11-26' },
      },
    })
    expect(downgradedSync.status).toBe(200)
    expect(downgradedSync.json?.snapshot.best.SSA0001).toBe(100)
    expect(downgradedSync.json?.snapshot.best.SSA0002).toBe(85)
    expect(downgradedSync.json?.snapshot.chaptersRead['servers-compute/ch1']).toBe(true)
    expect(downgradedSync.json?.snapshot.chaptersRead['caching/ch1']).toBe(true)
    expect(downgradedSync.json?.snapshot.badges.perfect).toBe('2026-11-26')
    expect(downgradedSync.json?.snapshot.xp).toBeGreaterThanOrEqual(500)
  })

  it('T2-F26-04: Leaderboard privacy keeps optIn=false users strictly hidden from GET /api/leaderboard', async () => {
    const h = `priv_${uniqueSuffix()}`
    const reg = await apiRequest<{ token: string }>('POST', '/api/auth/register', { body: { handle: h, password: 'StrongPassword123!' } })
    await apiRequest('PUT', '/api/sync', {
      headers: { authorization: `Bearer ${reg.json!.token}` },
      body: { best: { SSA0001: 100 }, designs: {}, chaptersRead: {}, quiz: {}, lists: {}, notes: {}, xp: 9999, weekXp: 9999, badges: {} },
    })

    const board = await apiRequest<{ entries: Array<{ handle: string }> }>('GET', '/api/leaderboard')
    expect(board.status).toBe(200)
    expect(board.json?.entries.some(e => e.handle === h)).toBe(false)
  })

  it('T2-F26-05: Preserved proxy guardrails reject ftp:// relay URLs (400) and malformed JSON payloads cleanly', async () => {
    const ftpRes = await apiRequest('POST', '/api/relay?url=ftp://evil.example.com/chat/completions', { body: {} })
    expect(ftpRes.status).toBe(400)

    const badJson = await apiRequest('POST', '/api/auth/register', {
      headers: { 'content-type': 'application/json' },
      rawBody: '{not-valid-json',
    })
    expect([400, 502]).toContain(badJson.status)
  })
})
