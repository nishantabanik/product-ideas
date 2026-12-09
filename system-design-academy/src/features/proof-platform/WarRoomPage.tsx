import { useMemo, useState } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import { Flame, Wrench } from 'lucide-react'
import { useApp, type SavedDesign } from '../../store'
import ChaosPanel from './ChaosPanel'
import type { ChaosDrillId } from './chaos'

type RoleFilter = 'all' | 'Cloud SA' | 'Platform SA' | 'AI / Inference' | 'FDE'

interface Preset {
  id: string
  label: string
  role: Exclude<RoleFilter, 'all'>
  summary: string
  defaultDrill: ChaosDrillId
  trafficRps: number
  readRatio: number
  design: SavedDesign
}

const PRESETS: Preset[] = [
  {
    id: 'fragile-app',
    label: 'Fragile Single-Region App',
    role: 'Cloud SA',
    summary: 'Single-AZ · 1 App Server + 1 Postgres (breaks under chaos)',
    defaultDrill: 'region-down',
    trafficRps: 600,
    readRatio: 0.9,
    design: {
      nodes: [
        { id: 'c1', type: 'web-client', replicas: 1, x: 0, y: 0 },
        { id: 'app1', type: 'app-server', replicas: 1, x: 200, y: 0 },
        { id: 'db1', type: 'postgres', replicas: 1, x: 400, y: 0 },
      ],
      edges: [['c1', 'app1'], ['app1', 'db1']],
    },
  },
  {
    id: 'resilient-cloud',
    label: 'Resilient Multi-Replica Cloud',
    role: 'Platform SA',
    summary: 'Rate Limiter · LB · Redis · 16 App Servers · Kafka · 4 Postgres',
    defaultDrill: '10x-spike',
    trafficRps: 2000,
    readRatio: 0.9,
    design: {
      nodes: [
        { id: 'c1', type: 'web-client', replicas: 1, x: 0, y: 0 },
        { id: 'rl1', type: 'rate-limiter', replicas: 2, x: 140, y: 0 },
        { id: 'lb1', type: 'load-balancer', replicas: 2, x: 280, y: 0 },
        { id: 'cache1', type: 'redis', replicas: 2, x: 440, y: -80 },
        { id: 'app1', type: 'app-server', replicas: 16, x: 440, y: 60 },
        { id: 'q1', type: 'kafka', replicas: 2, x: 620, y: -40 },
        { id: 'db1', type: 'postgres', replicas: 4, x: 620, y: 100 },
      ],
      edges: [['c1', 'rl1'], ['rl1', 'lb1'], ['lb1', 'cache1'], ['lb1', 'app1'], ['app1', 'q1'], ['app1', 'db1']],
    },
  },
  {
    id: 'ai-inference',
    label: 'AI / LLM Inference Cluster',
    role: 'AI / Inference',
    summary: 'Rate Limiter · LLM Gateway · Redis Prompt Cache · 14 LLM Nodes',
    defaultDrill: 'gpu-oom',
    trafficRps: 120,
    readRatio: 0.8,
    design: {
      nodes: [
        { id: 'c1', type: 'web-client', replicas: 1, x: 0, y: 0 },
        { id: 'rl1', type: 'rate-limiter', replicas: 2, x: 140, y: 0 },
        { id: 'gw1', type: 'llm-gateway', replicas: 2, x: 280, y: 0 },
        { id: 'cache1', type: 'redis', replicas: 2, x: 440, y: -80 },
        { id: 'llm1', type: 'llm', replicas: 14, x: 440, y: 80 },
      ],
      edges: [['c1', 'rl1'], ['rl1', 'gw1'], ['gw1', 'cache1'], ['gw1', 'llm1']],
    },
  },
  {
    id: 'fde-pipeline',
    label: 'FDE Customer Webhook & CDC Pipeline',
    role: 'FDE',
    summary: 'API Gateway · Kafka/DLQ · Worker Pool · Postgres (poison-pill test)',
    defaultDrill: 'dlq-poison',
    trafficRps: 900,
    readRatio: 0.3,
    design: {
      nodes: [
        { id: 'c1', type: 'web-client', replicas: 1, x: 0, y: 0 },
        { id: 'gw1', type: 'api-gateway', replicas: 2, x: 160, y: 0 },
        { id: 'q1', type: 'kafka', replicas: 2, x: 320, y: 0 },
        { id: 'w1', type: 'worker', replicas: 8, x: 480, y: 0 },
        { id: 'db1', type: 'postgres', replicas: 2, x: 640, y: 0 },
      ],
      edges: [['c1', 'gw1'], ['gw1', 'q1'], ['q1', 'w1'], ['w1', 'db1']],
    },
  },
]

const ROLES: RoleFilter[] = ['all', 'Cloud SA', 'Platform SA', 'AI / Inference', 'FDE']

export default function WarRoomPage() {
  const { designs, saveDesign } = useApp()
  const nav = useNavigate()
  const [sp] = useSearchParams()
  const drillParam = sp.get('drill') as ChaosDrillId | null
  const presetParam = sp.get('preset')
  const sandboxDesign = designs.sandbox
  const hasSandbox = Boolean(sandboxDesign?.nodes?.length)

  const [role, setRole] = useState<RoleFilter>('all')
  const [source, setSource] = useState<string>(
    presetParam && PRESETS.some(p => p.id === presetParam)
      ? presetParam
      : sp.get('source') === 'sandbox' && hasSandbox
        ? 'sandbox'
        : hasSandbox
          ? 'sandbox'
          : PRESETS[0].id,
  )

  const filteredPresets = useMemo(
    () => (role === 'all' ? PRESETS : PRESETS.filter(p => p.role === role)),
    [role],
  )

  const active = source === 'sandbox' && hasSandbox
    ? { trafficRps: 1000, readRatio: 0.9, design: sandboxDesign!, defaultDrill: drillParam ?? 'region-down' }
    : (() => {
        const p = PRESETS.find(x => x.id === source) ?? PRESETS[0]
        return { trafficRps: p.trafficRps, readRatio: p.readRatio, design: p.design, defaultDrill: drillParam ?? p.defaultDrill }
      })()

  const openInSandboxToFix = () => {
    if (source !== 'sandbox') saveDesign('sandbox', active.design)
    nav('/sandbox')
  }

  return (
    <div className="max-w-[1360px] mx-auto p-4 sm:p-6 space-y-5">
      <div className="flex flex-wrap items-center gap-3 border-b border-line pb-4">
        <Flame className="text-bad" size={22} />
        <div>
          <h1 className="font-display font-bold text-xl">War Room — Chaos &amp; Resilience Workbench</h1>
          <p className="text-sm text-muted">Pick a target architecture on the left, inject faults on the right, and harden weak spots.</p>
        </div>
        <div className="ml-auto flex items-center gap-2">
          <button type="button" onClick={openInSandboxToFix} className="btn btn-primary text-xs">
            <Wrench size={14} /> Edit &amp; Fix in Sandbox
          </button>
          <Link to="/problems" className="btn btn-ghost text-xs">Browse Problems</Link>
        </div>
      </div>

      <div className="grid lg:grid-cols-[320px_1fr] gap-6 items-start">
        <aside className="card p-3 space-y-3 lg:sticky lg:top-20" aria-label="Target architectures">
          <div className="text-xs font-semibold uppercase tracking-wider text-muted px-1">Filter by Role</div>
          <div className="flex flex-wrap gap-1.5">
            {ROLES.map(r => (
              <button
                key={r}
                type="button"
                onClick={() => setRole(r)}
                className={`px-2.5 py-1 rounded-full text-[11px] border transition ${role === r ? 'bg-accent text-accent-fg border-accent' : 'border-line hover:bg-surface-2'}`}
              >
                {r === 'all' ? 'All Roles' : r}
              </button>
            ))}
          </div>

          <div className="text-xs font-semibold uppercase tracking-wider text-muted px-1 pt-1">Target Architectures</div>
          <div className="space-y-1.5">
            {hasSandbox && (
              <button
                type="button"
                onClick={() => setSource('sandbox')}
                className={`w-full text-left p-3 rounded-lg border transition ${source === 'sandbox' ? 'border-accent bg-accent/10' : 'border-line/60 hover:bg-surface-2'}`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="font-semibold text-sm">My Live Sandbox</span>
                  <span className="chip text-[10px]">{sandboxDesign!.nodes.length} nodes</span>
                </div>
                <p className="text-xs text-muted mt-1">Your current canvas architecture from /sandbox.</p>
              </button>
            )}
            {filteredPresets.map(p => (
              <button
                key={p.id}
                type="button"
                onClick={() => setSource(p.id)}
                className={`w-full text-left p-3 rounded-lg border transition ${source === p.id ? 'border-accent bg-accent/10' : 'border-line/60 hover:bg-surface-2'}`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="font-semibold text-sm leading-snug">{p.label}</span>
                  <span className="chip text-[10px] shrink-0">{p.role}</span>
                </div>
                <p className="text-xs text-muted mt-1 leading-snug">{p.summary}</p>
              </button>
            ))}
          </div>
        </aside>

        <section className="card overflow-hidden">
          <ChaosPanel
            key={`${source}:${active.defaultDrill}`}
            initialDrill={active.defaultDrill}
            nodes={active.design.nodes.map(n => ({ id: n.id, type: n.type, replicas: n.replicas ?? 1, config: n.config }))}
            edges={active.design.edges.map(([s, t]) => ({ source: s, target: t }))}
            trafficRps={active.trafficRps}
            readRatio={active.readRatio}
            showStandaloneLink={false}
          />
        </section>
      </div>
    </div>
  )
}
