import type { Problem } from '../content/types'

export interface FailedCheckCard {
  id: string
  term: string
  def: string
  source: 'failed-check'
  box: number
  due: number
}

export interface GeneratedFailedCheckCards {
  nextSrsJson: string
  addedCount: number
  cards: FailedCheckCard[]
}

type CheckLike = { req: { id: string; text: string }; pass: boolean; detail: string }

/**
 * Turn failed simulator requirements into Leitner flashcards.
 *
 * Cards are keyed `fail:<problemId>:<reqId>` so re-submitting the same broken
 * design updates nothing instead of piling up duplicates. An existing card keeps
 * its box/due state; only genuinely new failures are added at box 0.
 */
export function generateFailedCheckCards(
  problem: Problem,
  checks: CheckLike[],
  existingNotesSrs?: string,
): GeneratedFailedCheckCards {
  let existing: Record<string, unknown> = {}
  if (existingNotesSrs) {
    try {
      const parsed = JSON.parse(existingNotesSrs) as unknown
      if (parsed && typeof parsed === 'object') existing = parsed as Record<string, unknown>
    } catch {
      existing = {}
    }
  }

  const now = Date.now()
  const seen = new Set<string>(Object.keys(existing))
  const cards: FailedCheckCard[] = []
  for (const check of checks) {
    if (check.pass) continue
    const id = `fail:${problem.id}:${check.req.id}`
    if (seen.has(id)) continue
    seen.add(id)
    cards.push({
      id,
      term: `${problem.title}: ${check.req.text}`,
      def: check.detail,
      source: 'failed-check',
      box: 0,
      due: now,
    })
  }

  const next = { ...existing }
  for (const card of cards) {
    next[card.id] = { box: card.box, due: card.due, term: card.term, def: card.def, source: card.source }
  }

  return {
    nextSrsJson: JSON.stringify(next),
    addedCount: cards.length,
    cards,
  }
}
