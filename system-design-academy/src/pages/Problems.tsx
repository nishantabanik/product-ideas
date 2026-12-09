import { useMemo, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { Bookmark, Building2, ChevronRight, Clock, Play, Shuffle } from 'lucide-react'
import { COMPANY_PACKS, PROBLEMS, TRACKS, companyPackById, problemById } from '../content'
import type { TrackId } from '../content/types'
import { useApp } from '../store'
import { Popular } from '../components/Shared'

export default function Problems() {
  const { best, lists } = useApp()
  const [sp, setSp] = useSearchParams()
  const company = sp.get('company') ?? 'all'
  const activePack = company !== 'all' ? companyPackById(company) : undefined
  const requestedTrack = sp.get('track')
  const track: 'all' | TrackId = requestedTrack && TRACKS.some(item => item.id === requestedTrack) ? requestedTrack as TrackId : 'all'
  const [section, setSection] = useState('all')
  const [level, setLevel] = useState('all')
  const [status, setStatus] = useState('all')
  const [list, setList] = useState('all')
  const [q, setQ] = useState('')
  const [onlyPlayable, setOnlyPlayable] = useState(false)
  const [openGroups, setOpenGroups] = useState<Record<string, boolean>>({})
  const sections = useMemo(() => [...new Set(PROBLEMS.filter(p => track === 'all' || p.track === track).map(p => p.section))], [track])
  const dailyPool = PROBLEMS.filter(p => p.playable && (track === 'all' || p.track === track))
  const daily = dailyPool[Math.floor(Date.now() / 864e5) % Math.max(1, dailyPool.length)]

  const baseList = useMemo(() => {
    if (!activePack) return PROBLEMS
    return activePack.problemIds.map(id => problemById(id)).filter((p): p is NonNullable<typeof p> => Boolean(p))
  }, [activePack])

  const rows = baseList.filter(p =>
    (track === 'all' || p.track === track) && (section === 'all' || p.section === section) && (level === 'all' || p.level === level) &&
    (!onlyPlayable || p.playable) && (list === 'all' || (lists[list] ?? []).includes(p.id)) &&
    (status === 'all' || (status === 'done' ? (best[p.id] ?? 0) >= 70 : status === 'tried' ? best[p.id] != null && best[p.id] < 70 : best[p.id] == null)) &&
    (!q || (p.title + ' ' + p.section + ' ' + p.id + ' ' + p.buildId + ' ' + p.fixId + ' ' + p.concepts.join(' ')).toLowerCase().includes(q.toLowerCase())))

  const sel = (v: string, set: (s: string) => void, opts: [string, string][]) => (
    <select value={v} onChange={e => set(e.target.value)} className="bg-surface border border-line rounded-md px-2 py-1.5 text-sm max-w-full min-w-0">{opts.map(([k, l]) => <option key={k} value={k}>{l}</option>)}</select>
  )
  const selectTrack = (id: 'all' | TrackId) => {
    setSection('all')
    const next = new URLSearchParams(sp)
    if (id === 'all') next.delete('track')
    else next.set('track', id)
    setSp(next, { replace: true })
  }
  const selectCompany = (id: string) => {
    const next = new URLSearchParams(sp)
    if (id === 'all') next.delete('company')
    else next.set('company', id)
    setSp(next, { replace: true })
  }
  const grouped = useMemo(() => {
    const map = new Map<string, typeof rows>()
    for (const p of rows) {
      const list = map.get(p.section) ?? []
      list.push(p)
      map.set(p.section, list)
    }
    return [...map.entries()]
  }, [rows])

  const isGroupOpen = (sec: string, idx: number) => {
    if (q.trim() || section !== 'all' || activePack) return true
    if (openGroups[sec] !== undefined) return openGroups[sec]
    return idx < 2
  }

  const toggleAllGroups = (open: boolean) => {
    const next: Record<string, boolean> = {}
    for (const [sec] of grouped) next[sec] = open
    setOpenGroups(next)
  }

  return (
    <div className="max-w-[1400px] mx-auto px-4 py-8 grid lg:grid-cols-[1fr_320px] gap-6 overflow-x-hidden">
      <div className="min-w-0">
        {daily && <Link to={`/problems/${daily.buildId}`} className="card p-4 mb-4 flex flex-wrap items-center gap-3 hover:border-accent">
          <span className="chip text-accent">Daily challenge</span><span className="font-mono text-xs text-muted">{daily.buildId}</span><span className="font-semibold">{daily.title}</span><span className="text-xs text-muted">+bonus XP</span><Play size={16} className="ml-auto text-accent" /></Link>}

        <div className="mb-4">
          <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-muted mb-2">
            <Building2 size={14} className="text-accent" /> Company interview packs
          </div>
          <div className="flex flex-wrap gap-1.5">
            <button onClick={() => selectCompany('all')} className={`px-3 py-1.5 rounded-full text-xs font-medium border ${!activePack ? 'border-accent bg-accent text-accent-fg' : 'border-line bg-surface text-muted hover:text-fg'}`}>
              All companies
            </button>
            {COMPANY_PACKS.map(pack => {
              const solvedCount = pack.problemIds.filter(pid => (best[pid] ?? 0) >= 70).length
              return (
                <button key={pack.id} onClick={() => selectCompany(pack.id)} className={`px-3 py-1.5 rounded-full text-xs font-medium border flex items-center gap-1.5 ${activePack?.id === pack.id ? 'border-accent bg-accent text-accent-fg' : 'border-line bg-surface text-muted hover:text-fg'}`}>
                  <span>{pack.name}</span>
                  <span className="font-mono text-[10px] opacity-80">{solvedCount}/{pack.problemIds.length}</span>
                </button>
              )
            })}
          </div>
        </div>

        {activePack && (
          <div className="card p-4 mb-4 border-accent/40 space-y-3">
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="text-lg font-bold text-accent">{activePack.name} Interview Pack</h2>
              <span className="chip text-xs">{activePack.problemIds.length} curated problems</span>
            </div>
            <p className="text-sm text-muted">{activePack.tagline}</p>
            <div className="flex flex-wrap gap-1.5">
              {activePack.focusSkills.map(skill => (
                <span key={skill} className="text-[11px] font-mono px-2 py-0.5 rounded bg-surface-2 border border-line">{skill}</span>
              ))}
            </div>
            <div className="grid sm:grid-cols-3 gap-2 pt-1">
              {activePack.loopStages.map(stage => (
                <div key={stage.stage} className="rounded-lg border border-line bg-surface-2 p-2.5">
                  <div className="flex items-center justify-between text-xs font-semibold">
                    <span>{stage.stage}</span>
                    <span className="font-mono text-muted flex items-center gap-1"><Clock size={11} />{stage.durationMin}m</span>
                  </div>
                  <div className="text-[11px] text-muted mt-1">{stage.focus}</div>
                </div>
              ))}
            </div>
          </div>
        )}

        <div className="flex flex-wrap gap-2 mb-4 items-center">
          <input value={q} onChange={e => setQ(e.target.value)} placeholder="Search title, SSA0001, FTS0001…" className="bg-surface border border-line rounded-md px-3 py-1.5 text-sm w-full sm:w-60 min-w-0" />
          {sel(track, t => selectTrack(t as 'all' | TrackId), [['all', 'All tracks'], ...TRACKS.map(t => [t.id, t.short] as [string, string])])}
          {sel(section, setSection, [['all', 'All sections'], ...sections.map(s => [s, s] as [string, string])])}
          {sel(level, setLevel, [['all', 'Any level'], ['easy', 'Easy'], ['medium', 'Medium'], ['hard', 'Hard']])}
          {sel(status, setStatus, [['all', 'Any status'], ['todo', 'Not started'], ['tried', 'In progress'], ['done', 'Solved']])}
          {sel(list, setList, [['all', 'All lists'], ...Object.keys(lists).map(l => [l, l] as [string, string])])}
          <label className="text-sm flex items-center gap-1"><input type="checkbox" checked={onlyPlayable} onChange={e => setOnlyPlayable(e.target.checked)} /> Simulated only</label>
          <button onClick={() => { const r = rows[Math.floor(Math.random() * rows.length)]; if (r) location.assign(`/problems/${r.buildId}`) }} className="btn btn-ghost !py-1.5"><Shuffle size={14} />Random</button>
          <button type="button" onClick={() => toggleAllGroups(true)} className="btn btn-ghost !py-1.5 text-xs">Expand all</button>
          <button type="button" onClick={() => toggleAllGroups(false)} className="btn btn-ghost !py-1.5 text-xs">Collapse all</button>
          <span className="text-xs text-muted ml-auto">{rows.length} problems · {grouped.length} groups</span>
        </div>
        <div className="space-y-3">
          {grouped.map(([sec, items], idx) => {
            const open = isGroupOpen(sec, idx)
            const solvedInGroup = items.filter(p => (best[p.id] ?? 0) >= 70).length
            return (
              <div key={sec} className="card overflow-hidden">
                <button
                  type="button"
                  onClick={() => setOpenGroups(prev => ({ ...prev, [sec]: !open }))}
                  className="w-full flex items-center gap-3 px-4 py-3 text-left hover:bg-surface-2/60 transition"
                >
                  <ChevronRight size={16} className={`text-muted transition ${open ? 'rotate-90 text-accent' : ''}`} />
                  <span className="font-semibold text-sm flex-1">{sec}</span>
                  <span className="chip font-mono text-[11px]">{solvedInGroup}/{items.length} solved</span>
                </button>
                {open && (
                  <div className="divide-y divide-line border-t border-line">
                    {items.map(p => (
                      <Link key={p.id} to={`/problems/${p.buildId}`} className="flex items-center gap-4 px-4 py-2.5 hover:bg-surface-2">
                        <span className={`w-16 text-xs font-mono uppercase lvl-${p.level}`}>● {p.level}</span>
                        <div className="hidden md:flex items-center gap-1.5 font-mono text-[11px] shrink-0">
                          <span className="px-1.5 py-0.5 rounded bg-surface-2 text-accent">{p.buildId}</span>
                          <span className="px-1.5 py-0.5 rounded bg-surface-2 text-muted">{p.fixId}</span>
                        </div>
                        <div className="flex-1 min-w-0">
                          <div className="font-medium text-sm truncate">{p.title} {(best[p.id] ?? 0) >= 70 && <span className="text-ok">✓</span>}</div>
                        </div>
                        {(lists.Favorites ?? []).includes(p.id) && <Bookmark size={14} className="text-accent" fill="currentColor" />}
                        <span className="text-xs text-muted hidden sm:block">{p.playable ? 'Simulated' : 'Sketch'}</span>
                        <span className="font-mono text-xs w-14 text-right">{best[p.id] != null ? `${best[p.id]}/100` : `${p.minutes} min`}</span>
                      </Link>
                    ))}
                  </div>
                )}
              </div>
            )
          })}
        </div>
      </div>
      <Popular track={track === 'all' ? undefined : track} />
    </div>
  )
}
