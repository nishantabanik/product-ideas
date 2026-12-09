import { useMemo, useState } from 'react'
import { CheckCircle2, ShieldQuestion, XCircle } from 'lucide-react'
import type { InterviewPhaseId } from '../../ai/interviewer'
import type { SimResult } from '../../sim/engine'
import { buildAdversarialChallenge, scoreAdversarialDefense, type TargetLevel, type TargetRole } from './rubric'

const ROLES: TargetRole[] = ['Cloud SA', 'Platform SA', 'AI SA', 'FDE', 'Inference', 'AI Infra']
const LEVELS: TargetLevel[] = ['L4/L5 Engineer', 'L6 Senior/Staff', 'L7 Principal/Architect']
const PHASES: { id: InterviewPhaseId; label: string }[] = [
  { id: 'clarify', label: '1. Clarify' },
  { id: 'high-level', label: '2. Architecture' },
  { id: 'deep-dive', label: '3. Deep Dive' },
  { id: 'scale-bottlenecks', label: '4. Scale' },
  { id: 'reliability', label: '5. Failure Modes' },
  { id: 'wrap-up', label: '6. Cost & Wrap-Up' },
]

export default function AdversarialRubricPanel({
  simResult,
  onSendToCoach,
}: {
  simResult?: SimResult
  onSendToCoach?: (prompt: string) => void
}) {
  const [role, setRole] = useState<TargetRole>('Cloud SA')
  const [level, setLevel] = useState<TargetLevel>('L6 Senior/Staff')
  const [phase, setPhase] = useState<InterviewPhaseId>('deep-dive')
  const [defense, setDefense] = useState('')
  const [graded, setGraded] = useState<ReturnType<typeof scoreAdversarialDefense> | null>(null)

  const challenge = useMemo(
    () => buildAdversarialChallenge(phase, role, level, simResult),
    [phase, role, level, simResult],
  )

  return (
    <details className="card p-3 mb-3 text-xs">
      <summary className="cursor-pointer font-semibold flex items-center gap-2">
        <ShieldQuestion size={15} className="text-accent" />
        L4–L7 Adversarial Rubric Challenge ({role} · {level})
      </summary>
      <div className="mt-3 space-y-3">
        <div className="flex flex-wrap gap-2">
          <select aria-label="Target role" value={role} onChange={e => { setRole(e.target.value as TargetRole); setGraded(null) }} className="bg-surface-2 border border-line rounded px-2 py-1">
            {ROLES.map(r => <option key={r} value={r}>{r}</option>)}
          </select>
          <select aria-label="Target level" value={level} onChange={e => { setLevel(e.target.value as TargetLevel); setGraded(null) }} className="bg-surface-2 border border-line rounded px-2 py-1">
            {LEVELS.map(l => <option key={l} value={l}>{l}</option>)}
          </select>
          <select aria-label="Rubric stage" value={phase} onChange={e => { setPhase(e.target.value as InterviewPhaseId); setGraded(null) }} className="bg-surface-2 border border-line rounded px-2 py-1">
            {PHASES.map(p => <option key={p.id} value={p.id}>{p.label}</option>)}
          </select>
        </div>

        <div className="p-2.5 rounded bg-surface-2 border border-line font-medium text-sm">
          {challenge.question}
        </div>

        <textarea
          rows={2}
          value={defense}
          onChange={e => { setDefense(e.target.value); setGraded(null) }}
          placeholder="Defend with numbers, explicit trade-off (X over Y because...), and failure recovery..."
          className="w-full bg-bg border border-line rounded p-2 text-xs"
        />

        <div className="flex flex-wrap items-center gap-2">
          <button type="button" onClick={() => setGraded(scoreAdversarialDefense(defense, level))} className="btn btn-primary !py-1 text-xs">
            Grade Defense (Offline)
          </button>
          {onSendToCoach && (
            <button type="button" onClick={() => onSendToCoach(`Challenge me on: ${challenge.question}\nMy answer: ${defense || '(help me structure this)'}`)} className="btn btn-ghost !py-1 text-xs">
              Ask AI Coach
            </button>
          )}
          {graded && (
            <span className={`ml-auto font-mono font-semibold flex items-center gap-1 ${graded.passed ? 'text-good' : 'text-warn'}`}>
              {graded.passed ? <CheckCircle2 size={14} /> : <XCircle size={14} />}
              {graded.score}/100
            </span>
          )}
        </div>
        {graded && graded.feedback.length > 0 && (
          <ul className="list-disc pl-4 text-muted space-y-0.5">
            {graded.feedback.map(f => <li key={f}>{f}</li>)}
          </ul>
        )}
      </div>
    </details>
  )
}
