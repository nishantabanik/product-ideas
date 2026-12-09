export interface D1Result<T = Record<string, unknown>> {
  results?: T[]
  success?: boolean
  meta?: Record<string, unknown>
}

export interface D1PreparedStatement {
  bind(...values: unknown[]): D1PreparedStatement
  first<T = Record<string, unknown>>(colName?: string): Promise<T | null>
  all<T = Record<string, unknown>>(): Promise<D1Result<T>>
  run(): Promise<D1Result>
}

export interface D1Database {
  prepare(query: string): D1PreparedStatement
}

export interface ServerEnv {
  DB?: D1Database
  GOOGLE_CLIENT_ID?: string
  GOOGLE_CLIENT_SECRET?: string
  GITHUB_CLIENT_ID?: string
  GITHUB_CLIENT_SECRET?: string
  OAUTH_REDIRECT_ORIGIN?: string
  [key: string]: unknown
}

export interface UserRecord {
  id: string
  handle: string
  email?: string
  displayName: string
  xp: number
  weekXp: number
  week: string
  solvedCount: number
  leaderboardOptIn: boolean
  createdAt: number
}

export interface CommunityComment {
  id: string
  authorHandle: string
  body: string
  /** Public API alias used by the community UI. */
  text?: string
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
  /** Optional simulator score attached by the publishing client. */
  score?: number | null
  design?: { nodes: unknown[]; edges: [string, string][] }
  nodes: unknown[]
  edges: [string, string][]
  upvotes: number
  comments: CommunityComment[]
  createdAt: number
}

export interface ClassroomRecord {
  id: string
  name: string
  joinCode: string
  instructorId: string
  instructorHandle: string
  assignedProblemIds: string[]
  members: { handle: string; progressPct: number }[]
  createdAt: number
}

export interface CertificateRecord {
  id: string
  userId: string
  handle: string
  displayName: string
  title: string
  xp: number
  solvedCount: number
  issuedAt: number
}

export interface SyncSnapshotData {
  version?: number
  updatedAt?: number
  best?: Record<string, number>
  designs?: Record<string, unknown>
  designUpdatedAt?: Record<string, number>
  chaptersRead?: Record<string, boolean>
  quiz?: Record<string, boolean>
  lists?: Record<string, string[]>
  notes?: Record<string, string>
  xp?: number
  weekXp?: number
  week?: string
  streak?: number
  lastActive?: string
  freezes?: number
  activity?: Record<string, number>
  badges?: Record<string, string>
  adrs?: Array<Record<string, unknown>>
  customRoadmaps?: Array<Record<string, unknown>>
  srsAutoCards?: Array<Record<string, unknown>>
  locale?: string
}

export function currentWeekKey(d = new Date()): string {
  const j = new Date(d.getFullYear(), 0, 1)
  const w = Math.ceil(((+d - +j) / 864e5 + j.getDay() + 1) / 7)
  return `${d.getFullYear()}-W${String(w).padStart(2, '0')}`
}

function parseWeekNum(week?: string): number {
  if (!week) return 0
  const m = week.match(/^(\d{4})-W(\d{1,2})$/)
  if (!m) return 0
  return Number.parseInt(m[1], 10) * 100 + Number.parseInt(m[2], 10)
}

function adrTimestamp(value: unknown): number {
  if (typeof value === 'number' && Number.isFinite(value)) return value
  if (typeof value === 'string') {
    const parsed = Date.parse(value)
    return Number.isNaN(parsed) ? 0 : parsed
  }
  return 0
}

function mergeSrsNotes(localRaw?: string, remoteRaw?: string): string | undefined {
  if (!localRaw && !remoteRaw) return undefined
  try {
    const localMap = localRaw ? (JSON.parse(localRaw) as Record<string, { box?: number; due?: number }>) : {}
    const remoteMap = remoteRaw ? (JSON.parse(remoteRaw) as Record<string, { box?: number; due?: number }>) : {}
    const merged: Record<string, { box: number; due: number }> = {}
    for (const [k, lv] of Object.entries(localMap)) {
      merged[k] = { box: lv.box ?? 0, due: lv.due ?? 0 }
    }
    for (const [k, rv] of Object.entries(remoteMap)) {
      const lv = merged[k]
      merged[k] = lv
        ? { box: Math.max(lv.box, rv.box ?? 0), due: Math.max(lv.due, rv.due ?? 0) }
        : { box: rv.box ?? 0, due: rv.due ?? 0 }
    }
    return JSON.stringify(merged)
  } catch {
    return remoteRaw ?? localRaw
  }
}

/** Pure monotonic merge: never lowers scores, XP, read chapters, badges, lists, or newer designs/ADRs. */
export function mergeSnapshots(
  prev: SyncSnapshotData | undefined | null,
  next: Partial<SyncSnapshotData>,
): SyncSnapshotData {
  const p = prev ?? {}

  const best: Record<string, number> = { ...(p.best ?? {}) }
  for (const [id, score] of Object.entries(next.best ?? {})) {
    if (typeof score === 'number' && Number.isFinite(score)) {
      best[id] = Math.max(best[id] ?? 0, score)
    }
  }

  const chaptersRead: Record<string, boolean> = { ...(p.chaptersRead ?? {}) }
  for (const [k, v] of Object.entries(next.chaptersRead ?? {})) {
    if (v) chaptersRead[k] = true
  }

  const quiz: Record<string, boolean> = { ...(p.quiz ?? {}) }
  for (const [k, v] of Object.entries(next.quiz ?? {})) {
    quiz[k] = Boolean(quiz[k] || v)
  }

  const badges: Record<string, string> = { ...(p.badges ?? {}) }
  for (const [k, v] of Object.entries(next.badges ?? {})) {
    if (!v) continue
    badges[k] = badges[k] ? (badges[k] < v ? badges[k] : v) : v
  }

  const lists: Record<string, string[]> = {}
  const listKeys = new Set([...Object.keys(p.lists ?? {}), ...Object.keys(next.lists ?? {})])
  for (const k of listKeys) {
    lists[k] = [...new Set([...(p.lists?.[k] ?? []), ...(next.lists?.[k] ?? [])])]
  }

  const prevDesignTimes = p.designUpdatedAt ?? {}
  const nextDesignTimes = next.designUpdatedAt ?? {}
  const designs: Record<string, unknown> = { ...(p.designs ?? {}) }
  const designUpdatedAt: Record<string, number> = { ...prevDesignTimes }
  for (const [k, rd] of Object.entries(next.designs ?? {})) {
    const lt = prevDesignTimes[k] ?? p.updatedAt ?? 0
    const rt = nextDesignTimes[k] ?? next.updatedAt ?? Date.now()
    if (!(k in designs) || rt >= lt) {
      designs[k] = rd
      designUpdatedAt[k] = rt
    }
  }

  const notes: Record<string, string> = { ...(p.notes ?? {}) }
  for (const [k, v] of Object.entries(next.notes ?? {})) {
    if (k === '__srs') continue
    if (!(k in notes) || (!notes[k] && v) || v) {
      notes[k] = v
    }
  }
  const mergedSrs = mergeSrsNotes(p.notes?.__srs, next.notes?.__srs)
  if (mergedSrs !== undefined) notes.__srs = mergedSrs

  const activity: Record<string, number> = { ...(p.activity ?? {}) }
  for (const [d, count] of Object.entries(next.activity ?? {})) {
    if (typeof count === 'number' && Number.isFinite(count)) {
      activity[d] = Math.max(activity[d] ?? 0, count)
    }
  }

  const adrMap = new Map<string, Record<string, unknown>>()
  for (const adr of p.adrs ?? []) {
    const id = typeof adr.id === 'string' ? adr.id : ''
    if (id) adrMap.set(id, adr)
  }
  for (const adr of next.adrs ?? []) {
    const id = typeof adr.id === 'string' ? adr.id : ''
    if (!id) continue
    const existing = adrMap.get(id)
    if (!existing || adrTimestamp(adr.updatedAt) >= adrTimestamp(existing.updatedAt)) {
      adrMap.set(id, adr)
    }
  }

  const rmMap = new Map<string, Record<string, unknown>>()
  for (const rm of [...(p.customRoadmaps ?? []), ...(next.customRoadmaps ?? [])]) {
    const id = typeof rm.id === 'string' ? rm.id : ''
    if (id) rmMap.set(id, rm)
  }

  const srsMap = new Map<string, Record<string, unknown>>()
  for (const card of p.srsAutoCards ?? []) {
    const id = typeof card.id === 'string' ? card.id : ''
    if (id) srsMap.set(id, card)
  }
  for (const card of next.srsAutoCards ?? []) {
    const id = typeof card.id === 'string' ? card.id : ''
    if (!id) continue
    const existing = srsMap.get(id)
    if (!existing) {
      srsMap.set(id, card)
    } else {
      srsMap.set(id, {
        ...existing,
        ...card,
        box: Math.max(Number(existing.box ?? 0), Number(card.box ?? 0)),
        due: Math.max(Number(existing.due ?? 0), Number(card.due ?? 0)),
      })
    }
  }

  const prevWeek = p.week ?? currentWeekKey()
  const nextWeek = next.week
  let week = prevWeek
  let weekXp = p.weekXp ?? 0
  if (!nextWeek) {
    weekXp = Math.max(p.weekXp ?? 0, next.weekXp ?? 0)
  } else {
    const pw = parseWeekNum(prevWeek)
    const nw = parseWeekNum(nextWeek)
    if (nw > pw) {
      week = nextWeek
      weekXp = next.weekXp ?? 0
    } else if (nw === pw) {
      week = nextWeek
      weekXp = Math.max(p.weekXp ?? 0, next.weekXp ?? 0)
    }
  }

  const lastActive = !p.lastActive
    ? next.lastActive
    : !next.lastActive
      ? p.lastActive
      : next.lastActive > p.lastActive
        ? next.lastActive
        : p.lastActive

  const locale = p.locale && p.locale !== 'en' ? p.locale : (next.locale || p.locale || 'en')

  return {
    version: 1,
    updatedAt: Math.max(p.updatedAt ?? 0, next.updatedAt ?? Date.now()),
    best,
    designs,
    designUpdatedAt,
    chaptersRead,
    quiz,
    lists,
    notes,
    xp: Math.max(p.xp ?? 0, next.xp ?? 0),
    weekXp,
    week,
    streak: Math.max(p.streak ?? 0, next.streak ?? 0),
    ...(lastActive ? { lastActive } : {}),
    freezes: Math.max(p.freezes ?? 1, next.freezes ?? 1),
    activity,
    badges,
    adrs: [...adrMap.values()],
    customRoadmaps: [...rmMap.values()],
    srsAutoCards: [...srsMap.values()],
    locale,
  }
}

function createSeedUsers(): Array<[string, UserRecord & { passwordHash: string }]> {
  const wk = currentWeekKey()
  return [
    [
      'seed-1',
      {
        id: 'seed-1',
        handle: 'alex_arch',
        displayName: 'Alex Rivera',
        passwordHash: 'seed',
        xp: 1420,
        weekXp: 420,
        week: wk,
        solvedCount: 28,
        leaderboardOptIn: true,
        createdAt: Date.now() - 604800_000,
      },
    ],
    [
      'seed-2',
      {
        id: 'seed-2',
        handle: 'priya_sre',
        displayName: 'Priya Nair',
        passwordHash: 'seed',
        xp: 1180,
        weekXp: 360,
        week: wk,
        solvedCount: 22,
        leaderboardOptIn: true,
        createdAt: Date.now() - 504800_000,
      },
    ],
  ]
}

function createSeedSolutions(): CommunitySolution[] {
  const nodes = [
    { id: 'c', type: 'web-client', x: 40, y: 200, replicas: 1 },
    { id: 'lb', type: 'load-balancer', x: 260, y: 200, replicas: 1 },
    { id: 'app', type: 'app-server', x: 480, y: 200, replicas: 2 },
    { id: 'r', type: 'redis', x: 700, y: 200, replicas: 1 },
  ]
  const edges: [string, string][] = [['c', 'lb'], ['lb', 'app'], ['app', 'r']]
  return [
    {
      id: 'sol-seed-1',
      problemId: 'SSA0001',
      mode: 'build',
      authorId: 'seed-1',
      authorHandle: 'alex_arch',
      title: 'Redis Session Store + Stateless LB',
      summary: 'Moved session state out of app server memory into a replicated Redis cluster behind L7 LB.',
      score: 100,
      design: { nodes, edges },
      nodes,
      edges,
      upvotes: 24,
      comments: [
        {
          id: 'c1',
          authorHandle: 'priya_sre',
          body: 'Clean separation; consider adding a read replica for failover.',
          text: 'Clean separation; consider adding a read replica for failover.',
          createdAt: Date.now() - 86400_000,
        },
      ],
      createdAt: Date.now() - 172800_000,
    },
  ]
}

class MemoryStore {
  users = new Map<string, UserRecord & { passwordHash: string }>(createSeedUsers())
  tokens = new Map<string, string>() // token -> userId
  sessions = new Map<string, { userId: string; expiresAt: number }>()
  snapshots = new Map<string, SyncSnapshotData>()
  solutions: CommunitySolution[] = createSeedSolutions()
  classrooms = new Map<string, ClassroomRecord>()
  certificates = new Map<string, CertificateRecord>()
}

export const db = new MemoryStore()

export function resetDbForTests(): void {
  db.tokens.clear()
  db.sessions.clear()
  db.snapshots.clear()
  db.classrooms.clear()
  db.certificates.clear()
  db.users = new Map(createSeedUsers())
  db.solutions = createSeedSolutions()
}

export interface DataStore {
  getUserById(id: string): Promise<(UserRecord & { passwordHash: string }) | null>
  getUserByHandle(handle: string): Promise<(UserRecord & { passwordHash: string }) | null>
  getUserByEmail(email: string): Promise<(UserRecord & { passwordHash: string }) | null>
  getStats(): Promise<{ totalUsers: number; leaderboardUsers: number; totalSolutions: number }>
  createUser(user: UserRecord & { passwordHash: string }): Promise<void>
  updateUserProgress(
    userId: string,
    patch: { xp?: number; weekXp?: number; week?: string; solvedCount?: number; leaderboardOptIn?: boolean },
  ): Promise<void>
  listOptInUsers(): Promise<UserRecord[]>
  createSession(token: string, userId: string, expiresAt: number): Promise<void>
  getSessionUserId(token: string): Promise<string | null>
  deleteSession(token: string): Promise<void>
  getSnapshot(userId: string): Promise<SyncSnapshotData | null>
  putSnapshot(userId: string, snapshot: SyncSnapshotData): Promise<void>
  listSolutions(problemId?: string): Promise<CommunitySolution[]>
  getSolution(id: string): Promise<CommunitySolution | null>
  createSolution(sol: CommunitySolution): Promise<void>
  upvoteSolution(id: string): Promise<CommunitySolution | null>
  listComments(solutionId: string): Promise<CommunityComment[]>
  addComment(solutionId: string, comment: CommunityComment): Promise<CommunityComment | null>
  listClassrooms(): Promise<ClassroomRecord[]>
  getClassroom(id: string): Promise<ClassroomRecord | null>
  getClassroomByJoinCode(joinCode: string): Promise<ClassroomRecord | null>
  createClassroom(room: ClassroomRecord): Promise<void>
  addClassroomMember(classroomId: string, userId: string, handle: string): Promise<ClassroomRecord | null>
  updateClassroomAssignments(classroomId: string, assignedProblemIds: string[], name?: string): Promise<ClassroomRecord | null>
  upsertCertificate(cert: CertificateRecord): Promise<void>
  getCertificate(id: string): Promise<CertificateRecord | null>
  listCertificatesByHandle(handle: string): Promise<CertificateRecord[]>
}

class MemoryStoreAdapter implements DataStore {
  async getUserById(id: string) {
    return db.users.get(id) ?? null
  }

  async getUserByHandle(handle: string) {
    const norm = handle.trim().toLowerCase()
    for (const u of db.users.values()) {
      if (u.handle === norm) return u
    }
    return null
  }

  async getUserByEmail(email: string) {
    const norm = email.trim().toLowerCase()
    for (const u of db.users.values()) {
      if (u.email?.toLowerCase() === norm) return u
    }
    return null
  }

  async getStats() {
    const all = [...db.users.values()]
    return {
      totalUsers: all.length,
      leaderboardUsers: all.filter(u => u.leaderboardOptIn).length,
      totalSolutions: db.solutions.length,
    }
  }

  async createUser(user: UserRecord & { passwordHash: string }) {
    db.users.set(user.id, user)
  }

  async updateUserProgress(
    userId: string,
    patch: { xp?: number; weekXp?: number; week?: string; solvedCount?: number; leaderboardOptIn?: boolean },
  ) {
    const user = db.users.get(userId)
    if (!user) return
    if (typeof patch.xp === 'number') user.xp = Math.max(user.xp, patch.xp)
    if (typeof patch.weekXp === 'number') user.weekXp = patch.weekXp
    if (typeof patch.week === 'string') user.week = patch.week
    if (typeof patch.solvedCount === 'number') user.solvedCount = Math.max(user.solvedCount, patch.solvedCount)
    if (typeof patch.leaderboardOptIn === 'boolean') user.leaderboardOptIn = patch.leaderboardOptIn
  }

  async listOptInUsers() {
    return [...db.users.values()].filter(u => u.leaderboardOptIn)
  }

  async createSession(token: string, userId: string, expiresAt: number) {
    db.tokens.set(token, userId)
    db.sessions.set(token, { userId, expiresAt })
  }

  async getSessionUserId(token: string) {
    const sess = db.sessions.get(token)
    if (sess) {
      if (sess.expiresAt <= Date.now()) {
        db.sessions.delete(token)
        db.tokens.delete(token)
        return null
      }
      return sess.userId
    }
    return db.tokens.get(token) ?? null
  }

  async deleteSession(token: string) {
    db.tokens.delete(token)
    db.sessions.delete(token)
  }

  async getSnapshot(userId: string) {
    return db.snapshots.get(userId) ?? null
  }

  async putSnapshot(userId: string, snapshot: SyncSnapshotData) {
    db.snapshots.set(userId, snapshot)
  }

  async listSolutions(problemId?: string) {
    const list = problemId ? db.solutions.filter(s => s.problemId === problemId) : db.solutions
    return list.slice().sort((a, b) => b.upvotes - a.upvotes || b.createdAt - a.createdAt)
  }

  async getSolution(id: string) {
    return db.solutions.find(s => s.id === id) ?? null
  }

  async createSolution(sol: CommunitySolution) {
    db.solutions.unshift(sol)
  }

  async upvoteSolution(id: string) {
    const sol = db.solutions.find(s => s.id === id)
    if (!sol) return null
    sol.upvotes += 1
    return sol
  }

  async listComments(solutionId: string) {
    const sol = db.solutions.find(s => s.id === solutionId)
    if (!sol) return []
    return sol.comments.map(c => ({ ...c, text: c.text ?? c.body }))
  }

  async addComment(solutionId: string, comment: CommunityComment) {
    const sol = db.solutions.find(s => s.id === solutionId)
    if (!sol) return null
    sol.comments.push(comment)
    return comment
  }

  async listClassrooms() {
    return [...db.classrooms.values()]
  }

  async getClassroom(id: string) {
    return db.classrooms.get(id) ?? null
  }

  async getClassroomByJoinCode(joinCode: string) {
    const norm = joinCode.trim().toUpperCase()
    for (const room of db.classrooms.values()) {
      if (room.joinCode === norm) return room
    }
    return null
  }

  async createClassroom(room: ClassroomRecord) {
    db.classrooms.set(room.id, room)
  }

  async addClassroomMember(classroomId: string, _userId: string, handle: string) {
    const room = db.classrooms.get(classroomId)
    if (!room) return null
    if (!room.members.some(m => m.handle === handle)) {
      room.members.push({ handle, progressPct: 0 })
    }
    return room
  }

  async updateClassroomAssignments(classroomId: string, assignedProblemIds: string[], name?: string) {
    const room = db.classrooms.get(classroomId)
    if (!room) return null
    room.assignedProblemIds = [...new Set(assignedProblemIds)]
    if (name && name.trim()) room.name = name.trim()
    return room
  }

  async upsertCertificate(cert: CertificateRecord) {
    db.certificates.set(cert.id, cert)
  }

  async getCertificate(id: string) {
    return db.certificates.get(id) ?? null
  }

  async listCertificatesByHandle(handle: string) {
    const norm = handle.trim().toLowerCase()
    return [...db.certificates.values()].filter(c => c.handle === norm)
  }
}

interface D1UserRow {
  id: string
  handle: string
  display_name: string
  email: string | null
  password_hash: string | null
  xp: number
  week_xp: number | null
  week: string | null
  solved_count: number
  leaderboard_opt_in: number
  created_at: number
}

interface D1SolutionRow {
  id: string
  problem_id: string
  mode: string | null
  author_id: string
  author_handle: string
  title: string
  summary: string
  score: number | null
  nodes_json: string
  edges_json: string
  upvotes: number
  created_at: number
}

interface D1CommentRow {
  id: string
  solution_id: string
  author_handle: string
  body: string
  created_at: number
}

interface D1ClassroomRow {
  id: string
  name: string
  join_code: string
  instructor_id: string
  instructor_handle: string
  assigned_problems_json: string
  created_at: number
}

interface D1CertificateRow {
  id: string
  user_id: string
  handle: string
  display_name: string
  title: string
  xp: number
  solved_count: number
  issued_at: number
}

function mapD1User(row: D1UserRow): UserRecord & { passwordHash: string } {
  return {
    id: row.id,
    handle: row.handle,
    displayName: row.display_name,
    ...(row.email ? { email: row.email } : {}),
    passwordHash: row.password_hash ?? '',
    xp: row.xp ?? 0,
    weekXp: row.week_xp ?? 0,
    week: row.week ?? currentWeekKey(),
    solvedCount: row.solved_count ?? 0,
    leaderboardOptIn: Boolean(row.leaderboard_opt_in),
    createdAt: row.created_at,
  }
}

function safeJsonParse<T>(raw: string, fallback: T): T {
  try {
    return JSON.parse(raw) as T
  } catch {
    return fallback
  }
}

export class D1StoreAdapter implements DataStore {
  private d1: D1Database

  constructor(d1: D1Database) {
    this.d1 = d1
  }

  async getUserById(id: string) {
    const row = await this.d1.prepare('SELECT * FROM users WHERE id = ?').bind(id).first<D1UserRow>()
    return row ? mapD1User(row) : null
  }

  async getUserByHandle(handle: string) {
    const row = await this.d1
      .prepare('SELECT * FROM users WHERE handle = ?')
      .bind(handle.trim().toLowerCase())
      .first<D1UserRow>()
    return row ? mapD1User(row) : null
  }

  async getUserByEmail(email: string) {
    const row = await this.d1
      .prepare('SELECT * FROM users WHERE LOWER(email) = ?')
      .bind(email.trim().toLowerCase())
      .first<D1UserRow>()
    return row ? mapD1User(row) : null
  }

  async getStats() {
    const uRow = await this.d1.prepare('SELECT COUNT(*) as c FROM users').first<{ c: number }>()
    const lbRow = await this.d1.prepare('SELECT COUNT(*) as c FROM users WHERE leaderboard_opt_in = 1').first<{ c: number }>()
    const sRow = await this.d1.prepare('SELECT COUNT(*) as c FROM community_solutions').first<{ c: number }>()
    return {
      totalUsers: Number(uRow?.c ?? 0),
      leaderboardUsers: Number(lbRow?.c ?? 0),
      totalSolutions: Number(sRow?.c ?? 0),
    }
  }

  async createUser(user: UserRecord & { passwordHash: string }) {
    await this.d1
      .prepare(
        'INSERT INTO users (id, handle, display_name, email, password_hash, xp, week_xp, week, solved_count, leaderboard_opt_in, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)',
      )
      .bind(
        user.id,
        user.handle,
        user.displayName,
        user.email ?? null,
        user.passwordHash,
        user.xp,
        user.weekXp,
        user.week,
        user.solvedCount,
        user.leaderboardOptIn ? 1 : 0,
        user.createdAt,
      )
      .run()
  }

  async updateUserProgress(
    userId: string,
    patch: { xp?: number; weekXp?: number; week?: string; solvedCount?: number; leaderboardOptIn?: boolean },
  ) {
    const cur = await this.getUserById(userId)
    if (!cur) return
    const nextXp = typeof patch.xp === 'number' ? Math.max(cur.xp, patch.xp) : cur.xp
    const nextWeekXp = typeof patch.weekXp === 'number' ? patch.weekXp : cur.weekXp
    const nextWeek = typeof patch.week === 'string' ? patch.week : cur.week
    const nextSolved = typeof patch.solvedCount === 'number' ? Math.max(cur.solvedCount, patch.solvedCount) : cur.solvedCount
    const nextOptIn = typeof patch.leaderboardOptIn === 'boolean' ? patch.leaderboardOptIn : cur.leaderboardOptIn
    await this.d1
      .prepare('UPDATE users SET xp = ?, week_xp = ?, week = ?, solved_count = ?, leaderboard_opt_in = ? WHERE id = ?')
      .bind(nextXp, nextWeekXp, nextWeek, nextSolved, nextOptIn ? 1 : 0, userId)
      .run()
  }

  async listOptInUsers() {
    const res = await this.d1
      .prepare('SELECT * FROM users WHERE leaderboard_opt_in = 1 ORDER BY week_xp DESC, xp DESC LIMIT 50')
      .all<D1UserRow>()
    return (res.results ?? []).map(mapD1User)
  }

  async createSession(token: string, userId: string, expiresAt: number) {
    await this.d1
      .prepare('INSERT INTO sessions (token, user_id, expires_at) VALUES (?, ?, ?)')
      .bind(token, userId, expiresAt)
      .run()
  }

  async getSessionUserId(token: string) {
    const row = await this.d1
      .prepare('SELECT user_id, expires_at FROM sessions WHERE token = ?')
      .bind(token)
      .first<{ user_id: string; expires_at: number }>()
    if (!row) return null
    if (row.expires_at <= Date.now()) {
      await this.deleteSession(token)
      return null
    }
    return row.user_id
  }

  async deleteSession(token: string) {
    await this.d1.prepare('DELETE FROM sessions WHERE token = ?').bind(token).run()
  }

  async getSnapshot(userId: string) {
    const row = await this.d1
      .prepare('SELECT snapshot_json FROM progress_snapshots WHERE user_id = ?')
      .bind(userId)
      .first<{ snapshot_json: string }>()
    return row ? safeJsonParse<SyncSnapshotData | null>(row.snapshot_json, null) : null
  }

  async putSnapshot(userId: string, snapshot: SyncSnapshotData) {
    const jsonStr = JSON.stringify(snapshot)
    const updatedAt = Date.now()
    await this.d1
      .prepare(
        'INSERT INTO progress_snapshots (user_id, snapshot_json, updated_at) VALUES (?, ?, ?) ON CONFLICT(user_id) DO UPDATE SET snapshot_json = excluded.snapshot_json, updated_at = excluded.updated_at',
      )
      .bind(userId, jsonStr, updatedAt)
      .run()
  }

  private async mapSolutionRow(row: D1SolutionRow): Promise<CommunitySolution> {
    const nodes = safeJsonParse<unknown[]>(row.nodes_json, [])
    const edges = safeJsonParse<[string, string][]>(row.edges_json, [])
    const comments = await this.listComments(row.id)
    return {
      id: row.id,
      problemId: row.problem_id,
      mode: row.mode ?? 'build',
      authorId: row.author_id,
      authorHandle: row.author_handle,
      title: row.title,
      summary: row.summary,
      score: row.score ?? null,
      design: { nodes, edges },
      nodes,
      edges,
      upvotes: row.upvotes ?? 0,
      comments,
      createdAt: row.created_at,
    }
  }

  async listSolutions(problemId?: string) {
    const res = problemId
      ? await this.d1
          .prepare('SELECT * FROM community_solutions WHERE problem_id = ? ORDER BY upvotes DESC, created_at DESC')
          .bind(problemId)
          .all<D1SolutionRow>()
      : await this.d1
          .prepare('SELECT * FROM community_solutions ORDER BY upvotes DESC, created_at DESC')
          .all<D1SolutionRow>()
    const rows = res.results ?? []
    return Promise.all(rows.map(r => this.mapSolutionRow(r)))
  }

  async getSolution(id: string) {
    const row = await this.d1
      .prepare('SELECT * FROM community_solutions WHERE id = ?')
      .bind(id)
      .first<D1SolutionRow>()
    return row ? this.mapSolutionRow(row) : null
  }

  async createSolution(sol: CommunitySolution) {
    await this.d1
      .prepare(
        'INSERT INTO community_solutions (id, problem_id, mode, author_id, author_handle, title, summary, score, nodes_json, edges_json, upvotes, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)',
      )
      .bind(
        sol.id,
        sol.problemId,
        sol.mode ?? 'build',
        sol.authorId,
        sol.authorHandle,
        sol.title,
        sol.summary,
        sol.score ?? null,
        JSON.stringify(sol.nodes),
        JSON.stringify(sol.edges),
        sol.upvotes,
        sol.createdAt,
      )
      .run()
  }

  async upvoteSolution(id: string) {
    const cur = await this.getSolution(id)
    if (!cur) return null
    await this.d1.prepare('UPDATE community_solutions SET upvotes = upvotes + 1 WHERE id = ?').bind(id).run()
    return { ...cur, upvotes: cur.upvotes + 1 }
  }

  async listComments(solutionId: string) {
    const res = await this.d1
      .prepare('SELECT * FROM solution_comments WHERE solution_id = ? ORDER BY created_at ASC')
      .bind(solutionId)
      .all<D1CommentRow>()
    return (res.results ?? []).map(c => ({
      id: c.id,
      authorHandle: c.author_handle,
      body: c.body,
      text: c.body,
      createdAt: c.created_at,
    }))
  }

  async addComment(solutionId: string, comment: CommunityComment) {
    const sol = await this.d1.prepare('SELECT id FROM community_solutions WHERE id = ?').bind(solutionId).first()
    if (!sol) return null
    await this.d1
      .prepare('INSERT INTO solution_comments (id, solution_id, author_handle, body, created_at) VALUES (?, ?, ?, ?, ?)')
      .bind(comment.id, solutionId, comment.authorHandle, comment.text ?? comment.body, comment.createdAt)
      .run()
    return comment
  }

  private async mapClassroomRow(row: D1ClassroomRow): Promise<ClassroomRecord> {
    const membersRes = await this.d1
      .prepare('SELECT handle, progress_pct FROM classroom_members WHERE classroom_id = ?')
      .bind(row.id)
      .all<{ handle: string; progress_pct: number }>()
    const assignedProblemIds = safeJsonParse<string[]>(row.assigned_problems_json, [])
    return {
      id: row.id,
      name: row.name,
      joinCode: row.join_code,
      instructorId: row.instructor_id,
      instructorHandle: row.instructor_handle,
      assignedProblemIds,
      members: (membersRes.results ?? []).map(m => ({ handle: m.handle, progressPct: m.progress_pct ?? 0 })),
      createdAt: row.created_at,
    }
  }

  async listClassrooms() {
    const res = await this.d1.prepare('SELECT * FROM classrooms ORDER BY created_at DESC').all<D1ClassroomRow>()
    return Promise.all((res.results ?? []).map(r => this.mapClassroomRow(r)))
  }

  async getClassroom(id: string) {
    const row = await this.d1.prepare('SELECT * FROM classrooms WHERE id = ?').bind(id).first<D1ClassroomRow>()
    return row ? this.mapClassroomRow(row) : null
  }

  async getClassroomByJoinCode(joinCode: string) {
    const row = await this.d1
      .prepare('SELECT * FROM classrooms WHERE join_code = ?')
      .bind(joinCode.trim().toUpperCase())
      .first<D1ClassroomRow>()
    return row ? this.mapClassroomRow(row) : null
  }

  async createClassroom(room: ClassroomRecord) {
    await this.d1
      .prepare(
        'INSERT INTO classrooms (id, name, join_code, instructor_id, instructor_handle, assigned_problems_json, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)',
      )
      .bind(
        room.id,
        room.name,
        room.joinCode,
        room.instructorId,
        room.instructorHandle,
        JSON.stringify(room.assignedProblemIds),
        room.createdAt,
      )
      .run()
    for (const m of room.members) {
      await this.d1
        .prepare('INSERT OR IGNORE INTO classroom_members (classroom_id, user_id, handle, progress_pct) VALUES (?, ?, ?, ?)')
        .bind(room.id, room.instructorId, m.handle, m.progressPct)
        .run()
    }
  }

  async addClassroomMember(classroomId: string, userId: string, handle: string) {
    const room = await this.getClassroom(classroomId)
    if (!room) return null
    await this.d1
      .prepare('INSERT OR IGNORE INTO classroom_members (classroom_id, user_id, handle, progress_pct) VALUES (?, ?, ?, ?)')
      .bind(classroomId, userId, handle, 0)
      .run()
    return this.getClassroom(classroomId)
  }

  async updateClassroomAssignments(classroomId: string, assignedProblemIds: string[], name?: string) {
    const room = await this.getClassroom(classroomId)
    if (!room) return null
    const nextIds = [...new Set(assignedProblemIds)]
    const nextName = name && name.trim() ? name.trim() : room.name
    await this.d1
      .prepare('UPDATE classrooms SET assigned_problems_json = ?, name = ? WHERE id = ?')
      .bind(JSON.stringify(nextIds), nextName, classroomId)
      .run()
    return this.getClassroom(classroomId)
  }

  async upsertCertificate(cert: CertificateRecord) {
    await this.d1
      .prepare(
        'INSERT INTO certificates (id, user_id, handle, display_name, title, xp, solved_count, issued_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?) ON CONFLICT(id) DO UPDATE SET display_name = excluded.display_name, xp = excluded.xp, solved_count = excluded.solved_count',
      )
      .bind(cert.id, cert.userId, cert.handle, cert.displayName, cert.title, cert.xp, cert.solvedCount, cert.issuedAt)
      .run()
  }

  async getCertificate(id: string) {
    const row = await this.d1
      .prepare('SELECT * FROM certificates WHERE id = ?')
      .bind(id)
      .first<D1CertificateRow>()
    if (!row) return null
    return {
      id: row.id,
      userId: row.user_id,
      handle: row.handle,
      displayName: row.display_name,
      title: row.title,
      xp: row.xp,
      solvedCount: row.solved_count,
      issuedAt: row.issued_at,
    }
  }

  async listCertificatesByHandle(handle: string) {
    const res = await this.d1
      .prepare('SELECT * FROM certificates WHERE handle = ? ORDER BY issued_at DESC')
      .bind(handle.trim().toLowerCase())
      .all<D1CertificateRow>()
    return (res.results ?? []).map(row => ({
      id: row.id,
      userId: row.user_id,
      handle: row.handle,
      displayName: row.display_name,
      title: row.title,
      xp: row.xp,
      solvedCount: row.solved_count,
      issuedAt: row.issued_at,
    }))
  }
}

const memoryAdapter = new MemoryStoreAdapter()

export function getStore(env?: ServerEnv): DataStore {
  if (env?.DB && typeof env.DB.prepare === 'function') {
    return new D1StoreAdapter(env.DB)
  }
  return memoryAdapter
}
