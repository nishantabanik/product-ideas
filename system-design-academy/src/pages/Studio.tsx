import { useState } from 'react'
import { Link } from 'react-router-dom'
import { Download } from 'lucide-react'
import { PROBLEMS } from '../content'
import { validateGuide, validateProblem, type ValidationResult } from '../content/validator'
import { buildOfflinePack, generateAiRoadmap } from '../tools/platformHelpers'
import type { Guide, Problem, TrackId } from '../content/types'

const DEFAULT_GUIDE_JSON = JSON.stringify({
  slug: 'custom-guide',
  title: 'Custom Architecture Guide',
  track: 'cloud',
  group: 'Foundations',
  tier: 'Foundations',
  section: 'Section 01',
  intro: 'Learn resilient multi-AZ patterns.',
  outcome: 'Design fault-tolerant services.',
  labIds: [],
  chapters: [
    {
      id: 'c1',
      tag: 'Intro',
      title: 'Overview',
      summary: 'Summary of high-availability principles.',
      blocks: [{ kind: 'p', text: 'Distribute stateless compute across multiple availability zones.' }],
    },
  ],
}, null, 2)

const STARTER_PROBLEM = PROBLEMS.find(p => p.playable && p.solution && p.broken)
const DEFAULT_PROBLEM_JSON = JSON.stringify(
  STARTER_PROBLEM ?? {
    id: 'CUST0001',
    buildId: 'CUST0001',
    fixId: 'FTC0001',
    slug: 'custom-cache-lab',
    title: 'Custom Cache Lab',
    track: 'software',
    section: 'Caching',
    level: 'easy',
    minutes: 20,
    concepts: ['Caching'],
    playable: false,
  },
  null,
  2,
)

export default function Studio() {
  const [authorMode, setAuthorMode] = useState<'guide' | 'problem'>('guide')
  const [goal, setGoal] = useState('Master Agentic AI & MCP orchestration')
  const [hours, setHours] = useState(10)
  const [packTrack, setPackTrack] = useState<TrackId>('cloud')
  const [guideJson, setGuideJson] = useState(DEFAULT_GUIDE_JSON)
  const [problemJson, setProblemJson] = useState(DEFAULT_PROBLEM_JSON)

  const roadmap = generateAiRoadmap(goal, hours)
  const offlinePack = buildOfflinePack(packTrack)

  const activeJson = authorMode === 'guide' ? guideJson : problemJson
  let parsedItem: Guide | Problem | null = null
  let validation: ValidationResult = { valid: false, errors: ['Invalid JSON'] }
  try {
    parsedItem = JSON.parse(activeJson) as Guide | Problem
    validation = authorMode === 'guide' ? validateGuide(parsedItem) : validateProblem(parsedItem)
  } catch {
    validation = { valid: false, errors: ['Invalid JSON syntax'] }
  }

  const exportJson = () => {
    const blob = new Blob([activeJson], { type: 'application/json' })
    const a = document.createElement('a')
    a.href = URL.createObjectURL(blob)
    a.download = `${authorMode}-draft.json`
    a.click()
    setTimeout(() => URL.revokeObjectURL(a.href), 5000)
  }

  return (
    <div className="max-w-5xl mx-auto px-4 py-8 space-y-6">
      <div>
        <span className="chip text-xs">P2 Studio &amp; Generators</span>
        <h1 className="text-3xl font-bold mt-2">Content Authoring Studio</h1>
        <p className="text-sm text-muted mt-1">
          Author and schema-validate Guides and Playable Problems with live simulator verification, generate AI roadmaps, and preview offline bundles.
        </p>
      </div>

      <div className="card p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="inline-flex p-1 rounded-xl border border-line bg-surface-2 gap-1" role="tablist" aria-label="Authoring mode">
            <button
              type="button"
              role="tab"
              aria-selected={authorMode === 'guide'}
              onClick={() => setAuthorMode('guide')}
              className={`px-3 py-1 rounded-lg text-xs font-medium ${authorMode === 'guide' ? 'bg-accent text-accent-fg' : 'text-muted hover:text-fg'}`}
            >
              Guide
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={authorMode === 'problem'}
              onClick={() => setAuthorMode('problem')}
              className={`px-3 py-1 rounded-lg text-xs font-medium ${authorMode === 'problem' ? 'bg-accent text-accent-fg' : 'text-muted hover:text-fg'}`}
            >
              Problem
            </button>
          </div>
          <button type="button" onClick={exportJson} className="btn btn-ghost text-xs">
            <Download size={13} /> Export JSON
          </button>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          <div className="space-y-2">
            <h2 className="font-semibold text-sm">Schema Validator ({authorMode === 'guide' ? 'Guide' : 'Problem'})</h2>
            <textarea
              rows={12}
              aria-label="Content JSON editor"
              value={activeJson}
              onChange={e => (authorMode === 'guide' ? setGuideJson(e.target.value) : setProblemJson(e.target.value))}
              className="w-full p-2.5 rounded bg-black/30 border border-white/15 text-xs font-mono"
            />
            <div className={`text-xs font-semibold ${validation.valid ? 'text-emerald-400' : 'text-rose-400'}`}>
              {validation.valid
                ? `Valid ${authorMode === 'guide' ? 'Guide' : 'Problem'} Schema`
                : `Errors: ${validation.errors.join(' · ')}`}
            </div>
            {validation.warnings?.length ? <div className="text-xs text-amber-400">Quality suggestions: {validation.warnings.join(' · ')}</div> : null}
            {authorMode === 'problem' && (validation.simScore != null || validation.brokenScore != null) && (
              <div className="text-xs font-mono text-muted flex gap-4">
                {validation.simScore != null && <span>Solution simulate(): <strong>{validation.simScore}/100</strong></span>}
                {validation.brokenScore != null && <span>Broken simulate(): <strong>{validation.brokenScore}/100</strong></span>}
              </div>
            )}
          </div>

          <div className="rounded-xl border border-line bg-surface-2 p-4 space-y-2">
            <div className="text-xs font-semibold uppercase tracking-wider text-muted">Live Preview</div>
            {!parsedItem ? (
              <div className="text-xs text-bad">Fix JSON syntax to render preview.</div>
            ) : authorMode === 'guide' ? (
              (() => {
                const g = parsedItem as Partial<Guide>
                return (
                  <div className="space-y-2 text-sm">
                    <div className="font-bold text-base">{g.title || 'Untitled Guide'}</div>
                    <div className="text-xs text-muted font-mono">slug: {g.slug || '—'} · track: {g.track || '—'}</div>
                    <div className="space-y-1.5 pt-2 border-t border-line">
                      {(g.chapters ?? []).map((ch, idx) => (
                        <div key={ch.id || idx} className="text-xs rounded bg-surface p-2 border border-line">
                          <div className="font-semibold">{idx + 1}. {ch.title || 'Untitled chapter'}</div>
                          <div className="text-muted">{(ch.blocks ?? []).length} block(s)</div>
                        </div>
                      ))}
                    </div>
                  </div>
                )
              })()
            ) : (
              (() => {
                const p = parsedItem as Partial<Problem>
                return (
                  <div className="space-y-2 text-sm">
                    <div className="font-bold text-base">{p.title || 'Untitled Problem'}</div>
                    <div className="text-xs text-muted font-mono">
                      id: {p.id || '—'} · track: {p.track || '—'} · level: {p.level || '—'}
                    </div>
                    <div className="text-xs text-muted">
                      Solution: {p.solution?.nodes?.length ?? 0} nodes / {p.solution?.edges?.length ?? 0} edges ·
                      Broken: {p.broken?.nodes?.length ?? 0} nodes / {p.broken?.edges?.length ?? 0} edges
                    </div>
                    {p.statement && <p className="text-xs text-muted line-clamp-4">{p.statement}</p>}
                  </div>
                )
              })()
            )}
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        <div className="card p-5 space-y-3">
          <h2 className="font-semibold">AI Roadmap Quick Planner</h2>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
            <input value={goal} onChange={e => setGoal(e.target.value)} className="sm:col-span-2 px-3 py-2 rounded bg-black/30 border border-white/15 text-sm" />
            <input type="number" min={2} max={40} value={hours} onChange={e => setHours(Number(e.target.value))} className="px-3 py-2 rounded bg-black/30 border border-white/15 text-sm" />
          </div>
          <div className="text-xs text-muted">
            Recommended Track: <strong className="text-sky-400">{roadmap.targetTrack}</strong> · Est. {roadmap.estimatedHours} hrs · {roadmap.guides.length} guides · {roadmap.problemIds.length} labs
          </div>
          <div className="flex flex-wrap gap-2">
            {roadmap.guides.map(g => (
              <Link key={g.slug} to={`/learn/${g.slug}`} className="chip text-xs hover:border-sky-400">{g.title}</Link>
            ))}
          </div>
        </div>

        <div className="card p-5 space-y-3">
          <h2 className="font-semibold">Offline / Mobile Track Pack</h2>
          <select value={packTrack} onChange={e => setPackTrack(e.target.value as TrackId)} className="w-full px-3 py-2 rounded bg-black/30 border border-white/15 text-sm">
            <option value="software">Software System Design</option>
            <option value="ml">ML &amp; AI System Design</option>
            <option value="llm">LLM &amp; GenAI Systems</option>
            <option value="agentic">Agentic AI</option>
            <option value="cloud">Cloud &amp; Platform</option>
          </select>
          <div className="text-xs text-muted">
            Bundle v{offlinePack.version}: <strong>{offlinePack.guideCount}</strong> guides and <strong>{offlinePack.problemCount}</strong> problems ready for offline export.
          </div>
          <pre className="p-2.5 rounded bg-black/40 text-[11px] max-h-32 overflow-auto">
            {JSON.stringify({ track: offlinePack.track, guides: offlinePack.guideCount, problems: offlinePack.problemCount }, null, 2)}
          </pre>
        </div>
      </div>
    </div>
  )
}
