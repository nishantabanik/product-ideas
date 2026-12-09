/**
 * Tiny same-origin proxy for provider endpoints that block browser CORS.
 * Runtime-agnostic (Request -> Response), used by the Vite dev server, the Cloudflare Worker and the Vercel function.
 * Unofficial: reuses the public GitHub Copilot (VS Code) OAuth client id, as other third-party Copilot clients do.
 */
import { handleApiRoute } from './api-routes.ts'
import type { ServerEnv } from './db.ts'

export const COPILOT_CLIENT_ID = 'Iv1.b507a08c87ecfe98'
const COPILOT_HEADERS = { 'Editor-Version': 'vscode/1.99.0', 'Editor-Plugin-Version': 'copilot-chat/0.26.0', 'Copilot-Integration-Id': 'vscode-chat', 'User-Agent': 'GitHubCopilotChat/0.26.0' }

const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json' } })
const copilotTokens = new Map<string, { token: string; api: string; exp: number }>()

async function copilotToken(gh: string) {
  const hit = copilotTokens.get(gh)
  if (hit && hit.exp - 60 > Date.now() / 1000) return hit
  const r = await fetch('https://api.github.com/copilot_internal/v2/token', { headers: { authorization: `token ${gh}`, accept: 'application/json', ...COPILOT_HEADERS } })
  const j = await r.json() as { token?: string; expires_at?: number; endpoints?: { api?: string }; message?: string }
  if (!r.ok || !j.token) throw new Error(j.message ?? `Copilot token exchange failed (${r.status}). Does this GitHub account have an active Copilot subscription?`)
  const t = { token: j.token, api: j.endpoints?.api ?? 'https://api.githubcopilot.com', exp: j.expires_at ?? Date.now() / 1000 + 1500 }
  copilotTokens.set(gh, t)
  return t
}

const PRIVATE_HOST_RE = /\.(local|lan|internal|home|corp)$/i

function isPrivateOrLoopbackIp(host: string): boolean {
  const clean = host.replace(/^\[|\]$/g, '').toLowerCase()
  if (clean === '::1' || clean === '::' || clean.startsWith('fe80:') || clean.startsWith('fc') || clean.startsWith('fd') || clean.startsWith('::ffff:')) {
    return true
  }
  const m = /^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/.exec(clean)
  if (!m) return false
  const [a, b] = [Number(m[1]), Number(m[2])]
  if (a === 0 || a === 10 || a === 127) return true
  if (a === 169 && b === 254) return true
  if (a === 172 && b >= 16 && b <= 31) return true
  if (a === 192 && b === 168) return true
  if (a === 100 && b >= 64 && b <= 127) return true
  return false
}

/** Validate a `/api/relay` target URL against SSRF in hosted environments. Returns an error message or null. */
export function relayTargetError(t: URL, allowLocalDev = false): string | null {
  if (!/\/(chat\/completions|models)\/?$/.test(t.pathname)) {
    return 'Relay only forwards /models and /chat/completions'
  }
  if (t.username || t.password) {
    return 'Relay target URL must not include credentials'
  }
  if (allowLocalDev && (t.protocol === 'http:' || t.protocol === 'https:')) {
    return null
  }
  if (t.protocol !== 'https:') {
    return 'Relay requires an HTTPS endpoint'
  }
  if (t.port && t.port !== '443') {
    return 'Relay only allows default HTTPS port 443'
  }
  const host = t.hostname.toLowerCase()
  if (!host || host === 'localhost' || host.endsWith('.localhost') || !host.includes('.') || PRIVATE_HOST_RE.test(host) || isPrivateOrLoopbackIp(host)) {
    return 'Relay blocks local, private, metadata, and internal hosts'
  }
  return null
}

export async function handleProxy(req: Request, env?: ServerEnv): Promise<Response | null> {
  const url = new URL(req.url)
  if (!url.pathname.startsWith('/api/')) return null
  try {
    const apiRes = await handleApiRoute(req, env)
    if (apiRes) return apiRes
    if (url.pathname === '/api/copilot/device' && req.method === 'POST') {
      const r = await fetch('https://github.com/login/device/code', { method: 'POST', headers: { accept: 'application/json', 'content-type': 'application/json' }, body: JSON.stringify({ client_id: COPILOT_CLIENT_ID, scope: 'read:user' }) })
      return json(await r.json(), r.status)
    }
    if (url.pathname === '/api/copilot/poll' && req.method === 'POST') {
      const { device_code } = await req.json() as { device_code: string }
      const r = await fetch('https://github.com/login/oauth/access_token', { method: 'POST', headers: { accept: 'application/json', 'content-type': 'application/json' }, body: JSON.stringify({ client_id: COPILOT_CLIENT_ID, device_code, grant_type: 'urn:ietf:params:oauth:grant-type:device_code' }) })
      return json(await r.json(), r.status)
    }
    if (url.pathname === '/api/copilot/chat' && req.method === 'POST') {
      const gh = (req.headers.get('authorization') ?? '').replace(/^Bearer\s+/i, '')
      if (!gh) return json({ error: { message: 'Not signed in to GitHub Copilot' } }, 401)
      const t = await copilotToken(gh)
      const r = await fetch(`${t.api}/chat/completions`, { method: 'POST', headers: { authorization: `Bearer ${t.token}`, 'content-type': 'application/json', ...COPILOT_HEADERS }, body: await req.text() })
      return new Response(r.body, { status: r.status, headers: { 'content-type': r.headers.get('content-type') ?? 'application/json' } })
    }
    if (url.pathname === '/api/copilot/models') {
      const gh = (req.headers.get('authorization') ?? '').replace(/^Bearer\s+/i, '')
      const t = await copilotToken(gh)
      const r = await fetch(`${t.api}/models`, { headers: { authorization: `Bearer ${t.token}`, ...COPILOT_HEADERS } })
      return json(await r.json(), r.status)
    }
    if (url.pathname.startsWith('/api/chatgpt/')) return await handleChatGPT(req, url)
    if (url.pathname === '/api/relay') {
      // Forward OpenAI-compatible calls for endpoints that block browser CORS (custom endpoints, OpenCode Zen).
      const target = url.searchParams.get('url') ?? ''
      let t: URL
      try { t = new URL(target) } catch { return json({ error: { message: 'Invalid endpoint URL' } }, 400) }
      const targetErr = relayTargetError(t, Boolean(chatgptLogin.start))
      if (targetErr) return json({ error: { message: targetErr } }, 400)
      const headers: Record<string, string> = { 'content-type': 'application/json' }
      const auth = req.headers.get('authorization'); if (auth) headers.authorization = auth
      if (t.hostname === 'opencode.ai') {
        // OpenCode asks clients to identify themselves and send a stable session id for routing / prompt caching
        headers['user-agent'] = 'system-design-academy/1.0'
        const sess = req.headers.get('x-opencode-session'); if (sess) headers['x-opencode-session'] = sess
      }
      const r = await fetch(t, { method: req.method, headers, body: req.method === 'GET' ? undefined : await req.text() })
      return new Response(r.body, { status: r.status, headers: { 'content-type': r.headers.get('content-type') ?? 'application/json' } })
    }
    return json({ error: { message: 'Unknown endpoint' } }, 404)
  } catch (e) {
    return json({ error: { message: (e as Error).message } }, 502)
  }
}

/* ---------------- ChatGPT (Codex) subscription ---------------- */
// Only the Codex public client is accepted by auth.openai.com, and it only redirects to localhost:1455.
export const CODEX_CLIENT_ID = 'app_EMoamEEZ73f0CkXaXp7hrann'
export const CODEX_REDIRECT = 'http://localhost:1455/auth/callback'
const TOKEN_URL = 'https://auth.openai.com/oauth/token'

/** Hook for the local login listener (Vite dev only); hosted runtimes leave it undefined. */
export const chatgptLogin: { start?: () => Promise<string>; status?: () => unknown } = {}

async function handleChatGPT(req: Request, url: URL): Promise<Response> {
  if (url.pathname === '/api/chatgpt/start') {
    if (!chatgptLogin.start) return json({ error: { message: 'ChatGPT sign-in only works when the app runs locally (npm run dev): OpenAI only redirects the Codex login to localhost:1455.' } }, 501)
    return json({ url: await chatgptLogin.start() })
  }
  if (url.pathname === '/api/chatgpt/status') return json(chatgptLogin.status?.() ?? { state: 'unavailable' })
  if (url.pathname === '/api/chatgpt/models') {
    // Codex backend model catalogue for the signed-in plan; the client falls back to a known list if this fails.
    const access = (req.headers.get('authorization') ?? '').replace(/^Bearer\s+/i, '')
    const r = await fetch('https://chatgpt.com/backend-api/codex/models?client_version=0.63.0', {
      headers: { authorization: `Bearer ${access}`, 'chatgpt-account-id': req.headers.get('x-chatgpt-account') ?? '', originator: 'codex_cli_rs', accept: 'application/json' },
    })
    const text = await r.text()
    return new Response(text, { status: r.status, headers: { 'content-type': 'application/json' } })
  }
  if (url.pathname === '/api/chatgpt/refresh' && req.method === 'POST') {
    const { refresh_token } = await req.json() as { refresh_token: string }
    const r = await fetch(TOKEN_URL, { method: 'POST', headers: { 'content-type': 'application/x-www-form-urlencoded' }, body: new URLSearchParams({ grant_type: 'refresh_token', client_id: CODEX_CLIENT_ID, refresh_token, scope: 'openid profile email offline_access' }) })
    return json(await r.json(), r.status)
  }
  if (url.pathname === '/api/chatgpt/chat' && req.method === 'POST') {
    const access = (req.headers.get('authorization') ?? '').replace(/^Bearer\s+/i, '')
    const account = req.headers.get('x-chatgpt-account') ?? ''
    const { model, messages } = await req.json() as { model: string; messages: { role: string; content: string }[] }
    const instructions = messages.filter(m => m.role === 'system').map(m => m.content).join('\n\n') || 'You are a helpful assistant.'
    const input = messages.filter(m => m.role !== 'system').map(m => ({ type: 'message', role: m.role, content: [{ type: m.role === 'assistant' ? 'output_text' : 'input_text', text: m.content }] }))
    const r = await fetch('https://chatgpt.com/backend-api/codex/responses', {
      method: 'POST',
      headers: { authorization: `Bearer ${access}`, 'chatgpt-account-id': account, 'OpenAI-Beta': 'responses=experimental', originator: 'codex_cli_rs', 'content-type': 'application/json', accept: 'text/event-stream' },
      body: JSON.stringify({ model, instructions, input, store: false, stream: true }),
    })
    if (!r.ok) return json({ error: { message: `ChatGPT (${r.status}): ${(await r.text()).slice(0, 400)}` } }, r.status)
    // collapse the SSE stream into one text reply
    const text = await r.text()
    let out = ''
    for (const line of text.split('\n')) {
      if (!line.startsWith('data:')) continue
      try { const ev = JSON.parse(line.slice(5)); if (ev.type === 'response.output_text.delta') out += ev.delta } catch { /* keep-alive */ }
    }
    return json({ text: out })
  }
  return json({ error: { message: 'Unknown endpoint' } }, 404)
}

/** PKCE + id_token helpers (used by the local login listener). */
export const b64url = (b: ArrayBuffer | Uint8Array) => btoa(String.fromCharCode(...new Uint8Array(b instanceof Uint8Array ? b : new Uint8Array(b)))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')
export async function pkce() {
  const verifier = b64url(crypto.getRandomValues(new Uint8Array(32)))
  const challenge = b64url(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(verifier)))
  return { verifier, challenge }
}
export function accountIdFrom(idToken: string): string {
  try {
    const claims = JSON.parse(atob(idToken.split('.')[1].replace(/-/g, '+').replace(/_/g, '/')))
    return claims['https://api.openai.com/auth']?.chatgpt_account_id ?? ''
  } catch { return '' }
}
export async function exchangeCode(code: string, verifier: string) {
  const r = await fetch(TOKEN_URL, { method: 'POST', headers: { 'content-type': 'application/x-www-form-urlencoded' }, body: new URLSearchParams({ grant_type: 'authorization_code', client_id: CODEX_CLIENT_ID, code, redirect_uri: CODEX_REDIRECT, code_verifier: verifier }) })
  const j = await r.json() as { access_token?: string; refresh_token?: string; id_token?: string; expires_in?: number; error_description?: string }
  if (!r.ok || !j.access_token) throw new Error(j.error_description ?? `Token exchange failed (${r.status})`)
  return { access_token: j.access_token, refresh_token: j.refresh_token ?? '', account_id: accountIdFrom(j.id_token ?? ''), expires_at: Date.now() + (j.expires_in ?? 3600) * 1000 }
}
