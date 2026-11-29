import { useEffect, useMemo, useState } from 'react'
import { useParams, useSearchParams } from 'react-router-dom'
import AuthModal from '../components/AuthModal'
import { PROBLEMS } from '../content'
import { apiClient, getAuthToken, type ClassroomDetail, type ClassroomSummary } from '../services/apiClient'
import { useApp } from '../store'

const DEMO_DEFAULT_PROBLEMS = ['SSA0001', 'SSA0002', 'AGT0001']

export default function Classroom() {
  const { id: paramId } = useParams<{ id?: string }>()
  const [searchParams] = useSearchParams()
  const requestedId = paramId ?? searchParams.get('id')

  const best = useApp(s => s.best)
  const auth = useApp(s => s.auth)
  const token = auth.token ?? getAuthToken()

  const selectableProblems = useMemo(() => PROBLEMS.filter(p => p.playable).slice(0, 18), [])

  const [rooms, setRooms] = useState<ClassroomSummary[]>([])
  const [selectedRoomId, setSelectedRoomId] = useState<string>(requestedId ?? '')
  const [detail, setDetail] = useState<ClassroomDetail | null>(null)
  const [demoProblems, setDemoProblems] = useState<string[]>(DEMO_DEFAULT_PROBLEMS)

  const [name, setName] = useState('Fall System Design Cohort')
  const [selectedCreateProblems, setSelectedCreateProblems] = useState<string[]>(['SSA0001', 'AGT0001', 'CLD0006'])
  const [joinCode, setJoinCode] = useState('')
  const [editProblems, setEditProblems] = useState<string[]>([])
  const [msg, setMsg] = useState<string | null>(null)
  const [authOpen, setAuthOpen] = useState(false)

  const demoDetail: ClassroomDetail = useMemo(() => {
    const scores: Record<string, number> = {}
    let passed = 0
    for (const pid of demoProblems) {
      if (typeof best[pid] === 'number') {
        scores[pid] = best[pid]
        if (best[pid] >= 70) passed += 1
      }
    }
    const youPct = demoProblems.length ? Math.round((passed / demoProblems.length) * 100) : 0
    return {
      classroom: {
        id: 'demo-1',
        name: 'Demo Distributed Systems Cohort',
        joinCode: 'DEMO42',
        instructorHandle: 'local_instructor',
        assignedProblemIds: demoProblems,
        members: [
          { handle: 'you (local)', progressPct: youPct },
          { handle: 'alex_arch', progressPct: 100 },
          { handle: 'priya_sre', progressPct: 67 },
        ],
      },
      roster: [
        { handle: 'you (local)', displayName: 'You (Local-First)', progressPct: youPct, scores },
        {
          handle: 'alex_arch',
          displayName: 'Alex Rivera',
          progressPct: 100,
          scores: Object.fromEntries(demoProblems.map(pid => [pid, 100])),
        },
        {
          handle: 'priya_sre',
          displayName: 'Priya Nair',
          progressPct: 67,
          scores: Object.fromEntries(demoProblems.slice(0, Math.max(1, demoProblems.length - 1)).map(pid => [pid, 92])),
        },
      ],
    }
  }, [best, demoProblems])

  useEffect(() => {
    apiClient
      .listClassrooms()
      .then(r => setRooms(r.classrooms))
      .catch(() => {})
  }, [])

  const activeId = requestedId || selectedRoomId || rooms[0]?.id || 'demo-1'

  useEffect(() => {
    if (!activeId || activeId === 'demo-1') return
    let cancelled = false
    apiClient
      .getClassroom(activeId)
      .then(res => {
        if (cancelled) return
        setDetail(res)
        setEditProblems(res.classroom.assignedProblemIds)
      })
      .catch(() => {
        if (!cancelled) setDetail(null)
      })
    return () => {
      cancelled = true
    }
  }, [activeId, token])

  const activeDetail = useMemo(() => {
    if (activeId === 'demo-1') return demoDetail
    if (detail && detail.classroom.id === activeId) return detail
    const fallbackRoom = rooms.find(r => r.id === activeId)
    if (fallbackRoom) {
      return {
        classroom: fallbackRoom,
        roster: fallbackRoom.members.map(m => ({
          handle: m.handle,
          progressPct: m.progressPct,
          scores: m.handle === auth.user?.handle ? best : {},
        })),
      }
    }
    return demoDetail
  }, [activeId, auth.user?.handle, best, demoDetail, detail, rooms])

  const isDemoMode = activeDetail.classroom.id === 'demo-1'
  const canEditAssignments =
    isDemoMode || (Boolean(auth.user?.handle) && auth.user?.handle === activeDetail.classroom.instructorHandle)

  const toggleCreateProblem = (pid: string) => {
    setSelectedCreateProblems(prev =>
      prev.includes(pid) ? (prev.length > 1 ? prev.filter(x => x !== pid) : prev) : [...prev, pid],
    )
  }

  const toggleEditProblem = (pid: string) => {
    if (isDemoMode) {
      setDemoProblems(prev =>
        prev.includes(pid) ? (prev.length > 1 ? prev.filter(x => x !== pid) : prev) : [...prev, pid],
      )
      return
    }
    setEditProblems(prev =>
      prev.includes(pid) ? (prev.length > 1 ? prev.filter(x => x !== pid) : prev) : [...prev, pid],
    )
  }

  const handleCreate = async () => {
    if (!token) {
      setAuthOpen(true)
      return
    }
    try {
      const created = await apiClient.createClassroom(name, selectedCreateProblems)
      const updated = await apiClient.listClassrooms()
      setRooms(updated.classrooms)
      setSelectedRoomId(created.classroom.id)
      setMsg(`Classroom created! Join code: ${created.classroom.joinCode}`)
    } catch (e) {
      setMsg(e instanceof Error ? e.message : 'Sign in to create a classroom')
    }
  }

  const handleJoin = async () => {
    if (!token) {
      setAuthOpen(true)
      return
    }
    try {
      const joined = await apiClient.joinClassroom(joinCode)
      const updated = await apiClient.listClassrooms()
      setRooms(updated.classrooms)
      setSelectedRoomId(joined.classroom.id)
      setMsg(`Joined ${joined.classroom.name}!`)
    } catch (e) {
      setMsg(e instanceof Error ? e.message : 'Failed to join')
    }
  }

  const handleSaveAssignments = async () => {
    if (isDemoMode) {
      setMsg('Updated demo cohort problem pack.')
      return
    }
    try {
      const updated = await apiClient.updateClassroomAssignments(activeDetail.classroom.id, editProblems)
      setDetail(prev => (prev ? { ...prev, classroom: updated.classroom } : prev))
      setMsg('Assigned problems updated!')
    } catch (e) {
      setMsg(e instanceof Error ? e.message : 'Failed to update assignments')
    }
  }

  const currentAssigned = isDemoMode ? demoProblems : editProblems.length ? editProblems : activeDetail.classroom.assignedProblemIds

  return (
    <div className="max-w-5xl mx-auto px-4 py-8 space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <span className="chip text-xs">P2 Team &amp; Classroom Mode</span>
          <h1 className="text-3xl font-bold mt-2">Cohorts &amp; Study Groups</h1>
          <p className="text-sm text-muted mt-1">
            Create cohorts, assign problem packs, and track completion across learners (local demo cohort works without sign-in).
          </p>
        </div>
        {!token && (
          <button type="button" onClick={() => setAuthOpen(true)} className="btn btn-primary text-xs">
            Sign In for Cloud Cohorts
          </button>
        )}
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div className="card p-5 space-y-3">
          <div className="text-sm font-semibold">Create Cohort</div>
          <input
            value={name}
            onChange={e => setName(e.target.value)}
            placeholder="Cohort name"
            className="w-full px-3 py-1.5 rounded bg-surface-2 border border-line text-xs"
          />
          <div className="flex flex-wrap gap-1.5">
            {selectableProblems.slice(0, 8).map(p => {
              const active = selectedCreateProblems.includes(p.id)
              return (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => toggleCreateProblem(p.id)}
                  className={`chip text-[11px] cursor-pointer ${active ? 'bg-accent text-accent-fg border-transparent' : ''}`}
                >
                  {p.id}
                </button>
              )
            })}
          </div>
          <button type="button" onClick={handleCreate} className="btn btn-primary text-xs">
            Create Classroom
          </button>
        </div>

        <div className="card p-5 space-y-3">
          <div className="text-sm font-semibold">Join via Code</div>
          <input
            value={joinCode}
            onChange={e => setJoinCode(e.target.value)}
            placeholder="Enter 6-char code"
            className="w-full px-3 py-1.5 rounded bg-surface-2 border border-line text-xs"
          />
          <button type="button" onClick={handleJoin} className="btn btn-ghost text-xs">
            Join Classroom
          </button>
        </div>
      </div>

      {msg && <div className="text-xs text-sky-400">{msg}</div>}

      {rooms.length > 0 && (
        <div className="flex flex-wrap gap-2">
          {rooms.map(r => (
            <button
              key={r.id}
              type="button"
              onClick={() => setSelectedRoomId(r.id)}
              className={`btn text-xs ${activeDetail.classroom.id === r.id ? 'btn-primary' : 'btn-ghost'}`}
            >
              {r.name} ({r.joinCode})
            </button>
          ))}
          <button
            type="button"
            onClick={() => setSelectedRoomId('demo-1')}
            className={`btn text-xs ${isDemoMode ? 'btn-primary' : 'btn-ghost'}`}
          >
            Demo Cohort
          </button>
        </div>
      )}

      <div className="card p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-lg font-semibold">{activeDetail.classroom.name}</h2>
            <div className="text-xs text-muted">
              Instructor: @{activeDetail.classroom.instructorHandle} · {activeDetail.roster.length} members
              {isDemoMode && ' · Local demo mode'}
            </div>
          </div>
          <span className="chip text-xs font-mono">Code: {activeDetail.classroom.joinCode}</span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-line text-muted">
                <th className="py-2 pr-3">Learner</th>
                <th className="py-2 pr-3">Progress</th>
                {activeDetail.classroom.assignedProblemIds.map(pid => (
                  <th key={pid} className="py-2 pr-3 font-mono">{pid}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {activeDetail.roster.map(row => (
                <tr key={row.handle} className="border-b border-line/40">
                  <td className="py-2 pr-3 font-medium">@{row.handle}</td>
                  <td className="py-2 pr-3 font-mono">{row.progressPct}%</td>
                  {activeDetail.classroom.assignedProblemIds.map(pid => {
                    const score = row.scores[pid]
                    return (
                      <td key={pid} className={`py-2 pr-3 font-mono ${typeof score === 'number' && score >= 70 ? 'text-emerald-400' : 'text-muted'}`}>
                        {typeof score === 'number' ? `${score}/100` : '—'}
                      </td>
                    )
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        {canEditAssignments && (
          <div className="border-t border-line pt-4 space-y-2">
            <div className="text-xs font-semibold">Instructor Assignment Pack</div>
            <div className="flex flex-wrap gap-1.5">
              {selectableProblems.slice(0, 12).map(p => {
                const active = currentAssigned.includes(p.id)
                return (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() => toggleEditProblem(p.id)}
                    className={`chip text-[11px] cursor-pointer ${active ? 'bg-accent text-accent-fg border-transparent' : ''}`}
                  >
                    {p.id}
                  </button>
                )
              })}
            </div>
            {!isDemoMode && (
              <button type="button" onClick={handleSaveAssignments} className="btn btn-primary text-xs">
                Save Assignments
              </button>
            )}
          </div>
        )}
      </div>

      <AuthModal open={authOpen} onClose={() => setAuthOpen(false)} />
    </div>
  )
}
