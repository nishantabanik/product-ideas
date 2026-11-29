import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import handler from '../api/[...path].ts'
import { onRequest } from '../functions/api/[[path]].ts'
import type { D1Database, D1PreparedStatement, D1Result, ServerEnv } from './db.ts'
import { mergeSnapshots, resetDbForTests } from './db.ts'
import { handleProxy } from './proxy.ts'
import worker from './worker.ts'

/** Lightweight SQLite/D1 mock supporting the queries issued by D1StoreAdapter. */
function createMockD1(): D1Database {
  const users: Array<Record<string, unknown>> = []
  const sessions: Array<Record<string, unknown>> = []
  const snapshots: Array<Record<string, unknown>> = []
  const solutions: Array<Record<string, unknown>> = []
  const comments: Array<Record<string, unknown>> = []
  const classrooms: Array<Record<string, unknown>> = []
  const members: Array<Record<string, unknown>> = []
  const certificates: Array<Record<string, unknown>> = []

  const exec = (sql: string, params: unknown[]) => {
    const q = sql.replace(/\s+/g, ' ').trim()

    if (q.startsWith('SELECT * FROM users WHERE id = ?')) {
      return { results: users.filter(u => u.id === params[0]) }
    }
    if (q.startsWith('SELECT * FROM users WHERE handle = ?')) {
      return { results: users.filter(u => u.handle === params[0]) }
    }
    if (q.startsWith('INSERT INTO users')) {
      users.push({
        id: params[0],
        handle: params[1],
        display_name: params[2],
        email: params[3],
        password_hash: params[4],
        xp: params[5],
        week_xp: params[6],
        week: params[7],
        solved_count: params[8],
        leaderboard_opt_in: params[9],
        created_at: params[10],
      })
      return { results: [] }
    }
    if (q.startsWith('UPDATE users SET xp = ?')) {
      const target = users.find(u => u.id === params[5])
      if (target) {
        target.xp = params[0]
        target.week_xp = params[1]
        target.week = params[2]
        target.solved_count = params[3]
        target.leaderboard_opt_in = params[4]
      }
      return { results: [] }
    }
    if (q.startsWith('SELECT * FROM users WHERE leaderboard_opt_in = 1')) {
      const sorted = users
        .filter(u => u.leaderboard_opt_in === 1)
        .sort((a, b) => Number(b.week_xp) - Number(a.week_xp) || Number(b.xp) - Number(a.xp))
      return { results: sorted }
    }
    if (q.startsWith('INSERT INTO sessions')) {
      sessions.push({ token: params[0], user_id: params[1], expires_at: params[2] })
      return { results: [] }
    }
    if (q.startsWith('SELECT user_id, expires_at FROM sessions WHERE token = ?')) {
      return { results: sessions.filter(s => s.token === params[0]) }
    }
    if (q.startsWith('DELETE FROM sessions WHERE token = ?')) {
      const idx = sessions.findIndex(s => s.token === params[0])
      if (idx >= 0) sessions.splice(idx, 1)
      return { results: [] }
    }
    if (q.startsWith('SELECT snapshot_json FROM progress_snapshots WHERE user_id = ?')) {
      return { results: snapshots.filter(s => s.user_id === params[0]) }
    }
    if (q.startsWith('INSERT INTO progress_snapshots')) {
      const existing = snapshots.find(s => s.user_id === params[0])
      if (existing) {
        existing.snapshot_json = params[1]
        existing.updated_at = params[2]
      } else {
        snapshots.push({ user_id: params[0], snapshot_json: params[1], updated_at: params[2] })
      }
      return { results: [] }
    }
    if (q.startsWith('SELECT * FROM community_solutions WHERE problem_id = ?')) {
      return { results: solutions.filter(s => s.problem_id === params[0]) }
    }
    if (q.startsWith('SELECT * FROM community_solutions WHERE id = ?')) {
      return { results: solutions.filter(s => s.id === params[0]) }
    }
    if (q.startsWith('SELECT id FROM community_solutions WHERE id = ?')) {
      return { results: solutions.filter(s => s.id === params[0]).map(s => ({ id: s.id })) }
    }
    if (q.startsWith('SELECT * FROM community_solutions ORDER BY')) {
      return { results: [...solutions].sort((a, b) => Number(b.upvotes) - Number(a.upvotes)) }
    }
    if (q.startsWith('INSERT INTO community_solutions')) {
      solutions.push({
        id: params[0],
        problem_id: params[1],
        mode: params[2],
        author_id: params[3],
        author_handle: params[4],
        title: params[5],
        summary: params[6],
        score: params[7],
        nodes_json: params[8],
        edges_json: params[9],
        upvotes: params[10],
        created_at: params[11],
      })
      return { results: [] }
    }
    if (q.startsWith('UPDATE community_solutions SET upvotes = upvotes + 1')) {
      const sol = solutions.find(s => s.id === params[0])
      if (sol) sol.upvotes = Number(sol.upvotes) + 1
      return { results: [] }
    }
    if (q.startsWith('SELECT * FROM solution_comments WHERE solution_id = ?')) {
      return { results: comments.filter(c => c.solution_id === params[0]) }
    }
    if (q.startsWith('INSERT INTO solution_comments')) {
      comments.push({
        id: params[0],
        solution_id: params[1],
        author_handle: params[2],
        body: params[3],
        created_at: params[4],
      })
      return { results: [] }
    }
    if (q.startsWith('SELECT * FROM classrooms ORDER BY')) {
      return { results: [...classrooms] }
    }
    if (q.startsWith('SELECT * FROM classrooms WHERE id = ?')) {
      return { results: classrooms.filter(c => c.id === params[0]) }
    }
    if (q.startsWith('SELECT * FROM classrooms WHERE join_code = ?')) {
      return { results: classrooms.filter(c => c.join_code === params[0]) }
    }
    if (q.startsWith('INSERT INTO classrooms')) {
      classrooms.push({
        id: params[0],
        name: params[1],
        join_code: params[2],
        instructor_id: params[3],
        instructor_handle: params[4],
        assigned_problems_json: params[5],
        created_at: params[6],
      })
      return { results: [] }
    }
    if (q.startsWith('UPDATE classrooms SET assigned_problems_json = ?')) {
      const room = classrooms.find(c => c.id === params[2])
      if (room) {
        room.assigned_problems_json = params[0]
        room.name = params[1]
      }
      return { results: [] }
    }
    if (q.startsWith('SELECT handle, progress_pct FROM classroom_members WHERE classroom_id = ?')) {
      return { results: members.filter(m => m.classroom_id === params[0]) }
    }
    if (q.startsWith('INSERT OR IGNORE INTO classroom_members')) {
      const exists = members.some(m => m.classroom_id === params[0] && m.user_id === params[1])
      if (!exists) {
        members.push({ classroom_id: params[0], user_id: params[1], handle: params[2], progress_pct: params[3] })
      }
      return { results: [] }
    }
    if (q.startsWith('INSERT INTO certificates')) {
      const existing = certificates.find(c => c.id === params[0])
      if (existing) {
        existing.display_name = params[3]
        existing.xp = params[5]
        existing.solved_count = params[6]
      } else {
        certificates.push({
          id: params[0],
          user_id: params[1],
          handle: params[2],
          display_name: params[3],
          title: params[4],
          xp: params[5],
          solved_count: params[6],
          issued_at: params[7],
        })
      }
      return { results: [] }
    }
    if (q.startsWith('SELECT * FROM certificates WHERE id = ?')) {
      return { results: certificates.filter(c => c.id === params[0]) }
    }
    if (q.startsWith('SELECT * FROM certificates WHERE handle = ?')) {
      return { results: certificates.filter(c => c.handle === params[0]) }
    }

    return { results: [] }
  }

  const makeStmt = (sql: string, params: unknown[] = []): D1PreparedStatement => ({
    bind: (...values: unknown[]) => makeStmt(sql, values),
    first: async <T = Record<string, unknown>>() => {
      const res = exec(sql, params)
      return ((res.results ?? [])[0] as T | undefined) ?? null
    },
    all: async <T = Record<string, unknown>>() => {
      const res = exec(sql, params)
      return { results: res.results as T[], success: true } satisfies D1Result<T>
    },
    run: async () => {
      exec(sql, params)
      return { success: true }
    },
  })

  return {
    prepare: (sql: string) => makeStmt(sql),
  }
}

describe('M5 Backend API, D1 Adapter, Deployment Entrypoints & GitHub Proxy', () => {
  const realFetch = globalThis.fetch

  beforeEach(() => {
    resetDbForTests()
  })

  afterEach(() => {
    globalThis.fetch = realFetch
    vi.restoreAllMocks()
  })

  it('serves /api/health and forwards env across CF Worker, CF Pages, and Vercel Edge', async () => {
    const health = await handleProxy(new Request('http://localhost/api/health'))
    expect(health?.status).toBe(200)
    expect(await health!.json()).toMatchObject({ ok: true, mode: 'memory' })

    const d1Env: ServerEnv = { DB: createMockD1() }
    const workerRes = await worker.fetch(new Request('http://localhost/api/health'), {
      ...d1Env,
      ASSETS: { fetch: async () => new Response('ok') },
    })
    expect(workerRes.status).toBe(200)
    expect(await workerRes.json()).toMatchObject({ ok: true, mode: 'd1' })

    const pagesRes = await onRequest({ request: new Request('http://localhost/api/health'), env: d1Env })
    expect(pagesRes.status).toBe(200)
    expect(await pagesRes.json()).toMatchObject({ ok: true, mode: 'd1' })

    const vercelRes = await handler(new Request('http://localhost/api/health'), d1Env)
    expect(vercelRes.status).toBe(200)
    expect(await vercelRes.json()).toMatchObject({ ok: true, mode: 'd1' })
  })

  it('executes full auth -> sync -> solution -> leaderboard -> profile -> cert -> classroom flow on D1StoreAdapter', async () => {
    const env: ServerEnv = { DB: createMockD1() }

    const reg = await handleProxy(
      new Request('http://localhost/api/auth/register', {
        method: 'POST',
        body: JSON.stringify({ handle: 'd1_arch', displayName: 'D1 Architect', password: 'StrongPassword123!' }),
      }),
      env,
    )
    expect(reg?.status).toBe(201)
    const { token } = (await reg!.json()) as { token: string }

    const me = await handleProxy(
      new Request('http://localhost/api/auth/me', { headers: { authorization: `Bearer ${token}` } }),
      env,
    )
    expect(me?.status).toBe(200)

    const sync = await handleProxy(
      new Request('http://localhost/api/sync', {
        method: 'PUT',
        headers: { authorization: `Bearer ${token}` },
        body: JSON.stringify({ best: { SSA0001: 100 }, xp: 400, weekXp: 400, badges: { perfect: '2026-11-27' } }),
      }),
      env,
    )
    expect(sync?.status).toBe(200)

    await handleProxy(
      new Request('http://localhost/api/leaderboard/opt-in', {
        method: 'POST',
        headers: { authorization: `Bearer ${token}` },
        body: JSON.stringify({ optIn: true }),
      }),
      env,
    )

    const lb = await handleProxy(new Request('http://localhost/api/leaderboard'), env)
    const lbJson = (await lb!.json()) as { entries: Array<{ handle: string; weekXp: number }> }
    expect(lbJson.entries.some(e => e.handle === 'd1_arch' && e.weekXp === 400)).toBe(true)

    const prof = await handleProxy(new Request('http://localhost/api/profiles/d1_arch'), env)
    const profJson = (await prof!.json()) as { certificates: Array<{ id: string }> }
    expect(profJson.certificates.length).toBeGreaterThan(0)

    const cert = await handleProxy(new Request(`http://localhost/api/certificates/${profJson.certificates[0].id}`), env)
    expect(cert?.status).toBe(200)

    const sol = await handleProxy(
      new Request('http://localhost/api/solutions', {
        method: 'POST',
        headers: { authorization: `Bearer ${token}` },
        body: JSON.stringify({
          problemId: 'SSA0001',
          mode: 'fix',
          title: 'D1 Fix Topology',
          summary: 'Fixed bottleneck',
          score: 100,
          design: { nodes: [{ id: 'c', type: 'web-client', x: 0, y: 0, replicas: 1 }], edges: [] },
        }),
      }),
      env,
    )
    expect(sol?.status).toBe(201)

    const cls = await handleProxy(
      new Request('http://localhost/api/classrooms', {
        method: 'POST',
        headers: { authorization: `Bearer ${token}` },
        body: JSON.stringify({ name: 'D1 Cohort', assignedProblemIds: ['SSA0001'] }),
      }),
      env,
    )
    expect(cls?.status).toBe(201)
  })

  it('enforces auth validation, duplicate conflict, logout revocation, and malformed JSON 400', async () => {
    const badJson = await handleProxy(
      new Request('http://localhost/api/auth/register', { method: 'POST', body: '{bad-json' }),
    )
    expect(badJson?.status).toBe(400)

    const shortPw = await handleProxy(
      new Request('http://localhost/api/auth/register', {
        method: 'POST',
        body: JSON.stringify({ handle: 'shortpw', password: 'short' }),
      }),
    )
    expect(shortPw?.status).toBe(400)

    const reg = await handleProxy(
      new Request('http://localhost/api/auth/register', {
        method: 'POST',
        body: JSON.stringify({ handle: 'auth_user', password: 'StrongPassword123!' }),
      }),
    )
    expect(reg?.status).toBe(201)
    const { token } = (await reg!.json()) as { token: string }

    const dup = await handleProxy(
      new Request('http://localhost/api/auth/register', {
        method: 'POST',
        body: JSON.stringify({ handle: 'auth_user', password: 'StrongPassword123!' }),
      }),
    )
    expect(dup?.status).toBe(409)

    const badLogin = await handleProxy(
      new Request('http://localhost/api/auth/login', {
        method: 'POST',
        body: JSON.stringify({ handle: 'auth_user', password: 'WrongPassword123!' }),
      }),
    )
    expect(badLogin?.status).toBe(401)

    await handleProxy(
      new Request('http://localhost/api/auth/logout', { method: 'POST', headers: { authorization: `Bearer ${token}` } }),
    )
    const afterLogout = await handleProxy(
      new Request('http://localhost/api/auth/me', { headers: { authorization: `Bearer ${token}` } }),
    )
    expect(afterLogout?.status).toBe(401)
  })

  it('performs monotonic mergeSnapshots across scores, weeks, ADRs, designs, SRS notes, and locale', () => {
    const merged = mergeSnapshots(
      {
        updatedAt: 2000,
        best: { SSA0001: 100 },
        xp: 500,
        week: '2026-W10',
        weekXp: 250,
        chaptersRead: { 'ch/1': true },
        badges: { perfect: '2026-01-01' },
        lists: { Favorites: ['SSA0001'] },
        notes: { __srs: JSON.stringify({ 'fail:SSA0001:r1': { box: 2, due: 5000 } }) },
        adrs: [{ id: 'adr-1', title: 'Newer', updatedAt: '2026-11-27T10:00:00Z' }],
        designs: { SSA0001: { nodes: [{ id: 'new' }], edges: [] } },
        designUpdatedAt: { SSA0001: 2000 },
        locale: 'en',
      },
      {
        updatedAt: 1000,
        best: { SSA0001: 50, SSA0002: 88 },
        xp: 120,
        week: '2026-W9',
        weekXp: 999,
        chaptersRead: { 'ch/2': true },
        badges: { perfect: '2026-05-05', 'first-design': '2026-02-01' },
        lists: { Favorites: ['SSA0002'] },
        notes: { __srs: JSON.stringify({ 'fail:SSA0001:r1': { box: 1, due: 9000 } }) },
        adrs: [{ id: 'adr-1', title: 'Older', updatedAt: '2026-11-20T10:00:00Z' }],
        designs: { SSA0001: { nodes: [{ id: 'old' }], edges: [] } },
        designUpdatedAt: { SSA0001: 1000 },
        locale: 'es',
      },
    )

    expect(merged.best).toEqual({ SSA0001: 100, SSA0002: 88 })
    expect(merged.xp).toBe(500)
    expect(merged.week).toBe('2026-W10')
    expect(merged.weekXp).toBe(250)
    expect(merged.chaptersRead).toEqual({ 'ch/1': true, 'ch/2': true })
    expect(merged.badges?.perfect).toBe('2026-01-01')
    expect(merged.lists?.Favorites).toEqual(['SSA0001', 'SSA0002'])
    expect(JSON.parse(merged.notes?.__srs ?? '{}')['fail:SSA0001:r1']).toEqual({ box: 2, due: 9000 })
    expect(merged.adrs?.[0]?.title).toBe('Newer')
    const ssaDesign = merged.designs?.SSA0001 as { nodes: Array<{ id: string }> } | undefined
    expect(ssaDesign?.nodes[0]?.id).toBe('new')
    expect(merged.locale).toBe('es')
  })

  it('enforces classroom permissions, idempotent joins, and live roster matrix', async () => {
    const profRes = await handleProxy(
      new Request('http://localhost/api/auth/register', {
        method: 'POST',
        body: JSON.stringify({ handle: 'inst_m5', password: 'StrongPassword123!' }),
      }),
    )
    const studRes = await handleProxy(
      new Request('http://localhost/api/auth/register', {
        method: 'POST',
        body: JSON.stringify({ handle: 'stud_m5', password: 'StrongPassword123!' }),
      }),
    )
    const prof = (await profRes!.json()) as { token: string }
    const stud = (await studRes!.json()) as { token: string }

    const badCls = await handleProxy(
      new Request('http://localhost/api/classrooms', {
        method: 'POST',
        headers: { authorization: `Bearer ${prof.token}` },
        body: JSON.stringify({ name: '', assignedProblemIds: [] }),
      }),
    )
    expect(badCls?.status).toBe(400)

    const clsRes = await handleProxy(
      new Request('http://localhost/api/classrooms', {
        method: 'POST',
        headers: { authorization: `Bearer ${prof.token}` },
        body: JSON.stringify({ name: 'M5 Cohort', assignedProblemIds: ['SSA0001', 'SSA0002'] }),
      }),
    )
    const { classroom } = (await clsRes!.json()) as { classroom: { id: string; joinCode: string } }

    const badJoin = await handleProxy(
      new Request('http://localhost/api/classrooms/join', {
        method: 'POST',
        headers: { authorization: `Bearer ${stud.token}` },
        body: JSON.stringify({ joinCode: 'INVALID' }),
      }),
    )
    expect(badJoin?.status).toBe(404)

    await handleProxy(
      new Request('http://localhost/api/classrooms/join', {
        method: 'POST',
        headers: { authorization: `Bearer ${stud.token}` },
        body: JSON.stringify({ joinCode: classroom.joinCode }),
      }),
    )
    const secondJoin = await handleProxy(
      new Request('http://localhost/api/classrooms/join', {
        method: 'POST',
        headers: { authorization: `Bearer ${stud.token}` },
        body: JSON.stringify({ joinCode: classroom.joinCode }),
      }),
    )
    const joinedJson = (await secondJoin!.json()) as { classroom: { members: Array<{ handle: string }> } }
    expect(joinedJson.classroom.members.filter(m => m.handle === 'stud_m5')).toHaveLength(1)

    const studMutate = await handleProxy(
      new Request(`http://localhost/api/classrooms/${classroom.id}`, {
        method: 'PUT',
        headers: { authorization: `Bearer ${stud.token}` },
        body: JSON.stringify({ assignedProblemIds: ['SSA0003'] }),
      }),
    )
    expect(studMutate?.status).toBe(403)

    await handleProxy(
      new Request('http://localhost/api/sync', {
        method: 'PUT',
        headers: { authorization: `Bearer ${stud.token}` },
        body: JSON.stringify({ best: { SSA0001: 100 } }),
      }),
    )

    const rosterRes = await handleProxy(
      new Request(`http://localhost/api/classrooms/${classroom.id}`, {
        headers: { authorization: `Bearer ${prof.token}` },
      }),
    )
    const rosterJson = (await rosterRes!.json()) as { roster: Array<{ handle: string; progressPct: number; scores: Record<string, number> }> }
    const studRow = rosterJson.roster.find(r => r.handle === 'stud_m5')
    expect(studRow?.scores.SSA0001).toBe(100)
    expect(studRow?.progressPct).toBe(50)
  })

  it('handles GitHub PoC upload with UTF-8 base64 encoding and maps upstream errors cleanly', async () => {
    const noToken = await handleProxy(
      new Request('http://localhost/api/github/poc', {
        method: 'POST',
        body: JSON.stringify({ repoName: 'poc', files: { 'README.md': '# Hi' } }),
      }),
    )
    expect(noToken?.status).toBe(401)

    globalThis.fetch = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
      const url = String(input)
      if (url.endsWith('/user/repos')) {
        return new Response(JSON.stringify({ full_name: 'octo/utf8-poc', html_url: 'https://github.com/octo/utf8-poc' }), {
          status: 201,
          headers: { 'content-type': 'application/json' },
        })
      }
      const payload = JSON.parse(String(init?.body ?? '{}')) as { content?: string }
      expect(payload.content).toBeTruthy()
      return new Response(JSON.stringify({ commit: { sha: 'sha-utf8' } }), {
        status: 201,
        headers: { 'content-type': 'application/json' },
      })
    }) as unknown as typeof fetch

    const ok = await handleProxy(
      new Request('http://localhost/api/github/poc', {
        method: 'POST',
        body: JSON.stringify({
          token: 'ghp_valid',
          repoName: 'utf8-poc',
          files: { 'README.md': '# PoC — Architecture 🚀', 'infra/main.tf': 'terraform {}' },
        }),
      }),
    )
    expect(ok?.status).toBe(201)
    expect(await ok!.json()).toMatchObject({
      ok: true,
      repoUrl: 'https://github.com/octo/utf8-poc',
      fullName: 'octo/utf8-poc',
      commitSha: 'sha-utf8',
      fileCount: 2,
    })

    globalThis.fetch = vi.fn(async () => new Response('Service Unavailable', { status: 503 })) as unknown as typeof fetch
    const outage = await handleProxy(
      new Request('http://localhost/api/github/poc', {
        method: 'POST',
        body: JSON.stringify({ token: 'ghp_valid', repoName: 'poc', files: { 'README.md': '# Hi' } }),
      }),
    )
    expect(outage?.status).toBe(503)
    expect(await outage!.json()).toMatchObject({ error: { message: 'Service Unavailable' } })

    globalThis.fetch = vi.fn(async () => {
      throw new Error('ECONNRESET')
    }) as unknown as typeof fetch
    const netErr = await handleProxy(
      new Request('http://localhost/api/github/poc', {
        method: 'POST',
        body: JSON.stringify({ token: 'ghp_valid', repoName: 'poc', files: { 'README.md': '# Hi' } }),
      }),
    )
    expect(netErr?.status).toBe(502)
    expect(await netErr!.json()).toMatchObject({ error: { message: 'ECONNRESET' } })
  })

  it('preserves proxy guardrails for /api/copilot/chat and /api/relay', async () => {
    const copilot = await handleProxy(
      new Request('http://localhost/api/copilot/chat', { method: 'POST', body: JSON.stringify({ messages: [] }) }),
    )
    expect(copilot?.status).toBe(401)

    const ftpRelay = await handleProxy(
      new Request('http://localhost/api/relay?url=ftp://evil.example.com/models', { method: 'POST', body: '{}' }),
    )
    expect(ftpRelay?.status).toBe(400)
  })
})
