import { useMemo, useState } from 'react'
import { BookOpen, CheckCircle2, Search } from 'lucide-react'
import { Link } from 'react-router-dom'
import ConceptDiagramView from '../components/ConceptDiagram'
import { DIAGRAMS } from '../content/diagrams'
import { CONCEPTS, CONCEPT_TRACKS, conceptSteps, type ConceptLevel, type ConceptTrackId } from '../content/concepts'
import { ISO_LESSONS } from '../content/iso-lessons'
import { VISUAL_CONCEPTS } from '../content/visual-concepts'
import { useTrackSelection } from '../hooks/useTrackSelection'
import { useApp } from '../store'

const LEVELS: (ConceptLevel | 'All levels')[] = ['All levels', 'Foundations', 'Intermediate', 'Advanced']
const TRACK_DIAGRAMS: Record<ConceptTrackId, string> = { software: 'request-path', ml: 'ml-lifecycle', llm: 'rag', agentic: 'agentic-loop-diag', cloud: 'k8s-arch-diag', security: 'security-threat-model' }
const learningPatterns = [
  { name: 'roadmap.sh', url: 'https://roadmap.sh/', reason: 'Visible paths, prerequisites, and room to choose a route.' },
  { name: 'ByteByteGo', url: 'https://bytebytego.com/guides/', reason: 'Short, focused engineering explanations with visual mental models.' },
  { name: 'Brilliant', url: 'https://brilliant.org/faq/', reason: 'Learning through predictions, interactive problems, and feedback.' },
  { name: 'Google ML Crash Course', url: 'https://developers.google.com/machine-learning/crash-course', reason: 'Self-contained modules, visualizations, exercises, and checks.' },
  { name: 'CS50', url: 'https://cs50.harvard.edu/x/', reason: 'A beginner-friendly sequence that connects concepts to practice.' },
  { name: 'Hugging Face Agents Course', url: 'https://huggingface.co/learn/agents-course/en/unit0/introduction', reason: 'Theory, hands-on work, assignments, and evaluation.' },
]

export default function Concepts() {
  const [track, selectTrack] = useTrackSelection()
  const [level, setLevel] = useState<ConceptLevel | 'All levels'>('All levels')
  const [query, setQuery] = useState('')
  const { chaptersRead } = useApp()
  const trackInfo = CONCEPT_TRACKS.find(item => item.id === track) ?? CONCEPT_TRACKS[0]
  const lessons = useMemo(() => CONCEPTS.filter(concept => {
    const matchesTrack = concept.track === track as ConceptTrackId
    const matchesLevel = level === 'All levels' || concept.level === level
    const haystack = `${concept.title} ${concept.summary} ${concept.core} ${concept.mechanism} ${concept.example} ${concept.tradeoff} ${concept.exercise}`.toLowerCase()
    return matchesTrack && matchesLevel && haystack.includes(query.trim().toLowerCase())
  }), [track, level, query])
  const levels = level === 'All levels' ? ['Foundations', 'Intermediate', 'Advanced'] as ConceptLevel[] : [level]
  const allTrackLessons = CONCEPTS.filter(concept => concept.track === track)
  const resume = allTrackLessons.find(concept => conceptSteps(concept).some(step => !chaptersRead[`concept/${concept.slug}/${step.id}`]))
  const doneCount = allTrackLessons.filter(concept => conceptSteps(concept).every(step => chaptersRead[`concept/${concept.slug}/${step.id}`])).length

  return (
    <div className="max-w-6xl mx-auto px-4 py-8 space-y-8">
      <header className="max-w-3xl">
        <div className="chip w-fit">Start with the idea, then connect it to architecture</div>
        <h1 className="text-4xl sm:text-5xl font-bold mt-3">Concepts</h1>
        <p className="text-lg text-muted mt-3">Build understanding step by step, from first principles to advanced trade-offs. Each lesson uses a plain explanation, a worked situation, a practice prompt, and a knowledge check. Choose a path, or jump to a topic you need.</p>
      </header>

      <section aria-label="Specialization" className="space-y-3">
        <div className="flex flex-wrap gap-2">
          {CONCEPT_TRACKS.map(item => <button key={item.id} type="button" aria-pressed={track === item.id} onClick={() => selectTrack(item.id)} className={`rounded-full border px-4 py-2 text-sm ${track === item.id ? 'border-accent bg-accent text-accent-fg' : 'border-line text-muted hover:text-fg'}`}>{item.short}</button>)}
        </div>
        <p className="text-sm text-muted">{trackInfo.description} {trackInfo.id === 'security' && <Link to="/learn?track=security" className="text-accent hover:underline">Open the full Security curriculum →</Link>}</p>
      </section>

      {DIAGRAMS[TRACK_DIAGRAMS[track as ConceptTrackId]] && <section className="card p-4 sm:p-5" aria-label={`${trackInfo.short} architecture visual`}><div className="mb-3"><h2 className="font-semibold">See the system</h2><p className="text-sm text-muted mt-1">A visual anchor for this track. The same service icons are available in the Sandbox.</p></div><ConceptDiagramView diagram={DIAGRAMS[TRACK_DIAGRAMS[track as ConceptTrackId]]} /></section>}

      <section className="card p-4 sm:p-5 flex flex-col sm:flex-row gap-4 sm:items-center" aria-label="Learning progress">
        <div className="flex-1"><div className="font-semibold">Your {trackInfo.short} path</div><div className="text-sm text-muted mt-1">{doneCount} of {allTrackLessons.length} lessons completed. Tiers are suggestions, not locks; jump to any lesson.</div><div className="h-1.5 bg-line rounded mt-3"><div className="h-full bg-accent rounded" style={{ width: `${allTrackLessons.length ? doneCount / allTrackLessons.length * 100 : 0}%` }} /></div></div>
        {resume && <Link className="btn btn-primary justify-center" to={`/concepts/${resume.slug}`}>{doneCount ? 'Continue learning' : 'Start here'}: {resume.title}</Link>}
      </section>

      <section className="flex flex-col sm:flex-row gap-3 sm:items-center justify-between">
        <div className="flex flex-wrap gap-2" aria-label="Learning level">
          {LEVELS.map(item => <button key={item} type="button" aria-pressed={level === item} onClick={() => setLevel(item)} className={`px-3 py-1.5 rounded-full text-sm border ${level === item ? 'bg-surface-2 border-accent text-fg' : 'border-line text-muted hover:text-fg'}`}>{item === 'Foundations' ? 'Foundations · Basic' : item}</button>)}
        </div>
        <label className="relative block w-full sm:w-80"><Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-muted" /><input value={query} onChange={event => setQuery(event.target.value)} type="search" placeholder="Search concepts in this track" className="w-full rounded-lg border border-line bg-surface py-2 pl-9 pr-3 text-sm outline-none focus:border-accent" /></label>
      </section>

      <div className="space-y-10">
        {levels.map(currentLevel => {
          const group = lessons.filter(concept => concept.level === currentLevel)
          if (!group.length) return null
          return <section key={currentLevel} aria-label={`${currentLevel} concepts`}>
            <div className="flex items-baseline gap-3 mb-3"><h2 className="text-2xl font-bold">{currentLevel}</h2>{currentLevel === 'Foundations' && <span className="chip">Basic to confident</span>}<span className="text-sm text-muted">{group.length} lessons</span></div>
            <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-3">
              {group.map(concept => {
                const steps = conceptSteps(concept)
                const visual = VISUAL_CONCEPTS[concept.slug]
                const iso = ISO_LESSONS[concept.slug]
                const walkthrough = iso ?? visual
                const read = steps.filter(step => chaptersRead[`concept/${concept.slug}/${step.id}`]).length
                return <Link key={concept.slug} to={`/concepts/${concept.slug}`} className="card p-5 hover:border-accent focus-visible:outline focus-visible:outline-2 focus-visible:outline-accent">
                  <div className="flex items-center justify-between gap-2"><span className="chip">{concept.level}</span><span className="text-xs text-muted">{read === steps.length ? <span className="inline-flex items-center gap-1 text-ok"><CheckCircle2 size={13} />Complete</span> : `${read}/${steps.length} steps`}</span></div>
                  <h3 className="font-semibold text-lg mt-3">{concept.title}</h3><p className="text-sm text-muted mt-1 line-clamp-3">{walkthrough?.summary ?? concept.summary}</p>
                  <div className="flex items-center gap-1 text-xs text-accent mt-4"><BookOpen size={13} /> {steps.length} steps · {walkthrough ? 'animated walkthrough' : 'conceptual analysis'} · practice · check</div>
                  <div className="h-1 bg-line rounded mt-3"><div className="h-full bg-accent rounded" style={{ width: `${read / steps.length * 100}%` }} /></div>
                </Link>
              })}
            </div>
          </section>
        })}
        {!lessons.length && <div className="card p-8 text-center"><h2 className="font-semibold">No matching concepts</h2><p className="text-sm text-muted mt-1">Try a different search or level.</p></div>}
      </div>

      <details className="card p-5">
        <summary className="font-semibold cursor-pointer">Learning patterns and further reading</summary>
        <p className="text-sm text-muted mt-3">This curriculum uses original writing. These public resources informed its learning structure and provide additional perspectives:</p>
        <ul className="grid sm:grid-cols-2 gap-3 mt-4">{learningPatterns.map(item => <li key={item.name} className="rounded-lg bg-surface-2 p-3"><a href={item.url} target="_blank" rel="noreferrer" className="text-sm font-medium text-accent hover:underline">{item.name} ↗</a><p className="text-xs text-muted mt-1">{item.reason}</p></li>)}</ul>
      </details>
    </div>
  )
}
