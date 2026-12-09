import { useMemo } from 'react'
import { ArrowLeft, ArrowRight, CheckCircle2, Circle, GraduationCap } from 'lucide-react'
import { Link, useParams } from 'react-router-dom'
import BlockView from '../components/BlockView'
import ConceptDiagramView from '../components/ConceptDiagram'
import IsoConceptLesson from '../components/IsoConceptLesson'
import VisualConceptLesson from '../components/VisualConceptLesson'
import { DIAGRAMS } from '../content/diagrams'
import { conceptBySlug, conceptsFor, conceptSteps, CONCEPT_TRACKS } from '../content/concepts'
import { FOUNDATION_SUBJECTS } from '../content/foundations'
import { ISO_LESSONS } from '../content/iso-lessons'
import { VISUAL_CONCEPTS } from '../content/visual-concepts'
import { useApp } from '../store'
import NextStepStrip from '../features/proof-platform/NextStepStrip'

const TRACK_DIAGRAMS: Record<string, string> = { software: 'request-path', ml: 'ml-lifecycle', llm: 'rag', agentic: 'agentic-loop-diag', cloud: 'k8s-arch-diag', security: 'security-threat-model' }

export default function ConceptPage() {
  const { slug = '' } = useParams()
  const concept = conceptBySlug(slug)
  const { chaptersRead, markChapter } = useApp()
  const siblings = useMemo(() => concept ? conceptsFor(concept.track).filter(item => !concept.subject || item.subject === concept.subject) : [], [concept])
  if (!concept) return <main className="max-w-3xl mx-auto p-10 text-center"><h1 className="text-2xl font-bold">Concept not found</h1><Link className="text-accent" to="/concepts">Back to Concepts</Link></main>

  const position = siblings.findIndex(item => item.slug === concept.slug)
  const previous = siblings[position - 1]
  const nextCandidate = siblings[position + 1]
  const next = nextCandidate?.level === concept.level ? nextCandidate : undefined
  const visual = VISUAL_CONCEPTS[concept.slug]
  const iso = ISO_LESSONS[concept.slug]
  const walkthrough = iso ?? visual
  const steps = conceptSteps(concept)
  const completed = steps.filter(step => chaptersRead[`concept/${concept.slug}/${step.id}`]).length
  const trackName = CONCEPT_TRACKS.find(track => track.id === concept.track)?.name ?? concept.track
  const subjectName = FOUNDATION_SUBJECTS.find(item => item.id === concept.subject)?.short
  const references = <section className="card p-5"><h2 className="text-lg font-semibold">References and next steps</h2><ul className="list-disc pl-5 mt-3 space-y-2 text-sm">{concept.sources.map(source => <li key={source.url}><a href={source.url} target="_blank" rel="noopener noreferrer" className="text-accent hover:underline">{source.label} ↗</a></li>)}</ul>{walkthrough && <p className="mt-3 text-sm text-muted">Visual walkthrough inspired by <a href="https://designed-to-scale.vercel.app/#/" target="_blank" rel="noopener noreferrer" className="text-accent hover:underline">Dilum Sanjaya’s Designed to Scale</a>.</p>}<div className="flex flex-wrap gap-2 mt-5">{concept.nextSteps.map(step => <Link key={step.to} to={step.to} className="btn btn-ghost text-sm">{step.label} <ArrowRight size={14} /></Link>)}</div></section>
  const lessonNavigation = <nav aria-label="Concept lesson navigation" className="grid sm:grid-cols-2 gap-3">{previous ? <Link to={`/concepts/${previous.slug}`} className="card p-4 hover:border-accent"><div className="text-xs text-muted">Previous lesson</div><div className="font-semibold mt-1">← {previous.title}</div></Link> : <div />}{next ? <Link to={`/concepts/${next.slug}`} className="card p-4 hover:border-accent text-right"><div className="text-xs text-muted">Next lesson</div><div className="font-semibold mt-1">{next.title} →</div></Link> : <Link to={`/learn?track=${concept.track}`} className="card p-4 hover:border-accent text-right">Go deeper in Learn →</Link>}</nav>
  const prerequisites = concept.prerequisites.length > 0 && <section className="card p-4"><h2 className="text-sm font-semibold">Helpful first</h2><div className="space-y-2 mt-2">{concept.prerequisites.map(prerequisite => {
    const required = conceptBySlug(prerequisite)
    return required ? <Link key={prerequisite} to={`/concepts/${required.slug}`} className="block text-sm text-accent hover:underline">{required.title} →</Link> : null
  })}</div></section>

  if (walkthrough) return <main className={`mx-auto max-w-[90rem] space-y-5 px-4 py-6 sm:px-6${iso ? ' pb-20' : ''}`}>
    <Link to={`/concepts?track=${concept.track}${concept.subject ? `&subject=${concept.subject}` : ''}`} className="inline-flex items-center gap-2 text-sm text-muted hover:text-fg"><ArrowLeft size={15} /> All {trackName} concepts</Link>
    <header className="space-y-3">
      <div className="flex flex-wrap items-center gap-2"><span className="chip">{trackName}</span>{subjectName && <span className="chip">{subjectName}</span>}<span className="chip">{concept.level}</span><span className="font-mono text-xs text-muted">{steps.length} steps · Lesson {position + 1} of {siblings.length}</span></div>
      <h1 className="text-3xl font-bold tracking-tight sm:text-5xl">{concept.title}</h1>
      <p className="max-w-3xl text-sm text-muted sm:text-base">{walkthrough.summary}</p>
    </header>
    {prerequisites}
    {iso ? <IsoConceptLesson concept={concept} /> : <VisualConceptLesson concept={concept} />}
    <section className="card p-4">
      <h2 className="flex items-center gap-2 text-sm font-semibold"><GraduationCap size={17} className="text-accent" /> What you will understand</h2>
      <ul className="mt-2 list-disc space-y-1 pl-5 text-sm">{walkthrough.goals.map(goal => <li key={goal}>{goal}</li>)}</ul>
      <p className="mt-3 text-xs text-muted">{completed} of {steps.length} learning steps marked complete</p>
      <progress className="block mt-2 h-1.5 w-full accent-accent" aria-label="Learning steps completed" value={completed} max={steps.length} />
    </section>
    {references}
    <NextStepStrip slug={concept.slug} track={concept.track} />
    {lessonNavigation}
  </main>

  return <main className="max-w-5xl mx-auto px-4 py-8">
    <Link to={`/concepts?track=${concept.track}${concept.subject ? `&subject=${concept.subject}` : ''}`} className="inline-flex items-center gap-2 text-sm text-muted hover:text-fg"><ArrowLeft size={15} /> All {trackName} concepts</Link>
    <header className="max-w-3xl mt-5">
      <div className="flex flex-wrap items-center gap-2"><span className="chip">{trackName}</span>{subjectName && <span className="chip">{subjectName}</span>}<span className="chip">{concept.level}</span><span className="text-xs text-muted">Lesson {position + 1} of {siblings.length}</span></div>
      <h1 className="text-4xl sm:text-5xl font-bold mt-3">{concept.title}</h1>
      <p className="text-lg text-muted mt-3">{concept.summary}</p>
      <div className="card p-4 mt-5"><div className="flex items-center gap-2 text-sm font-semibold"><GraduationCap size={17} className="text-accent" /> What you will understand</div><p className="text-sm mt-2">{concept.core}</p><div className="mt-3 text-xs text-muted">{completed} of {concept.chapters.length} learning steps marked complete</div><div className="h-1 bg-line rounded mt-2"><div className="h-full bg-accent rounded" style={{ width: `${completed / concept.chapters.length * 100}%` }} /></div></div>
      {concept.track !== 'foundations' && DIAGRAMS[TRACK_DIAGRAMS[concept.track]] && <div className="mt-5"><ConceptDiagramView diagram={DIAGRAMS[TRACK_DIAGRAMS[concept.track]]} compact /></div>}
    </header>

    <div className="grid lg:grid-cols-[220px_1fr] gap-8 mt-8">
      <aside className="space-y-5">
        <section className="card p-4"><h2 className="text-sm font-semibold">Lesson map</h2><ol className="mt-3 space-y-2">{concept.chapters.map((chapter, index) => {
          const done = Boolean(chaptersRead[`concept/${concept.slug}/${chapter.id}`])
          return <li key={chapter.id}><a href={`#${chapter.id}`} className="flex gap-2 items-start text-sm text-muted hover:text-fg"><span className="mt-0.5">{done ? <CheckCircle2 size={15} className="text-ok" /> : <Circle size={15} />}</span><span>{String(index + 1).padStart(2, '0')} · {chapter.title}</span></a></li>
        })}</ol></section>
        {prerequisites}
      </aside>

      <article className="min-w-0 space-y-10">
        {concept.chapters.map((chapter, index) => {
          const read = Boolean(chaptersRead[`concept/${concept.slug}/${chapter.id}`])
          return <section key={chapter.id} id={chapter.id} className="scroll-mt-20">
            <div className="flex items-baseline gap-3"><span className="text-3xl font-bold text-accent/70 font-mono">{String(index + 1).padStart(2, '0')}</span><span className="chip">{chapter.tag}</span></div>
            <h2 className="text-2xl font-bold mt-2">{chapter.title}</h2><p className="text-sm text-muted mt-1">{chapter.summary}</p>
            <div className="space-y-4 mt-5">{chapter.blocks.map((block, blockIndex) => <BlockView key={blockIndex} b={block} qkey={`concepts/${concept.slug}/${chapter.id}/${blockIndex}`} />)}</div>
            <button type="button" aria-pressed={read} onClick={() => markChapter(`concept/${concept.slug}/${chapter.id}`)} className={`mt-4 inline-flex items-center gap-2 rounded-lg border px-3 py-2 text-sm ${read ? 'border-ok text-ok' : 'border-line text-muted hover:text-fg'}`}><CheckCircle2 size={15} />{read ? 'Step completed' : 'Mark this step complete'}</button>
          </section>
        })}

        {references}
        <NextStepStrip slug={concept.slug} track={concept.track} />
        {lessonNavigation}
      </article>
    </div>
  </main>
}
