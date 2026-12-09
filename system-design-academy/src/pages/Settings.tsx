import { useEffect, useRef, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { AlertTriangle, Check, Download, ExternalLink, Loader2, LogIn, LogOut, Zap } from 'lucide-react'
import {
  PROVIDERS, PROVIDER_SECTIONS, chat, finishOpenRouterLogin, startOpenRouterLogin, startCopilotLogin, pollCopilotLogin, startChatGPTLogin, signOut, importModels,
  isConnected, isFreeFor, openOpenCodeLogin, providerInfo, type DeviceCode, type ProviderInfo,
} from '../ai/providers'
import { useApp, type ProviderId } from '../store'
import { downloadOfflinePack, getOfflinePack, getPendingSyncQueue, listOfflinePacks, removeOfflinePack } from '../services/offlinePacks'
import { SUPPORTED_LOCALES, t } from '../i18n'

type Status = { kind: 'ok' | 'err' | 'busy' | 'info'; text: string }

const SIGN_IN_LABEL: Record<NonNullable<ProviderInfo['login']>, string> = {
  github: 'Sign in with GitHub Copilot', chatgpt: 'Sign in with ChatGPT', opencode: 'Sign in with OpenCode Zen',
  'opencode-go': 'Sign in with OpenCode Go', openrouter: 'Sign in with OpenRouter',
}

export default function Settings() {
  const s = useApp()
  const [sp, setSp] = useSearchParams()
  const [status, setStatus] = useState<Partial<Record<ProviderId, Status>>>({})
  const [freeOnly, setFreeOnly] = useState<Partial<Record<ProviderId, boolean>>>({})
  const [device, setDevice] = useState<DeviceCode | null>(null)
  const [offlinePacks, setOfflinePacks] = useState(listOfflinePacks)
  const [packError, setPackError] = useState('')
  const pendingSyncCount = getPendingSyncQueue().length
  const cancel = useRef(false)
  const note = (id: ProviderId, st?: Status) => setStatus(x => ({ ...x, [id]: st }))

  const loadModels = async (id: ProviderId, alsoTest = false) => {
    note(id, { kind: 'busy', text: 'Importing models…' })
    try {
      const m = await importModels(id)
      const free = m.filter(model => isFreeFor(id, model)).length
      const head = `✓ ${m.length} models${free ? ` (${free} free)` : ''}`
      if (!alsoTest || !isConnected(id)) { note(id, { kind: 'ok', text: isConnected(id) ? head : `${head}. Sign in or add a key to use them.` }); return }
      note(id, { kind: 'busy', text: `${head}. Testing ${useApp.getState().ai.providers[id]?.model}…` })
      const r = await chat([{ role: 'user', content: 'Reply with exactly: pong' }], { provider: id })
      note(id, { kind: 'ok', text: `${head} · test ✓ ${useApp.getState().ai.providers[id]?.model} replied “${r.trim().slice(0, 30)}”` })
    } catch (e) { note(id, { kind: 'err', text: `✗ ${(e as Error).message}` }) }
  }

  useEffect(() => {
    const code = sp.get('code')
    if (sp.get('or') && code) finishOpenRouterLogin(code).then(() => loadModels('openrouter', true)).catch(e => note('openrouter', { kind: 'err', text: `✗ ${e.message}` })).finally(() => setSp({}))
    // fill model lists: connected providers, plus providers whose catalogue is public (OpenCode, OpenRouter)
    PROVIDERS.forEach(p => { if ((isConnected(p.id) || p.publicModels) && !s.ai.providers[p.id]?.models?.length) loadModels(p.id) })
  }, []) // eslint-disable-line react-hooks/exhaustive-deps

  const login = async (p: ProviderInfo) => {
    note(p.id, undefined)
    try {
      if (p.login === 'openrouter') return startOpenRouterLogin()
      if (p.login === 'opencode' || p.login === 'opencode-go') {
        openOpenCodeLogin(p.login === 'opencode-go' ? 'go' : 'zen')
        note(p.id, { kind: 'info', text: `Sign in on opencode.ai, copy your API key, then paste it into the ${p.short} key field below. Opening the console does not connect this app automatically.` })
        return
      }
      if (p.login === 'github') {
        const dc = await startCopilotLogin(); setDevice(dc); cancel.current = false
        window.open(dc.verification_uri, '_blank', 'noopener')
        await pollCopilotLogin(dc, () => cancel.current); setDevice(null)
      }
      if (p.login === 'chatgpt') { note(p.id, { kind: 'busy', text: 'Finish signing in in the popup…' }); await startChatGPTLogin() }
      await loadModels(p.id, true)
    } catch (e) { setDevice(null); note(p.id, { kind: 'err', text: `✗ ${(e as Error).message}` }) }
  }
  const exportData = () => {
    let payload = localStorage.getItem('sda-v1') ?? '{}'
    try {
      const parsed = JSON.parse(payload)
      if (parsed?.state) {
        if (parsed.state.auth) parsed.state.auth = { token: null, user: null }
        if (parsed.state.ai?.providers) {
          for (const cfg of Object.values(parsed.state.ai.providers) as Record<string, unknown>[]) {
            delete cfg.apiKey; delete cfg.refreshToken; delete cfg.accountId; delete cfg.expiresAt
          }
        }
      }
      payload = JSON.stringify(parsed)
    } catch { /* keep raw fallback if malformed */ }
    const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([payload])); a.download = 'sda-progress.json'; a.click()
  }
  const importData = () => { const i = document.createElement('input'); i.type = 'file'; i.onchange = async () => { const f = i.files?.[0]; if (f) { localStorage.setItem('sda-v1', await f.text()); location.reload() } }; i.click() }

  const row = (id: ProviderId) => {
    const p = providerInfo(id)
    const cfg = s.ai.providers[id] ?? {}
    const connected = isConnected(id, cfg)
    const st = status[id]
    const free = (m: string) => isFreeFor(id, m)
    const models = (cfg.models ?? []).filter(m => !freeOnly[id] || free(m))
    const freeCount = (cfg.models ?? []).filter(free).length
    return (
      <div key={id} data-provider={id} className={`min-w-0 rounded-lg border p-4 space-y-3 ${s.ai.active === id && connected ? 'border-accent' : 'border-line'} bg-surface`}>
        <div className="flex flex-wrap items-center gap-2">
          <span className={`w-2 h-2 rounded-full ${connected ? 'bg-ok' : 'bg-line'}`} />
          <span className="font-semibold">{p.name}</span>
          {connected && <span className="chip text-ok">{cfg.oauth ? `signed in${cfg.user ? ` · ${cfg.user}` : ''}` : 'connected'}</span>}
          {s.ai.active === id && connected && <span className="chip text-accent">default</span>}
          <div className="ml-auto flex items-center gap-2">
            {p.keyUrl && <a href={p.keyUrl} target="_blank" rel="noreferrer" className="text-xs text-accent flex items-center gap-1">Get key <ExternalLink size={12} /></a>}
            {p.login && (connected && cfg.oauth
              ? <button className="btn btn-ghost !py-1 text-xs" onClick={() => { signOut(id); note(id, { kind: 'ok', text: 'Signed out' }) }}><LogOut size={13} />Sign out</button>
              : <button className="btn btn-primary !py-1 text-xs" onClick={() => login(p)}><LogIn size={13} />{SIGN_IN_LABEL[p.login]}</button>)}
          </div>
        </div>

        {(p.keyField || id === 'custom') && (
          <div className="grid gap-2">
            {id === 'custom' && <input key={cfg.baseUrl ?? 'none'} placeholder="Base URL, e.g. http://localhost:11434/v1 or https://api.groq.com/openai/v1" defaultValue={cfg.baseUrl ?? ''}
              onBlur={e => { const v = e.target.value.trim(); if (v === (cfg.baseUrl ?? '')) return; s.setProvider('custom', { baseUrl: v || undefined, models: undefined }); if (v) loadModels('custom', true) }}
              className="bg-surface-2 border border-line rounded px-2 py-1.5 text-sm" />}
            <input type="password" placeholder={id === 'custom' ? 'API key (optional for local servers)' : `${p.short} API key`} defaultValue={cfg.oauth ? '' : cfg.apiKey ?? ''}
              onBlur={e => { const v = e.target.value.trim(); if (v === (cfg.apiKey ?? '') || (!v && cfg.oauth)) return; s.setProvider(id, { apiKey: v || undefined, oauth: false }); if (v || (id === 'custom' && cfg.baseUrl)) loadModels(id, true) }}
              className="bg-surface-2 border border-line rounded px-2 py-1.5 text-sm" />
          </div>
        )}

        <div className="flex flex-wrap items-center gap-2">
          <select value={cfg.model ?? ''} onChange={e => s.setProvider(id, { model: e.target.value })} disabled={!models.length}
            aria-label={`${p.short} model`} className="bg-surface-2 border border-line rounded px-2 py-1.5 text-sm font-mono min-w-0 w-full max-w-full">
            {!models.length && <option value="">{cfg.models?.length ? '— no models match the filter —' : '— no models yet: click Import models & test —'}</option>}
            {cfg.model && !models.includes(cfg.model) && models.length > 0 && <option value={cfg.model}>{cfg.model}</option>}
            {models.map(m => <option key={m} value={m}>{m}{free(m) ? '  · free' : ''}</option>)}
          </select>
          <button className="btn btn-primary !py-1 text-xs" disabled={st?.kind === 'busy' || (id === 'custom' && !cfg.baseUrl)} onClick={() => loadModels(id, true)}>
            {st?.kind === 'busy' ? <Loader2 size={13} className="animate-spin" /> : <Download size={13} />}Import models &amp; test</button>
          {connected && cfg.models?.length ? <button className="btn btn-ghost !py-1 text-xs" onClick={async () => { note(id, { kind: 'busy', text: 'Testing…' }); try { const r = await chat([{ role: 'user', content: 'Reply with exactly: pong' }], { provider: id }); note(id, { kind: 'ok', text: `✓ ${cfg.model} replied “${r.trim().slice(0, 30)}”` }) } catch (e) { note(id, { kind: 'err', text: `✗ ${(e as Error).message}` }) } }}><Zap size={13} />Test</button> : null}
          {connected && s.ai.active !== id && <button className="btn btn-ghost !py-1 text-xs" onClick={() => s.setActiveProvider(id)}><Check size={13} />Make default</button>}
          {freeCount > 0 && <label className="text-xs flex items-center gap-1"><input type="checkbox" checked={!!freeOnly[id]} onChange={e => {
            const checked = e.target.checked
            setFreeOnly(f => ({ ...f, [id]: checked }))
            if (checked && !free(cfg.model ?? '')) s.setProvider(id, { model: cfg.models?.find(free) })
          }} />Free only ({freeCount})</label>}
          {cfg.models && <span className="text-xs text-muted">{cfg.models.length} models</span>}
        </div>

        {p.warning && <div className="flex gap-2 text-xs text-warn"><AlertTriangle size={14} className="shrink-0 mt-0.5" />{p.warning}</div>}
        {p.note && <div className="text-xs text-muted">{p.note}</div>}
        {st && <div className={`text-xs ${st.kind === 'err' ? 'text-bad' : st.kind === 'ok' ? 'text-ok' : 'text-muted'}`}>{st.text}</div>}

        {id === 'copilot' && device && (
          <div className="rounded-lg bg-surface-2 p-4 text-sm space-y-2">
            <div>1. Open <a className="text-accent underline" href={device.verification_uri} target="_blank" rel="noreferrer">{device.verification_uri}</a> (a tab was opened for you)</div>
            <div className="flex items-center gap-3">2. Enter this code: <code className="text-2xl font-mono tracking-[0.3em] text-accent">{device.user_code}</code>
              <button className="btn btn-ghost !py-1 text-xs" onClick={() => navigator.clipboard.writeText(device.user_code)}>Copy</button></div>
            <div className="text-muted text-xs">3. Approve access. This page continues automatically and imports your Copilot models.</div>
            <button className="btn btn-ghost !py-1 text-xs" onClick={() => { cancel.current = true; setDevice(null) }}>Cancel</button>
          </div>
        )}
      </div>
    )
  }

  return (
    <div className="max-w-4xl mx-auto px-4 py-8 space-y-6">
      <h1 className="text-3xl font-bold">Settings</h1>
      <div>
        <div className="font-semibold text-lg">AI providers</div>
        <p className="text-sm text-muted">Sign in or add a key: models import automatically, and you can pick any of them here or from the model picker in each chat. Credentials stay in this browser's localStorage.</p>
      </div>
      {PROVIDER_SECTIONS.map(sec => (
        <section key={sec.title} className="card p-5 space-y-3">
          <div><div className="font-semibold">{sec.title}</div><div className="text-xs text-muted">{sec.blurb}</div></div>
          <div className={`grid gap-3 ${sec.ids.length > 1 ? 'md:grid-cols-2' : ''}`}>{sec.ids.map(id => row(id))}</div>
        </section>
      ))}
      <section className="card p-5 space-y-3">
        <div>
          <div className="font-semibold">{t('settings.language', s.locale)}</div>
          <p className="text-sm text-muted">{t('settings.languageDesc', s.locale)}</p>
        </div>
        <div className="flex flex-wrap gap-2" role="group" aria-label={t('settings.language', s.locale)}>
          {SUPPORTED_LOCALES.map(loc => (
            <button
              key={loc.code}
              type="button"
              onClick={() => s.setLocale(loc.code)}
              aria-pressed={s.locale === loc.code}
              className={`btn text-xs ${s.locale === loc.code ? 'btn-primary' : 'btn-ghost'}`}
            >
              {loc.label} ({loc.code})
            </button>
          ))}
        </div>
      </section>
      <section className="card p-5 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <div className="font-semibold">{t('settings.offlinePacks', s.locale)}</div>
            <p className="text-sm text-muted">{t('settings.offlinePacksDesc', s.locale)}</p>
          </div>
          {pendingSyncCount > 0 && (
            <span className="chip text-xs">{t('settings.pendingSync', s.locale)}: {pendingSyncCount}</span>
          )}
        </div>
        {packError && <div role="alert" className="text-xs text-bad">{packError}</div>}
        <div className="grid sm:grid-cols-2 gap-2">
          {offlinePacks.map(pack => {
            const meta = pack.downloaded ? getOfflinePack(pack.track) : null
            return (
              <div key={pack.track} className="flex items-center justify-between gap-3 rounded-lg border border-line bg-surface p-3">
                <div>
                  <div className="font-medium capitalize">{pack.track}</div>
                  <div className="text-xs text-muted">
                    {pack.sizeKb} KB · {pack.downloaded ? t('settings.downloaded', s.locale) : t('settings.notDownloaded', s.locale)}
                    {meta?.stale ? ' · Update available' : ''}
                  </div>
                </div>
                {pack.downloaded
                  ? <button className="btn btn-ghost text-xs" onClick={() => { setPackError(''); removeOfflinePack(pack.track); setOfflinePacks(listOfflinePacks()) }}>{t('settings.remove', s.locale)}</button>
                  : <button className="btn btn-primary text-xs" onClick={() => { const r = downloadOfflinePack(pack.track); setPackError(r.ok ? '' : (r.error ?? 'Download failed')); setOfflinePacks(listOfflinePacks()) }}>{t('settings.download', s.locale)}</button>}
              </div>
            )
          })}
        </div>
      </section>
      <section className="card p-5 space-y-3">
        <div className="font-semibold">Your data</div>
        <div className="flex gap-2"><button className="btn btn-ghost" onClick={exportData}>Export progress</button><button className="btn btn-ghost" onClick={importData}>Import progress</button>
          <button className="btn btn-ghost text-bad" onClick={() => confirm('Erase all local progress?') && s.reset()}>Reset everything</button></div>
      </section>
    </div>
  )
}
