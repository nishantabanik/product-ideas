import type { DataStore, SyncSnapshotData, UserRecord } from './db.ts'
import { currentWeekKey, getStore, mergeSnapshots, type ServerEnv } from './db.ts'

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json' } })

const makeId = (prefix: string) => `${prefix}-${crypto.randomUUID().replace(/-/g, '').slice(0, 10)}`
const makeSessionToken = () => `tok-${crypto.randomUUID().replace(/-/g, '')}${crypto.randomUUID().replace(/-/g, '')}`

type JsonResult = { ok: true; data: Record<string, unknown> } | { ok: false; response: Response }

async function readJson(req: Request): Promise<JsonResult> {
  try {
    const text = await req.text()
    if (!text.trim()) return { ok: true, data: {} }
    const parsed = JSON.parse(text) as unknown
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
      return { ok: false, response: json({ error: { message: 'Expected JSON object' } }, 400) }
    }
    return { ok: true, data: parsed as Record<string, unknown> }
  } catch {
    return { ok: false, response: json({ error: { message: 'Invalid JSON payload' } }, 400) }
  }
}

async function hashPassword(password: string): Promise<string> {
  const salt = crypto.getRandomValues(new Uint8Array(16))
  const key = await crypto.subtle.importKey('raw', new TextEncoder().encode(password), 'PBKDF2', false, ['deriveBits'])
  const bits = await crypto.subtle.deriveBits(
    { name: 'PBKDF2', hash: 'SHA-256', salt, iterations: 100_000 },
    key,
    256,
  )
  const hex = (bytes: Uint8Array) => [...bytes].map(b => b.toString(16).padStart(2, '0')).join('')
  return `pbkdf2-sha256$100000$${hex(salt)}$${hex(new Uint8Array(bits))}`
}

async function verifyPassword(password: string, encoded: string): Promise<boolean> {
  const [scheme, rounds, saltHex, expected] = encoded.split('$')
  if (scheme !== 'pbkdf2-sha256' || rounds !== '100000' || !saltHex || !expected) return false
  const salt = new Uint8Array(saltHex.match(/.{2}/g)?.map(byte => Number.parseInt(byte, 16)) ?? [])
  if (salt.length !== 16) return false
  const key = await crypto.subtle.importKey('raw', new TextEncoder().encode(password), 'PBKDF2', false, ['deriveBits'])
  const bits = await crypto.subtle.deriveBits(
    { name: 'PBKDF2', hash: 'SHA-256', salt, iterations: 100_000 },
    key,
    256,
  )
  const actual = [...new Uint8Array(bits)].map(b => b.toString(16).padStart(2, '0')).join('')
  let mismatch = actual.length ^ expected.length
  for (let i = 0; i < Math.max(actual.length, expected.length); i++) {
    mismatch |= (actual.charCodeAt(i) || 0) ^ (expected.charCodeAt(i) || 0)
  }
  return mismatch === 0
}

function bearerToken(req: Request): string {
  return (req.headers.get('authorization') ?? '').replace(/^Bearer\s+/i, '').trim()
}

async function authUser(req: Request, store: DataStore): Promise<(UserRecord & { passwordHash: string }) | null> {
  const token = bearerToken(req)
  if (!token) return null
  const uid = await store.getSessionUserId(token)
  if (!uid) return null
  return store.getUserById(uid)
}

function publicUser(user: UserRecord) {
  return {
    id: user.id,
    handle: user.handle,
    displayName: user.displayName,
    ...(user.email ? { email: user.email } : {}),
    xp: user.xp,
    weekXp: user.weekXp,
    solvedCount: user.solvedCount,
    leaderboardOptIn: user.leaderboardOptIn,
  }
}

function buildCertificate(user: UserRecord) {
  return {
    id: `SDA-CERT-${user.handle.toUpperCase()}`,
    userId: user.id,
    handle: user.handle,
    displayName: user.displayName,
    title: 'System Design Foundations',
    xp: user.xp,
    solvedCount: user.solvedCount,
    issuedAt: user.createdAt,
  }
}

function toBase64Utf8(content: string): string {
  const bytes = new TextEncoder().encode(content)
  let binary = ''
  const chunkSize = 0x8000
  for (let i = 0; i < bytes.length; i += chunkSize) {
    binary += String.fromCharCode(...bytes.subarray(i, i + chunkSize))
  }
  return btoa(binary)
}

async function parseGhError(res: Response, fallback: string): Promise<string> {
  const text = await res.text().catch(() => '')
  try {
    const parsed = JSON.parse(text) as { message?: string; errors?: Array<{ message?: string }> }
    return parsed.errors?.[0]?.message ?? parsed.message ?? (text || fallback)
  } catch {
    return text || fallback
  }
}

function mapUpstreamStatus(status: number): number {
  if (status === 401 || status === 403 || status === 422 || status === 503) return status
  if (status >= 500) return 502
  return status >= 400 ? status : 502
}

async function githubPoc(req: Request, body: Record<string, unknown>) {
  const bodyToken = typeof body.token === 'string' ? body.token.trim() : ''
  const token = bodyToken || bearerToken(req)
  if (!token) return json({ error: { message: 'GitHub token is required' } }, 401)

  const repoName = typeof body.repoName === 'string' ? body.repoName.trim() : ''
  const files = body.files as Record<string, unknown> | undefined
  if (!repoName || !files || typeof files !== 'object' || Array.isArray(files) || typeof files['README.md'] !== 'string') {
    return json({ error: { message: 'repoName and files with README.md are required' } }, 400)
  }

  const fileEntries = Object.entries(files).filter((entry): entry is [string, string] => typeof entry[1] === 'string')
  const headers = {
    authorization: `Bearer ${token}`,
    accept: 'application/vnd.github+json',
    'content-type': 'application/json',
    'user-agent': 'system-design-academy',
  }

  try {
    const create = await fetch('https://api.github.com/user/repos', {
      method: 'POST',
      headers,
      body: JSON.stringify({
        name: repoName,
        private: Boolean(body.isPrivate),
        description:
          typeof body.description === 'string' && body.description.trim()
            ? body.description.trim()
            : 'Architecture PoC generated by SysDesignAcademy',
        auto_init: false,
      }),
    })
    if (!create.ok) {
      const fallback =
        create.status === 401
          ? 'Bad credentials — GitHub token is invalid or expired'
          : create.status === 422
            ? 'Repository already exists (422 duplicate name)'
            : `GitHub request failed (${create.status})`
      const message = await parseGhError(create, fallback)
      return json({ error: { message } }, mapUpstreamStatus(create.status))
    }

    const repo = (await create.json()) as { full_name?: string; html_url?: string }
    if (!repo.full_name) {
      return json({ error: { message: 'GitHub response missing repository full_name' } }, 502)
    }

    let commitSha = ''
    for (const [filePath, content] of fileEntries) {
      const encodedPath = filePath
        .split('/')
        .map(seg => encodeURIComponent(seg))
        .join('/')
      const put = await fetch(`https://api.github.com/repos/${repo.full_name}/contents/${encodedPath}`, {
        method: 'PUT',
        headers,
        body: JSON.stringify({
          message: `Add ${filePath} from SysDesignAcademy`,
          content: toBase64Utf8(content),
        }),
      })
      if (!put.ok) {
        const message = await parseGhError(put, `Uploading ${filePath} failed (${put.status})`)
        return json({ error: { message } }, mapUpstreamStatus(put.status))
      }
      const putJson = (await put.json()) as { commit?: { sha?: string } }
      commitSha = putJson.commit?.sha ?? commitSha
    }

    return json(
      {
        ok: true,
        repoUrl: repo.html_url ?? `https://github.com/${repo.full_name}`,
        fullName: repo.full_name,
        commitSha: commitSha || 'HEAD',
        fileCount: fileEntries.length,
      },
      201,
    )
  } catch (err) {
    return json({ error: { message: (err as Error).message || 'GitHub network failure' } }, 502)
  }
}

export async function handleApiRoute(req: Request, env?: ServerEnv): Promise<Response | null> {
  const url = new URL(req.url)
  const path = url.pathname
  if (!path.startsWith('/api/')) return null

  const store = getStore(env)
  return route(req, url, path, env, store)
}

async function route(
  req: Request,
  url: URL,
  path: string,
  env: ServerEnv | undefined,
  store: DataStore,
): Promise<Response | null> {
  if (path === '/api/health' && req.method === 'GET') {
    const mode = env?.DB && typeof env.DB.prepare === 'function' ? 'd1' : 'memory'
    return json({ ok: true, mode, version: '1.0.0', time: new Date().toISOString() })
  }

  // ── Auth: register / login / me / logout ─────────────────────────────────
  if (path === '/api/auth/register' && req.method === 'POST') {
    const parsed = await readJson(req)
    if (!parsed.ok) return parsed.response
    const body = parsed.data
    const rawHandle = typeof body.handle === 'string' ? body.handle : ''
    const rawPassword = typeof body.password === 'string' ? body.password : ''
    const handle = rawHandle.trim().toLowerCase().replace(/[^a-z0-9_-]/g, '')
    if (!handle || !rawPassword.trim()) return json({ error: 'Handle and password are required' }, 400)
    if (rawPassword.length < 12) return json({ error: 'Password must be at least 12 characters' }, 400)
    if (await store.getUserByHandle(handle)) return json({ error: 'Handle already taken' }, 409)

    const id = makeId('usr')
    const displayName = typeof body.displayName === 'string' && body.displayName.trim() ? body.displayName.trim() : handle
    const email = typeof body.email === 'string' && body.email.trim() ? body.email.trim() : undefined
    const user: UserRecord & { passwordHash: string } = {
      id,
      handle,
      ...(email ? { email } : {}),
      displayName,
      passwordHash: await hashPassword(rawPassword),
      xp: 0,
      weekXp: 0,
      week: currentWeekKey(),
      solvedCount: 0,
      leaderboardOptIn: false,
      createdAt: Date.now(),
    }
    await store.createUser(user)
    const token = makeSessionToken()
    await store.createSession(token, id, Date.now() + 30 * 86400_000)
    return json({ token, user: publicUser(user) }, 201)
  }

  if (path === '/api/auth/login' && req.method === 'POST') {
    const parsed = await readJson(req)
    if (!parsed.ok) return parsed.response
    const body = parsed.data
    const handle = (typeof body.handle === 'string' ? body.handle : '').trim().toLowerCase()
    const password = typeof body.password === 'string' ? body.password : ''
    const user = await store.getUserByHandle(handle)
    if (!user || !(await verifyPassword(password, user.passwordHash))) {
      return json({ error: 'Invalid credentials' }, 401)
    }
    const token = makeSessionToken()
    await store.createSession(token, user.id, Date.now() + 30 * 86400_000)
    return json({ token, user: publicUser(user) })
  }

  if (path === '/api/auth/me' && req.method === 'GET') {
    const user = await authUser(req, store)
    if (!user) return json({ error: 'Unauthorized' }, 401)
    return json({ user: publicUser(user) })
  }

  if (path === '/api/auth/logout' && req.method === 'POST') {
    const token = bearerToken(req)
    if (token) await store.deleteSession(token)
    return json({ ok: true })
  }

  // ── Public aggregate stats (no PII) ──────────────────────────────────────
  if (path === '/api/stats' && req.method === 'GET') {
    return json(await store.getStats())
  }

  // ── OAuth provider discovery + Google / GitHub OAuth 2.0 ─────────────────
  if (path === '/api/auth/providers' && req.method === 'GET') {
    return json({
      email: true,
      google: Boolean(env?.GOOGLE_CLIENT_ID && env?.GOOGLE_CLIENT_SECRET),
      github: Boolean(env?.GITHUB_CLIENT_ID && env?.GITHUB_CLIENT_SECRET),
    })
  }

  if ((path === '/api/auth/oauth/google' || path === '/api/auth/oauth/github') && req.method === 'GET') {
    const provider = path.endsWith('/google') ? 'google' : 'github'
    const clientId = provider === 'google' ? String(env?.GOOGLE_CLIENT_ID ?? '') : String(env?.GITHUB_CLIENT_ID ?? '')
    const clientSecret = provider === 'google' ? String(env?.GOOGLE_CLIENT_SECRET ?? '') : String(env?.GITHUB_CLIENT_SECRET ?? '')
    if (!clientId || !clientSecret) {
      return json({ error: `${provider} OAuth is not configured on this server yet.` }, 501)
    }
    const origin = String(env?.OAUTH_REDIRECT_ORIGIN ?? url.origin)
    const redirectUri = `${origin}/api/auth/oauth/${provider}/callback`
    const state = makeSessionToken()
    const authUrl = provider === 'google'
      ? `https://accounts.google.com/o/oauth2/v2/auth?${new URLSearchParams({
          client_id: clientId,
          redirect_uri: redirectUri,
          response_type: 'code',
          scope: 'openid email profile',
          state,
        })}`
      : `https://github.com/login/oauth/authorize?${new URLSearchParams({
          client_id: clientId,
          redirect_uri: redirectUri,
          scope: 'read:user user:email',
          state,
        })}`
    return new Response(null, {
      status: 302,
      headers: {
        location: authUrl,
        'set-cookie': `sda_oauth_state=${state}; HttpOnly; SameSite=Lax; Path=/; Max-Age=600`,
      },
    })
  }

  if ((path === '/api/auth/oauth/google/callback' || path === '/api/auth/oauth/github/callback') && req.method === 'GET') {
    const provider = path.includes('/google/') ? 'google' : 'github'
    const code = url.searchParams.get('code') ?? ''
    const state = url.searchParams.get('state') ?? ''
    const cookieHeader = req.headers.get('cookie') ?? ''
    const cookieState = cookieHeader.match(/sda_oauth_state=([^;]+)/)?.[1] ?? ''
    if (!code || !state || state !== cookieState) {
      return json({ error: 'Invalid or expired OAuth state' }, 400)
    }
    const clientId = provider === 'google' ? String(env?.GOOGLE_CLIENT_ID ?? '') : String(env?.GITHUB_CLIENT_ID ?? '')
    const clientSecret = provider === 'google' ? String(env?.GOOGLE_CLIENT_SECRET ?? '') : String(env?.GITHUB_CLIENT_SECRET ?? '')
    if (!clientId || !clientSecret) return json({ error: `${provider} OAuth not configured` }, 501)

    const origin = String(env?.OAUTH_REDIRECT_ORIGIN ?? url.origin)
    const redirectUri = `${origin}/api/auth/oauth/${provider}/callback`
    let email = ''
    let displayName = ''
    let preferredHandle = ''

    if (provider === 'google') {
      const tokRes = await fetch('https://oauth2.googleapis.com/token', {
        method: 'POST',
        headers: { 'content-type': 'application/x-www-form-urlencoded' },
        body: new URLSearchParams({ client_id: clientId, client_secret: clientSecret, code, redirect_uri: redirectUri, grant_type: 'authorization_code' }),
      })
      const tok = await tokRes.json() as { access_token?: string }
      if (!tokRes.ok || !tok.access_token) return json({ error: 'Google token exchange failed' }, 502)
      const uRes = await fetch('https://www.googleapis.com/oauth2/v3/userinfo', {
        headers: { authorization: `Bearer ${tok.access_token}` },
      })
      const u = await uRes.json() as { email?: string; name?: string }
      email = (u.email ?? '').trim().toLowerCase()
      displayName = (u.name ?? email.split('@')[0] ?? 'Learner').trim()
      preferredHandle = (email.split('@')[0] ?? 'learner').toLowerCase().replace(/[^a-z0-9_-]/g, '')
    } else {
      const tokRes = await fetch('https://github.com/login/oauth/access_token', {
        method: 'POST',
        headers: { accept: 'application/json', 'content-type': 'application/json' },
        body: JSON.stringify({ client_id: clientId, client_secret: clientSecret, code, redirect_uri: redirectUri }),
      })
      const tok = await tokRes.json() as { access_token?: string }
      if (!tokRes.ok || !tok.access_token) return json({ error: 'GitHub token exchange failed' }, 502)
      const ghHeaders = { authorization: `Bearer ${tok.access_token}`, accept: 'application/vnd.github+json', 'user-agent': 'system-design-academy' }
      const uRes = await fetch('https://api.github.com/user', { headers: ghHeaders })
      const u = await uRes.json() as { login?: string; name?: string; email?: string }
      email = (u.email ?? '').trim().toLowerCase()
      if (!email) {
        const emRes = await fetch('https://api.github.com/user/emails', { headers: ghHeaders })
        const emails = await emRes.json() as Array<{ email: string; primary?: boolean; verified?: boolean }>
        email = (emails.find(e => e.primary && e.verified) ?? emails.find(e => e.verified) ?? emails[0])?.email?.toLowerCase() ?? ''
      }
      preferredHandle = (u.login ?? email.split('@')[0] ?? 'gh_user').toLowerCase().replace(/[^a-z0-9_-]/g, '')
      displayName = (u.name ?? u.login ?? 'GitHub Learner').trim()
    }

    let user = email ? await store.getUserByEmail(email) : null
    if (!user) {
      let handle = preferredHandle || 'learner'
      if (await store.getUserByHandle(handle)) handle = `${handle}_${makeId('u').slice(-4)}`
      user = {
        id: makeId('usr'),
        handle,
        ...(email ? { email } : {}),
        displayName: displayName || handle,
        passwordHash: await hashPassword(makeSessionToken()),
        xp: 0,
        weekXp: 0,
        week: currentWeekKey(),
        solvedCount: 0,
        leaderboardOptIn: false,
        createdAt: Date.now(),
      }
      await store.createUser(user)
    }

    const sessionToken = makeSessionToken()
    await store.createSession(sessionToken, user.id, Date.now() + 30 * 86400_000)
    return new Response(null, {
      status: 302,
      headers: {
        location: `${origin}/#oauth_token=${encodeURIComponent(sessionToken)}`,
        'set-cookie': 'sda_oauth_state=; HttpOnly; SameSite=Lax; Path=/; Max-Age=0',
      },
    })
  }

  // ── Cloud progress sync (PUT is canonical; POST preserved for legacy callers) ──
  if (path === '/api/sync' && (req.method === 'PUT' || req.method === 'POST')) {
    const user = await authUser(req, store)
    if (!user) return json({ error: 'Unauthorized' }, 401)
    const parsed = await readJson(req)
    if (!parsed.ok) return parsed.response
    const body = parsed.data as SyncSnapshotData & { snapshot?: SyncSnapshotData; leaderboardOptIn?: boolean }
    const incoming = body.snapshot && typeof body.snapshot === 'object' ? body.snapshot : body
    const prev = await store.getSnapshot(user.id)
    const merged = mergeSnapshots(prev, incoming)
    await store.putSnapshot(user.id, merged)

    const nextXp = Math.max(user.xp, merged.xp ?? 0)
    const nextSolved = Math.max(
      user.solvedCount,
      Object.values(merged.best ?? {}).filter(score => typeof score === 'number' && score >= 70).length,
    )
    const nextWeekXp = merged.weekXp ?? user.weekXp
    const nextWeek = merged.week ?? user.week
    const nextOptIn = typeof body.leaderboardOptIn === 'boolean' ? body.leaderboardOptIn : user.leaderboardOptIn

    await store.updateUserProgress(user.id, {
      xp: nextXp,
      weekXp: nextWeekXp,
      week: nextWeek,
      solvedCount: nextSolved,
      leaderboardOptIn: nextOptIn,
    })

    if (nextXp > 0 || nextSolved >= 1) {
      await store.upsertCertificate(
        buildCertificate({
          ...user,
          xp: nextXp,
          weekXp: nextWeekXp,
          week: nextWeek,
          solvedCount: nextSolved,
          leaderboardOptIn: nextOptIn,
        }),
      )
    }

    return json({ ok: true, snapshot: merged })
  }

  if (path === '/api/sync' && req.method === 'GET') {
    const user = await authUser(req, store)
    if (!user) return json({ error: 'Unauthorized' }, 401)
    return json({ snapshot: await store.getSnapshot(user.id) })
  }

  // ── Community solutions (/api/solutions is canonical; /api/community/solutions preserved) ──
  const solutionListPath = path === '/api/solutions' || path === '/api/community/solutions'
  if (solutionListPath && req.method === 'GET') {
    const problemId = url.searchParams.get('problemId') ?? undefined
    return json({ solutions: await store.listSolutions(problemId) })
  }

  if (solutionListPath && req.method === 'POST') {
    const user = await authUser(req, store)
    if (!user) return json({ error: 'Unauthorized' }, 401)
    const parsed = await readJson(req)
    if (!parsed.ok) return parsed.response
    const body = parsed.data
    const problemId = typeof body.problemId === 'string' ? body.problemId.trim() : ''
    const title = typeof body.title === 'string' ? body.title.trim() : ''
    if (!problemId || !title) return json({ error: 'problemId and title required' }, 400)

    const designObj =
      body.design && typeof body.design === 'object' && !Array.isArray(body.design)
        ? (body.design as { nodes?: unknown[]; edges?: [string, string][] })
        : undefined
    const nodes = Array.isArray(designObj?.nodes) ? designObj.nodes : Array.isArray(body.nodes) ? body.nodes : []
    const edges = Array.isArray(designObj?.edges)
      ? designObj.edges
      : Array.isArray(body.edges)
        ? (body.edges as [string, string][])
        : []
    const mode = body.mode === 'fix' ? 'fix' : 'build'
    const score = typeof body.score === 'number' ? body.score : null

    const sol = {
      id: makeId('sol'),
      problemId,
      mode,
      authorId: user.id,
      authorHandle: user.handle,
      title,
      summary: typeof body.summary === 'string' ? body.summary : '',
      score,
      design: { nodes, edges },
      nodes,
      edges,
      upvotes: 1,
      comments: [],
      createdAt: Date.now(),
    }
    await store.createSolution(sol)
    return json({ solution: sol }, 201)
  }

  const upvoteMatch = path.match(/^\/api\/(?:community\/)?solutions\/([^/]+)\/upvote$/)
  if (upvoteMatch && req.method === 'POST') {
    const sol = await store.upvoteSolution(decodeURIComponent(upvoteMatch[1]))
    if (!sol) return json({ error: 'Not found' }, 404)
    return json({ upvotes: sol.upvotes, solution: sol })
  }

  const commentMatch = path.match(/^\/api\/(?:community\/)?solutions\/([^/]+)\/comments$/)
  if (commentMatch && req.method === 'POST') {
    const user = await authUser(req, store)
    if (!user) return json({ error: 'Unauthorized' }, 401)
    const solId = decodeURIComponent(commentMatch[1])
    const sol = await store.getSolution(solId)
    if (!sol) return json({ error: 'Not found' }, 404)
    const parsed = await readJson(req)
    if (!parsed.ok) return parsed.response
    const rawText = typeof parsed.data.text === 'string' ? parsed.data.text : typeof parsed.data.body === 'string' ? parsed.data.body : ''
    const text = rawText.trim()
    if (!text) return json({ error: 'Comment body required' }, 400)
    const comment = { id: makeId('cmt'), authorHandle: user.handle, body: text, text, createdAt: Date.now() }
    await store.addComment(solId, comment)
    return json({ comment }, 201)
  }

  if (commentMatch && req.method === 'GET') {
    const solId = decodeURIComponent(commentMatch[1])
    const sol = await store.getSolution(solId)
    if (!sol) return json({ error: 'Not found' }, 404)
    return json({ comments: await store.listComments(solId) })
  }

  // ── Weekly opt-in leaderboard ─────────────────────────────────────────────
  if (path === '/api/leaderboard' && req.method === 'GET') {
    const optInUsers = await store.listOptInUsers()
    const entries = await Promise.all(
      optInUsers.map(async u => {
        const snap = await store.getSnapshot(u.id)
        const weekXp = snap?.weekXp ?? u.weekXp ?? 0
        return {
          handle: u.handle,
          displayName: u.displayName,
          xp: u.xp,
          weekXp,
          solvedCount: u.solvedCount,
        }
      }),
    )
    const ranked = entries
      .sort((a, b) => b.weekXp - a.weekXp || b.xp - a.xp)
      .slice(0, 50)
      .map((e, idx) => ({ rank: idx + 1, ...e }))
    return json({ entries: ranked, leaders: ranked })
  }

  if (path === '/api/leaderboard/opt-in' && req.method === 'POST') {
    const user = await authUser(req, store)
    if (!user) return json({ error: 'Unauthorized' }, 401)
    const parsed = await readJson(req)
    if (!parsed.ok) return parsed.response
    if (typeof parsed.data.optIn !== 'boolean') {
      return json({ error: 'optIn boolean is required' }, 400)
    }
    await store.updateUserProgress(user.id, { leaderboardOptIn: parsed.data.optIn })
    return json({ ok: true, leaderboardOptIn: parsed.data.optIn })
  }

  // ── Public profiles and certificates ──────────────────────────────────────
  const profileMatch = path.match(/^\/api\/(?:profiles|profile)\/([^/]+)$/)
  if (profileMatch && req.method === 'GET') {
    const handle = decodeURIComponent(profileMatch[1]).toLowerCase()
    const user = await store.getUserByHandle(handle)
    if (!user) return json({ error: 'Profile not found' }, 404)
    const snap = await store.getSnapshot(user.id)
    const storedCerts = await store.listCertificatesByHandle(user.handle)
    const defaultCert = buildCertificate(user)
    const certificates =
      storedCerts.length > 0
        ? storedCerts
        : user.xp > 0 || user.solvedCount >= 1
          ? [defaultCert]
          : []
    return json({
      handle: user.handle,
      displayName: user.displayName,
      xp: user.xp,
      weekXp: user.weekXp,
      solvedCount: user.solvedCount,
      badges: snap?.badges ?? {},
      certificateId: certificates[0]?.id ?? defaultCert.id,
      certificates,
      issuedAt: user.createdAt,
      profile: {
        handle: user.handle,
        displayName: user.displayName,
        xp: user.xp,
        weekXp: user.weekXp,
        solvedCount: user.solvedCount,
        badges: snap?.badges ?? {},
        certificateId: certificates[0]?.id ?? defaultCert.id,
      },
    })
  }

  const certMatch = path.match(/^\/api\/certificates\/([^/]+)$/)
  if (certMatch && req.method === 'GET') {
    const id = decodeURIComponent(certMatch[1])
    const stored = await store.getCertificate(id)
    if (stored) return json(stored)
    const handle = id.replace(/^SDA-CERT-/i, '').toLowerCase()
    const user = await store.getUserByHandle(handle)
    if (!user || (user.xp <= 0 && user.solvedCount < 1)) {
      return json({ error: 'Certificate not found' }, 404)
    }
    return json(buildCertificate(user))
  }

  // ── Classroom mode ────────────────────────────────────────────────────────
  if ((path === '/api/classroom' || path === '/api/classrooms') && req.method === 'POST') {
    const user = await authUser(req, store)
    if (!user) return json({ error: 'Unauthorized' }, 401)
    const parsed = await readJson(req)
    if (!parsed.ok) return parsed.response
    const name = typeof parsed.data.name === 'string' ? parsed.data.name.trim() : ''
    const assignedRaw = parsed.data.assignedProblemIds
    const assignedProblemIds = Array.isArray(assignedRaw)
      ? assignedRaw.filter((x): x is string => typeof x === 'string' && x.trim().length > 0)
      : []
    if (!name || assignedProblemIds.length === 0) {
      return json({ error: 'Classroom name and at least one assigned problem are required' }, 400)
    }
    const id = makeId('cls')
    const joinCode = crypto.randomUUID().replace(/-/g, '').slice(0, 6).toUpperCase()
    const room = {
      id,
      name,
      joinCode,
      instructorId: user.id,
      instructorHandle: user.handle,
      assignedProblemIds: [...new Set(assignedProblemIds)],
      members: [{ handle: user.handle, progressPct: 100 }],
      createdAt: Date.now(),
    }
    await store.createClassroom(room)
    return json({ classroom: room }, 201)
  }

  if ((path === '/api/classroom/join' || path === '/api/classrooms/join') && req.method === 'POST') {
    const user = await authUser(req, store)
    if (!user) return json({ error: 'Unauthorized' }, 401)
    const parsed = await readJson(req)
    if (!parsed.ok) return parsed.response
    const code = (typeof parsed.data.joinCode === 'string' ? parsed.data.joinCode : '').trim().toUpperCase()
    const room = await store.getClassroomByJoinCode(code)
    if (!room) return json({ error: 'Classroom not found' }, 404)
    const updated = await store.addClassroomMember(room.id, user.id, user.handle)
    return json({ classroom: updated ?? room })
  }

  if ((path === '/api/classroom' || path === '/api/classrooms') && req.method === 'GET') {
    return json({ classrooms: await store.listClassrooms() })
  }

  const classroomMatch = path.match(/^\/api\/classrooms?\/([^/]+)$/)
  if (classroomMatch && (req.method === 'PUT' || req.method === 'PATCH')) {
    const user = await authUser(req, store)
    if (!user) return json({ error: 'Unauthorized' }, 401)
    const room = await store.getClassroom(decodeURIComponent(classroomMatch[1]))
    if (!room) return json({ error: 'Classroom not found' }, 404)
    if (room.instructorHandle !== user.handle && room.instructorId !== user.id) {
      return json({ error: 'Only the instructor can update assignments' }, 403)
    }
    const parsed = await readJson(req)
    if (!parsed.ok) return parsed.response
    const assignedRaw = parsed.data.assignedProblemIds
    const assignedProblemIds = Array.isArray(assignedRaw)
      ? assignedRaw.filter((x): x is string => typeof x === 'string' && x.trim().length > 0)
      : null
    if (!assignedProblemIds || assignedProblemIds.length === 0) {
      return json({ error: 'At least one assigned problem is required' }, 400)
    }
    const nextName = typeof parsed.data.name === 'string' ? parsed.data.name.trim() : undefined
    const updated = await store.updateClassroomAssignments(room.id, assignedProblemIds, nextName)
    return json({ classroom: updated ?? room })
  }

  if (classroomMatch && req.method === 'GET') {
    const user = await authUser(req, store)
    if (!user) return json({ error: 'Unauthorized' }, 401)
    const room = await store.getClassroom(decodeURIComponent(classroomMatch[1]))
    if (!room) return json({ error: 'Classroom not found' }, 404)
    if (room.instructorHandle !== user.handle && room.instructorId !== user.id) {
      return json({ error: 'Only the instructor can view the roster' }, 403)
    }
    const roster = await Promise.all(
      room.members.map(async member => {
        const memberUser = await store.getUserByHandle(member.handle)
        const snapshot = memberUser ? await store.getSnapshot(memberUser.id) : null
        const best = snapshot?.best ?? {}
        const scores = Object.fromEntries(
          room.assignedProblemIds.filter(id => typeof best[id] === 'number').map(id => [id, best[id]]),
        )
        const completedCount = room.assignedProblemIds.filter(id => (scores[id] ?? 0) >= 70).length
        const progressPct = room.assignedProblemIds.length
          ? Math.round((completedCount / room.assignedProblemIds.length) * 100)
          : member.progressPct
        return { handle: member.handle, displayName: memberUser?.displayName ?? member.handle, progressPct, scores }
      }),
    )
    return json({ classroom: room, roster })
  }

  // ── GitHub PoC push ───────────────────────────────────────────────────────
  if (path === '/api/github/poc' && req.method === 'POST') {
    const parsed = await readJson(req)
    if (!parsed.ok) return parsed.response
    return githubPoc(req, parsed.data)
  }

  return null
}
