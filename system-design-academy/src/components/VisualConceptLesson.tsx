import { useId, useState, type CSSProperties, type KeyboardEvent } from 'react'
import { ArrowLeft, ArrowRight, Check, CheckCircle2, Cpu, Database, FileCode2, MemoryStick, Monitor, Pause, Play, RotateCcw, Server } from 'lucide-react'
import { useLocation, useNavigate } from 'react-router-dom'
import type { ConceptLesson } from '../content/concepts'
import { VISUAL_CONCEPTS, type VisualNode, type VisualStep } from '../content/visual-concepts'
import { useApp } from '../store'
import BlockView from './BlockView'
import './VisualConceptLesson.css'

const icons = { file: FileCode2, process: Cpu, memory: MemoryStick, client: Monitor, service: Server, store: Database }
const signals = { work: 'Request or work', ok: 'Success', warn: 'Delay or problem' }
type Scene = Pick<VisualStep, 'states' | 'positions' | 'flows'>

function Diagram({ nodes, scene, paused, replay }: { nodes: VisualNode[]; scene: Scene; paused: boolean; replay: string }) {
  const id = useId()
  const layout = nodes.map(node => {
    const [x, y] = scene.positions?.[node.id] ?? [node.x, node.y]
    return { ...node, x, y, state: scene.states[node.id] }
  })
  return <svg className="concept-scene-svg" viewBox="0 30 720 395" role="img" aria-labelledby={`${id}-title ${id}-desc}`} data-paused={paused}>
    <title id={`${id}-title`}>Current step diagram</title>
    <desc id={`${id}-desc`}>{nodes.filter(node => scene.states[node.id]).map(node => `${node.label}: ${scene.states[node.id]}`).join('. ')}. {scene.flows.map(flow => `${nodes.find(node => node.id === flow.from)?.label} to ${nodes.find(node => node.id === flow.to)?.label}: ${flow.label}`).join('. ')}</desc>
    <defs>
      <pattern id={`${id}-grid`} width="36" height="20" patternUnits="userSpaceOnUse">
        <path d="M0 10 18 0 36 10 18 20Z" fill="none" stroke="currentColor" strokeOpacity=".18" />
      </pattern>
      <radialGradient id={`${id}-fade`}>
        <stop offset=".35" stopColor="white" />
        <stop offset="1" stopColor="white" stopOpacity="0" />
      </radialGradient>
      <mask id={`${id}-grid-mask`}><rect x="0" y="30" width="720" height="395" fill={`url(#${id}-fade)`} /></mask>
      {Object.keys(signals).map(signal => <marker key={signal} id={`${id}-${signal}`} markerWidth="10" markerHeight="10" markerUnits="userSpaceOnUse" refX="7" refY="4" orient="auto" viewBox="0 0 8 8">
        <path data-signal={signal} className="concept-scene-arrow" d="M0 0 8 4 0 8Z" />
      </marker>)}
    </defs>
    <rect x="0" y="30" width="720" height="395" fill={`url(#${id}-grid)`} mask={`url(#${id}-grid-mask)`} />
    {scene.flows.map((flow, index) => {
      const from = layout.find(node => node.id === flow.from)!
      const to = layout.find(node => node.id === flow.to)!
      const dx = to.x - from.x
      const dy = to.y - from.y
      const length = Math.hypot(dx, dy)
      const parallel = scene.flows.some(other => other.from === flow.to && other.to === flow.from)
      const shift = parallel ? 19 : 0
      const insetX = dx / length * 57
      const insetY = dy / length * 57
      const x1 = from.x + insetX - dy / length * shift
      const y1 = from.y + insetY + dx / length * shift - 13
      const x2 = to.x - insetX - dy / length * shift
      const y2 = to.y - insetY + dx / length * shift - 13
      const bendX = x1 + (x2 - x1) * .53
      const bendY = y1 + (y2 - y1) * .29 + (parallel ? dx / length * 9 : 0)
      return <g key={`${replay}/${flow.from}-${flow.to}`} data-signal={flow.signal} className="concept-scene-route">
        <polyline className="concept-scene-edge" points={`${x1},${y1} ${bendX},${bendY} ${x2},${y2}`}
          strokeDasharray={flow.signal === 'warn' ? '6 5' : undefined} markerEnd={flow.blocked ? undefined : `url(#${id}-${flow.signal})`} />
        {flow.blocked
          ? <g transform={`translate(${bendX} ${bendY})`}><circle className="concept-scene-break" r="8" /><path d="m-3 -3 6 6m0 -6-6 6" fill="none" stroke="white" strokeWidth="1.5" /></g>
          : <g transform={`translate(${x1} ${y1})`}>
            {Array.from({ length: flow.copies ?? 1 }, (_, copy) => <g className="concept-scene-packet" key={copy} style={{
              '--bend-x': `${bendX - x1}px`, '--bend-y': `${bendY - y1}px`,
              '--travel-x': `${x2 - x1}px`, '--travel-y': `${y2 - y1}px`,
              animationDelay: `${440 + index * 440 + copy * 230}ms`,
            } as CSSProperties}>
              <circle r="9" className="concept-scene-packet-halo" />
              <rect x="-4" y="-4" width="8" height="8" rx="2" className="concept-scene-packet-body" />
            </g>)}
          </g>}
        <text className="concept-scene-flow-label" x={bendX} y={bendY - (flow.blocked ? 14 : 9)}>{flow.label}</text>
      </g>
    })}
    {layout.map((node, index) => {
      const Icon = icons[node.kind]
      const badgeWidth = Math.max(75, (node.state?.length ?? 0) * 7.3 + 24)
      return <g key={node.id} className="concept-scene-node" data-kind={node.kind} data-active={Boolean(node.state)} style={{
        '--node-x': `${node.x}px`, '--node-y': `${node.y}px`, '--node-delay': `${index * 48}ms`,
      } as CSSProperties}>
        <ellipse cy="15" rx="55" ry="15" fill="var(--fg)" opacity=".12" />
        {node.kind === 'store' ? <>
          <path className="concept-scene-side" d="M-42 -23H42V4C42 26-42 26-42 4Z" />
          <path className="concept-scene-seam" d="M-42 -7C-42 15 42 15 42 -7" />
          <ellipse cy="-23" rx="42" ry="19" className="concept-scene-top" />
        </> : <>
          <path className="concept-scene-side" d="M-50 -23 0 0 50 -23V0L0 25-50 0Z" />
          <path className="concept-scene-face" d="M0 0 50-23V0L0 25Z" />
          <path className="concept-scene-top" d="M0 -46 50 -23 0 0 -50 -23Z" />
        </>}
        <Icon x="-13" y="-36" width="26" height="26" strokeWidth="1.7" />
        <text className="concept-scene-node-label" y="46">{node.label}</text>
        {node.state && <g key={node.state} className="concept-scene-state">
          <rect x={-badgeWidth / 2} y="54" width={badgeWidth} height="23" rx="11.5" />
          <circle cx={-badgeWidth / 2 + 9} cy="65.5" r="2.5" />
          <text className="concept-scene-node-state" x="4" y="70">{node.state}</text>
        </g>}
      </g>
    })}
  </svg>
}

function LessonStep({ concept, nodes, steps, index, goTo }: {
  concept: ConceptLesson; nodes: VisualNode[]; steps: VisualStep[]; index: number; goTo: (index: number) => void
}) {
  const step = steps[index]
  const chapterKey = `concept/${concept.slug}/${step.chapterId}`
  const chaptersRead = useApp(store => store.chaptersRead)
  const read = Boolean(chaptersRead[chapterKey])
  const markChapter = useApp(store => store.markChapter)
  const [alternateFor, setAlternateFor] = useState<string>()
  const [paused, setPaused] = useState(false)
  const [replay, setReplay] = useState(0)
  const alternate = alternateFor === step.chapterId
  const scene = alternate && step.alternate ? step.alternate : step
  const quiz = concept.chapters.find(chapter => chapter.id === 'check')?.blocks[0]
  const last = index === steps.length - 1
  const hasMotion = scene.flows.some(flow => !flow.blocked)
  function replayScene() {
    if (!hasMotion) return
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

  return <section id={step.chapterId} className="concept-visual-grid scroll-mt-24" tabIndex={0} aria-label="Interactive lesson walkthrough" onKeyDown={onKeyDown}>
    <div className="concept-visual-stage min-w-0 space-y-4">
      <figure className="concept-scene card overflow-hidden">
        <div className="concept-scene-heading flex items-center justify-between gap-3 px-3 pt-3 sm:px-4 sm:pt-4">
          <span className="font-mono text-[10px] font-bold uppercase tracking-widest text-muted">On the diagram</span>
          <span className="concept-scene-counter font-mono text-[10px] font-semibold text-muted">Scene {String(index + 1).padStart(2, '0')}</span>
        </div>
        <dl className="grid grid-cols-3 gap-2 px-3 pt-2 sm:px-4">
          {scene.metrics.map(([label, value]) => <div key={label} className="concept-scene-metric min-w-0 rounded-lg border px-2 py-2 sm:px-3">
            <dt className="font-mono text-[10px] uppercase tracking-wide text-muted sm:text-xs">{label}</dt>
            <dd key={value} className="concept-scene-value mt-1 break-words text-xs font-bold sm:text-base">{value}</dd>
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
            <button type="button" className="btn btn-ghost !p-2" aria-label="Replay animation" title="Replay animation" disabled={!hasMotion} onClick={replayScene}><RotateCcw size={17} /></button>
            <button type="button" className="btn btn-ghost !p-2" aria-label={paused ? 'Resume animation' : 'Pause animation'} title={paused ? 'Resume animation' : 'Pause animation'} disabled={!hasMotion} onClick={() => setPaused(value => !value)}>{paused ? <Play size={17} /> : <Pause size={17} />}</button>
          </div>
        </figcaption>
      </figure>

      <nav className="card p-3 sm:p-4" aria-label="Lesson map">
        <div className="flex justify-between gap-2 font-mono text-xs"><h2 className="font-bold uppercase tracking-wide">In this lesson</h2><span className="text-muted">Step {index + 1} of {steps.length}</span></div>
        <ol className="concept-step-track mt-4 grid" style={{
          '--step-count': steps.length, '--step-progress': `${100 * index / (steps.length - 1)}%`,
        } as CSSProperties}>
          {steps.map((item, position) => <li className="relative min-w-0 text-center" key={item.chapterId}>
            <button type="button" className="concept-step-stop" aria-current={position === index ? 'step' : undefined}
              data-done={Boolean(chaptersRead[`concept/${concept.slug}/${item.chapterId}`])}
              aria-label={`Step ${position + 1}: ${item.label}`} onClick={() => goTo(position)}>
              {position + 1}
            </button>
          </li>)}
        </ol>
        <p className="mt-2 text-center text-sm font-bold">{step.label}</p>
      </nav>
    </div>

    <article className="card flex min-w-0 flex-col gap-4 p-4 sm:p-5" aria-labelledby={`${concept.slug}-step-title`}>
      <div className="flex items-center justify-between gap-2"><span className="font-mono text-xs font-semibold tracking-wider">STEP {index + 1} / {steps.length}</span><span className="chip">{step.tag}</span></div>
      <h2 id={`${concept.slug}-step-title`} className="text-xl font-bold leading-tight sm:text-2xl">{step.title}</h2>
      <div className="space-y-3 text-sm leading-relaxed sm:text-base">{step.paragraphs.map(paragraph => <p key={paragraph}>{paragraph}</p>)}</div>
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
      {step.practice && <p className="text-sm text-muted"><strong className="text-fg">Practice:</strong> {step.practice}</p>}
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
