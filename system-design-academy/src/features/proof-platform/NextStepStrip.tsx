import { Link } from 'react-router-dom'
import { Boxes, Flame, Hammer } from 'lucide-react'
import { PROOF_PLATFORM_FLAGS } from './config'
import { crosslinksFor } from './crosslinks'

interface NextStepStripProps {
  slug: string
  track?: string
  problemId?: string
}

/**
 * Contextual 2-3 action connector strip linking Concepts & Learn guides
 * directly to matching Problems, War Room chaos drills, and Sandbox.
 */
export default function NextStepStrip({ slug, track, problemId }: NextStepStripProps) {
  if (!PROOF_PLATFORM_FLAGS.chaosDrills) return null
  const link = crosslinksFor(slug, track, problemId)
  return (
    <section className="card p-4 flex flex-wrap items-center gap-3 bg-surface-2/50">
      <div className="text-xs font-semibold uppercase tracking-wider text-muted mr-auto">
        Apply This Next
      </div>
      {link.problemId && (
        <Link to={`/problems/${link.problemId}`} className="btn btn-primary !py-1.5 text-xs">
          <Hammer size={14} /> Practice Problem ({link.problemId})
        </Link>
      )}
      <Link to={`/war-room?drill=${link.drillId}&preset=${link.presetId}`} className="btn btn-ghost !py-1.5 text-xs">
        <Flame size={14} className="text-bad" /> {link.drillLabel}
      </Link>
      <Link to="/sandbox" className="btn btn-ghost !py-1.5 text-xs">
        <Boxes size={14} className="text-accent" /> Open Sandbox
      </Link>
    </section>
  )
}
