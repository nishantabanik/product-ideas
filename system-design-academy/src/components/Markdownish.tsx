import { Fragment } from 'react'

/** Tiny safe renderer: paragraphs, "- " bullets, **bold**, `code`. No HTML injection. */
function inline(s: string) {
  return s.split(/(\*\*[^*]+\*\*|`[^`]+`)/g).map((part, i) =>
    part.startsWith('**') ? <b key={i}>{part.slice(2, -2)}</b> : part.startsWith('`') ? <code key={i} className="font-mono text-[0.9em] px-1 rounded bg-surface-2">{part.slice(1, -1)}</code> : <Fragment key={i}>{part}</Fragment>)
}

export default function Markdownish({ text }: { text: string }) {
  const blocks = text.split(/\n{2,}/)
  return <div className="space-y-2 leading-relaxed">{blocks.map((b, i) => {
    const lines = b.split('\n')
    if (lines.every(l => /^\s*([-*]|\d+\.)\s/.test(l))) return <ul key={i} className="list-disc pl-5 space-y-1">{lines.map((l, j) => <li key={j}>{inline(l.replace(/^\s*([-*]|\d+\.)\s/, ''))}</li>)}</ul>
    if (b.startsWith('#')) return <div key={i} className="font-semibold">{inline(b.replace(/^#+\s*/, ''))}</div>
    return <p key={i}>{lines.map((l, j) => <Fragment key={j}>{j > 0 && <br />}{inline(l)}</Fragment>)}</p>
  })}</div>
}
