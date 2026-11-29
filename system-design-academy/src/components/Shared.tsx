import { Link } from 'react-router-dom'
import { PROBLEMS, TRACKS, TRACK_BADGE } from '../content'
import type { TrackId } from '../content/types'
import { useApp } from '../store'

export function TrackBadge({ track }: { track: TrackId }) {
  const b = TRACK_BADGE[track]
  return <span className={`chip text-[11px] ${b.cls}`}>{b.short}</span>
}

export function TrackTabs({ value, onChange }: { value: TrackId; onChange: (t: TrackId) => void }) {
  return (
    <div className="inline-flex flex-wrap max-w-full p-1 rounded-2xl border border-line bg-surface gap-1">
      {TRACKS.map(t => (
        <button key={t.id} type="button" aria-pressed={value === t.id} onClick={() => onChange(t.id)} className={`px-3 sm:px-4 py-1.5 rounded-full text-sm font-medium ${value === t.id ? 'bg-accent text-accent-fg' : 'text-muted hover:text-fg'}`}>
          {t.short}
        </button>
      ))}
    </div>
  )
}

export function Popular({ track }: { track?: TrackId } = {}) {
  const { best } = useApp()
  const tiers = [
    { k: 'gold', title: 'Most asked', cls: 'from-amber-300/30' },
    { k: 'silver', title: 'Commonly asked', cls: 'from-slate-300/30' },
    { k: 'bronze', title: 'Frequently asked', cls: 'from-orange-400/30' },
  ] as const
  return (
    <div className="space-y-4">
      {tiers.map(t => {
        const ps = PROBLEMS.filter(p => p.popular === t.k && (!track || p.track === track))
        if (!ps.length) return null
        return (
          <div key={t.k} className={`card p-3 bg-gradient-to-b ${t.cls} to-transparent`}>
            <div className="text-sm font-semibold mb-2 capitalize">{t.k === 'gold' ? '🥇' : t.k === 'silver' ? '🥈' : '🥉'} {t.title}</div>
            <div className="space-y-1.5">{ps.map(p => (
              <Link key={p.id} to={`/problems/${p.buildId}`} className="block rounded-md px-3 py-2 bg-surface border border-line hover:border-accent">
                <div className="text-sm font-medium">Design {p.title}{best[p.id] != null && <span className="text-ok"> ✓</span>}</div>
                <div className="text-[11px] font-mono flex items-center gap-1.5">
                  <span className="text-accent">{p.buildId}</span>
                  <span>·</span>
                  <span className={`lvl-${p.level} uppercase`}>{p.level}</span>
                  <span>· {p.minutes} min</span>
                </div>
              </Link>))}</div>
          </div>
        )
      })}
    </div>
  )
}
