import { Link, useParams } from 'react-router-dom'
import { ArrowLeft, BookOpen, Clock, Hammer, Wrench } from 'lucide-react'
import { GUIDES, guideBySlug, labsFor, problemById, roleById } from '../content'
import { useApp } from '../store'

export default function TrackPage() {
  const { slug = '', id = '' } = useParams()
  const { best, customRoadmaps } = useApp()
  const g = id ? undefined : guideBySlug(slug)
  const role = id
    ? (roleById(id) ?? customRoadmaps?.find(r => r.id === id))
    : (!g ? (roleById(slug) ?? customRoadmaps?.find(r => r.id === slug)) : undefined)

  if (role) {
    const allProblems = [...new Set(role.sections.flatMap(s => s.problemIds))].map(pid => problemById(pid)).filter((p): p is NonNullable<typeof p> => Boolean(p))
    const solved = allProblems.filter(p => (best[p.id] ?? 0) >= 70).length
    const firstOpen = allProblems.find(p => (best[p.id] ?? 0) < 70)?.id
    return (
      <div className="max-w-[1200px] mx-auto px-4 py-8 grid lg:grid-cols-[300px_1fr] gap-8">
        <aside className="card p-5 h-fit lg:sticky lg:top-20 space-y-4">
          <Link to="/roadmaps?view=role" className="text-xs text-muted flex items-center gap-1"><ArrowLeft size={12} />All role roadmaps</Link>
          <div>
            <div className="flex items-center gap-2">
              <span className="chip text-[11px] uppercase">{role.family}</span>
              <span className="chip text-[11px]">{role.availability}</span>
            </div>
            <h1 className="text-xl font-bold text-accent mt-2">{role.name}</h1>
            <p className="text-xs text-muted mt-1">{role.whoFor}</p>
          </div>
          <div className="flex items-center gap-2 text-xs font-mono text-muted">
            <Clock size={13} /> ~{role.estimatedHours} hours
          </div>
          <div>
            <div className="chip border-0 px-0 mb-1">Prerequisites</div>
            {role.prerequisites.length > 0 ? (
              <div className="flex flex-wrap gap-1">
                {role.prerequisites.map(pre => <span key={pre} className="text-[11px] px-2 py-0.5 rounded bg-surface-2 border border-line text-muted">{pre}</span>)}
              </div>
            ) : (
              <p className="text-xs text-muted">None required</p>
            )}
          </div>
          <div>
            <div className="chip border-0 px-0">Progress</div>
            <div className="font-mono"><b className="text-2xl">{solved}</b> / {allProblems.length}</div>
            <div className="h-1 bg-line rounded mt-2"><div className="h-full bg-accent rounded" style={{ width: `${allProblems.length ? (solved / allProblems.length) * 100 : 0}%` }} /></div>
          </div>
          <div className="space-y-1">
            {role.sections.map((sec, i) => (
              <a key={sec.title} href={`#role-sec-${i}`} className="flex justify-between text-xs px-2 py-1.5 rounded text-muted hover:bg-surface-2 hover:text-fg">
                <span className="truncate">{String(i + 1).padStart(2, '0')} {sec.title}</span>
                <span className="font-mono ml-2">{sec.problemIds.filter(pid => (best[pid] ?? 0) >= 70).length}/{sec.problemIds.length}</span>
              </a>
            ))}
          </div>
        </aside>
        <div className="space-y-12">
          {role.sections.map((sec, i) => {
            const guides = sec.guideSlugs.map(s => guideBySlug(s)).filter((x): x is NonNullable<typeof x> => Boolean(x))
            const probs = sec.problemIds.map(pid => problemById(pid)).filter((x): x is NonNullable<typeof x> => Boolean(x))
            return (
              <section key={sec.title} id={`role-sec-${i}`} className="scroll-mt-20">
                <div className="chip w-fit">Stage {String(i + 1).padStart(2, '0')}</div>
                <h2 className="text-2xl font-bold mt-2">{sec.title}</h2>
                {guides.length > 0 && (
                  <div className="grid sm:grid-cols-2 gap-2.5 mt-4">
                    {guides.map(guide => (
                      <Link key={guide.slug} to={`/learn/${guide.slug}`} className="card p-3.5 hover:border-accent flex items-center gap-3">
                        <BookOpen size={16} className="text-accent shrink-0" />
                        <div className="min-w-0">
                          <div className="font-medium text-sm truncate">{guide.title}</div>
                          <div className="text-xs text-muted">{guide.chapters.length} chapters</div>
                        </div>
                      </Link>
                    ))}
                  </div>
                )}
                {probs.length > 0 ? (
                  <div className="space-y-3 mt-5">
                    {probs.map(p => (
                      <div key={p.id} className={`card p-4 ${p.id === firstOpen ? 'ring-2 ring-accent' : ''}`}>
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="font-mono text-xs text-accent">Build: {p.buildId}</span>
                          <span className="font-mono text-xs text-muted">Fix: {p.fixId}</span>
                          <span className={`text-xs uppercase lvl-${p.level}`}>{p.level}</span>
                          <span className="ml-auto chip">{(best[p.id] ?? 0) >= 70 ? '✓ solved' : p.id === firstOpen ? 'continue here' : p.playable ? 'available' : 'sketch'}</span>
                        </div>
                        <div className="font-semibold mt-1">{p.title}</div>
                        <div className="flex flex-wrap gap-1 mt-2">{p.concepts.map(c => <span key={c} className="text-[11px] font-mono px-2 py-0.5 rounded bg-surface-2">{c}</span>)}</div>
                        <div className="flex flex-wrap gap-2 mt-3">
                          <Link to={`/problems/${p.buildId}`} className="btn btn-primary !py-1 text-xs"><Hammer size={13} />Build ({p.buildId})</Link>
                          {p.broken && <Link to={`/problems/${p.fixId}?mode=fix`} className="btn btn-ghost !py-1 text-xs"><Wrench size={13} />Fix ({p.fixId})</Link>}
                        </div>
                      </div>
                    ))}
                  </div>
                ) : (
                  <div className="card p-5 mt-4 text-sm text-muted">
                    Guides and playable labs for this stage arrive in the next curriculum batch.
                  </div>
                )}
              </section>
            )
          })}
        </div>
      </div>
    )
  }

  if (!g) return <div className="p-16 text-center">Not found. <Link className="text-accent" to="/roadmaps">Back to roadmaps</Link></div>
  const siblings = GUIDES.filter(x => x.track === g.track && x.group === g.group)
  const all = siblings.flatMap(labsFor)
  const solved = all.filter(p => (best[p.id] ?? 0) >= 70).length
  const firstOpen = all.find(p => (best[p.id] ?? 0) < 70)?.id
  return (
    <div className="max-w-[1200px] mx-auto px-4 py-8 grid lg:grid-cols-[280px_1fr] gap-8">
      <aside className="card p-5 h-fit lg:sticky lg:top-20">
        <Link to={`/roadmaps?track=${g.track}`} className="text-xs text-muted flex items-center gap-1"><ArrowLeft size={12} />All roadmaps</Link>
        <div className="chip border-0 px-0 mt-4">Track</div><div className="text-lg font-semibold text-accent">{g.group}</div>
        <div className="chip border-0 px-0 mt-4">Progress</div><div className="font-mono"><b className="text-2xl">{solved}</b> / {all.length}</div>
        <div className="h-1 bg-line rounded mt-2"><div className="h-full bg-accent rounded" style={{ width: `${all.length ? (solved / all.length) * 100 : 0}%` }} /></div>
        <div className="mt-4 space-y-1">{siblings.map((s, i) => (
          <a key={s.slug} href={`#${s.slug}`} className={`flex justify-between text-sm px-2 py-1.5 rounded ${s.slug === slug ? 'bg-surface-2 text-accent' : 'text-muted'}`}><span>{String(i + 1).padStart(2, '0')} {s.title}</span><span className="font-mono text-xs">{labsFor(s).filter(p => (best[p.id] ?? 0) >= 70).length}/{labsFor(s).length}</span></a>))}</div>
      </aside>
      <div className="space-y-14">
        {siblings.map((s, i) => (
          <section key={s.slug} id={s.slug} className="scroll-mt-20">
            <div className="text-center"><div className="chip w-fit mx-auto">Section {String(i + 1).padStart(2, '0')}</div><h2 className="text-2xl font-bold mt-2">{s.title}</h2>
              <Link to={`/learn/${s.slug}`} className="text-sm text-accent inline-flex items-center gap-1 mt-1"><BookOpen size={14} />Read the guide first</Link></div>
            <div className="relative mt-6 max-w-2xl mx-auto">
              <div className="absolute left-1/2 top-0 bottom-0 w-1 -translate-x-1/2 bg-line" />
              <div className="space-y-6 relative">
                {labsFor(s).map(p => (
                  <div key={p.id} className={`card p-5 relative ${p.id === firstOpen ? 'ring-2 ring-accent' : ''}`}>
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-mono text-xs text-accent">Build: {p.buildId}</span>
                      <span className="font-mono text-xs text-muted">Fix: {p.fixId}</span>
                      <span className={`text-xs uppercase lvl-${p.level}`}>{p.level}</span>
                      <span className="ml-auto chip">{(best[p.id] ?? 0) >= 70 ? '✓ solved' : p.id === firstOpen ? 'continue here' : p.playable ? 'available' : 'sketch'}</span>
                    </div>
                    <div className="font-semibold mt-1">{p.title}</div>
                    <div className="flex flex-wrap gap-1 mt-2">{p.concepts.map(c => <span key={c} className="text-[11px] font-mono px-2 py-0.5 rounded bg-surface-2">{c}</span>)}</div>
                    <div className="flex flex-wrap gap-2 mt-3"><Link to={`/problems/${p.buildId}`} className="btn btn-primary !py-1 text-xs"><Hammer size={13} />Build ({p.buildId})</Link>
                      {p.broken && <Link to={`/problems/${p.fixId}?mode=fix`} className="btn btn-ghost !py-1 text-xs"><Wrench size={13} />Fix ({p.fixId})</Link>}</div>
                  </div>))}
                {!labsFor(s).length && <div className="card p-4 text-center text-sm text-muted">Labs for this section arrive in a later batch.</div>}
              </div>
            </div>
          </section>
        ))}
      </div>
    </div>
  )
}
