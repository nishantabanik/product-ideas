import { useMemo, useState } from 'react'
import { GUIDES } from '../content'
import type { AutoSrsCard } from '../content/types'
import { useApp } from '../store'

type GlossaryCard = { id: string; guide: string; term: string; def: string; kind: 'term' }
type ReviewCard = GlossaryCard | (AutoSrsCard & { kind: 'failed' })

/** Review guide terms and failed lab checks with one local Leitner schedule. */
export default function Flashcards() {
  const { notes, setNote, award, srsAutoCards } = useApp()
  const [filter, setFilter] = useState<'all' | 'terms' | 'failed'>('all')
  const [flip, setFlip] = useState(false)
  const [now, setNow] = useState(() => Date.now())

  const terms = useMemo<GlossaryCard[]>(
    () => GUIDES.flatMap(g => g.chapters.flatMap(c =>
      c.blocks.flatMap(b => b.kind === 'terms'
        ? b.items.map(t => ({ id: `${g.slug}:${t.term}`, guide: g.title, term: t.term, def: t.def, kind: 'term' as const }))
        : [],
      ),
    )),
    [],
  )

  const state: Record<string, { box: number; due: number; term?: string; def?: string }> = useMemo(() => {
    try { return JSON.parse(notes.__srs ?? '{}') } catch { return {} }
  }, [notes.__srs])

  const failed = useMemo(() => {
    const byId = new Map<string, AutoSrsCard & { kind: 'failed' }>()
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

  const allCards: ReviewCard[] = filter === 'failed' ? failed : filter === 'terms' ? terms : [...failed, ...terms]
  const due = allCards.filter(card => (state[card.id]?.due ?? ('due' in card ? card.due : 0)) <= now)
  const card = due[0]

  const selectFilter = (next: 'all' | 'terms' | 'failed') => {
    setFilter(next)
    setFlip(false)
    setNow(Date.now())
  }

  const grade = (ok: boolean) => {
    if (!card) return
    const clickNow = Date.now()
    const box = ok ? Math.min(5, (state[card.id]?.box ?? ('box' in card ? card.box : 0)) + 1) : 0
    const nextDue = box === 0 ? clickNow : clickNow + [0, 1, 3, 7, 14, 30][box] * 864e5
    setNote('__srs', JSON.stringify({ ...state, [card.id]: { box, due: nextDue } }))
    setFlip(false)
    setNow(clickNow)
    if (ok) award(2)
  }

  return (
    <div className="max-w-2xl mx-auto px-4 py-10">
      <h1 className="text-3xl font-bold">Review</h1>
      <p className="text-muted">Spaced repetition over {terms.length} terms and {failed.length} failed lab checks. {due.length} due now.</p>
      <div className="flex gap-2 mt-5" aria-label="Flashcard filters">
        <button type="button" className={`btn ${filter === 'all' ? 'btn-primary' : 'btn-ghost'}`} onClick={() => selectFilter('all')}>All cards</button>
        <button type="button" className={`btn ${filter === 'terms' ? 'btn-primary' : 'btn-ghost'}`} onClick={() => selectFilter('terms')}>All terms</button>
        <button type="button" className={`btn ${filter === 'failed' ? 'btn-primary' : 'btn-ghost'}`} onClick={() => selectFilter('failed')}>
          Failed lab checks {failed.length > 0 && <span className="ml-1">({failed.length})</span>}
        </button>
      </div>
      {card ? (
        <div className="mt-8">
          <button type="button" onClick={() => setFlip(f => !f)} className="card w-full min-h-64 p-8 text-center grid place-items-center">
            <div>
              <div className="chip w-fit mx-auto">{card.kind === 'failed' ? 'Failed lab check' : card.guide}</div>
              <div className="text-2xl font-bold mt-4">{card.kind === 'failed' ? card.prompt : card.term}</div>
              {flip
                ? <div className="mt-4 text-lg">{card.kind === 'failed' ? card.answer : card.def}</div>
                : <div className="mt-4 text-sm text-muted">Click to reveal</div>}
            </div>
          </button>
          {flip && (
            <div className="flex gap-3 justify-center mt-4">
              <button type="button" className="btn btn-ghost" onClick={() => grade(false)}>Again</button>
              <button type="button" className="btn btn-primary" onClick={() => grade(true)}>Got it</button>
            </div>
          )}
        </div>
      ) : <div className="card p-8 mt-8 text-center">All caught up. Come back tomorrow.</div>}
    </div>
  )
}
