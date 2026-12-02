import { useId, useState, type CSSProperties, type KeyboardEvent } from 'react'
import { ArrowLeft, ArrowRight, Check, CheckCircle2, Cpu, Database, FileCode2, MemoryStick, Monitor, Pause, Play, RotateCcw, Server } from 'lucide-react'
import { useLocation, useNavigate } from 'react-router-dom'
import type { ConceptLesson } from '../content/concepts'
import { VISUAL_CONCEPTS, type VisualNode, type VisualStep } from '../content/visual-concepts'
import { useApp } from '../store'
import BlockView from './BlockView'
import './VisualConceptLesson.css'

const icons = { file: FileCode2, process: Cpu, memory: MemoryStick, client: Monitor, service: Server, store: Database }
const signals = { work: 'Work in flight', ok: 'Success', warn: 'Delay or failure' }
type Scene = Pick<VisualStep, 'states' | 'flows' | 'metrics'>

function Diagram({ nodes, scene, paused, replay }: { nodes: VisualNode[]; scene: Scene; paused: boolean; replay: string }) {
  const id = useId()
  return <svg className="concept-scene-svg" viewBox="0 25 720 380" role="img" aria-labelledby={`${id}-title ${id}-desc`} data-paused={paused}>
    <title id={`${id}-title`}>Current step diagram</title>
    <desc id={`${id}-desc`}>{nodes.filter(node => scene.states[node.id]).map(node => `${node.label}: ${scene.states[node.id]}`).join('. ')}. {scene.flows.map(flow => `${nodes.find(node => node.id === flow.from)?.label} to ${nodes.find(node => node.id === flow.to)?.label}: ${flow.label}`).join('. ')}</desc>
    <defs>
      <pattern id={`${id}-grid`} width="36" height="20" patternUnits="userSpaceOnUse">
        <path d="M0 10 18 0 36 10 18 20Z" fill="none" stroke="currentColor" strokeOpacity=".12" />
      </pattern>
      {Object.keys(signals).map(signal => <marker key={signal} id={`${id}-${signal}`} markerWidth="10" markerHeight="10" markerUnits="userSpaceOnUse" refX="7" refY="4" orient="auto" viewBox="0 0 8 8">
        <path data-signal={signal} className="concept-scene-arrow" d="M0 0 8 4 0 8Z" />
      </marker>)}
    </defs>
    <rect x="0" y="25" width="720" height="380" fill={`url(#${id}-grid)`} />
    {scene.flows.map((flow, index) => {
      const from = nodes.find(node => node.id === flow.from)!
      const to = nodes.find(node => node.id === flow.to)!
      const dx = to.x - from.x
      const dy = to.y - from.y
      const length = Math.hypot(dx, dy)
      const parallel = scene.flows.some(other => other.from === flow.to && other.to === flow.from)
      const shift = parallel ? 16 : 0
      const insetX = dx / length * 57
      const insetY = dy / length * 57
      const x1 = from.x + insetX - dy / length * shift
      const y1 = from.y + insetY + dx / length * shift - 13
      const x2 = to.x - insetX - dy / length * shift
      const y2 = to.y - insetY + dx / length * shift - 13
      const packetStyle = {
        '--travel-x': `${x2 - x1}px`, '--travel-y': `${y2 - y1}px`,
        animationDelay: `${index * 190}ms`,
      } as CSSProperties
      return <g key={`${flow.from}-${flow.to}`} data-signal={flow.signal}>
        <line className="concept-scene-edge" {...{ x1, y1, x2, y2 }} strokeDasharray={flow.signal === 'warn' ? '6 5' : undefined} markerEnd={flow.blocked ? undefined : `url(#${id}-${flow.signal})`} />
        {!flow.blocked && <circle key={replay} className="concept-scene-packet" cx={x1} cy={y1} r="5" style={packetStyle} />}
        <text className="concept-scene-flow-label" x={(x1 + x2) / 2} y={(y1 + y2) / 2 - 7}>{flow.label}</text>
      </g>
    })}
    {nodes.map(node => {
      const Icon = icons[node.kind]
      return <g key={node.id} className="concept-scene-node" data-kind={node.kind} data-active={Boolean(scene.states[node.id])} transform={`translate(${node.x} ${node.y})`}>
        <ellipse cy="15" rx="56" ry="15" fill="var(--fg)" opacity=".10" />
        <path className="concept-scene-side" d="M-50 -19 0 3 50 -19 50 0 0 23 -50 0Z" />
        <path className="concept-scene-top" d="M0 -43 50 -19 0 5 -50 -19Z" />
        <Icon x="-13" y="-33" width="26" height="26" strokeWidth="1.7" />
        <text className="concept-scene-node-label" y="43">{node.label}</text>
        <text className="concept-scene-node-state" y="63">{scene.states[node.id] ?? 'Inactive'}</text>
      </g>
    })}
  </svg>
}

function LessonStep({ concept, nodes, steps, index, goTo }: {
  concept: ConceptLesson; nodes: VisualNode[]; steps: VisualStep[]; index: number; goTo: (index: number) => void
}) {
  const step = steps[index]
  const chapterKey = `concept/${concept.slug}/${step.chapterId}`
  const read = useApp(store => Boolean(store.chaptersRead[chapterKey]))
  const markChapter = useApp(store => store.markChapter)
  const [alternateFor, setAlternateFor] = useState<string>()
  const [paused, setPaused] = useState(false)
  const [replay, setReplay] = useState(0)
  const alternate = alternateFor === step.chapterId
  const scene = alternate && step.alternate ? step.alternate : step
  const quiz = concept.chapters.find(chapter => chapter.id === 'check')?.blocks[0]
  const last = index === steps.length - 1

  function onKeyDown(event: KeyboardEvent<HTMLElement>) {
    if (event.target !== event.currentTarget || event.altKey || event.ctrlKey || event.metaKey) return
    switch (event.key) {
      case 'ArrowLeft': goTo(index - 1); break
      case 'ArrowRight': goTo(index + 1); break
      case 'r': setReplay(value => value + 1); break
      case ' ': setPaused(value => !value); break
      default: return
    }
    event.preventDefault()
  }

  return <section id={step.chapterId} className="concept-visual-grid scroll-mt-24" tabIndex={0} aria-label="Interactive lesson walkthrough" onKeyDown={onKeyDown}>
    <div className="concept-visual-stage min-w-0 space-y-4">
      <figure className="concept-scene card overflow-hidden">
        <dl className="grid grid-cols-3 gap-2 p-3 sm:p-4">
          {scene.metrics.map(([label, value]) => <div key={label} className="concept-scene-metric min-w-0 rounded-lg border px-2 py-2 sm:px-3">
            <dt className="font-mono text-[10px] uppercase tracking-wide text-muted sm:text-xs">{label}</dt>
            <dd className="mt-1 break-words text-xs font-bold sm:text-base">{value}</dd>
          </div>)}
        </dl>
        <Diagram nodes={nodes} scene={scene} paused={paused} replay={`${step.chapterId}/${alternate}/${replay}`} />
        <details className="mx-3 rounded-lg border border-line p-2 text-sm sm:hidden">
          <summary className="cursor-pointer font-semibold">Diagram details</summary>
          <ul className="mt-2 space-y-1">
            {nodes.filter(node => scene.states[node.id]).map(node => <li key={node.id}><strong>{node.label}:</strong> {scene.states[node.id]}</li>)}
            {scene.flows.map(flow => <li key={`${flow.from}-${flow.to}`} className="text-muted">{nodes.find(node => node.id === flow.from)?.label} → {nodes.find(node => node.id === flow.to)?.label}: {flow.label}</li>)}
          </ul>
        </details>
        <figcaption className="flex flex-wrap items-center justify-between gap-3 p-3 sm:p-4">
          <ul className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted" aria-label="Diagram legend">
            {Object.entries(signals).map(([signal, label]) => <li key={signal} data-signal={signal} className="flex items-center gap-1.5"><span className="concept-scene-swatch" />{label}</li>)}
          </ul>
          <div className="concept-motion-controls flex gap-2">
            <button type="button" className="btn btn-ghost !p-2" aria-label="Replay animation" title="Replay animation" disabled={!scene.flows.length} onClick={() => setReplay(value => value + 1)}><RotateCcw size={17} /></button>
            <button type="button" className="btn btn-ghost !p-2" aria-label={paused ? 'Resume animation' : 'Pause animation'} title={paused ? 'Resume animation' : 'Pause animation'} disabled={!scene.flows.length} onClick={() => setPaused(value => !value)}>{paused ? <Play size={17} /> : <Pause size={17} />}</button>
          </div>
        </figcaption>
      </figure>

      <nav className="card p-3 sm:p-4" aria-label="Lesson map">
        <div className="flex justify-between gap-2 font-mono text-xs"><h2 className="font-bold uppercase tracking-wide">In this lesson</h2><span className="text-muted">Step {index + 1} of {steps.length}</span></div>
        <ol className="concept-step-track mt-4 grid grid-cols-5 gap-1">
          {steps.map((item, position) => <li className="relative min-w-0 text-center" key={item.chapterId}>
            <button type="button" className="concept-step-stop" aria-current={position === index ? 'step' : undefined} aria-label={`Step ${position + 1}: ${item.label}`} onClick={() => goTo(position)}>
              {position + 1}
            </button>
            <span className={`mt-2 block text-[10px] leading-tight sm:text-xs ${position === index ? 'font-bold text-fg' : 'text-muted'}`} aria-hidden="true">{item.label}</span>
          </li>)}
        </ol>
      </nav>
    </div>

    <article className="card flex min-w-0 flex-col gap-4 p-4 sm:p-5" aria-labelledby={`${concept.slug}-step-title`}>
      <div className="flex items-center justify-between gap-2"><span className="font-mono text-xs font-semibold tracking-wider">STEP {index + 1} / {steps.length}</span><span className="chip">{step.tag}</span></div>
      <h2 id={`${concept.slug}-step-title`} className="text-xl font-bold leading-tight sm:text-2xl">{step.title}</h2>
      <div className="space-y-3 text-sm leading-relaxed">{step.paragraphs.map(paragraph => <p key={paragraph}>{paragraph}</p>)}</div>
      {step.alternate && <fieldset className="flex flex-wrap gap-2">
        <legend className="mb-2 text-xs font-semibold uppercase tracking-wide text-muted">Try both outcomes</legend>
        {[step.alternate.baseline, step.alternate.option].map((option, position) => <button key={option} type="button"
          className={`btn text-xs ${alternate === Boolean(position) ? 'btn-primary' : 'btn-ghost'}`} aria-pressed={alternate === Boolean(position)}
          onClick={() => setAlternateFor(position === 1 ? step.chapterId : undefined)}>{option}</button>)}
      </fieldset>}
      <div className="rounded-lg border border-line border-l-4 !border-l-accent bg-surface-2 p-3 text-sm" role="status">
        <p className="mb-1 text-xs font-bold uppercase tracking-wide">Key idea</p>
        <p>{scene.takeaway}</p>
      </div>
      {step.chapterId === 'analysis' && <p className="text-sm text-muted"><strong className="text-fg">Practice:</strong> {concept.exercise}</p>}
      {last && quiz && <section className="space-y-2"><h3 className="text-sm font-bold">Check your understanding</h3><BlockView b={quiz} qkey={`concepts/${concept.slug}/check/0`} /></section>}
      <button type="button" aria-pressed={read} className={`flex w-fit items-center gap-2 text-sm font-medium ${read ? 'text-ok' : 'text-muted hover:text-fg'}`} onClick={() => markChapter(chapterKey)}>
        <CheckCircle2 size={16} />{read ? 'Step completed' : 'Mark this step complete'}
      </button>
      <div className="mt-auto flex flex-wrap items-center gap-2 border-t border-line pt-4">
        <button type="button" className="btn btn-ghost text-sm" disabled={index === 0} onClick={() => goTo(index - 1)}><ArrowLeft size={16} /> Back</button>
        {last
          ? <span className="inline-flex items-center gap-2 text-sm font-semibold text-muted"><Check size={16} /> End of walkthrough</span>
          : <button type="button" className="btn btn-primary text-sm" onClick={() => goTo(index + 1)}>Next: {steps[index + 1].label} <ArrowRight size={16} /></button>}
      </div>
      <p className="text-xs text-muted">Focus the walkthrough for keyboard controls: ← → step · R replay · Space pause</p>
    </article>
  </section>
}

export default function VisualConceptLesson({ concept }: { concept: ConceptLesson }) {
  const { hash } = useLocation()
  const navigate = useNavigate()
  const visual = VISUAL_CONCEPTS[concept.slug]!
  const index = Math.max(0, visual.steps.findIndex(step => `#${step.chapterId}` === hash))

  function goTo(position: number) {
    if (position === index || !visual.steps[position]) return
    void navigate({ hash: `#${visual.steps[position].chapterId}` }, { replace: true, preventScrollReset: true })
  }

  return <LessonStep key={concept.slug} concept={concept} nodes={visual.nodes} steps={visual.steps} index={index} goTo={goTo} />
}
