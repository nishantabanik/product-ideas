import { useMemo, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { Bot, Flame, PanelRightClose, PanelRightOpen, Send, Sparkles } from 'lucide-react'
import DesignCanvas from '../components/DesignCanvas'
import ModelPicker from '../components/ModelPicker'
import Markdownish from '../components/Markdownish'
import { useApp, type SavedDesign } from '../store'
import { chat } from '../ai/providers'
import { ARCHITECT_SYSTEM, describeDesign, parseArchitecture } from '../ai/architect'
import { SandboxToolbarSlot } from '../components/SandboxExtensions'
import ChaosPanel from '../features/proof-platform/ChaosPanel'
import { PROOF_PLATFORM_FLAGS } from '../features/proof-platform/config'

type Msg = { role: 'user' | 'assistant'; content: string }
const EXAMPLES = [
  'Design a URL shortener for 50k redirects/s with analytics',
  'WhatsApp-style 1:1 and group chat for 50M daily users',
  'RAG assistant over 2M internal docs with per-user permissions',
  'Video upload + streaming platform like YouTube',
]

export default function Sandbox() {
  const { designs, saveDesign } = useApp()
  const [rps, setRps] = useState(1000)
  const [reads, setReads] = useState(90)
  const [title, setTitle] = useState('architecture')
  const [chatOpen, setChatOpen] = useState(true)
  const [warRoomOpen, setWarRoomOpen] = useState(false)
  const [msgs, setMsgs] = useState<Msg[]>([])
  const [input, setInput] = useState('')
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState('')
  const [resetKey, setResetKey] = useState(0)
  const [pending, setPending] = useState<SavedDesign | undefined>()
  const current = useRef<SavedDesign | undefined>(designs.sandbox)
  const problem = useMemo(() => ({ id: 'sandbox', buildId: 'sandbox', fixId: 'sandbox', slug: 'sandbox', title: 'Sandbox', track: 'software' as const, section: '', level: 'easy' as const, minutes: 0, concepts: [], playable: true, trafficRps: rps, readRatio: reads / 100 }), [rps, reads])

  const send = async (text: string) => {
    setBusy(true); setErr('')
    const next = [...msgs, { role: 'user' as const, content: text }]
    setMsgs(next)
    try {
      const ctx = current.current?.nodes.length ? `\n\nCURRENT DIAGRAM ON CANVAS (modify it if the user asks for changes):\n${describeDesign(current.current)}` : ''
      const reply = await chat([{ role: 'system', content: ARCHITECT_SYSTEM() + ctx }, ...next])
      const { design, title: t, trafficRps, dropped } = parseArchitecture(reply)
      setPending(design); setResetKey(k => k + 1)
      if (trafficRps) setRps(trafficRps)
      if (t) setTitle(t.toLowerCase().replace(/[^a-z0-9]+/g, '-'))
      const explain = reply.replace(/```json[\s\S]*?```/, '').trim()
      setMsgs([...next, { role: 'assistant', content: `${explain}\n\n**Drew ${design.nodes.length} components and ${design.edges.length} connections on the canvas.**${dropped.length ? `\n\nSkipped unknown components: ${dropped.join(', ')}` : ''}` }])
    } catch (e) { setErr((e as Error).message); setMsgs(next) } finally { setBusy(false) }
  }

  return (
    <div className="h-[calc(100vh-3.5rem)] flex flex-col">
      <div className="flex flex-wrap items-center gap-4 px-4 py-2 border-b border-line text-sm">
        <b>Sandbox</b>
        <label className="flex items-center gap-2">Name <input value={title} onChange={e => setTitle(e.target.value)} className="w-44 bg-surface-2 border border-line rounded px-2 py-1 font-mono text-xs" /></label>
        <label className="flex items-center gap-2">Base traffic <input type="number" value={rps} onChange={e => setRps(+e.target.value || 0)} className="w-24 bg-surface-2 border border-line rounded px-2 py-1 font-mono" /> rps</label>
        <label className="flex items-center gap-2">Reads <input type="number" value={reads} min={0} max={100} onChange={e => setReads(+e.target.value || 0)} className="w-16 bg-surface-2 border border-line rounded px-2 py-1 font-mono" />%</label>
        <div className="ml-auto flex items-center gap-2">
          <SandboxToolbarSlot title={title} trafficRps={rps} readRatio={reads / 100} getDesign={() => current.current} onLoadDesign={d => { setPending(d); setResetKey(k => k + 1) }} />
          {PROOF_PLATFORM_FLAGS.chaosDrills && (
            <button className={`btn !py-1 ${warRoomOpen ? 'btn-primary' : 'btn-ghost'}`} onClick={() => setWarRoomOpen(o => !o)}>
              <Flame size={15} className={warRoomOpen ? '' : 'text-bad'} /> War Room
            </button>
          )}
          <button className="btn btn-ghost !py-1" onClick={() => setChatOpen(o => !o)}>{chatOpen ? <PanelRightClose size={15} /> : <PanelRightOpen size={15} />} AI Architect</button>
        </div>
      </div>
      <div className="flex-1 min-h-0 flex">
        <div className="flex-1 min-w-0 relative">
          <DesignCanvas problem={problem} initial={designs.sandbox} resetKey={resetKey} loadDesign={pending} exportName={title}
            onChange={d => { current.current = d; saveDesign('sandbox', d) }} />
          {PROOF_PLATFORM_FLAGS.chaosDrills && warRoomOpen && (
            <div className="absolute inset-0 z-20 bg-bg">
              <ChaosPanel
                nodes={(current.current?.nodes ?? []).map(n => ({ id: n.id, type: n.type, replicas: n.replicas ?? 1, config: n.config }))}
                edges={(current.current?.edges ?? []).map(([source, target]) => ({ source, target }))}
                trafficRps={rps}
                readRatio={reads / 100}
                onClose={() => setWarRoomOpen(false)}
              />
            </div>
          )}
        </div>
        {chatOpen && (
          <aside className="w-[300px] xl:w-[360px] shrink-0 border-l border-line flex flex-col min-h-0">
            <div className="p-3 border-b border-line flex items-center gap-2"><Sparkles size={16} className="text-accent" /><b>AI Architect</b><span className="text-xs text-muted ml-auto"><Link to="/settings" className="text-accent">Providers</Link></span></div>
            <div className="flex-1 overflow-auto p-3 space-y-3 text-sm">
              {!msgs.length && <div className="space-y-3">
                <div className="card p-4 text-center"><Bot className="mx-auto text-accent" /><p className="text-muted mt-2">Describe a product, use case or requirement. The architect drafts a diagram using the same components as the labs. Then ask it to change things, e.g. "add a cache" or "make it multi-region".</p></div>
                {EXAMPLES.map(x => <button key={x} onClick={() => send(x)} className="w-full text-left card p-2.5 hover:border-accent text-xs">{x}</button>)}
              </div>}
              {msgs.map((m, i) => <div key={i} className={`card p-3 ${m.role === 'user' ? 'ml-8 bg-surface-2' : 'mr-4'}`}><Markdownish text={m.content} /></div>)}
              {busy && <div className="text-muted animate-pulse">Designing…</div>}
              {err && <div className="text-bad text-xs">{err}</div>}
            </div>
            <form className="p-3 border-t border-line space-y-2" onSubmit={e => { e.preventDefault(); if (input.trim() && !busy) { send(input.trim()); setInput('') } }}>
              <textarea value={input} onChange={e => setInput(e.target.value)} onKeyDown={e => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); (e.currentTarget.form as HTMLFormElement).requestSubmit() } }}
                rows={3} placeholder="e.g. Design Uber's ride matching for 1M drivers" className="w-full resize-none bg-surface border border-line rounded-md px-3 py-2 outline-none text-sm" />
              <div className="flex items-center gap-2"><ModelPicker /><button className="btn btn-primary ml-auto !py-1.5" disabled={busy}><Send size={15} /></button></div>
            </form>
          </aside>
        )}
      </div>
    </div>
  )
}
