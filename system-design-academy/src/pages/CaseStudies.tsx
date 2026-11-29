import { useState, type FormEvent } from 'react'
import { Link, useParams } from 'react-router-dom'
import { CASE_STUDIES } from '../content'
import { useApp } from '../store'

function CaseReflection({ caseId, promptQuestion, modelAnswer }: { caseId: string; promptQuestion: string; modelAnswer: string }) {
  const { notes, setNote } = useApp()
  const saved = notes[`case:${caseId}`] ?? ''
  const [draft, setDraft] = useState(saved)
  const [error, setError] = useState<string | null>(null)
  const [justSaved, setJustSaved] = useState(false)

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault()
    const trimmed = draft.trim()
    if (!trimmed) {
      setError('Please enter your architectural reflection before submitting.')
      setJustSaved(false)
      return
    }
    setError(null)
    setNote(`case:${caseId}`, trimmed)
    setJustSaved(true)
  }

  return (
    <div className="p-4 rounded-xl bg-white/5 border border-white/10 space-y-3">
      <h3 className="font-semibold text-sm text-violet-400">What Would You Change Today?</h3>
      <p className="text-sm font-medium">{promptQuestion}</p>
      <form onSubmit={handleSubmit} className="space-y-2">
        <textarea
          rows={3}
          value={draft}
          onChange={e => { setDraft(e.target.value); if (error) setError(null) }}
          placeholder="Write your redesign notes, bottlenecks to eliminate, or trade-offs..."
          aria-label="What would you change?"
          className="w-full p-2.5 rounded-lg bg-black/20 border border-white/15 text-sm focus:outline-none focus:border-accent"
        />
        {error && <p className="text-xs text-rose-400" role="alert">{error}</p>}
        <div className="flex flex-wrap items-center gap-3">
          <button type="submit" className="btn btn-primary text-xs py-1.5 px-3">Save reflection</button>
          {(justSaved || saved) && !error && (
            <span className="text-xs text-emerald-400">Saved for {caseId}</span>
          )}
        </div>
      </form>
      <details className="text-sm text-muted">
        <summary className="cursor-pointer text-xs text-accent">Show a model answer</summary>
        <p className="mt-2 leading-relaxed">{modelAnswer}</p>
      </details>
    </div>
  )
}

/** Deep-linkable case study: /cases shows the list, /cases/:id the full breakdown. */
export default function CaseStudies() {
  const { id } = useParams<{ id: string }>()
  const selected = id ? CASE_STUDIES.find(c => c.id === id || c.slug === id) : CASE_STUDIES[0]

  if (id && !selected) {
    return (
      <div className="max-w-4xl mx-auto px-4 py-12">
        <div className="card p-8 space-y-3">
          <h1 className="text-2xl font-bold">Case study not found.</h1>
          <p className="text-sm text-muted">There is no breakdown for “{id}”. Pick one of the six production architectures below.</p>
          <Link to="/cases" className="btn btn-primary text-sm w-fit">All case studies</Link>
        </div>
      </div>
    )
  }

  if (!selected) {
    return (
      <div className="max-w-4xl mx-auto px-4 py-12">
        <div className="card p-8">
          <h1 className="text-2xl font-bold">Real Architecture Case Studies</h1>
          <p className="text-sm text-muted mt-2">No case studies loaded yet.</p>
        </div>
      </div>
    )
  }

  return (
    <div className="max-w-6xl mx-auto px-4 py-8 space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <span className="chip text-xs">Production Case Studies</span>
          <h1 className="text-3xl font-bold mt-2">Real-World Architecture Breakdowns</h1>
          <p className="text-sm text-muted mt-1">
            Deep-dive scale metrics, annotated layers, trade-offs, failure modes, and linked design labs from top engineering teams.
          </p>
        </div>
        <Link to="/problems" className="btn btn-ghost text-sm">All Problems</Link>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-4 space-y-2">
          {CASE_STUDIES.map((cs) => {
            const active = cs.id === selected.id
            return (
              <Link
                key={cs.id}
                to={`/cases/${cs.id}`}
                className={`block w-full text-left card p-4 transition border ${
                  active ? 'border-sky-400/60 bg-sky-400/10' : 'border-white/10 hover:border-white/25'
                }`}
              >
                <div className="text-xs font-semibold uppercase tracking-wide text-sky-400">{cs.company}</div>
                <div className="font-semibold mt-0.5">{cs.title}</div>
                <div className="flex flex-wrap gap-1.5 mt-2">
                  {cs.scaleMetrics.slice(0, 2).map((m) => (
                    <span key={m.label} className="text-[11px] px-2 py-0.5 rounded bg-white/5 text-muted">{m.value}</span>
                  ))}
                </div>
              </Link>
            )
          })}
        </div>

        <div className="lg:col-span-8 card p-6 space-y-6">
          <div>
            <div className="text-xs font-semibold uppercase tracking-wide text-sky-400">{selected.company}</div>
            <h2 className="text-2xl font-bold mt-1">{selected.title}</h2>
            <p className="text-sm text-muted mt-2">{selected.summary}</p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            {selected.scaleMetrics.map((m) => (
              <div key={m.label} className="p-3 rounded-xl bg-white/5 border border-white/10">
                <div className="text-[11px] uppercase tracking-wide text-muted">{m.label}</div>
                <div className="text-lg font-bold mt-0.5">{m.value}</div>
              </div>
            ))}
          </div>

          <div className="space-y-3">
            <h3 className="font-semibold text-sm text-emerald-400">Annotated Layers</h3>
            {selected.layers.map((layer, i) => (
              <div key={layer.id} className="p-4 rounded-xl bg-white/5 border border-white/10">
                <div className="flex items-center gap-2">
                  <span className="text-xs font-mono text-muted">{String(i + 1).padStart(2, '0')}</span>
                  <span className="font-semibold text-sm">{layer.name}</span>
                </div>
                <p className="text-xs text-muted mt-1">{layer.summary}</p>
                <div className="flex flex-wrap gap-1.5 mt-2">
                  {layer.components.map(c => <span key={c} className="text-[11px] px-2 py-0.5 rounded bg-white/10 font-mono">{c}</span>)}
                </div>
              </div>
            ))}
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="p-4 rounded-xl bg-white/5 border border-white/10 space-y-2">
              <h3 className="font-semibold text-sm text-amber-400">Key Trade-offs</h3>
              <ul className="list-disc pl-4 space-y-1.5 text-sm text-muted">
                {selected.tradeoffs.map((item) => <li key={item}>{item}</li>)}
              </ul>
            </div>
            <div className="p-4 rounded-xl bg-white/5 border border-white/10 space-y-2">
              <h3 className="font-semibold text-sm text-rose-400">Failure Modes</h3>
              <ul className="list-disc pl-4 space-y-1.5 text-sm text-muted">
                {selected.failureModes.map((item) => <li key={item}>{item}</li>)}
              </ul>
            </div>
          </div>

          <CaseReflection
            key={selected.id}
            caseId={selected.id}
            promptQuestion={selected.promptQuestion}
            modelAnswer={selected.modelAnswer}
          />

          {selected.nodes && selected.nodes.length > 0 && (
            <div className="p-4 rounded-xl bg-white/5 border border-white/10 space-y-2">
              <h3 className="font-semibold text-sm">Topology Components ({selected.nodes.length} nodes)</h3>
              <div className="flex flex-wrap gap-2">
                {selected.nodes.map((node) => (
                  <span key={node.id} className="text-xs px-2.5 py-1 rounded-lg bg-white/10">
                    {node.label || node.type}
                  </span>
                ))}
              </div>
            </div>
          )}

          <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-white/10">
            <span className="text-xs text-muted">Read the guides:</span>
            {selected.relatedGuideSlugs.map((slug) => (
              <Link key={slug} to={`/learn/${slug}`} className="btn btn-ghost text-xs py-1 px-2.5">{slug}</Link>
            ))}
          </div>

          {selected.relatedProblemIds.length > 0 && (
            <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-white/10">
              <span className="text-xs text-muted">Practice related problems:</span>
              {selected.relatedProblemIds.map((pid) => (
                <Link key={pid} to={`/problems/${pid}`} className="btn btn-primary text-xs py-1 px-2.5">
                  {pid}
                </Link>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  )
}
