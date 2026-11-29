import type { SyncSnapshot } from '../content/types'
import type { SavedDesign } from '../store'

export interface ApiUser {
  id: string
  handle: string
  email?: string
  displayName: string
  xp: number
  weekXp?: number
  solvedCount: number
  leaderboardOptIn: boolean
}

export interface LeaderboardEntry {
  rank: number
  handle: string
  displayName: string
  xp: number
  weekXp: number
  solvedCount: number
}

export interface SolutionComment {
  id: string
  authorHandle: string
  text: string
  body?: string
  createdAt: number
}

export interface CommunitySolution {
  id: string
  problemId: string
  mode?: 'build' | 'fix' | string
  authorId: string
  authorHandle: string
  title: string
  summary: string
  score?: number | null
  design?: { nodes: SavedDesign['nodes']; edges: [string, string][] }
  nodes: SavedDesign['nodes']
  edges: [string, string][]
  upvotes: number
  comments: SolutionComment[]
  createdAt: number
}

export interface CertificateRecord {
  id: string
  handle: string
  displayName?: string
  title: string
  xp?: number
  solvedCount?: number
  issuedAt: number | string
}

export interface PublicProfileData {
  handle: string
  displayName: string
  xp: number
  weekXp?: number
  solvedCount: number
  badges: Record<string, string>
  certificates: CertificateRecord[]
  certificateId?: string
  issuedAt?: number
}

export interface ClassroomSummary {
  id: string
  name: string
  joinCode: string
  instructorHandle: string
  assignedProblemIds: string[]
  members: { handle: string; progressPct: number }[]
  createdAt?: number
}

export interface ClassroomRosterRow {
  handle: string
  displayName?: string
  progressPct: number
  scores: Record<string, number>
}

export interface ClassroomDetail {
  classroom: ClassroomSummary
  roster: ClassroomRosterRow[]
}

const TOKEN_KEY = 'sda-auth-token'

export function getAuthToken(): string | null {
  try {
    return typeof localStorage !== 'undefined' ? localStorage.getItem(TOKEN_KEY) : null
  } catch {
    return null
  }
}

export function setAuthToken(token: string | null) {
  try {
    if (typeof localStorage === 'undefined') return
    if (token) localStorage.setItem(TOKEN_KEY, token)
    else localStorage.removeItem(TOKEN_KEY)
  } catch {
    // ignore storage errors in private browsing
  }
}

async function apiFetch<T>(path: string, init: RequestInit = {}): Promise<T> {
  const token = getAuthToken()
  const headers: Record<string, string> = {
    'content-type': 'application/json',
    ...(token ? { authorization: `Bearer ${token}` } : {}),
  }
  let res: Response
  try {
    res = await fetch(path, {
      ...init,
      headers: { ...headers, ...(init.headers as Record<string, string> | undefined) },
    })
  } catch {
    throw new Error('Offline or server unavailable')
  }

  const text = await res.text()
  let parsed: Record<string, unknown> = {}
  if (text) {
    try {
      const val = JSON.parse(text) as unknown
      if (val && typeof val === 'object' && !Array.isArray(val)) {
        parsed = val as Record<string, unknown>
      }
    } catch {
      parsed = {}
    }
  }

  if (!res.ok) {
    const errField = parsed.error
    const msg =
      typeof errField === 'string'
        ? errField
        : errField && typeof errField === 'object' && typeof (errField as { message?: unknown }).message === 'string'
          ? (errField as { message: string }).message
          : typeof parsed.message === 'string'
            ? parsed.message
            : `Request failed (${res.status})`
    throw new Error(msg)
  }

  return parsed as T
}

export const apiClient = {
  health: () => apiFetch<{ ok: boolean; mode: string; version: string }>('/api/health'),

  register: (handle: string, displayName: string, password: string, email?: string) =>
    apiFetch<{ token: string; user: ApiUser }>('/api/auth/register', {
      method: 'POST',
      body: JSON.stringify({ handle, displayName, password, ...(email ? { email } : {}) }),
    }),

  login: (handle: string, password: string) =>
    apiFetch<{ token: string; user: ApiUser }>('/api/auth/login', {
      method: 'POST',
      body: JSON.stringify({ handle, password }),
    }),

  logout: async () => {
    try {
      await apiFetch<{ ok: boolean }>('/api/auth/logout', { method: 'POST' })
    } finally {
      setAuthToken(null)
    }
  },

  me: () => apiFetch<{ user: ApiUser }>('/api/auth/me'),

  pullSync: () => apiFetch<{ snapshot: SyncSnapshot | null }>('/api/sync'),

  pushSync: async (snapshot: SyncSnapshot, leaderboardOptIn?: boolean) => {
    const res = await apiFetch<{ ok: boolean; snapshot: SyncSnapshot }>('/api/sync', {
      method: 'PUT',
      body: JSON.stringify(snapshot),
    })
    if (typeof leaderboardOptIn === 'boolean') {
      await apiFetch<{ ok: boolean; leaderboardOptIn: boolean }>('/api/leaderboard/opt-in', {
        method: 'POST',
        body: JSON.stringify({ optIn: leaderboardOptIn }),
      })
    }
    return res
  },

  listSolutions: (problemId?: string) =>
    apiFetch<{ solutions: CommunitySolution[] }>(
      problemId ? `/api/solutions?problemId=${encodeURIComponent(problemId)}` : '/api/solutions',
    ),

  publishSolution: (payload: {
    problemId: string
    mode?: 'build' | 'fix'
    title: string
    summary: string
    score?: number
    design?: { nodes: SavedDesign['nodes']; edges: [string, string][] }
    nodes?: SavedDesign['nodes']
    edges?: [string, string][]
  }) =>
    apiFetch<{ solution: CommunitySolution }>('/api/solutions', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  upvoteSolution: async (id: string) => {
    const res = await apiFetch<{ upvotes?: number; solution?: CommunitySolution }>(
      `/api/solutions/${encodeURIComponent(id)}/upvote`,
      { method: 'POST' },
    )
    return {
      upvotes: res.upvotes ?? res.solution?.upvotes ?? 0,
      solution: res.solution,
    }
  },

  listComments: async (solutionId: string) => {
    const res = await apiFetch<{ comments: SolutionComment[] }>(
      `/api/solutions/${encodeURIComponent(solutionId)}/comments`,
    )
    return {
      comments: (res.comments ?? []).map(c => ({ ...c, text: c.text ?? c.body ?? '' })),
    }
  },

  postComment: (solutionId: string, text: string) =>
    apiFetch<{ comment: SolutionComment }>(`/api/solutions/${encodeURIComponent(solutionId)}/comments`, {
      method: 'POST',
      body: JSON.stringify({ text }),
    }),

  leaderboard: async () => {
    const res = await apiFetch<{ entries?: LeaderboardEntry[]; leaders?: LeaderboardEntry[] }>('/api/leaderboard')
    const entries = res.entries ?? res.leaders ?? []
    return { entries, leaders: entries }
  },

  setLeaderboardOptIn: (optIn: boolean) =>
    apiFetch<{ ok: boolean; leaderboardOptIn: boolean }>('/api/leaderboard/opt-in', {
      method: 'POST',
      body: JSON.stringify({ optIn }),
    }),

  publicProfile: async (handle: string): Promise<PublicProfileData> => {
    const res = await apiFetch<Partial<PublicProfileData> & { profile?: Partial<PublicProfileData> }>(
      `/api/profiles/${encodeURIComponent(handle)}`,
    )
    const p = res.profile ?? {}
    const resolvedHandle = res.handle ?? p.handle ?? handle
    const certs = res.certificates ?? (res.certificateId ? [{ id: res.certificateId, handle: resolvedHandle, title: 'System Design Foundations', issuedAt: res.issuedAt ?? Date.now() }] : [])
    return {
      handle: resolvedHandle,
      displayName: res.displayName ?? p.displayName ?? resolvedHandle,
      xp: res.xp ?? p.xp ?? 0,
      weekXp: res.weekXp ?? p.weekXp ?? 0,
      solvedCount: res.solvedCount ?? p.solvedCount ?? 0,
      badges: res.badges ?? p.badges ?? {},
      certificates: certs,
      certificateId: res.certificateId ?? certs[0]?.id,
      issuedAt: res.issuedAt,
    }
  },

  getCertificate: (id: string) =>
    apiFetch<CertificateRecord>(`/api/certificates/${encodeURIComponent(id)}`),

  listClassrooms: () => apiFetch<{ classrooms: ClassroomSummary[] }>('/api/classrooms'),

  createClassroom: (name: string, assignedProblemIds: string[]) =>
    apiFetch<{ classroom: ClassroomSummary }>('/api/classrooms', {
      method: 'POST',
      body: JSON.stringify({ name, assignedProblemIds }),
    }),

  joinClassroom: (joinCode: string) =>
    apiFetch<{ classroom: ClassroomSummary }>('/api/classrooms/join', {
      method: 'POST',
      body: JSON.stringify({ joinCode }),
    }),

  getClassroom: (id: string) =>
    apiFetch<ClassroomDetail>(`/api/classrooms/${encodeURIComponent(id)}`),

  updateClassroomAssignments: (id: string, assignedProblemIds: string[], name?: string) =>
    apiFetch<{ classroom: ClassroomSummary }>(`/api/classrooms/${encodeURIComponent(id)}`, {
      method: 'PUT',
      body: JSON.stringify({ assignedProblemIds, ...(name ? { name } : {}) }),
    }),

  pushGithubPoc: (payload: {
    token: string
    repoName: string
    files: Record<string, string>
    isPrivate?: boolean
    description?: string
  }) =>
    apiFetch<{ ok: boolean; repoUrl: string; fullName?: string; commitSha: string; fileCount?: number }>(
      '/api/github/poc',
      {
        method: 'POST',
        body: JSON.stringify(payload),
      },
    ),
}
