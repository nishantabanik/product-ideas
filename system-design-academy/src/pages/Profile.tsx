import { useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { BADGES, LEAGUES, LEVEL, leagueFor, useApp } from '../store'
import { PROBLEMS, GUIDES } from '../content'
import { ProfileBottomSlot, ProfileTopSlot } from '../components/ProfileExtensions'
import { apiClient, type LeaderboardEntry } from '../services/apiClient'

const BOTS = ['Ada', 'Linus', 'Grace', 'Ken', 'Barbara', 'Leslie', 'Werner', 'Margaret', 'Jeff', 'Sanjay', 'Kelsey', 'Charity']

export default function Profile() {
  const s = useApp()
  const lv = LEVEL(s.xp)
  const league = leagueFor(s.xp)

  const [liveEntries, setLiveEntries] = useState<LeaderboardEntry[]>([])
  const [leagueView, setLeagueView] = useState<'live' | 'local'>('live')

  useEffect(() => {
    apiClient
      .leaderboard()
      .then(r => setLiveEntries(r.entries))
      .catch(() => {})
  }, [])

  // deterministic weekly rivals: seeded by week key
  const board = useMemo(() => {
    let seed = [...s.week].reduce((a, c) => a + c.charCodeAt(0), 0)
    const rnd = () => (seed = (seed * 9301 + 49297) % 233280) / 233280
    const bots = BOTS.map(n => ({ name: n, xp: Math.round(rnd() * 400 + 20), me: false }))
    return [...bots, { name: 'You', xp: s.weekXp, me: true }].sort((a, b) => b.xp - a.xp)
  }, [s.week, s.weekXp])

  const showLive = liveEntries.length > 0 && leagueView === 'live'
  const days = Array.from({ length: 26 * 7 }, (_, i) => { const d = new Date(Date.now() - (26 * 7 - 1 - i) * 864e5).toISOString().slice(0, 10); return { d, n: s.activity[d] ?? 0 } })
  const solved = Object.values(s.best).filter(v => v >= 70).length
  const chapters = GUIDES.reduce((a, g) => a + g.chapters.length, 0)
  const dailyGoal = 3, today = s.activity[new Date().toISOString().slice(0, 10)] ?? 0
  return (
    <div className="max-w-6xl mx-auto px-4 py-8 space-y-6">
      <ProfileTopSlot xp={s.xp} streak={s.streak} solved={solved} />
      <div className="grid md:grid-cols-4 gap-4">
        <div className="card p-5"><div className="chip w-fit">Level</div><div className="text-4xl font-bold text-accent mt-2">{lv.lvl}</div><div className="h-1.5 bg-line rounded mt-2"><div className="h-full bg-accent rounded" style={{ width: `${lv.pct * 100}%` }} /></div><div className="text-xs text-muted mt-1">{s.xp} / {lv.next} XP</div></div>
        <div className="card p-5"><div className="chip w-fit">Streak</div><div className="text-4xl font-bold text-orange-500 mt-2">🔥 {s.streak}</div><div className="text-xs text-muted mt-1">🧊 {s.freezes} freeze(s) · <button className="text-accent" onClick={s.buyFreeze}>buy for 200 XP</button></div></div>
        <div className="card p-5"><div className="chip w-fit">Daily goal</div><div className="text-4xl font-bold mt-2">{Math.min(today, dailyGoal)}/{dailyGoal}</div><div className="text-xs text-muted mt-1">activities today</div></div>
        <div className="card p-5"><div className="chip w-fit">League</div><div className="text-3xl font-bold mt-2">{league}</div><div className="text-xs text-muted mt-1">{LEAGUES.indexOf(league) + 1} of {LEAGUES.length} · every 600 XP promotes</div></div>
      </div>
      <div className="card p-5"><div className="font-semibold mb-3">Activity</div>
        <div className="grid grid-flow-col grid-rows-7 gap-1 w-fit">{days.map(x => <div key={x.d} title={`${x.d}: ${x.n}`} className="w-3 h-3 rounded-sm" style={{ background: x.n ? `color-mix(in oklab, var(--accent) ${Math.min(100, 25 + x.n * 15)}%, transparent)` : 'var(--surface-2)' }} />)}</div>
        <div className="flex gap-6 text-sm mt-4 font-mono"><span>{solved}/{PROBLEMS.length} solved</span><span>{Object.keys(s.chaptersRead).length}/{chapters} chapters</span><span>{Object.values(s.quiz).filter(Boolean).length} quizzes right</span></div></div>
      <div className="grid md:grid-cols-2 gap-4">
        <div className="card p-5">
          <div className="flex items-center justify-between gap-2 mb-3">
            <div className="font-semibold">This week's {league} league</div>
            {liveEntries.length > 0 && (
              <div className="flex gap-1">
                <button type="button" onClick={() => setLeagueView('live')} className={`btn text-[11px] py-0.5 px-2 ${showLive ? 'btn-primary' : 'btn-ghost'}`}>Live Opt-In</button>
                <button type="button" onClick={() => setLeagueView('local')} className={`btn text-[11px] py-0.5 px-2 ${!showLive ? 'btn-primary' : 'btn-ghost'}`}>Local Rivals</button>
              </div>
            )}
          </div>
          {showLive ? (
            <>
              {liveEntries.map((e, i) => {
                const isMe = Boolean(s.auth.user?.handle && s.auth.user.handle === e.handle)
                return (
                  <div key={e.handle} className={`flex items-center gap-3 py-1.5 px-2 rounded ${isMe ? 'bg-accent/15 font-semibold' : ''}`}>
                    <span className="w-6 font-mono text-muted">{e.rank ?? i + 1}</span>
                    <Link to={`/u/${e.handle}`} className="hover:underline">{e.displayName}</Link>
                    <span className="text-xs text-muted">@{e.handle}</span>
                    <span className="ml-auto font-mono text-sm">{e.weekXp} XP</span>
                    {i < 3 && <span>⬆</span>}
                  </div>
                )
              })}
              <div className="text-xs text-muted mt-2">Showing live opted-in weekly league rankings.</div>
            </>
          ) : (
            <>
              {board.map((b, i) => <div key={b.name} className={`flex items-center gap-3 py-1.5 px-2 rounded ${b.me ? 'bg-accent/15 font-semibold' : ''}`}><span className="w-6 font-mono text-muted">{i + 1}</span><span>{b.name}</span><span className="ml-auto font-mono text-sm">{b.xp} XP</span>{i < 3 && <span>⬆</span>}</div>)}
              <div className="text-xs text-muted mt-2">Local-only v1: rivals are simulated offline. Sign in &amp; opt in above to join live weekly leagues.</div>
            </>
          )}
        </div>
        <div className="card p-5"><div className="font-semibold mb-3">Badges</div>
          <div className="grid grid-cols-3 gap-3">{BADGES.map(b => (
            <div key={b.id} className={`text-center p-3 rounded-lg border border-line ${s.badges[b.id] ? '' : 'opacity-35 grayscale'}`} title={b.desc}><div className="text-3xl">{b.icon}</div><div className="text-xs font-semibold mt-1">{b.name}</div><div className="text-[10px] text-muted">{b.desc}</div></div>))}</div></div>
      </div>
      <ProfileBottomSlot xp={s.xp} streak={s.streak} solved={solved} />
    </div>
  )
}
