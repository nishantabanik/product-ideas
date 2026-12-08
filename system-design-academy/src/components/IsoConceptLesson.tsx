import { useEffect, useMemo, useRef, useState, type CSSProperties, type FormEvent, type KeyboardEvent } from 'react'
import { ArrowLeft, ArrowRight, Check, CheckCircle2, Pause, Play, RotateCcw } from 'lucide-react'
import { useLocation, useNavigate } from 'react-router-dom'
import type { ConceptLesson } from '../content/concepts'
import { ISO_LESSONS, type IsoLesson } from '../content/iso-lessons'
import { ISO_COMPONENTS } from '../content/iso-components'
import { Scene, stateAt } from '../lib/iso/iso.js'
import { useApp } from '../store'
import BlockView from './BlockView'
import IsoLessonCoach, { type CoachComponent } from './IsoLessonCoach'
import './IsoConceptLesson.css'

function Walkthrough({ concept, lesson, index, goTo }: {
  concept: ConceptLesson
  lesson: IsoLesson
  index: number
  goTo: (index: number) => void
}) {
  const host = useRef<HTMLDivElement>(null)
  const pan = useRef<HTMLDivElement>(null)
  const componentDetails = useRef<HTMLDivElement>(null)
  const scene = useRef<Scene | null>(null)
  const [paused, setPaused] = useState(false)
  const [speed, setSpeed] = useState(1)
  const [replay, setReplay] = useState(0)
  const [inspection, setInspection] = useState<{ index: number; id: string }>()
  const [predictionResult, setPredictionResult] = useState<{ index: number; feedback: string; explanation: string }>()
  const [coachOpen, setCoachOpen] = useState(false)
  const [coachSubject, setCoachSubject] = useState<{ index: number; component: CoachComponent }>()
  const step = lesson.steps[index]
  const beginnerOpening = index === 0 && concept.level === 'Foundations'
  const result = predictionResult?.index === index ? predictionResult : undefined
  const last = index === lesson.steps.length - 1
  const chapterKey = `concept/${concept.slug}/${step.id}`
  const chaptersRead = useApp(store => store.chaptersRead)
  const markChapter = useApp(store => store.markChapter)
  const read = Boolean(chaptersRead[chapterKey])
  const quiz = concept.chapters.find(chapter => chapter.id === 'check')?.blocks[0]
  const quizKey = `concepts/${concept.slug}/check/${concept.checkVersion ?? 0}`

  const sceneLesson = useMemo(() => ({
    nodes: lesson.nodes,
    zones: lesson.zones,
    steps: lesson.steps.map(item => ({
      ...item,
      add: item.add ?? [],
      del: item.del ?? [],
      hot: item.hot ?? [],
      flow: item.flow ?? [],
      st: item.st ?? [],
      acts: item.acts ?? (item.flow ?? []).map(flow => ({ k: 'flow' as const, ...flow })),
    })),
  }), [lesson])
  const diagram = useMemo(() => {
    const state = stateAt(sceneLesson, index)
    if (!beginnerOpening) return state
    const opening = sceneLesson.steps[index]
    // Keep every actor used by the opening animation or status visible.
    const focus = new Set([
      ...opening.hot,
      ...opening.st.map(item => item.id),
      ...opening.flow.flatMap(edge => [edge.a, edge.b]),
      ...opening.acts.flatMap(act => act.k === 'say' ? [act.id] : [act.a, act.b]),
    ])
    if (!focus.size) return state
    return { ...state, vis: new Set([...state.vis].filter(id => focus.has(id))) }
  }, [sceneLesson, index, beginnerOpening])
  const selected = inspection?.index === index
    ? lesson.nodes.find(node => node.id === inspection.id && diagram.vis.has(node.id))
    : undefined
  const selectedStatus = step.st?.find(status => status.id === selected?.id)
  const selectedDescription = selected ? ISO_COMPONENTS[concept.slug][selected.id] : ''
  const labelOf = (id: string) => lesson.nodes.find(node => node.id === id)?.label ?? id

  useEffect(() => {
    const element = host.current
    if (!element) return
    const instance = new Scene(element)
    instance.build(lesson.nodes, lesson.zones)
    const svg = element.querySelector('svg')!
    svg.setAttribute('role', 'group')
    svg.classList.add('inspectable')
    for (const node of lesson.nodes) {
      const icon = svg.querySelector(`.node[data-id="${node.id}"]`)!
      icon.setAttribute('role', 'button')
      icon.setAttribute('aria-label', `Inspect ${node.label}`)
      icon.setAttribute('aria-controls', 'iso-component-details')
    }
    scene.current = instance
    return () => {
      instance.destroy()
      scene.current = null
    }
  }, [lesson])

  useEffect(() => {
    scene.current?.apply(diagram)
    for (const node of host.current?.querySelectorAll<SVGGElement>('.node') ?? []) {
      const visible = diagram.vis.has(node.dataset.id!)
      node.setAttribute('tabindex', visible ? '0' : '-1')
      node.setAttribute('aria-hidden', String(!visible))
    }
  }, [diagram, replay])

  useEffect(() => {
    for (const node of host.current?.querySelectorAll<SVGGElement>('.node') ?? []) {
      node.setAttribute('aria-pressed', String(node.dataset.id === selected?.id))
    }
    componentDetails.current?.scrollIntoView?.({ block: 'nearest' })
  }, [selected])

  useEffect(() => { scene.current?.pause(paused) }, [paused, index])
  useEffect(() => { scene.current?.speed(speed) }, [speed, index])
  // On narrow screens the scene is wider than the viewport. Start each step
  // centred so the middle of the diagram, not an empty edge, is visible.
  useEffect(() => {
    const element = pan.current
    if (!element) return
    element.scrollLeft = Math.max(0, (element.scrollWidth - element.clientWidth) / 2)
  }, [index, lesson])
  useEffect(() => {
    if (!result) return
    host.current?.focus({ preventScroll: true })
    host.current?.scrollIntoView({ block: 'start' })
  }, [result])

  function replayScene() {
    setPaused(false)
    setReplay(value => value + 1)
  }

  function onKeyDown(event: KeyboardEvent<HTMLElement>) {
    if (event.target !== event.currentTarget || event.altKey || event.ctrlKey || event.metaKey) return
    switch (event.key) {
      case 'ArrowLeft': goTo(index - 1); break
      case 'ArrowRight': goTo(index + 1); break
      case 'r': case 'R': replayScene(); break
      case ' ': setPaused(value => !value); break
      default: return
    }
    event.preventDefault()
  }

  function inspect(target: EventTarget | null) {
    const node = target instanceof Element ? target.closest<SVGGElement>('.node.on, .lab.on') : null
    const id = node?.dataset.id
    if (id) setInspection(current => current?.index === index && current.id === id ? undefined : { index, id })
  }

  function showPrediction(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!step.prediction) return
    const choice = new FormData(event.currentTarget).get('prediction')
    const feedback = choice === null ? 'What happened' : Number(choice) === step.prediction.correct ? 'You got it' : 'Here’s what happened instead'
    setPredictionResult({ index: index + 1, feedback, explanation: step.prediction.explanation })
    setPaused(false)
    goTo(index + 1)
  }

  return <section className="iso-lesson concept-visual-grid scroll-mt-24" tabIndex={0} aria-label="Animated lesson walkthrough" onKeyDown={onKeyDown}>
    <div className="min-w-0 space-y-4">
      <figure className="card overflow-hidden">
        <div className="iso-scene-head">
          <span>On the diagram</span>
          <span>Scene {String(index + 1).padStart(2, '0')}</span>
        </div>
        <div className="iso-scene-pan" data-beginner-opening={beginnerOpening || undefined} ref={pan}>
          <div ref={host} className="iso-scene-host scroll-mt-20" role="group" tabIndex={-1}
            aria-label={`Scene for step ${index + 1}: ${step.t}`} aria-describedby={result ? 'iso-prediction-result' : undefined}
            onClick={event => inspect(event.target)}
            onKeyDown={event => {
              if (event.key !== 'Enter' && event.key !== ' ') return
              event.preventDefault()
              inspect(event.target)
            }} />
        </div>
        <figcaption className="iso-scene-foot">
          <div className="iso-motion">
            <button type="button" className="btn btn-ghost !p-2" title="Replay animation" aria-label="Replay animation" onClick={replayScene}><RotateCcw size={17} /></button>
            <button type="button" className="btn btn-ghost !p-2" title={paused ? 'Resume animation' : 'Pause animation'} aria-label={paused ? 'Resume animation' : 'Pause animation'} onClick={() => setPaused(value => !value)}>{paused ? <Play size={17} /> : <Pause size={17} />}</button>
            <button type="button" className="btn btn-ghost iso-speed" title="Playback speed" aria-label={`Playback speed ${speed} times`} onClick={() => setSpeed(value => value === 1 ? 1.5 : value === 1.5 ? 0.5 : 1)}>{speed}×</button>
          </div>
          <p>Select an icon or its label to see what it does. {!beginnerOpening && <span className="sm:hidden">Swipe the diagram to pan.</span>}</p>
        </figcaption>
        {result && <p id="iso-prediction-result" className="border-t border-line bg-surface-2 p-3 text-sm">
          <strong>{result.feedback}: </strong>{result.explanation}
        </p>}
        <div id="iso-component-details" aria-live="polite">
          {selected && <div ref={componentDetails} className="space-y-2 border-t border-line p-3 text-sm">
            <h2 className="font-bold">{selected.label}</h2>
            <p>{selectedDescription}</p>
            {selectedStatus && <p><strong>Status in this scene:</strong> {selectedStatus.t}</p>}
            {(step.flow ?? []).filter(flow => flow.a === selected.id || flow.b === selected.id).map((flow, position) =>
              <p key={position} className="text-muted">{labelOf(flow.a)} → {labelOf(flow.b)}{flow.t ? `: ${flow.t}` : ''}{flow.err ? ' (failed or refused)' : ''}</p>
            )}
            <button type="button" className="btn btn-ghost text-sm"
              onClick={() => {
                setCoachSubject({ index, component: { label: selected.label, description: selectedDescription, status: selectedStatus?.t } })
                setCoachOpen(true)
              }}>Ask about this <span className="sr-only">component: {selected.label}</span></button>
          </div>}
        </div>
      </figure>

      <nav className="card p-3 sm:p-4" aria-label="Lesson map">
        <div className="flex justify-between gap-2 font-mono text-xs">
          <h2 className="font-bold uppercase tracking-wide">In this lesson</h2>
          <span className="text-muted">Step {index + 1} of {lesson.steps.length}</span>
        </div>
        <ol className="iso-step-track mt-4" style={{ '--steps': lesson.steps.length } as CSSProperties}>
          {lesson.steps.map((item, position) => <li key={item.id}>
            <button type="button" className="iso-step" aria-current={position === index ? 'step' : undefined}
              data-done={Boolean(chaptersRead[`concept/${concept.slug}/${item.id}`])}
              aria-label={`Step ${position + 1}: ${item.label}`} onClick={() => goTo(position)}>{position + 1}</button>
          </li>)}
        </ol>
        <p className="mt-2 text-center text-sm font-bold">{step.label}</p>
      </nav>
    </div>

    <article className="card flex min-w-0 flex-col gap-4 p-4 sm:p-5" aria-labelledby={`${concept.slug}-step-title`}>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="font-mono text-xs font-semibold tracking-wider">STEP {index + 1} / {lesson.steps.length}</span>
        <span className="chip">{step.tag}</span>
      </div>
      <h2 id={`${concept.slug}-step-title`} className="text-xl font-bold leading-tight sm:text-2xl">{step.t}</h2>
      <div className="space-y-3 text-sm leading-relaxed sm:text-base">
        {(beginnerOpening ? step.paragraphs.slice(0, 1) : step.paragraphs).map(paragraph => <p key={paragraph}>{paragraph}</p>)}
        {beginnerOpening && step.paragraphs.length > 1 && <details className="rounded border border-line p-2">
          <summary className="cursor-pointer font-medium">Read the fuller explanation</summary>
          <div className="mt-2 space-y-3">{step.paragraphs.slice(1).map(paragraph => <p key={paragraph}>{paragraph}</p>)}</div>
        </details>}
      </div>
      {step.glossary && <div key={`glossary-${step.id}`} className="space-y-1 text-sm">
        <p className="text-xs font-semibold text-muted">Words in this scene</p>
        {step.glossary.map(([term, definition]) => <details key={term} className="rounded border border-line px-2 py-1">
          <summary className="cursor-pointer font-medium">{term}</summary>
          <p className="py-1">{definition}</p>
        </details>)}
      </div>}
      <div className="rounded-lg border border-line border-l-4 !border-l-accent bg-surface-2 p-3 text-sm">
        <p className="mb-1 text-xs font-bold uppercase tracking-wide">Key idea</p>
        <p>{step.keyIdea}</p>
      </div>
      {step.prediction && <form key={`prediction-${step.id}`} className="space-y-3 rounded-lg border border-line p-3 text-sm" onSubmit={showPrediction}>
        <p className="text-xs font-bold uppercase tracking-wide text-accent">Make a prediction</p>
        <fieldset className="space-y-2">
          <legend className="mb-2 font-semibold">{step.prediction.question}</legend>
          {step.prediction.options.map((option, position) => <label key={option} className="flex cursor-pointer items-start gap-2 rounded border border-line p-2 hover:bg-surface-2">
            <input type="radio" name="prediction" value={position} className="mt-1 accent-accent" />
            <span>{option}</span>
          </label>)}
        </fieldset>
        <button type="submit" className="btn btn-primary text-sm">Show what happens <ArrowRight size={16} /></button>
      </form>}
      {last && quiz && <section className="space-y-2"><h3 className="text-sm font-bold">Check your understanding</h3><BlockView b={quiz} qkey={quizKey} /></section>}
      <button type="button" aria-pressed={read} className={`flex w-fit items-center gap-2 text-sm font-medium ${read ? 'text-ok' : 'text-muted hover:text-fg'}`} onClick={() => markChapter(chapterKey)}>
        <CheckCircle2 size={16} />{read ? 'Step completed' : 'Mark this step complete'}
      </button>
      <div className="mt-auto flex flex-wrap items-center gap-2 border-t border-line pt-4">
        <button type="button" className="btn btn-ghost text-sm" disabled={index === 0} onClick={() => goTo(index - 1)}><ArrowLeft size={16} /> Back</button>
        {last
          ? <span className="inline-flex items-center gap-2 text-sm font-semibold text-muted"><Check size={16} /> End of walkthrough</span>
          : !step.prediction && <button type="button" className="btn btn-primary text-sm" onClick={() => goTo(index + 1)}>Next: {lesson.steps[index + 1].label} <ArrowRight size={16} /></button>}
      </div>
      <p className="text-xs text-muted">Focus the walkthrough for keyboard controls: ← → step · R replay · Space pause</p>
    </article>
    <IsoLessonCoach slug={concept.slug} title={concept.title} step={step}
      open={coachOpen} onOpenChange={setCoachOpen} component={coachSubject?.index === index ? coachSubject.component : undefined} />
  </section>
}

// The three original visual lessons used topic-specific anchors before moving to ISO.
const legacySteps: Record<string, Record<string, string>> = {
  'sw-program': { command: 'work', mechanism: 'parts', memory: 'parts', forecast: 'example', analysis: 'failure' },
  'sw-api-contracts': { 'two-versions': 'parts', mechanism: 'work', 'test-replies': 'example', 'safe-rollout': 'apply', analysis: 'limits' },
  'sw-distributed': { 'extra-copies': 'parts', mechanism: 'work', 'copy-delay': 'example', 'network-break': 'failure', analysis: 'limits', reconnect: 'apply' },
}

export default function IsoConceptLesson({ concept }: { concept: ConceptLesson }) {
  const { hash } = useLocation()
  const navigate = useNavigate()
  const lesson = ISO_LESSONS[concept.slug]
  const requested = hash.slice(1)
  const stepId = legacySteps[concept.slug]?.[requested]
    ?? (requested === 'mechanism' ? 'work' : requested === 'analysis' ? 'limits' : requested)
  const exact = lesson.steps.findIndex(step => step.id === requested)
  const index = exact >= 0 ? exact : Math.max(0, lesson.steps.findIndex(step => step.id === stepId))

  function goTo(position: number) {
    if (position === index || !lesson.steps[position]) return
    void navigate({ hash: `#${lesson.steps[position].id}` }, { replace: true, preventScrollReset: true })
  }

  return <Walkthrough key={concept.slug} concept={concept} lesson={lesson} index={index} goTo={goTo} />
}
