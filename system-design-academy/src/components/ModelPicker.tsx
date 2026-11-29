import { useEffect, useMemo, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { Check, ChevronDown, Download, Loader2, Search } from 'lucide-react'
import { useApp, type ProviderId } from '../store'
import { PROVIDERS, importModels, isConnected, providerInfo } from '../ai/providers'

/** ChatGPT/Claude-style picker: connected providers only, then their models. Sets the app-wide active provider + model. */
export default function ModelPicker({ up = true }: { up?: boolean }) {
  const { ai, setActiveProvider, setProvider } = useApp()
  const [open, setOpen] = useState(false)
  const [q, setQ] = useState('')
  const [loading, setLoading] = useState<ProviderId | null>(null)
  const [err, setErr] = useState('')
  const ref = useRef<HTMLDivElement>(null)
  const connected = PROVIDERS.filter(p => isConnected(p.id, ai.providers[p.id]))
  const [focus, setFocus] = useState<ProviderId>(ai.active)
  useEffect(() => { const h = (e: MouseEvent) => { if (!ref.current?.contains(e.target as Node)) setOpen(false) }; document.addEventListener('mousedown', h); return () => document.removeEventListener('mousedown', h) }, [])
  useEffect(() => { if (open) setFocus(connected.some(p => p.id === ai.active) ? ai.active : connected[0]?.id ?? ai.active) }, [open]) // eslint-disable-line react-hooks/exhaustive-deps
  // if the saved default isn't connected but another provider is, switch to it
  useEffect(() => { if (!isConnected(ai.active, ai.providers[ai.active]) && connected.length) setActiveProvider(connected[0].id) }, [ai.active, connected.length]) // eslint-disable-line react-hooks/exhaustive-deps
  const [shift, setShift] = useState(0)
  useEffect(() => { if (open && ref.current) { const r = ref.current.getBoundingClientRect(); setShift(Math.min(0, window.innerWidth - r.left - Math.min(480, window.innerWidth * 0.92) - 12)) } }, [open])

  const activeOk = isConnected(ai.active, ai.providers[ai.active])
  const cur = ai.providers[ai.active]
  const label = activeOk ? `${providerInfo(ai.active).short} · ${cur?.model ?? 'pick a model'}` : 'Connect a provider'
  const models = useMemo(() => (ai.providers[focus]?.models ?? []).filter(m => m.toLowerCase().includes(q.toLowerCase())), [ai.providers, focus, q])

  const load = async (id: ProviderId) => {
    setLoading(id); setErr('')
    try { await importModels(id) } catch (e) { setErr((e as Error).message) } finally { setLoading(null) }
  }
  // fetch model lists lazily the first time a provider is opened
  useEffect(() => { if (open && isConnected(focus, ai.providers[focus]) && !ai.providers[focus]?.models?.length && loading !== focus) load(focus) }, [open, focus]) // eslint-disable-line react-hooks/exhaustive-deps

  return (
    <div className="relative" ref={ref}>
      <button type="button" onClick={() => setOpen(o => !o)} className="flex items-center gap-1.5 text-xs px-2.5 py-1.5 rounded-full border border-line hover:bg-surface-2 max-w-[260px]">
        <span className={`w-1.5 h-1.5 rounded-full ${activeOk ? 'bg-ok' : 'bg-warn'}`} /><span className="truncate">{label}</span><ChevronDown size={13} className="shrink-0" />
      </button>
      {open && (
        <div className={`card absolute z-50 ${up ? 'bottom-full mb-2' : 'top-full mt-2'} w-[480px] max-w-[92vw] flex overflow-hidden`} style={{ height: 360, left: shift }}>
          {connected.length === 0 ? (
            <div className="p-5 text-sm text-center w-full self-center">No providers connected yet.<br /><Link to="/settings" className="text-accent">Sign in or add a key in Settings →</Link></div>
          ) : <>
            <div className="w-40 shrink-0 border-r border-line p-1.5 overflow-auto space-y-0.5">
              <div className="chip border-0 px-2 py-1">Providers</div>
              {connected.map(p => (
                <button type="button" key={p.id} onClick={() => { setFocus(p.id); setQ('') }} className={`w-full text-left text-sm px-2.5 py-2 rounded-md flex items-center gap-2 ${focus === p.id ? 'bg-surface-2' : 'hover:bg-surface-2'}`}>
                  <span className="truncate flex-1">{p.short}</span>
                  <span className="text-[10px] text-muted">{ai.providers[p.id]?.models?.length ?? ''}</span>
                  {ai.active === p.id && <Check size={12} className="text-accent" />}
                </button>
              ))}
              <Link to="/settings" className="block text-xs text-accent px-2.5 py-2">Manage…</Link>
            </div>
            <div className="flex-1 min-w-0 flex flex-col">
              <div className="flex items-center gap-2 border-b border-line px-2">
                <Search size={13} className="text-muted" />
                <input autoFocus value={q} onChange={e => setQ(e.target.value)} placeholder={`Search ${providerInfo(focus).short} models`} className="bg-transparent py-2 text-sm outline-none flex-1" />
                <button type="button" title="Import all models" onClick={() => load(focus)} className="p-1 rounded hover:bg-surface-2">{loading === focus ? <Loader2 size={14} className="animate-spin" /> : <Download size={14} />}</button>
              </div>
              <div className="flex-1 overflow-auto p-1">
                {loading === focus && !models.length && <div className="p-3 text-xs text-muted">Loading models…</div>}
                {err && <div className="p-3 text-xs text-bad">{err}</div>}
                {!loading && !err && !models.length && <div className="p-3 text-xs text-muted">No models yet. <button type="button" className="text-accent" onClick={() => load(focus)}>Import all models</button></div>}
                {models.map(m => {
                  const on = ai.active === focus && ai.providers[focus]?.model === m
                  return (
                    <button type="button" key={m} onClick={() => { setProvider(focus, { model: m }); setActiveProvider(focus); setOpen(false) }}
                      className={`w-full text-left text-sm px-2.5 py-1.5 rounded-md flex items-center gap-2 ${on ? 'bg-accent/15 text-accent' : 'hover:bg-surface-2'}`}>
                      <span className="truncate flex-1 font-mono text-[12px]">{m}</span>{on && <Check size={13} />}
                    </button>
                  )
                })}
              </div>
            </div>
          </>}
        </div>
      )}
    </div>
  )
}
