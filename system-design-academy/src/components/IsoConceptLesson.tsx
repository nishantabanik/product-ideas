import { useEffect, useMemo, useRef, useState, type CSSProperties, type KeyboardEvent } from 'react'
import { ArrowLeft, ArrowRight, Check, CheckCircle2, Pause, Play, RotateCcw } from 'lucide-react'
import { useLocation, useNavigate } from 'react-router-dom'
import type { ConceptLesson } from '../content/concepts'
import { ISO_LESSONS, type IsoLesson } from '../content/iso-lessons'
import { Scene, stateAt } from '../lib/iso/iso.js'
import { useApp } from '../store'
import BlockView from './BlockView'
import './IsoConceptLesson.css'

function Walkthrough({ concept, lesson, index, goTo }: {
  concept: ConceptLesson
  lesson: IsoLesson
  index: number
  goTo: (index: number) => void
}) {
  const host = useRef<HTMLDivElement>(null)
  const scene = useRef<Scene | null>(null)
  const [paused, setPaused] = useState(false)
  const [speed, setSpeed] = useState(1)
  const [replay, setReplay] = useState(0)
  const step = lesson.steps[index]
  const last = index === lesson.steps.length - 1
  const chapterKey = `concept/${concept.slug}/${step.id}`
  const chaptersRead = useApp(store => store.chaptersRead)
  const markChapter = useApp(store => store.markChapter)
  const read = Boolean(chaptersRead[chapterKey])
  const quiz = concept.chapters.find(chapter => chapter.id === 'check')?.blocks[0]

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

  useEffect(() => {
    if (!host.current) return
    const instance = new Scene(host.current)
    instance.build(lesson.nodes, lesson.zones)
    scene.current = instance
    return () => {
      instance.destroy()
      scene.current = null
    }
  }, [lesson])

  useEffect(() => {
    scene.current?.apply(stateAt(sceneLesson, index))
  }, [sceneLesson, index, replay])

  useEffect(() => { scene.current?.pause(paused) }, [paused, index])
  useEffect(() => { scene.current?.speed(speed) }, [speed, index])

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

  return <section className="iso-lesson concept-visual-grid scroll-mt-24" tabIndex={0} aria-label="Animated lesson walkthrough" onKeyDown={onKeyDown}>
    <div className="min-w-0 space-y-4">
      <figure className="card overflow-hidden">
        <div className="iso-scene-head">
          <span>On the diagram</span>
          <span>Scene {String(index + 1).padStart(2, '0')}</span>
        </div>
        <div ref={host} className="iso-scene-host" role="group" aria-label={`Scene for step ${index + 1}: ${step.t}`} />
        <figcaption className="iso-scene-foot">
          <div className="iso-motion">
            <button type="button" className="btn btn-ghost !p-2" title="Replay animation" aria-label="Replay animation" onClick={replayScene}><RotateCcw size={17} /></button>
            <button type="button" className="btn btn-ghost !p-2" title={paused ? 'Resume animation' : 'Pause animation'} aria-label={paused ? 'Resume animation' : 'Pause animation'} onClick={() => setPaused(value => !value)}>{paused ? <Play size={17} /> : <Pause size={17} />}</button>
            <button type="button" className="btn btn-ghost iso-speed" title="Playback speed" aria-label={`Playback speed ${speed} times`} onClick={() => setSpeed(value => value === 1 ? 1.5 : value === 1.5 ? 0.5 : 1)}>{speed}×</button>
          </div>
          <p>Badges show what each part is doing at this step.</p>
        </figcaption>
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
      <div className="space-y-3 text-sm leading-relaxed sm:text-base">{step.paragraphs.map(paragraph => <p key={paragraph}>{paragraph}</p>)}</div>
      <div className="rounded-lg border border-line border-l-4 !border-l-accent bg-surface-2 p-3 text-sm">
        <p className="mb-1 text-xs font-bold uppercase tracking-wide">Key idea</p>
        <p>{step.keyIdea}</p>
      </div>
      {step.practice && <p className="text-sm text-muted"><strong className="text-fg">Practice:</strong> {step.practice}</p>}
      {last && quiz && <section className="space-y-2"><h3 className="text-sm font-bold">Check your understanding</h3><BlockView b={quiz} qkey={`concepts/${concept.slug}/check/0`} /></section>}
      <button type="button" aria-pressed={read} className={`flex w-fit items-center gap-2 text-sm font-medium ${read ? 'text-ok' : 'text-muted hover:text-fg'}`} onClick={() => markChapter(chapterKey)}>
        <CheckCircle2 size={16} />{read ? 'Step completed' : 'Mark this step complete'}
      </button>
      <div className="mt-auto flex flex-wrap items-center gap-2 border-t border-line pt-4">
        <button type="button" className="btn btn-ghost text-sm" disabled={index === 0} onClick={() => goTo(index - 1)}><ArrowLeft size={16} /> Back</button>
        {last
          ? <span className="inline-flex items-center gap-2 text-sm font-semibold text-muted"><Check size={16} /> End of walkthrough</span>
          : <button type="button" className="btn btn-primary text-sm" onClick={() => goTo(index + 1)}>Next: {lesson.steps[index + 1].label} <ArrowRight size={16} /></button>}
      </div>
      <p className="text-xs text-muted">Focus the walkthrough for keyboard controls: ← → step · R replay · Space pause</p>
    </article>
  </section>
}

export default function IsoConceptLesson({ concept }: { concept: ConceptLesson }) {
  const { hash } = useLocation()
  const navigate = useNavigate()
  const lesson = ISO_LESSONS[concept.slug]
  const index = Math.max(0, lesson.steps.findIndex(step => `#${step.id}` === hash))

  function goTo(position: number) {
    if (position === index || !lesson.steps[position]) return
    void navigate({ hash: `#${lesson.steps[position].id}` }, { replace: true, preventScrollReset: true })
  }

  return <Walkthrough concept={concept} lesson={lesson} index={index} goTo={goTo} />
}
