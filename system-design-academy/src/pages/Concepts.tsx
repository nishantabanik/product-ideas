import { useMemo, useState } from 'react'
import { BookOpen, CheckCircle2, Search } from 'lucide-react'
import { Link, useSearchParams } from 'react-router-dom'
import ConceptPreview from '../components/ConceptPreview'
import { CONCEPT_TRACKS, conceptsFor, conceptSteps, type ConceptLevel, type ConceptTrackId } from '../content/concepts'
import { FOUNDATION_SUBJECTS, type FoundationSubject } from '../content/foundations'
import { ISO_LESSONS } from '../content/iso-lessons'
import { VISUAL_CONCEPTS } from '../content/visual-concepts'
import { useApp } from '../store'

const LEVELS: (ConceptLevel | 'All levels')[] = ['Basic', 'Intermediate', 'Advanced', 'All levels']
const learningPatterns = [
  { name: 'roadmap.sh', url: 'https://roadmap.sh/', reason: 'Visible paths, prerequisites, and room to choose a route.' },
  { name: 'ByteByteGo', url: 'https://bytebytego.com/guides/', reason: 'Short, focused engineering explanations with visual mental models.' },
  { name: 'Brilliant', url: 'https://brilliant.org/faq/', reason: 'Learning through predictions, interactive problems, and feedback.' },
  { name: 'Google ML Crash Course', url: 'https://developers.google.com/machine-learning/crash-course', reason: 'Self-contained modules, visualizations, exercises, and checks.' },
  { name: 'CS50', url: 'https://cs50.harvard.edu/x/', reason: 'A beginner-friendly sequence that connects concepts to practice.' },
  { name: 'Hugging Face Agents Course', url: 'https://huggingface.co/learn/agents-course/en/unit0/introduction', reason: 'Theory, hands-on work, assignments, and evaluation.' },
]

export default function Concepts() {
  const [params, setParams] = useSearchParams()
  const rawTrack = params.get('track')
  const trackInfo = CONCEPT_TRACKS.find(item => item.id === rawTrack) ?? CONCEPT_TRACKS[0]
  const rawSubject = params.get('subject')
  const subject = trackInfo.id === 'foundations' ? FOUNDATION_SUBJECTS.find(item => item.id === rawSubject)?.id : undefined
  const subjectInfo = FOUNDATION_SUBJECTS.find(item => item.id === subject)
  const selectTrack = (next: ConceptTrackId) => setParams({ track: next })
  const selectSubject = (next?: FoundationSubject) => setParams(next ? { track: 'foundations', subject: next } : { track: 'foundations' })
  const [level, setLevel] = useState<ConceptLevel | 'All levels'>('Basic')
  const [query, setQuery] = useState('')
  const { chaptersRead } = useApp()
  const allTrackLessons = useMemo(() => conceptsFor(trackInfo.id).filter(concept => !subject || concept.subject === subject), [trackInfo.id, subject])
  const lessons = useMemo(() => allTrackLessons.filter(concept => {
    const matchesLevel = level === 'All levels' || concept.level === level
    const haystack = `${concept.title} ${concept.summary} ${concept.core} ${concept.mechanism} ${concept.example} ${concept.tradeoff} ${concept.exercise}`.toLowerCase()
    return matchesLevel && haystack.includes(query.trim().toLowerCase())
  }), [allTrackLessons, level, query])
  const levels = level === 'All levels' ? ['Basic', 'Intermediate', 'Advanced'] as ConceptLevel[] : [level]
  const learnPath = trackInfo.id === 'foundations' ? '/learn/systems-foundations' : `/learn?track=${trackInfo.id}`
  // Foundations shows the level switch inside the first visible stage header instead of its own row.
  const compactFilters = trackInfo.id === 'foundations'
  const visibleLevels = levels.filter(currentLevel => lessons.some(concept => concept.level === currentLevel))
  const compactLevelControls = (
    <div className="flex flex-wrap gap-1.5" aria-label="Learning level">
      {LEVELS.map(item => <button key={item} type="button" aria-pressed={level === item} onClick={() => setLevel(item)} className={`px-3 py-1 rounded-full text-sm border ${level === item ? 'bg-surface-2 border-accent text-fg' : 'border-line text-muted hover:text-fg'}`}>{item}</button>)}
    </div>
  )
  const compactSearch = (
    <label className="relative block w-full sm:w-56"><Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-muted" /><input value={query} onChange={event => setQuery(event.target.value)} type="search" placeholder="Search concepts" className="w-full rounded-lg border border-line bg-surface py-1.5 pl-9 pr-3 text-sm outline-none focus:border-accent" /></label>
  )

  return (
    <div className="max-w-6xl mx-auto px-4 py-8 space-y-8">
      <header className="max-w-3xl">
        <div className="chip w-fit">Start with the idea, then connect it to architecture</div>
        <h1 className="text-4xl sm:text-5xl font-bold mt-3">Concepts</h1>
        <p className="text-lg text-muted mt-3">New to the subject? Start with Basic. Watch a short story, follow what changes, then try a prediction. Intermediate and Advanced are optional visual introductions; <Link className="text-accent hover:underline" to={learnPath}>Learn</Link> has deeper training.</p>
      </header>

      <section aria-label="Specialization" className="space-y-3">
        <div className="flex flex-wrap gap-2">
          {CONCEPT_TRACKS.map(item => <button key={item.id} type="button" aria-pressed={trackInfo.id === item.id} onClick={() => selectTrack(item.id)} className={`rounded-full border px-4 py-2 text-sm ${trackInfo.id === item.id ? 'border-accent bg-accent text-accent-fg' : 'border-line text-muted hover:text-fg'}`}>{item.short}</button>)}
        </div>
        <p className="text-sm text-muted">{trackInfo.description} {trackInfo.id === 'security' && <Link to="/learn?track=security" className="text-accent hover:underline">Open the full Security curriculum →</Link>}</p>
      </section>

      {trackInfo.id === 'foundations' && <section aria-label="Foundations subject" className="space-y-3">
        <div className="inline-flex flex-wrap max-w-full gap-1 rounded-2xl border border-line bg-surface p-1">
          {[{ id: undefined, short: 'All three' }, ...FOUNDATION_SUBJECTS].map(item => {
            const count = conceptsFor('foundations').filter(concept => !item.id || concept.subject === item.id).length
            return <button key={item.id ?? 'all'} type="button" aria-pressed={subject === item.id} onClick={() => selectSubject(item.id)}
              className={`rounded-full px-4 py-1.5 text-sm font-medium ${subject === item.id ? 'bg-accent text-accent-fg' : 'text-muted hover:text-fg'}`}>
              {item.id === 'containers' ? 'Containers: Docker & Podman' : item.short} <span className="opacity-70">· {count}</span>
            </button>
          })}
        </div>
        {subjectInfo && <p className="text-sm text-muted">{subjectInfo.description}</p>}
      </section>}

      {!compactFilters && <section className="flex flex-col sm:flex-row gap-3 sm:items-center justify-between">
        <div className="flex flex-wrap gap-2" aria-label="Learning level">
          {LEVELS.map(item => <button key={item} type="button" aria-pressed={level === item} onClick={() => setLevel(item)} className={`px-3 py-1.5 rounded-full text-sm border ${level === item ? 'bg-surface-2 border-accent text-fg' : 'border-line text-muted hover:text-fg'}`}>{item}</button>)}
        </div>
        <label className="relative block w-full sm:w-80"><Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-muted" /><input value={query} onChange={event => setQuery(event.target.value)} type="search" placeholder="Search concepts in this track" className="w-full rounded-lg border border-line bg-surface py-2 pl-9 pr-3 text-sm outline-none focus:border-accent" /></label>
      </section>}

      <div className="space-y-10">
        {levels.map(currentLevel => {
          const group = lessons.filter(concept => concept.level === currentLevel)
          if (!group.length) return null
          return <section key={currentLevel} aria-label={`${currentLevel} concepts`}>
            <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2 mb-3">
              <div className="flex flex-wrap items-baseline gap-x-2 sm:gap-x-3 gap-y-1"><h2 className="text-2xl font-bold">{currentLevel}</h2>{currentLevel === 'Basic' && <span className="chip whitespace-nowrap">Basic to confident</span>}<span className="text-sm text-muted whitespace-nowrap">{group.length} lessons</span></div>
              {compactFilters && currentLevel === visibleLevels[0] && <div className="flex flex-wrap items-center gap-2">{compactLevelControls}{compactSearch}</div>}
            </div>
            <ConceptPreview key={`${trackInfo.id}-${subject ?? 'all'}`} track={trackInfo.id} level={currentLevel} subject={subject} />
            <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-3">
              {group.map((concept, index) => {
                const steps = conceptSteps(concept)
                const visual = VISUAL_CONCEPTS[concept.slug]
                const iso = ISO_LESSONS[concept.slug]
                const walkthrough = iso ?? visual
                const read = steps.filter(step => chaptersRead[`concept/${concept.slug}/${step.id}`]).length
                return <Link key={concept.slug} to={`/concepts/${concept.slug}`} className="card p-5 hover:border-accent focus-visible:outline focus-visible:outline-2 focus-visible:outline-accent">
                  <div className="flex items-center justify-between gap-2"><span className="flex gap-1.5"><span className="chip">{concept.level}</span>{concept.subject && <span className="chip">{FOUNDATION_SUBJECTS.find(item => item.id === concept.subject)?.short}</span>}</span><span className="text-xs text-muted">{read === steps.length ? <span className="inline-flex items-center gap-1 text-ok"><CheckCircle2 size={13} />Complete</span> : `${read}/${steps.length} steps`}</span></div>
                  <h3 className="font-semibold text-lg mt-3">{currentLevel === 'Basic' && !query.trim() ? `${index + 1}. ` : ''}{concept.title}</h3><p className="text-sm text-muted mt-1 line-clamp-3">{walkthrough?.summary ?? concept.summary}</p>
                  <div className="flex items-center gap-1 text-xs text-accent mt-4"><BookOpen size={13} /> {steps.length} steps · {walkthrough ? 'animated walkthrough' : 'conceptual analysis'} · practice · check</div>
                  <div className="h-1 bg-line rounded mt-3"><div className="h-full bg-accent rounded" style={{ width: `${read / steps.length * 100}%` }} /></div>
                </Link>
              })}
            </div>
          </section>
        })}
        {!lessons.length && <div className="card p-8 text-center"><h2 className="font-semibold">No matching concepts</h2><p className="text-sm text-muted mt-1">Try a different search or level.</p>{compactFilters && <div className="mt-4 flex flex-wrap items-center justify-center gap-2">{compactLevelControls}<div className="w-full sm:w-56">{compactSearch}</div></div>}</div>}
      </div>

      <details className="card p-5">
        <summary className="font-semibold cursor-pointer">Learning patterns and further reading</summary>
        <p className="text-sm text-muted mt-3">This curriculum uses original writing. These public resources informed its learning structure and provide additional perspectives:</p>
        <ul className="grid sm:grid-cols-2 gap-3 mt-4">{learningPatterns.map(item => <li key={item.name} className="rounded-lg bg-surface-2 p-3"><a href={item.url} target="_blank" rel="noreferrer" className="text-sm font-medium text-accent hover:underline">{item.name} ↗</a><p className="text-xs text-muted mt-1">{item.reason}</p></li>)}</ul>
      </details>
    </div>
  )
}
