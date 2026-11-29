import { useApp, type ProviderCfg, type ProviderId } from '../store'

export interface ProviderInfo {
  id: ProviderId; name: string; short: string
  /** How the user connects: key field, a sign-in button, or both. */
  login?: 'openrouter' | 'github' | 'chatgpt' | 'opencode' | 'opencode-go'
  keyField: boolean; keyUrl?: string; note?: string; warning?: string
  /** Model list is public, so it can be imported before signing in. */
  publicModels?: boolean
}

export const PROVIDERS: ProviderInfo[] = [
  { id: 'chatgpt', name: 'ChatGPT Plus / Pro (subscription)', short: 'ChatGPT', login: 'chatgpt', keyField: false,
    warning: 'Unofficial: Codex CLI sign-in. Local only (npm run dev), because OpenAI redirects the login to localhost:1455. Uses your ChatGPT plan limits.' },
  { id: 'openai', name: 'OpenAI API key (pay-as-you-go)', short: 'OpenAI', keyField: true, keyUrl: 'https://platform.openai.com/api-keys' },
  { id: 'opencode', name: 'OpenCode Zen', short: 'OpenCode Zen', login: 'opencode', keyField: true, keyUrl: 'https://opencode.ai/auth', publicModels: true,
    note: 'Pay-as-you-go access to curated models, including free ones. Sign in on opencode.ai, copy your API key and paste it here.' },
  { id: 'opencode-go', name: 'OpenCode Go (subscription)', short: 'OpenCode Go', login: 'opencode-go', keyField: true, keyUrl: 'https://opencode.ai/console', publicModels: true,
    note: 'The $10/month Go plan for open coding models. Subscribe in the OpenCode Console, copy the API key and paste it here.' },
  { id: 'openrouter', name: 'OpenRouter', short: 'OpenRouter', login: 'openrouter', keyField: true, keyUrl: 'https://openrouter.ai/keys', publicModels: true },
  { id: 'copilot', name: 'GitHub Copilot (subscription)', short: 'Copilot', login: 'github', keyField: false,
    warning: "Unofficial: GitHub device login with the VS Code Copilot client id, via this app's /api proxy. Needs an active Copilot plan." },
  { id: 'anthropic', name: 'Anthropic Claude (API key)', short: 'Claude', keyField: true, keyUrl: 'https://console.anthropic.com/settings/keys', note: "API key only: Anthropic's terms forbid Claude.ai Pro/Max logins in third-party apps." },
  { id: 'gemini', name: 'Google Gemini (API key)', short: 'Gemini', keyField: true, keyUrl: 'https://aistudio.google.com/apikey' },
  { id: 'custom', name: 'Custom (OpenAI-compatible)', short: 'Custom', keyField: true, note: 'Any OpenAI-compatible server: Ollama, LM Studio, vLLM, LiteLLM, Azure, Groq, Together… Paste the base URL (with or without /v1).' },
]

/** Settings layout: related providers share one box. */
export const PROVIDER_SECTIONS: { title: string; blurb: string; ids: ProviderId[] }[] = [
  { title: 'OpenAI', blurb: 'Use your ChatGPT Plus/Pro subscription, a pay-as-you-go API key, or both.', ids: ['chatgpt', 'openai'] },
  { title: 'OpenCode', blurb: 'Zen (pay-as-you-go, includes free models) and Go (subscription). Models are listed even before you sign in.', ids: ['opencode', 'opencode-go'] },
  { title: 'OpenRouter', blurb: 'One key for hundreds of models, including free ones.', ids: ['openrouter'] },
  { title: 'GitHub Copilot', blurb: 'Use the models included in your Copilot plan.', ids: ['copilot'] },
  { title: 'Anthropic', blurb: 'Claude models via the Anthropic API.', ids: ['anthropic'] },
  { title: 'Google', blurb: 'Gemini models via Google AI Studio.', ids: ['gemini'] },
  { title: 'Custom / local', blurb: 'Ollama, LM Studio, vLLM or any OpenAI-compatible endpoint.', ids: ['custom'] },
]
export const isFreeModel = (m: string) => /(^|[-:/])free($|[-:])|:free$/i.test(m)
export const isFreeFor = (id: ProviderId, model: string) => cfgOf(id).freeModels?.includes(model) ?? isFreeModel(model)
export const providerInfo = (id: ProviderId) => PROVIDERS.find(p => p.id === id)!

const cfgOf = (id: ProviderId): ProviderCfg => useApp.getState().ai.providers[id] ?? {}
export const isConnected = (id: ProviderId, cfg: ProviderCfg = cfgOf(id)) => id === 'custom' ? !!cfg.baseUrl : !!cfg.apiKey
export const connectedProviders = () => PROVIDERS.filter(p => isConnected(p.id))

export type Msg = { role: 'system' | 'user' | 'assistant'; content: string }

/* ---------- OpenAI-compatible endpoints ---------- */
const FIXED_BASE: Partial<Record<ProviderId, string>> = { openai: 'https://api.openai.com/v1', openrouter: 'https://openrouter.ai/api/v1', opencode: 'https://opencode.ai/zen/v1', 'opencode-go': 'https://opencode.ai/inference/go/v1' }
const isOpenCode = (id: ProviderId) => id === 'opencode' || id === 'opencode-go'
/** Stable per-browser-session id that OpenCode uses for routing and prompt caching. */
const ocSession = () => { let s = sessionStorage.getItem('oc_session'); if (!s) { s = crypto.randomUUID(); sessionStorage.setItem('oc_session', s) } return s }

/** Accepts "host", "host/v1", "host/v1/chat/completions", "host/v1/models" and returns ".../v1"-style base. */
export function normalizeBase(raw: string) {
  let b = raw.trim().replace(/\/+$/, '')
  if (!/^https?:\/\//.test(b)) b = `${/^(localhost|127\.|0\.0\.0\.0|\[::1\]|192\.168\.|10\.|172\.(1[6-9]|2\d|3[01])\.)/.test(b) ? 'http' : 'https'}://${b}`
  return b.replace(/\/(chat\/completions|completions|models)$/, '')
}

/** fetch directly; if the browser blocks it (CORS / mixed content), retry through the app's /api/relay. */
async function compatFetch(url: string, init: RequestInit, viaRelay: boolean): Promise<Response> {
  const relay = () => fetch(`/api/relay?url=${encodeURIComponent(url)}`, init)
  if (viaRelay) return relay()
  try { return await fetch(url, init) } catch { return relay() }
}

function compatHeaders(id: ProviderId, cfg: ProviderCfg) {
  const h: Record<string, string> = { 'content-type': 'application/json' }
  if (cfg.apiKey) h.authorization = `Bearer ${cfg.apiKey}`
  if (id === 'openrouter') { h['HTTP-Referer'] = location.origin; h['X-Title'] = 'System Design Academy' }
  if (isOpenCode(id)) h['x-opencode-session'] = ocSession()
  return h
}

async function compatModels(id: ProviderId, cfg: ProviderCfg): Promise<string[]> {
  const bases = id === 'custom' ? candidateBases(cfg.baseUrl ?? '') : [FIXED_BASE[id]!]
  let last = ''
  for (const base of bases) {
    try {
      const r = await compatFetch(`${base}/models`, { headers: compatHeaders(id, cfg) }, isOpenCode(id))
      const j = await r.json().catch(() => ({}))
      if (!r.ok) { last = j.error?.message ?? `${r.status} ${r.statusText}`; continue }
      const entries: CatalogueModel[] = (j.data ?? j.models ?? []).filter((m: CatalogueModel) => !m.type || m.type === 'chat')
      const list = entries.map(m => m.id ?? m.model ?? m.name ?? '').filter(Boolean)
      useApp.getState().setProvider(id, { freeModels: entries.filter(isCatalogueModelFree).map(m => m.id ?? m.model ?? m.name ?? '').filter(Boolean) })
      if (id === 'custom' && base !== cfg.baseUrl) useApp.getState().setProvider('custom', { baseUrl: base })
      return list
    } catch (e) { last = (e as Error).message }
  }
  throw new Error(`Could not list models: ${last || 'endpoint unreachable'}`)
}
const candidateBases = (raw: string) => { const b = normalizeBase(raw); return /\/v\d+[a-z]*$/.test(b) ? [b] : [b, `${b}/v1`] }

export interface CatalogueModel {
  id?: string; name?: string; model?: string; type?: string
  pricing?: { prompt?: string; completion?: string }
  cost?: { text?: { input?: { price?: number }; output?: { price?: number } } }
}
/** Keep provider IDs unchanged; read explicit prices instead of inventing a ':free' model ID. */
export function isCatalogueModelFree(m: CatalogueModel) {
  const input = m.pricing?.prompt ?? m.cost?.text?.input?.price
  const output = m.pricing?.completion ?? m.cost?.text?.output?.price
  if (input != null && output != null) return Number(input) === 0 && Number(output) === 0
  return isFreeModel(m.id ?? m.model ?? m.name ?? '')
}

/* ---------- model discovery ---------- */
const NOT_CHAT = /embed|tts|whisper|dall-e|moderation|audio|realtime|image|transcribe|search|davinci|babbage|computer-use/i
const CHATGPT_FALLBACK = ['gpt-5.1', 'gpt-5.1-codex', 'gpt-5.1-codex-max', 'gpt-5.1-codex-mini', 'gpt-5', 'gpt-5-codex', 'gpt-5-codex-mini']

export async function listModels(id: ProviderId): Promise<string[]> {
  const cfg = cfgOf(id)
  if (!isConnected(id, cfg) && !providerInfo(id).publicModels) throw new Error('Connect this provider first.')
  let list: string[] = []
  switch (id) {
    case 'anthropic': {
      const r = await fetch('https://api.anthropic.com/v1/models?limit=1000', { headers: { 'x-api-key': cfg.apiKey!, 'anthropic-version': '2023-06-01', 'anthropic-dangerous-direct-browser-access': 'true' } })
      const j = await r.json(); if (!r.ok) throw new Error(j.error?.message ?? r.statusText)
      list = j.data.map((m: { id: string }) => m.id); break
    }
    case 'gemini': {
      const r = await fetch(`https://generativelanguage.googleapis.com/v1beta/models?pageSize=1000&key=${encodeURIComponent(cfg.apiKey!)}`)
      const j = await r.json(); if (!r.ok) throw new Error(j.error?.message ?? r.statusText)
      list = j.models.filter((m: { supportedGenerationMethods?: string[] }) => m.supportedGenerationMethods?.includes('generateContent')).map((m: { name: string }) => m.name.replace(/^models\//, '')); break
    }
    case 'copilot': {
      const r = await fetch('/api/copilot/models', { headers: { authorization: `Bearer ${cfg.apiKey}` } })
      const j = await r.json().catch(() => ({})); if (!r.ok) throw new Error(j.error?.message ?? j.message ?? `Proxy error ${r.status}`)
      list = (j.data ?? []).filter((m: { capabilities?: { type?: string }; model_picker_enabled?: boolean }) => (m.capabilities?.type ?? 'chat') === 'chat' && m.model_picker_enabled !== false).map((m: { id: string }) => m.id); break
    }
    case 'chatgpt': {
      try {
        const c = await freshChatGPT()
        const r = await fetch('/api/chatgpt/models', { headers: { authorization: `Bearer ${c.apiKey}`, 'x-chatgpt-account': c.accountId ?? '' } })
        const j = await r.json()
        const raw: { slug?: string; id?: string; model?: string }[] = Array.isArray(j) ? j : j.models ?? j.data ?? []
        list = raw.map(m => m.slug ?? m.id ?? m.model ?? '').filter(Boolean)
      } catch { /* endpoint not available for this plan/version */ }
      if (!list.length) list = CHATGPT_FALLBACK
      break
    }
    default: list = await compatModels(id, cfg)
  }
  if (id === 'openai') list = list.filter(m => !NOT_CHAT.test(m))
  return [...new Set(list)].sort((a, b) => a.localeCompare(b))
}

/** Fetch + store the model list; keeps the chosen model if still offered, otherwise picks a sensible default. */
export async function importModels(id: ProviderId): Promise<string[]> {
  const models = await listModels(id)
  if (!models.length) throw new Error('The provider returned no chat models. Check your endpoint and account permissions, then import again.')
  const cur = cfgOf(id).model
  const prefer = ['gpt-5.1', 'gpt-4o', 'claude-sonnet-4-5', 'gemini-2.5-flash', 'openai/gpt-4o-mini']
  const freeDefault = providerInfo(id).publicModels ? models.find(m => isFreeFor(id, m)) : undefined
  const model = cur && models.includes(cur) ? cur : freeDefault ?? prefer.find(p => models.includes(p)) ?? models[0]
  useApp.getState().setProvider(id, { models, modelsAt: Date.now(), model })
  return models
}

/* ---------- chat ---------- */
export async function chat(messages: Msg[], pick?: { provider: ProviderId; model?: string }): Promise<string> {
  const { ai } = useApp.getState()
  // fall back to any connected provider when the saved default isn't connected
  const id = pick?.provider ?? (isConnected(ai.active) ? ai.active : connectedProviders()[0]?.id ?? ai.active)
  let cfg = cfgOf(id)
  const info = providerInfo(id)
  if (!isConnected(id, cfg)) throw new Error(`${info.name} isn't connected. Open Settings → AI providers.`)
  const model = pick?.model || cfg.model || cfg.models?.[0]
  if (!model) throw new Error(`No model selected for ${info.name}. Click "Import models" in Settings.`)
  const sys = messages.filter(m => m.role === 'system').map(m => m.content).join('\n')
  const rest = messages.filter(m => m.role !== 'system')
  const fail = async (r: Response) => { const j = await r.json().catch(() => ({})); return new Error(j.error?.message ?? j.message ?? `${info.short}: ${r.status} ${r.statusText}`) }

  if (id === 'anthropic') {
    const r = await fetch('https://api.anthropic.com/v1/messages', {
      method: 'POST',
      headers: { 'content-type': 'application/json', 'x-api-key': cfg.apiKey!, 'anthropic-version': '2023-06-01', 'anthropic-dangerous-direct-browser-access': 'true' },
      body: JSON.stringify({ model, max_tokens: 4000, system: sys, messages: rest }),
    })
    if (!r.ok) throw await fail(r)
    const j = await r.json(); return j.content?.map((c: { text?: string }) => c.text ?? '').join('') ?? ''
  }
  if (id === 'gemini') {
    const r = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${encodeURIComponent(cfg.apiKey!)}`, {
      method: 'POST', headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ systemInstruction: { parts: [{ text: sys }] }, contents: rest.map(m => ({ role: m.role === 'assistant' ? 'model' : 'user', parts: [{ text: m.content }] })) }),
    })
    if (!r.ok) throw await fail(r)
    const j = await r.json(); return j.candidates?.[0]?.content?.parts?.map((p: { text?: string }) => p.text ?? '').join('') ?? ''
  }
  if (id === 'copilot') {
    const r = await fetch('/api/copilot/chat', { method: 'POST', headers: { 'content-type': 'application/json', authorization: `Bearer ${cfg.apiKey}` }, body: JSON.stringify({ model, messages, stream: false }) })
    if (!r.ok) throw await fail(r)
    const j = await r.json(); return j.choices?.[0]?.message?.content ?? ''
  }
  if (id === 'chatgpt') {
    cfg = await freshChatGPT()
    const r = await fetch('/api/chatgpt/chat', { method: 'POST', headers: { 'content-type': 'application/json', authorization: `Bearer ${cfg.apiKey}`, 'x-chatgpt-account': cfg.accountId ?? '' }, body: JSON.stringify({ model, messages }) })
    if (!r.ok) throw await fail(r)
    return (await r.json()).text ?? ''
  }
  const base = id === 'custom' ? normalizeBase(cfg.baseUrl!) : FIXED_BASE[id]!
  const r = await compatFetch(`${base}/chat/completions`, { method: 'POST', headers: compatHeaders(id, cfg), body: JSON.stringify({ model, messages }) }, isOpenCode(id))
  if (!r.ok) throw await fail(r)
  const j = await r.json(); return j.choices?.[0]?.message?.content ?? ''
}

/* ---------- GitHub Copilot: device-code login ---------- */
export interface DeviceCode { device_code: string; user_code: string; verification_uri: string; interval: number; expires_in: number }

export async function startCopilotLogin(): Promise<DeviceCode> {
  const r = await fetch('/api/copilot/device', { method: 'POST' })
  const j = await r.json().catch(() => ({}))
  if (!r.ok || !j.user_code) throw new Error(j.error?.message ?? j.error_description ?? 'Could not reach the /api proxy. Run npm run dev, or deploy with the included Vercel/Cloudflare function.')
  return j
}

export async function pollCopilotLogin(dc: DeviceCode, cancelled: () => boolean): Promise<void> {
  let wait = Math.max(5, dc.interval) * 1000
  const deadline = Date.now() + dc.expires_in * 1000
  while (Date.now() < deadline) {
    await new Promise(r => setTimeout(r, wait))
    if (cancelled()) throw new Error('Cancelled')
    const r = await fetch('/api/copilot/poll', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ device_code: dc.device_code }) })
    const j = await r.json()
    if (j.access_token) {
      const u = await fetch('https://api.github.com/user', { headers: { authorization: `token ${j.access_token}` } }).then(x => x.json()).catch(() => ({}))
      useApp.getState().setProvider('copilot', { apiKey: j.access_token, oauth: true, user: u.login })
      useApp.getState().setActiveProvider('copilot')
      return
    }
    if (j.error === 'slow_down') wait += 5000
    else if (j.error && j.error !== 'authorization_pending') throw new Error(j.error_description ?? j.error)
  }
  throw new Error('The code expired. Start again.')
}

/* ---------- ChatGPT subscription (Codex sign-in, local only) ---------- */
export async function startChatGPTLogin(): Promise<void> {
  const r = await fetch('/api/chatgpt/start')
  const j = await r.json().catch(() => ({ error: { message: 'Proxy unavailable: run the app with npm run dev.' } }))
  if (!r.ok) throw new Error(j.error?.message ?? 'Could not start ChatGPT sign-in')
  window.open(j.url, 'chatgpt-login', 'width=520,height=720')
  const deadline = Date.now() + 5 * 60_000
  while (Date.now() < deadline) {
    await new Promise(res => setTimeout(res, 1500))
    const s = await fetch('/api/chatgpt/status').then(x => x.json())
    if (s.state === 'done') {
      const t = s.tokens as { access_token: string; refresh_token: string; account_id: string; expires_at: number }
      useApp.getState().setProvider('chatgpt', { apiKey: t.access_token, refreshToken: t.refresh_token, accountId: t.account_id, expiresAt: t.expires_at, oauth: true })
      useApp.getState().setActiveProvider('chatgpt')
      return
    }
    if (s.state === 'error') throw new Error(s.error)
  }
  throw new Error('Sign-in timed out.')
}

async function freshChatGPT(): Promise<ProviderCfg> {
  const c = cfgOf('chatgpt')
  if (!(c.expiresAt && c.expiresAt - 60_000 < Date.now() && c.refreshToken)) return c
  const r = await fetch('/api/chatgpt/refresh', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ refresh_token: c.refreshToken }) })
  const j = await r.json()
  if (!r.ok || !j.access_token) throw new Error('ChatGPT session expired. Sign in again in Settings.')
  const patch = { apiKey: j.access_token as string, refreshToken: (j.refresh_token as string) || c.refreshToken, expiresAt: Date.now() + (j.expires_in ?? 3600) * 1000 }
  useApp.getState().setProvider('chatgpt', patch)
  return { ...c, ...patch }
}

export const signOut = (id: ProviderId) => useApp.getState().setProvider(id, { apiKey: undefined, refreshToken: undefined, accountId: undefined, expiresAt: undefined, oauth: false, user: undefined, models: undefined, model: undefined })

/* ---------- OpenCode: sign in on opencode.ai, then paste the key ---------- */
export const openOpenCodeLogin = (plan: 'zen' | 'go') => window.open(plan === 'go' ? 'https://opencode.ai/console' : 'https://opencode.ai/auth', 'opencode-login', 'width=600,height=800')

/* ---------- OpenRouter OAuth PKCE ---------- */
const b64url = (buf: ArrayBuffer) => btoa(String.fromCharCode(...new Uint8Array(buf))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')

export async function startOpenRouterLogin() {
  const verifier = b64url(crypto.getRandomValues(new Uint8Array(32)).buffer)
  const challenge = b64url(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(verifier)))
  sessionStorage.setItem('or_verifier', verifier)
  const cb = `${location.origin}/settings?or=1`
  location.href = `https://openrouter.ai/auth?callback_url=${encodeURIComponent(cb)}&code_challenge=${challenge}&code_challenge_method=S256`
}

export async function finishOpenRouterLogin(code: string) {
  const verifier = sessionStorage.getItem('or_verifier')
  if (!verifier) throw new Error('Login session expired; try again.')
  const r = await fetch('https://openrouter.ai/api/v1/auth/keys', {
    method: 'POST', headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ code, code_verifier: verifier, code_challenge_method: 'S256' }),
  })
  const j = await r.json(); if (!r.ok || !j.key) throw new Error(j.error?.message ?? 'OpenRouter login failed')
  sessionStorage.removeItem('or_verifier')
  useApp.getState().setProvider('openrouter', { apiKey: j.key, oauth: true })
  useApp.getState().setActiveProvider('openrouter')
}
