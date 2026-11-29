import { Link } from 'react-router-dom'
import { ArrowRight, Bot, Gauge, Layers, Skull, Timer, Trophy } from 'lucide-react'
import { GUIDES, PROBLEMS, TRACKS } from '../content'
import DesignCanvas from '../components/DesignCanvas'

const demo = {
  nodes: [
    { id: 'c', type: 'web-client', x: 0, y: 120, replicas: 1 },
    { id: 'cdn', type: 'cdn', x: 230, y: 0, replicas: 1 },
    { id: 'lb', type: 'load-balancer', x: 230, y: 160, replicas: 1 },
    { id: 'app', type: 'app-server', x: 460, y: 160, replicas: 4 },
    { id: 'r', type: 'redis', x: 690, y: 80, replicas: 1 },
    { id: 'db', type: 'postgres', x: 920, y: 160, replicas: 1 },
  ],
  edges: [['c', 'cdn'], ['c', 'lb'], ['lb', 'app'], ['app', 'r'], ['r', 'db']] as [string, string][],
}

export default function Home() {
  const playable = PROBLEMS.filter(p => p.playable).length
  const chapters = GUIDES.reduce((s, g) => s + g.chapters.length, 0)
  const features = [
    { icon: Layers, t: 'Real component canvas', d: '80+ generic and cloud components with replicas, capacity, latency and monthly cost. Not boxes with labels.' },
    { icon: Gauge, t: 'Live capacity simulator', d: 'Every change re-runs the traffic model: utilisation, p95, cost and score update instantly.' },
    { icon: Skull, t: 'Chaos & load testing', d: 'Crank traffic to 3× or kill a random node and watch your design hold or crumble.' },
    { icon: Bot, t: 'AI coach', d: 'Bring OpenAI, Anthropic, Gemini, OpenRouter or a local model. The coach sees your canvas.' },
    { icon: Timer, t: 'Interview mode', d: '45-minute timer, no hints, no solution peeking. Just like the real loop.' },
    { icon: Trophy, t: 'Streaks, XP, leagues, badges', d: 'Daily goals and a league ladder keep the habit going.' },
  ]
  return (
    <div>
      <section className="max-w-[1400px] mx-auto px-4 pt-16 pb-10 grid lg:grid-cols-[1fr_1.2fr] gap-10 items-center">
        <div>
          <span className="chip">Free · local-first · no sign-up</span>
          <h1 className="text-5xl md:text-6xl font-bold leading-[1.05] mt-4">Don't draw systems.<br /><span className="text-accent">Run them.</span></h1>
          <p className="text-lg text-muted mt-5 max-w-xl">Learn system design from first principles, then prove it: every design you build is pushed through a capacity, latency and cost simulator, the way a real design review would.</p>
          <div className="flex flex-wrap gap-3 mt-8">
            <Link to="/roadmaps" className="btn btn-primary">Start the roadmap <ArrowRight size={16} /></Link>
            <Link to="/roadmaps?view=role" className="btn btn-ghost">Role roadmaps</Link>
            <Link to="/problems" className="btn btn-ghost">Browse {PROBLEMS.length} problems</Link>
          </div>
          <div className="flex flex-wrap gap-8 mt-10 font-mono text-sm">
            <div><div className="text-2xl text-accent font-bold">{TRACKS.length}</div>tracks</div>
            <div><div className="text-2xl text-accent font-bold">{GUIDES.length}</div>guides</div>
            <div><div className="text-2xl text-accent font-bold">{chapters}</div>chapters</div>
            <div><div className="text-2xl text-accent font-bold">{playable}</div>simulated labs</div>
          </div>
        </div>
        <div className="card h-[440px] overflow-hidden"><DesignCanvas initial={demo} paletteSlot={() => null} /></div>
      </section>
      <section className="max-w-[1400px] mx-auto px-4 py-16">
        <h2 className="text-3xl font-bold text-center mb-10">Built for engineers who learn by <span className="text-accent">breaking things</span></h2>
        <div className="grid md:grid-cols-3 gap-4">{features.map(f => (
          <div key={f.t} className="card p-5"><f.icon className="text-accent" /><div className="font-semibold mt-3">{f.t}</div><div className="text-sm text-muted mt-1">{f.d}</div></div>
        ))}</div>
      </section>
      <section className="max-w-[1400px] mx-auto px-4 pb-20 grid sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5 gap-4">
        {TRACKS.map(t => {
          const guideCount = GUIDES.filter(g => g.track === t.id).length
          const problemCount = PROBLEMS.filter(p => p.track === t.id).length
          const isEmpty = guideCount === 0 && problemCount === 0
          return (
            <Link to={`/roadmaps?track=${t.id}`} key={t.id} className="card p-6 hover:border-accent flex flex-col">
              <div className="chip w-fit">{isEmpty ? 'Coming soon · Track scaffold ready' : `${guideCount} guides · ${problemCount} problems`}</div>
              <div className="text-xl font-semibold mt-3">{t.name}</div>
              <div className="text-accent text-sm mt-auto pt-4 flex items-center gap-1">Open roadmap <ArrowRight size={14} /></div>
            </Link>
          )
        })}
      </section>
      <footer className="border-t border-line py-6 text-center text-xs text-muted">System Design Academy · progress is stored only in this browser</footer>
    </div>
  )
}
