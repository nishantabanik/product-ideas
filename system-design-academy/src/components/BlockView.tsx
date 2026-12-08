import { useState } from 'react'
import { AlertTriangle, ChevronDown, Sigma, Sparkles, Info } from 'lucide-react'
import type { Block } from '../content/types'
import { useApp } from '../store'
import Markdownish from './Markdownish'
import Widget from './Widgets'

export default function BlockView({ b, qkey }: { b: Block; qkey: string }) {
  switch (b.kind) {
    case 'p': return <div className="text-[1.02rem]"><Markdownish text={b.text} /></div>
    case 'h': return <h3 className="text-lg font-semibold pt-2">{b.text}</h3>
    case 'key': return <div className="card p-4 border-l-4 !border-l-accent flex gap-3"><Sparkles className="text-accent shrink-0" size={18} /><div><div className="chip border-0 px-0 text-accent">Key idea</div><Markdownish text={b.text} /></div></div>
    case 'note': return <div className="rounded-md p-3 bg-surface-2 text-sm flex gap-2"><Info size={16} className="text-accent shrink-0 mt-0.5" /><Markdownish text={b.text} /></div>
    case 'myth': return (
      <div className="card p-4 flex gap-3"><AlertTriangle className="text-warn shrink-0" size={18} />
        <div><div className="chip border-0 px-0 text-warn">Common misconception</div><p className="italic font-medium my-1">“{b.myth}”</p><Markdownish text={b.truth} /></div></div>)
    case 'formula': return (
      <div className="card p-4"><div className="flex items-center gap-2 text-sm font-semibold"><Sigma size={16} className="text-accent" />{b.title}</div>
        <div className="font-mono text-lg my-2 text-accent">{b.expr}</div><div className="text-sm text-muted">{b.example}</div></div>)
    case 'flow': return (
      <figure className="space-y-3">
        {b.lanes.map((lane, i) => (
          <div key={i}>{lane.title && <div className="chip border-0 px-0 mb-1">{lane.title}</div>}
            <div className="flex flex-wrap items-stretch gap-2">
              {lane.steps.map((s, j) => (
                <div key={j} className="flex items-center gap-2">
                  <div className="card px-3 py-2 min-w-[140px] max-w-[220px]"><div className="text-sm font-semibold">{s.title}</div>{s.sub && <div className="text-xs text-muted">{s.sub}</div>}</div>
                  {j < lane.steps.length - 1 && <span className="text-accent font-bold">→</span>}
                </div>))}
            </div></div>))}
        <figcaption className="text-xs text-muted">{b.caption}</figcaption>
      </figure>)
    case 'table': return (
      <div className="overflow-x-auto"><table className="w-full text-sm border border-line">
        <thead className="bg-surface-2"><tr>{b.head.map(h => <th key={h} className="text-left p-2 border-b border-line">{h}</th>)}</tr></thead>
        <tbody>{b.rows.map((r, i) => <tr key={i} className="border-t border-line align-top">{r.map((c, j) => <td key={j} className="p-2"><Markdownish text={c} /></td>)}</tr>)}</tbody>
      </table>{b.caption && <div className="text-xs text-muted mt-1">{b.caption}</div>}</div>)
    case 'quiz': return <Quiz b={b} qkey={qkey} />
    case 'faq': return <Faq q={b.q} a={b.a} />
    case 'terms': return <div className="grid sm:grid-cols-2 gap-2">{b.items.map(t => <div key={t.term} className="card p-3"><div className="font-semibold text-accent text-sm">{t.term}</div><div className="text-sm text-muted">{t.def}</div></div>)}</div>
    case 'steps': return <ol className="space-y-2">{b.items.map((s, i) => <li key={i} className="flex gap-3 items-start"><span className="w-7 h-7 shrink-0 grid place-items-center rounded-full bg-accent text-accent-fg text-sm font-bold">{i + 1}</span><div className="min-w-0 pt-0.5 break-words"><Markdownish text={s} /></div></li>)}</ol>
    case 'widget': return <Widget name={b.name} />
  }
}

function Faq({ q, a }: { q: string; a: string }) {
  const [open, setOpen] = useState(false)
  return <div className="card"><button onClick={() => setOpen(o => !o)} className="w-full flex items-center gap-2 p-3 text-left font-medium">{q}<ChevronDown size={16} className={`ml-auto transition ${open ? 'rotate-180' : ''}`} /></button>{open && <div className="px-3 pb-3 text-sm"><Markdownish text={a} /></div>}</div>
}

function Quiz({ b, qkey }: { b: Extract<Block, { kind: 'quiz' }>; qkey: string }) {
  const { quiz, answerQuiz } = useApp()
  const [pick, setPick] = useState<number | null>(null)
  const done = pick !== null || qkey in quiz
  return (
    <div className="card p-4 space-y-2">
      <div className="chip border-0 px-0 text-accent">Check your understanding</div>
      <div className="font-medium">{b.question}</div>
      {b.options.map((o, i) => {
        const state = done ? (i === b.answer ? 'border-ok bg-ok/10' : i === pick ? 'border-bad bg-bad/10' : 'border-line') : 'border-line hover:bg-surface-2'
        return <button key={i} disabled={done} onClick={() => { setPick(i); answerQuiz(qkey, i === b.answer) }} className={`w-full text-left text-sm px-3 py-2 rounded-md border ${state}`}>{String.fromCharCode(65 + i)}. {o}</button>
      })}
      {done && <div className="text-sm text-muted pt-1"><Markdownish text={b.explain} /></div>}
    </div>
  )
}
