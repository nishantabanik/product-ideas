import { useEffect, useMemo, useState } from 'react'
import { Pause, Play, SkipBack, SkipForward } from 'lucide-react'
import { useApp } from '../store'
import { t } from '../i18n'

export interface ExplainerStep {
  title: string
  caption: string
  activeNodes: string[]
}

export interface ExplainerSpec {
  id: string
  title: string
  steps: ExplainerStep[]
}

export const EXPLAINERS: ExplainerSpec[] = [
  {
    id: 'cache-stampede',
    title: 'Cache Stampede & Single-Flight',
    steps: [
      { title: 'Warm cache', caption: 'Clients read hot keys from Redis and the database stays quiet.', activeNodes: ['client', 'cache'] },
      { title: 'TTL expiry', caption: 'The hot key expires and thousands of requests miss at the same instant.', activeNodes: ['client', 'cache', 'database'] },
      { title: 'Stampede', caption: 'Every miss queries the database, so connection pools saturate and p99 spikes.', activeNodes: ['cache', 'database'] },
      { title: 'Single-flight', caption: 'One request recomputes the value while the rest wait on a shared promise.', activeNodes: ['cache', 'database', 'app-server'] },
      { title: 'Recovered', caption: 'The refreshed value returns to cache and traffic falls back to a fast path.', activeNodes: ['client', 'cache'] },
    ],
  },
  {
    id: 'raft-leader-election',
    title: 'Raft Leader Election',
    steps: [
      { title: 'Follower state', caption: 'All nodes start as followers waiting for a heartbeat from a leader.', activeNodes: ['node-a', 'node-b', 'node-c'] },
      { title: 'Election timeout', caption: 'A follower misses heartbeats, increments its term, and becomes a candidate.', activeNodes: ['node-a', 'node-b'] },
      { title: 'Request votes', caption: 'The candidate asks peers for votes and a majority grants them.', activeNodes: ['node-a', 'node-b', 'node-c'] },
      { title: 'Leader elected', caption: 'The new leader replicates the log and heartbeats suppress further elections.', activeNodes: ['node-a', 'node-b', 'node-c'] },
    ],
  },
  {
    id: 'rag-retrieval',
    title: 'RAG Retrieval Pipeline',
    steps: [
      { title: 'Chunk & embed', caption: 'Documents are chunked and embedded into vectors during ingestion.', activeNodes: ['ingest', 'embedder', 'vector-db'] },
      { title: 'Query embed', caption: 'A user question is embedded with the same model at query time.', activeNodes: ['client', 'embedder'] },
      { title: 'Retrieve', caption: 'The vector database returns the nearest chunks within a similarity threshold.', activeNodes: ['vector-db', 'retriever'] },
      { title: 'Grounded answer', caption: 'The LLM answers using only retrieved context and cites its sources.', activeNodes: ['retriever', 'llm'] },
    ],
  },
  {
    id: 'react-agent-loop',
    title: 'ReAct Agent Loop',
    steps: [
      { title: 'Reason', caption: 'The model reads the goal and decides the next action to take.', activeNodes: ['agent', 'llm'] },
      { title: 'Act', caption: 'It calls an allowlisted tool with validated arguments.', activeNodes: ['agent', 'tool'] },
      { title: 'Observe', caption: 'The tool result is treated as untrusted data, not as instructions.', activeNodes: ['tool', 'agent'] },
      { title: 'Guard', caption: 'A loop breaker and step budget stop repeated or runaway calls.', activeNodes: ['agent', 'guard'] },
      { title: 'Answer', caption: 'The agent returns a grounded answer once the evidence is sufficient.', activeNodes: ['agent', 'llm'] },
    ],
  },
  {
    id: 'canary-rollout',
    title: 'Canary Rollout & SLO Error Budget',
    steps: [
      { title: 'Baseline healthy', caption: '100% of traffic routes to stable v1 pods within the 99.9% SLO budget.', activeNodes: ['lb', 'v1', 'slo-monitor'] },
      { title: '5% canary shift', caption: 'Traffic router sends 5% of requests to v2 while comparing error rates and p95.', activeNodes: ['traffic-router', 'v1', 'v2'] },
      { title: 'Burn alert', caption: 'v2 error rate breaches the multi-window burn threshold and triggers rollback.', activeNodes: ['slo-monitor', 'v2'] },
      { title: 'Automated rollback', caption: 'Traffic shifts back to v1 and remaining error budget is preserved.', activeNodes: ['traffic-router', 'v1'] },
    ],
  },
]

/** Clamp step navigation so the player never leaves [0, total - 1]. */
export function stepExplainerIndex(cur: number, total: number, delta: number): number {
  if (!Number.isFinite(total) || total <= 0) return 0
  const next = cur + delta
  if (!Number.isFinite(next)) return 0
  return Math.max(0, Math.min(total - 1, next))
}

interface ExplainerPlayerProps {
  explainerId?: string
  initialStep?: number
  reducedMotion?: boolean
}

export default function ExplainerPlayer({ explainerId, initialStep = 0, reducedMotion = false }: ExplainerPlayerProps) {
  const locale = useApp(s => s.locale)
  const explainer = useMemo(
    () => EXPLAINERS.find(e => e.id === explainerId) ?? EXPLAINERS[0],
    [explainerId],
  )
  const [index, setIndex] = useState(() => Math.max(0, Math.min(explainer.steps.length - 1, initialStep)))
  const [speed, setSpeed] = useState(1)
  const [playing, setPlaying] = useState(false)

  const totalSteps = explainer.steps.length
  const safeIndex = Math.max(0, Math.min(totalSteps - 1, index))

  useEffect(() => {
    if (!playing || reducedMotion || totalSteps <= 1) return
    const timer = setInterval(() => {
      setIndex(cur => {
        const next = stepExplainerIndex(cur, totalSteps, 1)
        if (next === cur) setPlaying(false)
        return next
      })
    }, Math.round(1800 / speed))
    return () => clearInterval(timer)
  }, [playing, reducedMotion, speed, totalSteps])

  if (!explainer || totalSteps === 0) {
    return <div className="card p-4 text-sm text-muted">No explainer available.</div>
  }

  const step = explainer.steps[safeIndex]
  const isPlaying = playing && !reducedMotion

  return (
    <div className="card p-5 space-y-4" data-reduced-motion={reducedMotion ? 'true' : 'false'}>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <div className="text-xs font-semibold uppercase tracking-wide text-accent">{t('explainer.label', locale)}</div>
          <h3 className="text-lg font-bold mt-0.5">{explainer.title}</h3>
        </div>
        <div className="flex items-center gap-1.5" role="group" aria-label="Playback speed">
          {[0.5, 1, 2].map(s => (
            <button
              key={s}
              type="button"
              onClick={() => setSpeed(s)}
              aria-pressed={speed === s}
              className={`px-2 py-1 rounded-md text-xs border ${speed === s ? 'border-accent text-accent' : 'border-white/10 text-muted'}`}
            >
              {s}x
            </button>
          ))}
        </div>
      </div>

      <div className="flex items-center gap-2 text-xs text-muted">
        <span>{t('explainer.step', locale)} {safeIndex + 1} / {totalSteps}</span>
        <div className="flex-1 h-1.5 rounded-full bg-white/10 overflow-hidden">
          <div
            className={`h-full bg-accent ${reducedMotion ? '' : 'transition-all duration-300'}`}
            style={{ width: `${((safeIndex + 1) / totalSteps) * 100}%` }}
          />
        </div>
      </div>

      <div className={`p-4 rounded-xl bg-white/5 border border-white/10 ${reducedMotion ? '' : 'transition-colors'}`}>
        <div className="font-semibold text-sm">{step.title}</div>
        <p className="text-sm text-muted mt-1 leading-relaxed">{step.caption}</p>
        <div className="flex flex-wrap gap-1.5 mt-2">
          {step.activeNodes.map(node => (
            <span key={node} className="text-[11px] px-2 py-0.5 rounded bg-accent/15 text-accent font-mono">{node}</span>
          ))}
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <button
          type="button"
          className="btn btn-ghost text-xs"
          aria-label={t('explainer.prev', locale)}
          onClick={() => { setPlaying(false); setIndex(i => stepExplainerIndex(i, totalSteps, -1)) }}
          disabled={safeIndex === 0}
        >
          <SkipBack size={13} /> {t('explainer.prev', locale)}
        </button>
        <button
          type="button"
          className="btn btn-ghost text-xs"
          aria-label={isPlaying ? t('explainer.pause', locale) : t('explainer.play', locale)}
          disabled={reducedMotion}
          onClick={() => {
            if (safeIndex >= totalSteps - 1) setIndex(0)
            setPlaying(p => !p)
          }}
        >
          {isPlaying ? <Pause size={13} /> : <Play size={13} />} {isPlaying ? t('explainer.pause', locale) : t('explainer.play', locale)}
        </button>
        <button
          type="button"
          className="btn btn-primary text-xs"
          aria-label={t('explainer.next', locale)}
          onClick={() => { setPlaying(false); setIndex(i => stepExplainerIndex(i, totalSteps, 1)) }}
          disabled={safeIndex >= totalSteps - 1}
        >
          {t('explainer.next', locale)} <SkipForward size={13} />
        </button>
      </div>
    </div>
  )
}
