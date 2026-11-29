import { useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { ArrowDown, ArrowRight, Clock, Trash2, Users } from 'lucide-react'
import { COMPANY_PACKS, ROLES, TRACKS, expertGroups, groupsFor, labsFor } from '../content'
import type { RoadmapAvailability, RoleFamily } from '../content/types'
import { useApp } from '../store'
import { Popular, TrackTabs } from '../components/Shared'
import { useTrackSelection } from '../hooks/useTrackSelection'
import { generateCustomRoadmap } from '../ai/roadmapGenerator'

const FAMILIES: { id: 'all' | RoleFamily; label: string }[] = [
  { id: 'all', label: 'All roles' },
  { id: 'engineering', label: 'Engineering' },
  { id: 'data-ml', label: 'Data & ML' },
  { id: 'ai-llm', label: 'AI & LLM' },
  { id: 'cloud-platform', label: 'Cloud & Platform' },
  { id: 'architecture', label: 'Architecture' },
]

const AVAILABILITY_LABEL: Record<RoadmapAvailability, { text: string; cls: string }> = {
  available: { text: 'Available', cls: 'text-ok border-ok/30 bg-ok/10' },
  partial: { text: 'Partial · Expanding', cls: 'text-warn border-warn/30 bg-warn/10' },
  'coming-soon': { text: 'Coming soon', cls: 'text-muted border-line bg-surface-2' },
}

export default function Roadmaps() {
  const [sp, setSp] = useSearchParams()
  const view = sp.get('view') === 'role' ? 'role' : 'topic'
  const [track, selectTrack] = useTrackSelection()
  const [family, setFamily] = useState<'all' | RoleFamily>('all')
  const [goalRole, setGoalRole] = useState('')
  const [weeks, setWeeks] = useState(8)
  const [hoursPerWeek, setHoursPerWeek] = useState(5)
  const [knownSkillsInput, setKnownSkillsInput] = useState('')
  const [targetCompany, setTargetCompany] = useState('')
  const [generatedRoadmap, setGeneratedRoadmap] = useState<ReturnType<typeof generateCustomRoadmap>['roadmap']>()
  const [generatorError, setGeneratorError] = useState('')
  const { best, customRoadmaps, saveCustomRoadmap, deleteCustomRoadmap } = useApp()
  const groups = groupsFor(track).filter(g => g.tier !== 'Expert' || track === 'security')
  const allRoles = [...ROLES, ...(customRoadmaps ?? [])].filter(r => family === 'all' || r.family === family)

  const setView = (nextView: 'topic' | 'role') => {
    if (nextView === 'role') setSp({ view: 'role', track })
    else setSp({ track })
  }

  return (
    <div className="max-w-[1400px] mx-auto px-4 py-8 grid lg:grid-cols-[1fr_320px] gap-6">
      <div>
        <div className="flex flex-wrap items-center gap-3 mb-4">
          <div className="inline-flex p-1 rounded-xl border border-line bg-surface gap-1">
            <button onClick={() => setView('topic')} className={`px-3.5 py-1.5 rounded-lg text-sm font-medium ${view === 'topic' ? 'bg-accent text-accent-fg' : 'text-muted hover:text-fg'}`}>
              Topic Roadmaps
            </button>
            <button onClick={() => setView('role')} className={`px-3.5 py-1.5 rounded-lg text-sm font-medium ${view === 'role' ? 'bg-accent text-accent-fg' : 'text-muted hover:text-fg'}`}>
              Role Roadmaps ({ROLES.length + (customRoadmaps?.length ?? 0)})
            </button>
          </div>
        </div>

        {view === 'topic' ? (
          <>
            <TrackTabs value={track} onChange={selectTrack} />
            <div className="mt-8 space-y-4">
              {groups.length === 0 ? (
                <div className="card p-8 text-center space-y-3">
                  <div className="chip w-fit mx-auto">Coming soon</div>
                  <h2 className="text-xl font-semibold">{TRACKS.find(t => t.id === track)?.name} Roadmap</h2>
                  <p className="text-sm text-muted max-w-lg mx-auto">
                    This track is registered and ready. Start with the matching Role Roadmap foundations while the dedicated guides and playable labs ship.
                  </p>
                  <div className="flex justify-center gap-3 pt-2">
                    <button onClick={() => setView('role')} className="btn btn-primary text-sm">Switch to Role Roadmaps</button>
                    <Link to="/problems" className="btn btn-ghost text-sm">Browse all problems</Link>
                  </div>
                </div>
              ) : groups.map((g, gi) => {
                const labs = g.guides.flatMap(labsFor)
                const solved = labs.filter(p => (best[p.id] ?? 0) >= 70).length
                const tierHead = gi === 0 || groups[gi - 1].tier !== g.tier ? g.tier : null
                return (
                  <div key={`${g.tier}:${g.group}`}>
                    {tierHead && <div className="chip border-0 px-0 mt-6 mb-2">{tierHead}</div>}
                    <div className="card p-5 border-2 !border-accent/60">
                      <div className="flex items-baseline gap-3 mb-4"><span className="w-7 h-7 grid place-items-center rounded-full border border-accent text-accent text-sm">{gi + 1}</span><h2 className="text-xl font-semibold">{g.group}</h2><span className="text-xs text-muted">{solved} of {labs.length} solved</span></div>
                      <div className="grid sm:grid-cols-2 xl:grid-cols-4 gap-3">
                        {g.guides.map(guide => {
                          const ls = labsFor(guide); const s = ls.filter(p => (best[p.id] ?? 0) >= 70).length
                          return (
                            <Link key={guide.slug} to={`/roadmaps/${guide.slug}`} className="rounded-lg border border-line bg-surface-2 p-4 hover:border-accent">
                              <div className="font-semibold text-accent">{guide.title}</div>
                              <div className="text-xs text-muted mt-1">{s} of {ls.length} solved</div>
                              <div className="h-1 bg-line rounded mt-3"><div className="h-full bg-accent rounded" style={{ width: `${ls.length ? (s / ls.length) * 100 : 0}%` }} /></div>
                            </Link>)
                        })}
                      </div>
                    </div>
                    {gi < groups.length - 1 && <div className="flex justify-center py-1 text-accent"><ArrowDown size={18} /></div>}
                  </div>
                )
              })}
              {track === 'software' && <>
                <div className="chip border-0 px-0 mt-6">Expert</div>
                <div className="card p-5 border-2 !border-accent/60">
                  <div className="grid sm:grid-cols-2 xl:grid-cols-3 gap-3">{expertGroups().map(([name, ps]) => (
                    <section key={name} className="rounded-lg border border-line bg-surface-2 p-4">
                      <div className="flex items-center justify-between gap-2">
                        <h3 className="font-semibold text-accent">{name}</h3>
                        {name === 'Distributed Systems' && <span className="chip text-[10px]">Academy extension</span>}
                      </div>
                      <div className="text-xs text-muted mt-1 mb-3">{ps.filter(p => (best[p.id] ?? 0) >= 70).length} of {ps.length} solved</div>
                      <ul className="space-y-2">
                        {ps.map(p => <li key={p.id}>
                          <Link to={`/problems/${p.buildId}`} className="block rounded-md border border-line/70 bg-surface px-3 py-2 hover:border-accent focus-visible:outline-accent">
                            <span className="block text-sm font-medium leading-snug">{p.title}</span>
                            {!!p.concepts.length && <ul className="mt-1.5 flex flex-wrap gap-x-3 gap-y-1 text-xs text-muted list-disc list-inside">
                              {p.concepts.map(concept => <li key={concept}>{concept}</li>)}
                            </ul>}
                          </Link>
                        </li>)}
                      </ul>
                    </section>))}</div>
                </div>
              </>}
            </div>
          </>
        ) : (
          <div>
            <section className="card p-5 mb-6 space-y-3">
              <div>
                <h2 className="font-semibold text-lg">Roadmap Generator</h2>
                <p className="text-sm text-muted">Create a local, week-by-week learning plan. No AI key required.</p>
              </div>
              <div className="grid sm:grid-cols-2 gap-3">
                <label className="text-xs space-y-1">Target role
                  <input className="w-full bg-surface-2 border border-line rounded px-3 py-2 text-sm" value={goalRole} onChange={e => setGoalRole(e.target.value)} placeholder="Senior Backend Engineer" />
                </label>
                <label className="text-xs space-y-1">Target company (optional)
                  <select className="w-full bg-surface-2 border border-line rounded px-3 py-2 text-sm" value={targetCompany} onChange={e => setTargetCompany(e.target.value)}>
                    <option value="">Any company</option>
                    {COMPANY_PACKS.map(company => <option key={company.id} value={company.id}>{company.name}</option>)}
                  </select>
                </label>
                <label className="text-xs space-y-1">Weeks
                  <input type="number" min={1} max={52} className="w-full bg-surface-2 border border-line rounded px-3 py-2 text-sm" value={weeks} onChange={e => setWeeks(Number(e.target.value))} />
                </label>
                <label className="text-xs space-y-1">Hours per week
                  <input type="number" min={1} max={80} className="w-full bg-surface-2 border border-line rounded px-3 py-2 text-sm" value={hoursPerWeek} onChange={e => setHoursPerWeek(Number(e.target.value))} />
                </label>
                <label className="text-xs space-y-1 sm:col-span-2">Known skills (comma-separated, optional)
                  <input className="w-full bg-surface-2 border border-line rounded px-3 py-2 text-sm" value={knownSkillsInput} onChange={e => setKnownSkillsInput(e.target.value)} placeholder="Caching, Sharding, Kubernetes" />
                </label>
              </div>
              <div className="flex flex-wrap items-center gap-3">
                <button className="btn btn-primary" onClick={() => {
                  const knownSkills = knownSkillsInput.split(',').map(x => x.trim()).filter(Boolean)
                  const result = generateCustomRoadmap({ goalRole, weeks, hoursPerWeek, knownSkills, targetCompanies: targetCompany ? [targetCompany] : [] })
                  setGeneratorError(result.error ?? '')
                  setGeneratedRoadmap(result.roadmap)
                }}>Generate Roadmap</button>
                {generatedRoadmap && <button className="btn btn-ghost" onClick={() => { saveCustomRoadmap(generatedRoadmap); setGeneratedRoadmap(undefined) }}>Save Custom Roadmap</button>}
                {generatorError && <span role="alert" className="text-sm text-bad">{generatorError}</span>}
                {generatedRoadmap && <span className="text-sm text-muted">{generatedRoadmap.name} · {generatedRoadmap.estimatedHours} hours</span>}
              </div>
            </section>
            <div className="flex flex-wrap gap-1.5 mb-6">
              {FAMILIES.map(f => (
                <button key={f.id} onClick={() => setFamily(f.id)} className={`px-3 py-1.5 rounded-full text-xs font-medium border ${family === f.id ? 'border-accent bg-accent/15 text-accent' : 'border-line bg-surface text-muted hover:text-fg'}`}>
                  {f.label}
                </button>
              ))}
            </div>
            <div className="grid md:grid-cols-2 gap-4">
              {allRoles.map(role => {
                const allProblems = [...new Set(role.sections.flatMap(s => s.problemIds))]
                const solvedCount = allProblems.filter(pid => (best[pid] ?? 0) >= 70).length
                const avail = AVAILABILITY_LABEL[role.availability]
                const isCustom = (customRoadmaps ?? []).some(c => c.id === role.id)
                return (
                  <div key={role.id} className="card p-5 hover:border-accent flex flex-col gap-3">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="chip text-[11px] uppercase">{role.family}</span>
                      <span className={`chip text-[11px] ${avail.cls}`}>{avail.text}</span>
                      {isCustom && (
                        <button
                          type="button"
                          onClick={() => deleteCustomRoadmap(role.id)}
                          aria-label={`Delete ${role.name}`}
                          className="btn btn-ghost !p-1 text-xs text-bad"
                          title="Delete custom roadmap"
                        >
                          <Trash2 size={12} />
                        </button>
                      )}
                      <span className="ml-auto text-xs font-mono text-muted flex items-center gap-1"><Clock size={12} /> ~{role.estimatedHours}h</span>
                    </div>
                    <Link to={`/roadmaps/role/${role.id}`} className="flex-1 flex flex-col gap-3">
                      <div>
                        <h2 className="text-lg font-semibold text-fg">{role.name}</h2>
                        <p className="text-sm text-muted mt-1 flex items-start gap-1.5"><Users size={14} className="shrink-0 mt-0.5 text-accent" /><span>{role.whoFor}</span></p>
                      </div>
                      <div className="flex flex-wrap gap-1.5">
                        {role.prerequisites.map(pre => <span key={pre} className="text-[11px] px-2 py-0.5 rounded bg-surface-2 border border-line text-muted">{pre}</span>)}
                      </div>
                      <div className="text-xs text-muted space-y-1 border-t border-line pt-2.5">
                        <div className="font-semibold text-fg">{role.sections.length} stages · {allProblems.length} curated problems</div>
                        {role.sections.slice(0, 3).map((sec, idx) => (
                          <div key={sec.title} className="truncate">{idx + 1}. {sec.title}</div>
                        ))}
                      </div>
                      <div className="mt-auto pt-2">
                        <div className="flex justify-between text-xs text-muted mb-1">
                          <span>{solvedCount} / {allProblems.length} solved</span>
                          <span className="text-accent inline-flex items-center gap-1">Open path <ArrowRight size={12} /></span>
                        </div>
                        <div className="h-1.5 bg-line rounded">
                          <div className="h-full bg-accent rounded" style={{ width: `${allProblems.length ? (solvedCount / allProblems.length) * 100 : 0}%` }} />
                        </div>
                      </div>
                    </Link>
                  </div>
                )
              })}
            </div>
          </div>
        )}
      </div>
      <Popular track={view === 'topic' ? track : undefined} />
    </div>
  )
}
