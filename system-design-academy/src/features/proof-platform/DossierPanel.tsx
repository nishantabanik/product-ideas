import { Link } from 'react-router-dom'
import { Award, Compass, FileText, Flame } from 'lucide-react'
import { useApp } from '../../store'

export default function DossierPanel({ solvedCount, handle }: { solvedCount: number; handle: string }) {
  const { badges, xp } = useApp()
  const hasCoachBadge = Boolean(badges['ai-coach'])
  return (
    <section className="card p-4 space-y-3 border-accent/40">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <Award className="text-accent" size={18} />
          <h2 className="font-semibold text-sm">Verified Architecture Dossier (@{handle})</h2>
        </div>
        <span className="chip font-mono text-[11px]">{xp} XP · {solvedCount} Designs Verified</span>
      </div>
      <div className="grid sm:grid-cols-3 gap-2 text-xs">
        <div className="card p-2.5 bg-surface-2/40">
          <div className="text-muted">Chaos Survival</div>
          <div className="font-semibold mt-0.5 flex items-center gap-1">
            <Flame size={13} className="text-bad" /> War Room Ready
          </div>
        </div>
        <div className="card p-2.5 bg-surface-2/40">
          <div className="text-muted">L1–L7 Drills</div>
          <div className="font-semibold mt-0.5 flex items-center gap-1">
            <Compass size={13} className="text-accent" /> 21 Scenarios Active
          </div>
        </div>
        <div className="card p-2.5 bg-surface-2/40">
          <div className="text-muted">Adversarial Defense</div>
          <div className="font-semibold mt-0.5">{hasCoachBadge ? 'Coach Verified' : 'In Progress'}</div>
        </div>
      </div>
      <div className="flex flex-wrap gap-2">
        <Link to="/war-room" className="btn btn-ghost text-xs !py-1"><Flame size={13} className="text-bad" /> Run Chaos Proof</Link>
        <Link to="/drills" className="btn btn-ghost text-xs !py-1"><Compass size={13} /> Design Drills</Link>
        <Link to="/adr" className="btn btn-ghost text-xs !py-1"><FileText size={13} /> Write ADR</Link>
      </div>
    </section>
  )
}
