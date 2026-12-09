import { useEffect, useMemo, useState, type FormEvent } from 'react'
import { Link } from 'react-router-dom'
import AuthModal from '../components/AuthModal'
import { PROBLEMS, problemById } from '../content'
import {
  apiClient,
  getAuthToken,
  type CommunitySolution,
  type LeaderboardEntry,
  type SolutionComment,
} from '../services/apiClient'
import { diffDesignDetails, diffDesigns } from '../sim/diff'
import { useApp } from '../store'

const DIFF_TONE: Record<string, string> = {
  match: 'text-emerald-400',
  missing: 'text-rose-400',
  extra: 'text-amber-400',
  fewer: 'text-amber-400',
  more: 'text-sky-400',
}

export default function Community() {
  const designs = useApp(s => s.designs)
  const best = useApp(s => s.best)
  const auth = useApp(s => s.auth)
  const token = auth.token ?? getAuthToken()

  const playableProblems = useMemo(() => PROBLEMS.filter(p => p.playable).slice(0, 60), [])

  const [solutions, setSolutions] = useState<CommunitySolution[]>([])
  const [leaders, setLeaders] = useState<LeaderboardEntry[]>([])
  const [tab, setTab] = useState<'solutions' | 'leaderboard'>('solutions')
  const [filterProblem, setFilterProblem] = useState('')
  const [showPublish, setShowPublish] = useState(false)
  const [authOpen, setAuthOpen] = useState(false)

  // Publish form state
  const [pubProblemId, setPubProblemId] = useState(playableProblems[0]?.id ?? 'SSA0001')
  const [pubMode, setPubMode] = useState<'build' | 'fix'>('build')
  const [pubTitle, setPubTitle] = useState('')
  const [pubSummary, setPubSummary] = useState('')
  const [pubStatus, setPubStatus] = useState<string | null>(null)

  // Comments & Diff drawers keyed by solution id
  const [openComments, setOpenComments] = useState<Record<string, boolean>>({})
  const [commentsBySol, setCommentsBySol] = useState<Record<string, SolutionComment[]>>({})
  const [commentDrafts, setCommentDrafts] = useState<Record<string, string>>({})
  const [openDiff, setOpenDiff] = useState<Record<string, boolean>>({})

  useEffect(() => {
    apiClient.listSolutions().then(r => setSolutions(r.solutions)).catch(() => {})
    apiClient.leaderboard().then(r => setLeaders(r.entries)).catch(() => {})
  }, [])

  const filteredSolutions = useMemo(() => {
    const q = filterProblem.trim().toUpperCase()
    if (!q) return solutions
    return solutions.filter(s => s.problemId.toUpperCase().includes(q) || s.title.toUpperCase().includes(q))
  }, [solutions, filterProblem])

  const handleUpvote = async (id: string) => {
    try {
      const res = await apiClient.upvoteSolution(id)
      setSolutions(prev =>
        prev.map(s => (s.id === id ? (res.solution ?? { ...s, upvotes: res.upvotes }) : s)),
      )
    } catch {
      // ignore if offline
    }
  }

  const handlePublish = async (e: FormEvent) => {
    e.preventDefault()
    setPubStatus(null)
    if (!token) {
      setAuthOpen(true)
      return
    }
    if (!pubTitle.trim()) {
      setPubStatus('Title is required.')
      return
    }
    const saved = designs[`${pubProblemId}:${pubMode}`] ?? designs[pubProblemId]
    const designPayload = saved ?? { nodes: [], edges: [] }
    try {
      const res = await apiClient.publishSolution({
        problemId: pubProblemId,
        mode: pubMode,
        title: pubTitle.trim(),
        summary: pubSummary.trim() || 'Shared architecture from SysDesignAcademy',
        score: best[pubProblemId],
        design: designPayload,
      })
      setSolutions(prev => [res.solution, ...prev])
      setPubTitle('')
      setPubSummary('')
      setShowPublish(false)
      setPubStatus('Solution published!')
    } catch (err) {
      setPubStatus(err instanceof Error ? err.message : 'Failed to publish solution')
    }
  }

  const toggleComments = async (sol: CommunitySolution) => {
    const nextOpen = !openComments[sol.id]
    setOpenComments(prev => ({ ...prev, [sol.id]: nextOpen }))
    if (nextOpen && !commentsBySol[sol.id]) {
      try {
        const res = await apiClient.listComments(sol.id)
        setCommentsBySol(prev => ({ ...prev, [sol.id]: res.comments }))
      } catch {
        setCommentsBySol(prev => ({ ...prev, [sol.id]: sol.comments ?? [] }))
      }
    }
  }

  const handlePostComment = async (e: FormEvent, solId: string) => {
    e.preventDefault()
    if (!token) {
      setAuthOpen(true)
      return
    }
    const text = (commentDrafts[solId] ?? '').trim()
    if (!text) return
    try {
      const res = await apiClient.postComment(solId, text)
      setCommentsBySol(prev => ({
        ...prev,
        [solId]: [...(prev[solId] ?? []), { ...res.comment, text: res.comment.text ?? res.comment.body ?? text }],
      }))
      setCommentDrafts(prev => ({ ...prev, [solId]: '' }))
    } catch {
      // ignore offline
    }
  }

  return (
    <div className="max-w-5xl mx-auto px-4 py-8 space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <span className="chip text-xs">Community &amp; Leagues</span>
          <h1 className="text-3xl font-bold mt-2">Community Solutions &amp; Leaderboards</h1>
          <p className="text-sm text-muted mt-1">
            Browse peer-reviewed architectures, diff topologies against your designs, and view opt-in weekly league rankings.
          </p>
        </div>
        <div className="flex gap-2">
          <button type="button" onClick={() => setTab('solutions')} className={`btn text-xs ${tab === 'solutions' ? 'btn-primary' : 'btn-ghost'}`}>
            Solutions
          </button>
          <button type="button" onClick={() => setTab('leaderboard')} className={`btn text-xs ${tab === 'leaderboard' ? 'btn-primary' : 'btn-ghost'}`}>
            Leaderboard
          </button>
        </div>
      </div>

      {tab === 'solutions' ? (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <input
              value={filterProblem}
              onChange={e => setFilterProblem(e.target.value)}
              placeholder="Filter by problem ID or title (e.g. SSA0001)…"
              className="px-3 py-1.5 rounded bg-surface-2 border border-line text-xs w-full sm:w-72"
            />
            {token ? (
              <button type="button" onClick={() => setShowPublish(v => !v)} className="btn btn-primary text-xs">
                {showPublish ? 'Cancel' : 'Publish Solution'}
              </button>
            ) : (
              <button type="button" onClick={() => setAuthOpen(true)} className="btn btn-ghost text-xs">
                Sign in to Publish
              </button>
            )}
          </div>

          {pubStatus && <div className="text-xs text-sky-400">{pubStatus}</div>}

          {showPublish && (
            <form onSubmit={handlePublish} className="card p-5 space-y-3 border border-sky-400/20">
              <div className="text-sm font-semibold">Publish Saved Architecture</div>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <select
                  value={pubProblemId}
                  onChange={e => setPubProblemId(e.target.value)}
                  className="px-3 py-1.5 rounded bg-surface-2 border border-line text-xs"
                >
                  {playableProblems.map(p => (
                    <option key={p.id} value={p.id}>
                      {p.id} — {p.title}
                    </option>
                  ))}
                </select>
                <select
                  value={pubMode}
                  onChange={e => setPubMode(e.target.value as 'build' | 'fix')}
                  className="px-3 py-1.5 rounded bg-surface-2 border border-line text-xs"
                >
                  <option value="build">Build Mode</option>
                  <option value="fix">Fix Mode</option>
                </select>
                <input
                  value={pubTitle}
                  onChange={e => setPubTitle(e.target.value)}
                  placeholder="Solution title"
                  className="px-3 py-1.5 rounded bg-surface-2 border border-line text-xs"
                />
              </div>
              <textarea
                value={pubSummary}
                onChange={e => setPubSummary(e.target.value)}
                placeholder="Trade-offs, caching strategy, and bottleneck notes…"
                rows={2}
                className="w-full px-3 py-1.5 rounded bg-surface-2 border border-line text-xs"
              />
              <div className="flex items-center justify-between gap-2 text-xs text-muted">
                <span>
                  {(designs[`${pubProblemId}:${pubMode}`] ?? designs[pubProblemId])
                    ? `Attaching saved design (${(designs[`${pubProblemId}:${pubMode}`] ?? designs[pubProblemId]).nodes.length} nodes)`
                    : 'No local design saved yet for this lab — publishing metadata only.'}
                </span>
                <button type="submit" className="btn btn-primary text-xs">Submit Solution</button>
              </div>
            </form>
          )}

          {filteredSolutions.length === 0 ? (
            <div className="card p-6 text-sm text-muted">
              No community solutions loaded (local-first mode active — sign in or run the dev server to browse shared topologies).
            </div>
          ) : (
            filteredSolutions.map(sol => {
              const solDesign = {
                nodes: sol.design?.nodes ?? sol.nodes ?? [],
                edges: sol.design?.edges ?? sol.edges ?? [],
              }
              const userDesign = designs[`${sol.problemId}:${sol.mode ?? 'build'}`] ?? designs[sol.problemId]
              const refSolution = problemById(sol.problemId)?.solution
              const baselineDesign = userDesign ?? (refSolution ? { nodes: refSolution.nodes, edges: refSolution.edges } : { nodes: [], edges: [] })
              const baselineLabel = userDesign ? 'Yours' : 'Reference'
              const diffRows = openDiff[sol.id] ? diffDesigns(baselineDesign, solDesign) : []
              const diffDetails = openDiff[sol.id] ? diffDesignDetails(baselineDesign, solDesign) : null
              const comments = commentsBySol[sol.id] ?? sol.comments ?? []

              return (
                <div key={sol.id} className="card p-5 space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-2">
                      <Link to={`/problems/${sol.problemId}`} className="chip text-[11px]">{sol.problemId}</Link>
                      {sol.id.startsWith('sol-seed-') && <span className="chip text-[11px] text-warn">Demo</span>}
                      {sol.mode === 'fix' && <span className="chip text-[11px]">Fix Mode</span>}
                      {typeof sol.score === 'number' && <span className="chip text-[11px] text-emerald-400" title="Client-reported simulator score">{sol.score}/100 · Self-reported</span>}
                      <span className="font-semibold">{sol.title}</span>
                      <Link to={`/u/${sol.authorHandle}`} className="text-xs text-muted hover:underline">
                        by @{sol.authorHandle}
                      </Link>
                    </div>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => setOpenDiff(prev => ({ ...prev, [sol.id]: !prev[sol.id] }))}
                        className="btn btn-ghost text-xs py-1 px-2.5"
                      >
                        {openDiff[sol.id] ? 'Hide Diff' : 'Compare / Diff'}
                      </button>
                      <button
                        type="button"
                        onClick={() => toggleComments(sol)}
                        className="btn btn-ghost text-xs py-1 px-2.5"
                      >
                        Comments ({comments.length})
                      </button>
                      <button type="button" onClick={() => handleUpvote(sol.id)} className="btn btn-ghost text-xs py-1 px-2.5">
                        ▲ {sol.upvotes}
                      </button>
                    </div>
                  </div>
                  <p className="text-sm text-muted">{sol.summary}</p>

                  {openDiff[sol.id] && (
                    <div className="rounded border border-line bg-surface-2 p-3 text-xs space-y-2">
                      <div className="font-semibold">Topology Diff ({baselineLabel} vs @{sol.authorHandle})</div>
                      {diffRows.length === 0 ? (
                        <div className="text-muted">No components in either design.</div>
                      ) : (
                        <table className="w-full text-left">
                          <thead>
                            <tr className="text-muted border-b border-line">
                              <th className="py-1">Component</th>
                              <th className="py-1">{baselineLabel}</th>
                              <th className="py-1">Community</th>
                              <th className="py-1">Status</th>
                            </tr>
                          </thead>
                          <tbody>
                            {diffRows.map(row => (
                              <tr key={row.type} className="border-b border-line/40">
                                <td className="py-1">{row.label}</td>
                                <td className="py-1 font-mono">{row.mine}</td>
                                <td className="py-1 font-mono">{row.ref}</td>
                                <td className={`py-1 font-mono ${DIFF_TONE[row.status] ?? ''}`}>{row.status}</td>
                              </tr>
                            ))}
                            {diffDetails?.edges.filter(e => e.status !== 'match').map(edge => (
                              <tr key={edge.key} className="border-b border-line/40">
                                <td className="py-1">{edge.fromLabel} → {edge.toLabel}</td>
                                <td className="py-1 font-mono">{edge.mine}</td>
                                <td className="py-1 font-mono">{edge.ref}</td>
                                <td className={`py-1 font-mono ${DIFF_TONE[edge.status] ?? ''}`}>{edge.status}</td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      )}
                    </div>
                  )}

                  {openComments[sol.id] && (
                    <div className="rounded border border-line bg-surface-2 p-3 space-y-2 text-xs">
                      {comments.length === 0 ? (
                        <div className="text-muted">No comments yet.</div>
                      ) : (
                        comments.map(c => (
                          <div key={c.id} className="border-b border-line/40 pb-1.5 last:border-0">
                            <span className="font-semibold">@{c.authorHandle}: </span>
                            <span>{c.text ?? c.body}</span>
                          </div>
                        ))
                      )}
                      <form onSubmit={e => handlePostComment(e, sol.id)} className="flex gap-2 pt-1">
                        <input
                          value={commentDrafts[sol.id] ?? ''}
                          onChange={e => setCommentDrafts(prev => ({ ...prev, [sol.id]: e.target.value }))}
                          placeholder={token ? 'Add a peer review comment…' : 'Sign in to comment…'}
                          className="flex-1 px-2.5 py-1 rounded bg-bg border border-line text-xs"
                        />
                        <button type="submit" className="btn btn-primary text-xs py-1 px-3">
                          {token ? 'Post' : 'Sign In'}
                        </button>
                      </form>
                    </div>
                  )}
                </div>
              )
            })
          )}
        </div>
      ) : (
        <div className="card p-5 space-y-2">
          {leaders.length === 0 ? (
            <div className="text-sm text-muted">No opted-in leaderboard entries loaded yet.</div>
          ) : (
            leaders.map(l => (
              <div key={l.handle} className="flex items-center justify-between p-3 rounded bg-white/5 text-sm">
                <div>
                  <span className="font-bold text-sky-400 mr-3">#{l.rank}</span>
                  <Link to={`/u/${l.handle}`} className="font-semibold hover:underline">{l.displayName}</Link>
                  <span className="text-xs text-muted ml-2">@{l.handle}</span>
                </div>
                <div className="text-xs text-muted">
                  <span className="font-semibold text-fg">{l.weekXp} week XP</span> · {l.xp} total XP · {l.solvedCount} solved
                </div>
              </div>
            ))
          )}
        </div>
      )}

      <AuthModal open={authOpen} onClose={() => setAuthOpen(false)} />
    </div>
  )
}
