import { useMemo, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { GUIDES, guideForProblem, hasReviewableFix, problemById } from '../content'
import type { AutoSrsCard, Problem } from '../content/types'
import { chapterPractice } from '../content/coverage/chapter-practice'
import { useApp } from '../store'
import { ScenarioPractice } from './ScenarioPractice'

type GlossaryCard = { id: string; guide: string; track: string; term: string; def: string; kind: 'term' }
type FailedCard = AutoSrsCard & { kind: 'failed' }
type ReviewCard = GlossaryCard | FailedCard

const SESSION_SIZE = 3
const TRACK_LABELS: { id: string; label: string }[] = [
  { id: 'all', label: 'All tracks' },
  { id: 'software', label: 'System Design' },
  { id: 'ml', label: 'ML / AI' },
  { id: 'llm', label: 'LLM / GenAI' },
  { id: 'agentic', label: 'Agentic AI' },
  { id: 'cloud', label: 'Cloud & Platform' },
  { id: 'security', label: 'Security' },
]
const CACHE_CHECK = 'r2'
const CACHING_DIAGNOSES: Partial<Record<string, string>> = {
  r1: 'Trace requests from the client and find the overloaded tier. Cache repeated public reads at the edge to reduce app load. Put Redis on the path from the app to Postgres so only read misses and writes reach the database.',
  r2: 'Place Redis between the app and Postgres. Serve repeat reads from Redis; forward read misses and writes to Postgres. This check counts cache components, so also check the wiring and database load after you resubmit.',
  r3: 'Compare the hottest component with the 90% limit. If the app is hot, offload repeated public reads at the edge. If Postgres is hot, check that reads reach Redis before the database.',
  r4: 'Check the number of replicas and the monthly cost. Offload repeated reads first, then resize the app tier and check that throughput and utilization still pass.',
  r5: 'Compare p95 with the target, then check for overloaded components. When a tier exceeds capacity, simulated queueing raises latency. Reduce repeated reads reaching that tier, then rerun the check.',
  r6: 'Trace the arrows from the client through the application server, Redis, and Postgres. Redis sitting off to the side does not put it on the request path.',
}

export default function Flashcards() {
  const [params] = useSearchParams()
  const requested = params.get('problem') ?? (params.get('focus') === 'caching' ? 'SSA0021' : null)
  const problem = requested ? problemById(requested) : undefined
  const lab = problem && hasReviewableFix(problem) ? problem : undefined
  const practice = chapterPractice(params.get('chapter'))
  const checkpoint = practice?.kind === 'reuse' && practice.problem.id === lab?.id ? practice : undefined
  const scenario = params.get('scenario')
  if (scenario) return <ScenarioPractice key={scenario} id={scenario} review />
  return <Review key={checkpoint?.fixUrl ?? lab?.id ?? 'all'} lab={lab} checkpoint={checkpoint} />
}

/** Review guide terms and failed lab checks with one local Leitner schedule. */
function Review({ lab, checkpoint }: { lab?: Problem; checkpoint?: Extract<ReturnType<typeof chapterPractice>, { kind: 'reuse' }> }) {
  const caching = lab?.id === 'SSA0021'
  const { notes, setNote, award, srsAutoCards, lastFailedChecks } = useApp()
  const [filter, setFilter] = useState<'all' | 'terms' | 'failed'>('all')
  const [track, setTrack] = useState('all')
  const [shortSession, setShortSession] = useState(true)
  const [confidence, setConfidence] = useState<'sure' | 'unsure' | null>(null)
  const [flip, setFlip] = useState(false)
  const [now, setNow] = useState(() => Date.now())
  const [reviewed, setReviewed] = useState<string[]>([])

  const terms = useMemo<GlossaryCard[]>(
    () => GUIDES.flatMap(g => g.chapters.flatMap(c =>
      c.blocks.flatMap(b => b.kind === 'terms'
        ? b.items.map(t => ({ id: `${g.slug}:${t.term}`, guide: g.title, track: g.track, term: t.term, def: t.def, kind: 'term' as const }))
        : [],
      ),
    )),
    [],
  )

  const state: Record<string, { box: number; due: number; term?: string; def?: string; confidentlyWrong?: boolean }> = useMemo(() => {
    try { return JSON.parse(notes.__srs ?? '{}') } catch { return {} }
  }, [notes.__srs])

  const failed = useMemo(() => {
    const byId = new Map<string, FailedCard>()
    for (const card of srsAutoCards) {
      byId.set(card.id, { ...card, kind: 'failed' as const })
    }
    for (const [id, entry] of Object.entries(state)) {
      if (!id.startsWith('fail:') || byId.has(id)) continue
      const parts = id.split(':')
      byId.set(id, {
        id,
        problemId: parts[1] ?? '',
        problemTitle: parts[1] ?? 'Lab',
        reqId: parts[2] ?? '',
        prompt: entry.term ?? id,
        answer: entry.def ?? 'Review requirement',
        box: entry.box ?? 0,
        due: entry.due ?? 0,
        createdAt: 0,
        kind: 'failed' as const,
      })
    }
    return [...byId.values()]
  }, [srsAutoCards, state])

  const filteredTerms = track === 'all' ? terms : terms.filter(t => t.track === track)
  const filteredFailed = track === 'all' ? failed : failed.filter(f => {
    const g = guideForProblem({ id: f.problemId, section: '' } as Problem)
    return g?.track === track
  })
  const allCards: ReviewCard[] = filter === 'failed' ? filteredFailed : filter === 'terms' ? filteredTerms : [...filteredFailed, ...filteredTerms]
  const due = allCards
    .filter(card => (state[card.id]?.due ?? ('due' in card ? card.due : 0)) <= now)
    .sort((a, b) => Number(Boolean(state[b.id]?.confidentlyWrong)) - Number(Boolean(state[a.id]?.confidentlyWrong)) || (a.kind === b.kind ? 0 : a.kind === 'failed' ? -1 : 1))
  const sessionDone = shortSession && reviewed.length >= SESSION_SIZE
  const card = sessionDone ? undefined : due.find(c => !shortSession || !reviewed.includes(c.id))

  const selectFilter = (next: 'all' | 'terms' | 'failed') => {
    setFilter(next)
    setFlip(false)
    setConfidence(null)
    setNow(Date.now())
  }

  const grade = (gradedCard: ReviewCard, ok: boolean, wasSure = confidence === 'sure') => {
    const clickNow = Date.now()
    const entry = state[gradedCard.id]
    const box = ok ? Math.min(5, (entry?.box ?? ('box' in gradedCard ? gradedCard.box : 0)) + 1) : 0
    const nextDue = box === 0 ? clickNow : clickNow + [0, 1, 3, 7, 14, 30][box] * 864e5
    const confidentlyWrong = !ok && wasSure
    const gradedEntry = lab ? { ...entry, box, due: nextDue, confidentlyWrong } : { box, due: nextDue, confidentlyWrong }
    setNote('__srs', JSON.stringify({ ...state, [gradedCard.id]: gradedEntry }))
    setFlip(false)
    setConfidence(null)
    setReviewed(ids => [...ids, gradedCard.id])
    setNow(clickNow)
    if (ok) award(2)
  }

  if (lab) {
    const guide = guideForProblem(lab)
    const mistakes = failed.filter(check => check.problemId === lab.id && (!checkpoint || check.reqId === checkpoint.requirement.id))
    const scheduledFor = (check: FailedCard) => state[check.id]?.due ?? check.due
    const dueMistakes = mistakes.filter(check => scheduledFor(check) <= now).sort((a, b) =>
      (caching ? Number(b.reqId === CACHE_CHECK) - Number(a.reqId === CACHE_CHECK) : 0) || scheduledFor(a) - scheduledFor(b),
    )
    const next = reviewed.length < SESSION_SIZE
      ? dueMistakes.find(check => !reviewed.includes(check.id))
      : undefined
    const latest = next && lastFailedChecks.find(check => check.problemId === lab.id && check.reqId === next.reqId)
    const requirement = next && lab.requirements?.find(check => check.id === next.reqId)
    const evidence = latest?.detail || (next?.answer === 'Review requirement' ? undefined : next?.answer)
    const emptyMessage = mistakes.length > 0
      ? `No ${caching ? 'caching ' : ''}mistakes are due right now.`
      : 'No failed checks recorded for this lab yet.'

    return (
      <div className="max-w-2xl mx-auto px-4 py-10">
        <h1 className="text-3xl font-bold">Review My Mistakes</h1>
        <p className="text-muted mt-2">{lab.section} · {lab.title} ({lab.id})</p>
        {checkpoint && <p className="text-sm mt-2">Chapter check: {checkpoint.requirement.text}</p>}
        <div className="mt-4 flex flex-wrap gap-2">
          <Link className="btn btn-ghost" to={`/problems/${lab.buildId}`}>Open source lab</Link>
          <Link className="btn btn-primary" to={checkpoint?.fixUrl ?? `/problems/${lab.fixId}`}>{mistakes.length ? 'Retry the fix' : 'Try the Fix challenge'}</Link>
          {checkpoint
            ? <Link className="btn btn-ghost" to={checkpoint.learnUrl}>Back to chapter</Link>
            : guide && <Link className="btn btn-ghost" to={`/learn/${guide.slug}`}>Read the guide</Link>}
          <Link className="btn btn-ghost" to="/flashcards">All review cards</Link>
        </div>
        {next ? (
          <section className="card mt-6 p-6 space-y-3" aria-labelledby="failed-check">
            <p className="text-sm text-muted" role="status">
              {dueMistakes.length} due · Up to {SESSION_SIZE} checks per session
              {reviewed.length > 0 && ` · ${reviewed.length} reviewed`}
            </p>
            <div className="chip">Failed lab check</div>
            <h2 className="text-xl font-semibold" id="failed-check">{requirement?.text ?? next.prompt}</h2>
            <p>{caching && next.reqId === CACHE_CHECK
              ? 'Where would you serve repeated reads, and which requests should still reach Postgres?'
              : 'What does this failure tell you, and what would you change before running the checks again?'}</p>
            <p className="text-sm text-muted">{evidence
              ? `Simulator evidence: ${evidence}`
              : 'The saved review schedule has no simulator details for this check.'}</p>
            <ReviewDiagnosis key={next.id} explanation={checkpoint?.diagnosis ?? (caching ? CACHING_DIAGNOSES[next.reqId] : undefined) ?? lab.hint ?? 'Use the failed requirement and simulator evidence to choose one change, then rerun the check.'} onGrade={ok => {
              grade(next, ok)
              setReviewed(ids => [...ids, next.id])
            }} />
          </section>
        ) : (
          <>
            <section className="card mt-6 p-6 space-y-3">
              <p role="status">{reviewed.length > 0
                ? `Session complete: ${reviewed.length} reviewed. ${dueMistakes.length} still due.`
                : emptyMessage}</p>
              {reviewed.length === 0 && mistakes.length === 0 && <p className="text-muted">Checks from your own lab submissions appear here if they fail.{caching && !checkpoint && ' You can try the example without submitting anything.'}</p>}
              {dueMistakes.length > 0 && <button type="button" className="btn btn-primary" onClick={() => {
                setReviewed([])
                setNow(Date.now())
              }}>Start another short session</button>}
            </section>
            {caching && !checkpoint && <section className="card mt-4 p-6 space-y-3">
              <h2 className="text-xl font-semibold">Practice example</h2>
              <p className="text-sm text-muted">From the lab’s built-in Fix challenge. This is not a recorded mistake.</p>
              <p>The starter design sends every request from the app to Postgres. Where would you put a cache, and which requests should still reach the database?</p>
              <ReviewDiagnosis explanation={CACHING_DIAGNOSES[CACHE_CHECK]} />
            </section>}
          </>
        )}
      </div>
    )
  }

  return (
    <div className="max-w-2xl mx-auto px-4 py-10">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h1 className="text-3xl font-bold">{shortSession ? 'Today’s review' : 'Review'}</h1>
        <button type="button" className="btn btn-ghost text-xs" onClick={() => { setShortSession(s => !s); setReviewed([]); setFlip(false); setConfidence(null) }}>
          {shortSession ? `Browse all due (${due.length})` : `Today’s ${SESSION_SIZE}-card queue`}
        </button>
      </div>
      <p className="text-muted mt-1">
        {shortSession
          ? `Short ${SESSION_SIZE}-card session (${Math.min(reviewed.length, SESSION_SIZE)}/${SESSION_SIZE} done) from ${due.length} due items.`
          : `Spaced repetition over ${filteredTerms.length} terms and ${filteredFailed.length} failed lab checks. ${due.length} due now.`}
      </p>
      <div className="flex flex-wrap gap-2 mt-5" aria-label="Flashcard filters">
        <button type="button" className={`btn ${filter === 'all' ? 'btn-primary' : 'btn-ghost'}`} onClick={() => selectFilter('all')}>All cards</button>
        <button type="button" className={`btn ${filter === 'terms' ? 'btn-primary' : 'btn-ghost'}`} onClick={() => selectFilter('terms')}>All terms</button>
        <button type="button" className={`btn ${filter === 'failed' ? 'btn-primary' : 'btn-ghost'}`} onClick={() => selectFilter('failed')}>
          Failed lab checks {filteredFailed.length > 0 && <span className="ml-1">({filteredFailed.length})</span>}
        </button>
        <select aria-label="Filter by track" className="rounded-md border border-line bg-surface-2 px-3 py-1.5 text-sm" value={track} onChange={e => { setTrack(e.target.value); setFlip(false); setConfidence(null) }}>
          {TRACK_LABELS.map(t => <option key={t.id} value={t.id}>{t.label}</option>)}
        </select>
      </div>
      {card ? (
        <div className="mt-8">
          <div className="flex items-center justify-center gap-2 mb-3 text-sm" role="group" aria-label="Confidence before reveal">
            <span className="text-muted">Confidence:</span>
            <button type="button" aria-pressed={confidence === 'sure'} className={`btn text-xs !py-1 ${confidence === 'sure' ? 'btn-primary' : 'btn-ghost'}`} onClick={() => setConfidence('sure')}>Sure</button>
            <button type="button" aria-pressed={confidence === 'unsure'} className={`btn text-xs !py-1 ${confidence === 'unsure' ? 'btn-primary' : 'btn-ghost'}`} onClick={() => setConfidence('unsure')}>Unsure</button>
          </div>
          <button type="button" onClick={() => setFlip(f => !f)} className="card w-full min-h-64 p-8 text-center grid place-items-center">
            <div>
              <div className="flex flex-wrap justify-center gap-2">
                <span className="chip w-fit">{card.kind === 'failed' ? 'Failed lab check' : card.guide}</span>
                {state[card.id]?.confidentlyWrong && <span className="chip text-warn">Prior misconception</span>}
              </div>
              <div className="text-2xl font-bold mt-4">{card.kind === 'failed' ? card.prompt : card.term}</div>
              {flip
                ? <div className="mt-4 text-lg">{card.kind === 'failed' ? card.answer : card.def}</div>
                : <div className="mt-4 text-sm text-muted">Click to reveal</div>}
            </div>
          </button>
          {flip && (
            <div className="flex gap-3 justify-center mt-4">
              <button type="button" className="btn btn-ghost" onClick={() => grade(card, false)}>Again</button>
              <button type="button" className="btn btn-primary" onClick={() => grade(card, true)}>Got it</button>
            </div>
          )}
        </div>
      ) : (
        <div className="card p-8 mt-8 text-center space-y-3">
          <p>{sessionDone ? `Session complete (${SESSION_SIZE} reviewed). ${due.length} still due.` : 'All caught up. Come back tomorrow.'}</p>
          {sessionDone && due.length > 0 && <button type="button" className="btn btn-primary" onClick={() => { setReviewed([]); setNow(Date.now()) }}>Review {SESSION_SIZE} more</button>}
        </div>
      )}
    </div>
  )
}

function ReviewDiagnosis({ explanation, onGrade }: { explanation?: string; onGrade?: (ok: boolean) => void }) {
  return (
    <details className="space-y-3">
      <summary className="cursor-pointer font-semibold">Reveal diagnosis</summary>
      <p>{explanation}</p>
      {onGrade && <div className="flex gap-2">
        <button type="button" className="btn btn-ghost" onClick={() => onGrade(false)}>Again</button>
        <button type="button" className="btn btn-primary" onClick={() => onGrade(true)}>Got it</button>
      </div>}
    </details>
  )
}
