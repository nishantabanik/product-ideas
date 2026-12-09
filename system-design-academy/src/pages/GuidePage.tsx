import { useEffect, useRef } from 'react'
import { Link, useLocation, useParams } from 'react-router-dom'
import { CheckCircle2, Hammer, Wrench } from 'lucide-react'
import { GUIDES, guideBySlug, hasReviewableFix, labsFor } from '../content'
import { chapterPractice } from '../content/coverage/chapter-practice'
import { chapterDiagram, guideDiagram } from '../content/diagrams'
import BlockView from '../components/BlockView'
import ConceptDiagramView from '../components/ConceptDiagram'
import { useApp } from '../store'
import NextStepStrip from '../features/proof-platform/NextStepStrip'

export default function GuidePage() {
  const { slug = '' } = useParams()
  const { hash } = useLocation()
  const g = guideBySlug(slug)
  const { chaptersRead, markChapter, best } = useApp()
  const refs = useRef<Record<string, HTMLElement | null>>({})
  useEffect(() => {
    refs.current[hash.slice(1)]?.scrollIntoView?.()
  }, [slug, hash])
  useEffect(() => {
    if (!g) return
    const io = new IntersectionObserver(es => es.forEach(e => {
      if (e.isIntersecting && e.boundingClientRect.top < 0) markChapter(`${g.slug}/${(e.target as HTMLElement).dataset.ch}`)
    }), { threshold: 0 })
    // mark a chapter read when its end-sentinel scrolls into view
    document.querySelectorAll('[data-end]').forEach(el => {
      const o = new IntersectionObserver(([e]) => { if (e.isIntersecting) markChapter(`${g.slug}/${(el as HTMLElement).dataset.end}`) })
      o.observe(el)
    })
    return () => io.disconnect()
  }, [g, markChapter])
  if (!g) {
    const words = slug.split('-').filter(w => w.length > 2)
    const near = GUIDES.filter(x => words.some(w => x.slug.split('-').includes(w))).slice(0, 5)
    return (
      <div className="p-16 text-center">
        Guide not found. <Link className="text-accent" to="/learn">Back</Link>
        {near.length > 0 && <p className="mt-4">Did you mean: {near.map((x, i) => <span key={x.slug}>{i > 0 && ', '}<Link className="text-accent" to={`/learn/${x.slug}`}>{x.title}</Link></span>)}</p>}
      </div>
    )
  }
  const labs = labsFor(g)
  const hasFixPractice = labs.some(hasReviewableFix)
  return (
    <div className="max-w-[1300px] mx-auto px-4 py-8 grid lg:grid-cols-[260px_1fr] gap-10">
      <aside className="hidden lg:block">
        <div className="sticky top-20 space-y-1 max-h-[calc(100vh-6rem)] overflow-auto">
          <Link to={`/learn?track=${g.track}`} className="text-xs text-muted">← All guides</Link>
          <div className="chip border-0 px-0 mt-3">In this guide</div>
          {g.chapters.map((c, i) => (
            <a key={c.id} href={`#${c.id}`} className="flex items-center gap-2 text-sm py-1 text-muted hover:text-fg">
              {chaptersRead[`${g.slug}/${c.id}`] ? <CheckCircle2 size={14} className="text-ok shrink-0" /> : <span className="w-[14px] text-[10px] font-mono">{String(i + 1).padStart(2, '0')}</span>}
              <span className="truncate">{c.title}</span></a>))}
          <Link to={`/roadmaps/${g.slug}`} className="btn btn-primary w-full justify-center mt-4"><Hammer size={15} />Practice labs</Link>
        </div>
      </aside>
      <article className="min-w-0">
        <div className="chip w-fit">{g.section} · {g.group}</div>
        <h1 className="text-4xl font-bold mt-3">{g.title}</h1>
        <p className="text-lg text-muted mt-3">{g.intro}</p>
        <div className="card p-4 mt-5"><div className="chip border-0 px-0 text-accent">By the end</div><p className="mt-1">{g.outcome}</p>
          <div className="text-xs text-muted mt-2">{g.chapters.length} chapters · {labs.length} labs</div></div>
        {hasFixPractice && <a href="#fix-practice" className="btn btn-ghost mt-4"><Wrench size={15} />Jump to Fix practice</a>}
        {guideDiagram(g.slug) && <div className="mt-5"><ConceptDiagramView diagram={guideDiagram(g.slug)!} /></div>}
        <div className="grid sm:grid-cols-2 gap-2 mt-6">{g.chapters.map(c => <a key={c.id} href={`#${c.id}`} className="card p-3 hover:border-accent"><div className="font-medium text-sm">{c.title}</div><div className="text-xs text-muted">{c.summary}</div></a>)}</div>
        {g.chapters.map((c, i) => {
          const practice = chapterPractice(`${g.slug}/${c.id}`)
          const diagram = chapterDiagram(g, c)
          // Show a figure only when the concept changes, so a long guide does not repeat the same diagram.
          const prev = i === 0 ? guideDiagram(g.slug)?.id : chapterDiagram(g, g.chapters[i - 1])?.id
          const show = diagram && diagram.id !== prev
          return (
            <section key={c.id} id={c.id} data-ch={c.id} ref={el => { refs.current[c.id] = el }} className="pt-14 scroll-mt-16">
              <div className="flex items-baseline gap-3"><span className="text-4xl font-bold text-accent/70 font-mono">{String(i + 1).padStart(2, '0')}</span><span className="chip">{c.tag}</span></div>
              <h2 className="text-2xl font-bold mt-2">{c.title}</h2>
              {show && <div className="mt-4"><ConceptDiagramView diagram={diagram} compact /></div>}
              <div className="space-y-5 mt-4">{c.blocks.map((b, j) => <BlockView key={j} b={b} qkey={`${g.slug}/${c.id}/${j}`} />)}</div>
              {practice && <div className="card mt-5 p-4 space-y-2">
                <p className="text-sm">{practice.kind === 'reuse' ? practice.requirement.text : practice.scenario.title}</p>
                <Link className="btn btn-primary" to={practice.fixUrl}><Wrench size={15} />Try the fix</Link>
              </div>}
              <div data-end={c.id} className="h-px" />
            </section>
          )
        })}
        {g.references?.length ? <section className="card p-5 mt-10"><h2 className="text-lg font-semibold">Primary references</h2><ul className="mt-3 list-disc space-y-2 pl-5 text-sm">{g.references.map(ref => <li key={ref.url}><a href={ref.url} target="_blank" rel="noopener noreferrer" className="text-accent hover:underline">{ref.label} ↗</a></li>)}</ul><p className="mt-3 text-xs text-muted">Standards and vendor guidance evolve. Check the linked source and your organization's policies before applying a control.</p></section> : null}
        <div className="mt-8"><NextStepStrip slug={g.slug} track={g.track} problemId={labs[0]?.buildId} /></div>
        {labs.length > 0 && <section className="pt-14 scroll-mt-16" id={hasFixPractice ? 'fix-practice' : undefined} ref={el => { refs.current['fix-practice'] = hasFixPractice ? el : null }}>
          <h2 className="text-2xl font-bold">Labs for this guide</h2>
          <div className="grid sm:grid-cols-2 gap-3 mt-4">{labs.map(p => {
            const hasFix = hasReviewableFix(p)
            return (
              <div key={p.id} className="card p-4"><div className="flex items-center gap-2 font-mono text-xs"><span className="text-accent">Build: {p.buildId}</span>{hasFix && <span className="text-muted">Fix: {p.fixId}</span>}</div><div className="font-semibold">{p.title}</div>
                <div className="text-xs text-muted mt-1">{p.concepts.join(' · ')}</div>
                <div className="flex gap-2 mt-3"><Link to={`/problems/${p.buildId}`} className="btn btn-primary !py-1 text-xs"><Hammer size={13} />Build</Link>{hasFix && <Link to={`/problems/${p.fixId}`} className="btn btn-ghost !py-1 text-xs"><Wrench size={13} />Fix practice</Link>}{best[p.id] != null && <span className="text-xs font-mono ml-auto self-center">{best[p.id]}/100</span>}</div>
              </div>
            )
          })}</div></section>}
      </article>
    </div>
  )
}
