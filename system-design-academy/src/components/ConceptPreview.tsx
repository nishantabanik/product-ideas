import { useState } from 'react'
import { ArrowDown, ArrowRight, RotateCcw } from 'lucide-react'
import { Link } from 'react-router-dom'
import { previewFor } from '../content/concept-previews'
import type { ConceptLevel, ConceptTrackId } from '../content/concepts'
import type { FoundationSubject } from '../content/foundations'
import NodeGlyph, { defOf } from './NodeGlyph'
import './ConceptPreview.css'

export default function ConceptPreview({ track, level, subject }: { track: ConceptTrackId; level: ConceptLevel; subject?: FoundationSubject }) {
  const [open, setOpen] = useState(false)
  const [replay, setReplay] = useState(0)
  const preview = previewFor(track, level, subject)

  return <details className="card mb-4 p-4" onToggle={event => setOpen(event.currentTarget.open)}>
    <summary className="font-semibold cursor-pointer">Preview how the pieces fit together <span className="text-sm font-normal text-muted">· {level}</span></summary>
    {open && <div className="mt-4 space-y-3">
      <div className="flex items-center gap-2">
        {preview.component && <span aria-hidden="true"><NodeGlyph type={preview.component} def={defOf(preview.component)} size={26} /></span>}
        <h3 className="font-semibold">{preview.title}</h3>
      </div>
      <ol key={replay} className="concept-preview-beats grid gap-2 sm:grid-cols-3">
        {preview.beats.map(([label, explanation], index) => <li key={label} className="flex flex-col items-center gap-2 sm:flex-row">
          <div className="flex-1 rounded-lg border border-line bg-surface-2 p-3 self-stretch">
            <p className="font-semibold text-sm"><span className="text-accent mr-2">{index + 1}.</span>{label}</p>
            <p className="text-sm text-muted mt-1">{explanation}</p>
          </div>
          {index < preview.beats.length - 1 && <ArrowRight aria-hidden="true" size={16} className="hidden shrink-0 text-muted sm:block" />}
          {index < preview.beats.length - 1 && <ArrowDown aria-hidden="true" size={16} className="shrink-0 text-muted sm:hidden" />}
        </li>)}
      </ol>
      <div className="flex flex-wrap gap-2">
        <button type="button" className="concept-preview-replay btn btn-ghost text-sm" onClick={() => setReplay(value => value + 1)}><RotateCcw size={15} /> Replay preview</button>
        <Link className="btn btn-ghost text-sm" to={`/concepts/${preview.lesson}`}>Watch the full lesson <ArrowRight size={15} /></Link>
      </div>
    </div>}
  </details>
}
