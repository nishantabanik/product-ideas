import { useEffect, useRef, useState, type FormEvent } from 'react'
import { MessageCircle, Minus, Send } from 'lucide-react'
import { Link } from 'react-router-dom'
import { chat, isConnected, PROVIDERS, type Msg } from '../ai/providers'
import { ISO_COACH } from '../content/iso-coach'
import type { IsoStep } from '../content/iso-lessons'
import { useApp } from '../store'

export interface CoachComponent {
  label: string
  description: string
  status?: string
}

function CoachScene({ title, step, prompts, component }: {
  title: string
  step: IsoStep
  prompts: readonly { question: string; answer: string }[]
  component?: CoachComponent
}) {
  const configured = useApp(store => PROVIDERS.some(({ id }) => isConnected(id, store.ai.providers[id])))
  const [draft, setDraft] = useState('')
  const [messages, setMessages] = useState<Msg[]>([])
  const [pending, setPending] = useState(false)
  const [error, setError] = useState('')
  const log = useRef<HTMLDivElement>(null)

  async function ask(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const question = draft.trim()
    if (!question || pending || !configured) return
    const turn: Msg = { role: 'user', content: question }
    setPending(true)
    setError('')
    try {
      const answer = await chat([{
        role: 'system',
        content: [
          'You are a System Design Academy tutor. Answer in plain text and use short, beginner-friendly examples. Aim for 150 words or fewer unless asked for more. Explain assumptions and keep answers grounded in this lesson.',
          `Lesson: ${title}\nScene: ${step.t}`,
          ...step.paragraphs,
          `Key idea: ${step.keyIdea}`,
          ...(component ? [`Selected component: ${component.label}. ${component.description}${component.status ? ` Status in this scene: ${component.status}.` : ''}`] : []),
        ].join('\n'),
      }, ...messages.slice(-8), turn])
      if (!answer.trim()) throw new Error('Empty answer')
      const reply: Msg = { role: 'assistant', content: answer }
      setMessages(previous => [...previous, turn, reply].slice(-10))
      setDraft('')
      requestAnimationFrame(() => { if (log.current) log.current.scrollTop = log.current.scrollHeight })
    } catch {
      setError('No answer received. Try again or check your provider in Settings.')
    } finally {
      setPending(false)
    }
  }

  return <>
    <p className="truncate border-b border-line px-3 py-2 text-sm font-semibold" title={step.t}>{step.t}</p>
    <div ref={log} className="iso-coach-scroll min-h-0 flex-1 space-y-2 overflow-auto p-3 text-sm">
      {component && <section className="space-y-1 rounded border border-line bg-surface-2 p-2" aria-label={`About ${component.label}`}>
        <h3 className="font-semibold">What does this component do here?</h3>
        <p className="text-xs font-semibold text-muted">{component.label}</p>
        <p>{component.description}</p>
        {component.status && <p className="text-xs text-muted">Status in this scene: {component.status}</p>}
      </section>}
      <p className="text-xs font-semibold text-muted">Questions for this scene</p>
      {prompts.map(prompt => <details key={prompt.question} name="iso-coach-prompts" className="rounded border border-line p-2">
        <summary className="cursor-pointer font-medium">{prompt.question}</summary>
        <p className="mt-2 leading-relaxed">{prompt.answer}</p>
      </details>)}
      <div role="log" aria-label="Coach conversation" className="space-y-2">
        {messages.map((message, index) => <p key={index} className="whitespace-pre-wrap break-words">
          <strong>{message.role === 'user' ? 'You: ' : 'Coach: '}</strong>{message.content}
        </p>)}
      </div>
    </div>
    <div className="border-t border-line p-2">
      {pending && <p className="mb-1 text-xs text-muted" role="status">Thinking…</p>}
      {error && <p className="mb-1 text-xs" role="alert">{error}</p>}
      {configured
        ? <form onSubmit={ask} className="flex items-center gap-2">
          <input aria-label="Ask the AI coach" placeholder="Ask a follow-up…" value={draft} maxLength={1000}
            className="min-w-0 flex-1 rounded border border-line bg-surface-2 px-2 py-1.5 text-base sm:text-sm"
            disabled={pending} onChange={event => setDraft(event.target.value)} />
          <button type="submit" className="btn btn-primary !p-2" aria-label="Send question" disabled={pending || !draft.trim()}><Send size={15} /></button>
        </form>
        : <p className="px-1 text-xs"><Link to="/settings" className="text-accent underline">Connect an AI provider in Settings</Link> to ask your own questions.</p>}
    </div>
  </>
}

export default function IsoLessonCoach({ slug, title, step, open, onOpenChange, component }: {
  slug: string
  title: string
  step: IsoStep
  open: boolean
  onOpenChange: (open: boolean) => void
  component?: CoachComponent
}) {
  const toggle = useRef<HTMLButtonElement>(null)
  useEffect(() => {
    if (open && component) toggle.current?.focus({ preventScroll: true })
  }, [open, component])

  return <aside className="iso-coach" aria-label="AI coach" onKeyDown={event => {
    if (!open || event.key !== 'Escape') return
    onOpenChange(false)
    toggle.current?.focus()
  }}>
    <button ref={toggle} type="button" className="btn btn-primary shadow-lg" aria-label={open ? 'Minimize coach' : 'AI coach'}
      aria-expanded={open} aria-controls="iso-coach-panel"
      onClick={() => onOpenChange(!open)}>
      {open ? <Minus size={16} /> : <MessageCircle size={16} />} <span className="hidden sm:inline">{open ? 'Minimize coach' : 'AI coach'}</span>
    </button>
    <div id="iso-coach-panel" className="iso-coach-panel card shadow-lg" hidden={!open}>
      <CoachScene key={`${step.id}/${component?.label ?? ''}`} title={title} step={step} prompts={ISO_COACH[slug][step.id]} component={component} />
    </div>
  </aside>
}
