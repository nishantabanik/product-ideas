import { create } from 'zustand'
import { persist } from 'zustand/middleware'
import type { AdrRecord, AuthUser, AutoSrsCard, RoleRoadmap, SyncSnapshot } from './content/types'
import { problemById } from './content'
import type { CheckResult } from './sim/engine'
import type { ColorMode, ColorTheme } from './themes'

export type Style = 'clean' | 'neon' | 'paper'
export type Accent = 'salbei' | 'ozean' | 'lavendel' | 'sand' | 'rose' | 'dunkel'
export type ProviderId = 'openai' | 'chatgpt' | 'anthropic' | 'gemini' | 'openrouter' | 'opencode' | 'opencode-go' | 'custom' | 'copilot'

export interface ProviderCfg { apiKey?: string; model?: string; baseUrl?: string; oauth?: boolean; refreshToken?: string; accountId?: string; expiresAt?: number; user?: string; models?: string[]; freeModels?: string[]; modelsAt?: number }
export interface SavedDesign { nodes: { id: string; type: string; x: number; y: number; replicas: number; label?: string; config?: Record<string, string> }[]; edges: [string, string][] }
export interface FailedCheckSummary { problemId: string; reqId: string; text: string; detail: string }
export interface AuthSession { token: string | null; user: AuthUser | null }

type FailedChecksListener = (problemId: string, failed: CheckResult[]) => void
const failedCheckListeners = new Set<FailedChecksListener>()

export function onFailedChecks(fn: FailedChecksListener): () => void {
  failedCheckListeners.add(fn)
  return () => { failedCheckListeners.delete(fn) }
}

const today = () => new Date().toISOString().slice(0, 10)

/** ADR timestamps may be epoch ms or ISO strings; compare them as numbers. */
const adrTime = (value: number | string | undefined): number => {
  if (typeof value === 'number') return value
  if (typeof value === 'string') {
    const parsed = Date.parse(value)
    return Number.isNaN(parsed) ? 0 : parsed
  }
  return 0
}
const weekKey = () => { const d = new Date(); const j = new Date(d.getFullYear(), 0, 1); const w = Math.ceil(((+d - +j) / 864e5 + j.getDay() + 1) / 7); return `${d.getFullYear()}-W${String(w).padStart(2, '0')}` }

const parseWeekNum = (week?: string): number => {
  if (!week) return 0
  const m = week.match(/^(\d{4})-W(\d{1,2})$/)
  return m ? Number.parseInt(m[1], 10) * 100 + Number.parseInt(m[2], 10) : 0
}

function mergeSrsNotes(localRaw?: string, remoteRaw?: string): string | undefined {
  if (!localRaw && !remoteRaw) return undefined
  try {
    const localMap = localRaw ? (JSON.parse(localRaw) as Record<string, { box: number; due: number }>) : {}
    const remoteMap = remoteRaw ? (JSON.parse(remoteRaw) as Record<string, { box: number; due: number }>) : {}
    const merged: Record<string, { box: number; due: number }> = { ...localMap }
    for (const [k, rv] of Object.entries(remoteMap)) {
      const lv = merged[k]
      merged[k] = lv ? { box: Math.max(lv.box ?? 0, rv.box ?? 0), due: Math.max(lv.due ?? 0, rv.due ?? 0) } : rv
    }
    return JSON.stringify(merged)
  } catch {
    return localRaw ?? remoteRaw
  }
}

interface State {
  style: Style; accent: Accent
  setStyle(s: Style): void; setAccent(a: Accent): void
  colorTheme: ColorTheme; colorMode: ColorMode
  setColorTheme(theme: ColorTheme): void; setColorMode(mode: ColorMode): void

  best: Record<string, number> // problemId -> best score
  designs: Record<string, SavedDesign>
  designUpdatedAt: Record<string, number>
  chaptersRead: Record<string, true> // `${guide}/${chapter}`
  quiz: Record<string, boolean> // quiz key -> correct
  lists: Record<string, string[]>
  notes: Record<string, string>

  xp: number; weekXp: number; week: string
  streak: number; lastActive?: string; freezes: number
  activity: Record<string, number>
  badges: Record<string, string> // badgeId -> date
  toast?: string

  ai: { active: ProviderId; providers: Partial<Record<ProviderId, ProviderCfg>> }
  adrs: AdrRecord[]
  customRoadmaps: RoleRoadmap[]
  locale: string
  auth: AuthSession
  srsAutoCards: AutoSrsCard[]
  lastFailedChecks: FailedCheckSummary[]

  award(xp: number, msg?: string): void
  submit(problemId: string, score: number, checks?: CheckResult[]): void
  saveDesign(problemId: string, d: SavedDesign): void
  markChapter(key: string): void
  answerQuiz(key: string, correct: boolean): void
  toggleList(list: string, id: string): void
  setNote(id: string, text: string): void
  setProvider(id: ProviderId, cfg: ProviderCfg): void
  setActiveProvider(id: ProviderId): void
  saveAdr(adr: AdrRecord): void
  deleteAdr(id: string): void
  saveCustomRoadmap(roadmap: RoleRoadmap): void
  deleteCustomRoadmap(id: string): void
  setLocale(locale: string): void
  setAuth(auth: AuthSession): void
  setAuthSession(auth: AuthSession): void
  logout(): void
  addSrsAutoCards(cards: AutoSrsCard[]): void
  exportSnapshot(): SyncSnapshot
  mergeCloudSnapshot(snap: SyncSnapshot): void
  clearToast(): void
  buyFreeze(): void
  reset(): void
}

export const BADGES: { id: string; name: string; desc: string; icon: string }[] = [
  { id: 'first-design', name: 'First Blueprint', desc: 'Submit your first design', icon: '📐' },
  { id: 'perfect', name: 'Flawless', desc: 'Score 100/100 on a problem', icon: '💯' },
  { id: 'five-solved', name: 'Builder', desc: 'Solve 5 problems (≥70)', icon: '🧱' },
  { id: 'twenty-solved', name: 'Architect', desc: 'Solve 20 problems', icon: '🏛️' },
  { id: 'reader', name: 'Bookworm', desc: 'Read 25 chapters', icon: '📚' },
  { id: 'quiz-10', name: 'Sharp Mind', desc: 'Answer 10 quizzes correctly', icon: '🧠' },
  { id: 'streak-3', name: 'On Fire', desc: '3-day streak', icon: '🔥' },
  { id: 'streak-7', name: 'Unstoppable', desc: '7-day streak', icon: '⚡' },
  { id: 'streak-30', name: 'Iron Habit', desc: '30-day streak', icon: '🏆' },
  { id: 'xp-1000', name: 'Kilo-XP', desc: 'Earn 1,000 XP', icon: '⭐' },
  { id: 'chaos', name: 'Chaos Monkey', desc: 'Survive a chaos test', icon: '🐒' },
  { id: 'ai-coach', name: 'Mentored', desc: 'Get feedback from the AI coach', icon: '🤖' },
  { id: 'interview', name: 'Under Pressure', desc: 'Finish an interview-mode session', icon: '⏱️' },
]

export const LEVEL = (xp: number) => {
  const lvl = Math.floor(Math.sqrt(xp / 50)) + 1
  const cur = 50 * (lvl - 1) ** 2, next = 50 * lvl ** 2
  return { lvl, pct: (xp - cur) / (next - cur), next }
}
export const LEAGUES = ['Bronze', 'Silver', 'Gold', 'Sapphire', 'Ruby', 'Emerald', 'Amethyst', 'Pearl', 'Obsidian', 'Diamond']
export const leagueFor = (xp: number) => LEAGUES[Math.min(LEAGUES.length - 1, Math.floor(xp / 600))]

const initial = {
  style: 'neon' as Style, accent: 'sand' as Accent,
  colorTheme: 'starry-night' as ColorTheme, colorMode: 'dark' as ColorMode,
  best: {}, designs: {}, designUpdatedAt: {}, chaptersRead: {}, quiz: {}, lists: { Favorites: [], 'Interview prep': [] }, notes: {},
  xp: 0, weekXp: 0, week: weekKey(), streak: 0, freezes: 1, activity: {}, badges: {},
  ai: { active: 'openai' as ProviderId, providers: {} },
  adrs: [] as AdrRecord[],
  customRoadmaps: [] as RoleRoadmap[],
  locale: 'en',
  auth: { token: null, user: null } as AuthSession,
  srsAutoCards: [] as AutoSrsCard[],
  lastFailedChecks: [] as FailedCheckSummary[],
}

export const useApp = create<State>()(persist((set, get) => {
  const grant = (id: string) => {
    if (get().badges[id]) return
    const b = BADGES.find(x => x.id === id)
    set(s => ({ badges: { ...s.badges, [id]: today() }, toast: b ? `${b.icon} Badge unlocked: ${b.name}` : s.toast }))
  }
  const checkBadges = () => {
    const s = get()
    const solved = Object.values(s.best).filter(v => v >= 70).length
    if (Object.keys(s.best).length) grant('first-design')
    if (Object.values(s.best).some(v => v >= 100)) grant('perfect')
    if (solved >= 5) grant('five-solved')
    if (solved >= 20) grant('twenty-solved')
    if (Object.keys(s.chaptersRead).length >= 25) grant('reader')
    if (Object.values(s.quiz).filter(Boolean).length >= 10) grant('quiz-10')
    if (s.streak >= 3) grant('streak-3')
    if (s.streak >= 7) grant('streak-7')
    if (s.streak >= 30) grant('streak-30')
    if (s.xp >= 1000) grant('xp-1000')
  }
  return {
    ...initial,
    setStyle: style => set({ style }),
    setAccent: accent => set({ accent }),
    setColorTheme: colorTheme => set({ colorTheme }),
    setColorMode: colorMode => set({ colorMode }),
    award: (xp, msg) => {
      const s = get(), d = today()
      let { streak, freezes } = s
      if (s.lastActive !== d) {
        const gap = s.lastActive ? Math.round((+new Date(d) - +new Date(s.lastActive)) / 864e5) : 1
        if (gap === 1) streak += 1
        else if (gap === 2 && freezes > 0) { freezes -= 1; streak += 1 }
        else streak = 1
      }
      const wk = weekKey()
      set({
        xp: s.xp + xp, weekXp: (s.week === wk ? s.weekXp : 0) + xp, week: wk, streak, freezes, lastActive: d,
        activity: { ...s.activity, [d]: (s.activity[d] ?? 0) + 1 },
        toast: msg ? `+${xp} XP · ${msg}` : s.toast,
      })
      checkBadges()
    },
    submit: (id, score, checks) => {
      const prev = get().best[id] ?? 0
      set(s => ({ best: { ...s.best, [id]: Math.max(prev, score) } }))
      if (checks) {
        const failed = checks.filter(c => !c.pass)
        const now = Date.now()
        const problemTitle = problemById(id)?.title ?? id
        const summaries: FailedCheckSummary[] = failed.map(c => ({
          problemId: id,
          reqId: c.req.id,
          text: c.req.text,
          detail: c.detail,
        }))
        set({ lastFailedChecks: summaries })
        if (failed.length) {
          const cards: AutoSrsCard[] = failed.map(c => ({
            id: `fail:${id}:${c.req.id}`,
            problemId: id,
            problemTitle,
            reqId: c.req.id,
            prompt: `${problemTitle} (${id}): ${c.req.text}`,
            answer: c.detail,
            box: 0,
            due: now,
            createdAt: now,
          }))
          get().addSrsAutoCards(cards)
          // Keep the legacy schedule in notes so cloud sync can carry failed-check cards.
          let srsNotes: Record<string, { box: number; due: number }> = {}
          try { srsNotes = JSON.parse(get().notes.__srs ?? '{}') } catch { /* recover with an empty schedule */ }
          for (const card of cards) srsNotes[card.id] = { box: card.box, due: card.due }
          set(s => ({ notes: { ...s.notes, __srs: JSON.stringify(srsNotes) } }))
          for (const listener of failedCheckListeners) listener(id, failed)
        }
      }
      const gain = score > prev ? Math.round((score - prev) * 1.5) + 10 : 5
      get().award(gain, score >= 100 ? 'Perfect design!' : `Scored ${score}/100`)
    },
    saveDesign: (id, d) => set(s => ({
      designs: { ...s.designs, [id]: d },
      designUpdatedAt: { ...(s.designUpdatedAt ?? {}), [id]: Date.now() },
    })),
    markChapter: key => { if (get().chaptersRead[key]) return; set(s => ({ chaptersRead: { ...s.chaptersRead, [key]: true } })); get().award(10, 'Chapter read') },
    answerQuiz: (key, correct) => { if (key in get().quiz) return; set(s => ({ quiz: { ...s.quiz, [key]: correct } })); if (correct) get().award(15, 'Correct!'); else checkBadges() },
    toggleList: (list, id) => set(s => {
      const cur = s.lists[list] ?? []
      return { lists: { ...s.lists, [list]: cur.includes(id) ? cur.filter(x => x !== id) : [...cur, id] } }
    }),
    setNote: (id, text) => set(s => ({ notes: { ...s.notes, [id]: text } })),
    setProvider: (id, cfg) => set(s => ({ ai: { ...s.ai, providers: { ...s.ai.providers, [id]: { ...s.ai.providers[id], ...cfg } } } })),
    setActiveProvider: id => set(s => ({ ai: { ...s.ai, active: id } })),
    saveAdr: adr => set(s => {
      const cur = s.adrs ?? []
      const idx = cur.findIndex(x => x.id === adr.id)
      const next = idx >= 0 ? cur.map((x, i) => (i === idx ? adr : x)) : [adr, ...cur]
      return { adrs: next }
    }),
    deleteAdr: id => set(s => ({ adrs: (s.adrs ?? []).filter(x => x.id !== id) })),
    saveCustomRoadmap: roadmap => set(s => {
      const cur = s.customRoadmaps ?? []
      const idx = cur.findIndex(x => x.id === roadmap.id)
      const next = idx >= 0 ? cur.map((x, i) => (i === idx ? roadmap : x)) : [roadmap, ...cur]
      return { customRoadmaps: next }
    }),
    deleteCustomRoadmap: id => set(s => ({ customRoadmaps: (s.customRoadmaps ?? []).filter(x => x.id !== id) })),
    setLocale: locale => set({ locale }),
    setAuth: auth => set({ auth }),
    setAuthSession: auth => set({ auth }),
    logout: () => set({ auth: { token: null, user: null } }),
    addSrsAutoCards: cards => set(s => {
      const byId = new Map((s.srsAutoCards ?? []).map(c => [c.id, c]))
      for (const card of cards) {
        if (!byId.has(card.id)) byId.set(card.id, card)
      }
      return { srsAutoCards: [...byId.values()] }
    }),
    exportSnapshot: (): SyncSnapshot => {
      const s = get()
      return {
        version: 1,
        updatedAt: Date.now(),
        best: { ...s.best },
        designs: { ...s.designs },
        designUpdatedAt: { ...(s.designUpdatedAt ?? {}) },
        chaptersRead: { ...s.chaptersRead },
        quiz: { ...s.quiz },
        lists: Object.fromEntries(Object.entries(s.lists).map(([k, v]) => [k, [...v]])),
        notes: { ...s.notes },
        xp: s.xp,
        weekXp: s.weekXp,
        week: s.week,
        streak: s.streak,
        ...(s.lastActive ? { lastActive: s.lastActive } : {}),
        freezes: s.freezes,
        activity: { ...s.activity },
        badges: { ...s.badges },
        adrs: [...(s.adrs ?? [])],
        customRoadmaps: [...(s.customRoadmaps ?? [])],
        srsAutoCards: [...(s.srsAutoCards ?? [])],
        locale: s.locale ?? 'en',
      }
    },
    mergeCloudSnapshot: snap => set(s => {
      const best: Record<string, number> = { ...s.best }
      for (const [k, v] of Object.entries(snap.best ?? {})) best[k] = Math.max(best[k] ?? 0, v)

      const chaptersRead: Record<string, true> = { ...s.chaptersRead, ...(snap.chaptersRead ?? {}) }

      const quiz: Record<string, boolean> = { ...s.quiz }
      for (const [k, v] of Object.entries(snap.quiz ?? {})) quiz[k] = Boolean(quiz[k] || v)

      const badges: Record<string, string> = { ...s.badges }
      for (const [k, v] of Object.entries(snap.badges ?? {})) {
        badges[k] = badges[k] ? (badges[k] < v ? badges[k] : v) : v
      }

      const lists: Record<string, string[]> = {}
      const listKeys = new Set([...Object.keys(s.lists), ...Object.keys(snap.lists ?? {})])
      for (const k of listKeys) {
        lists[k] = [...new Set([...(s.lists[k] ?? []), ...(snap.lists?.[k] ?? [])])]
      }

      const localTimes = s.designUpdatedAt ?? {}
      const remoteTimes = snap.designUpdatedAt ?? {}
      const designs: Record<string, SavedDesign> = { ...s.designs }
      const designUpdatedAt: Record<string, number> = { ...localTimes }
      for (const [k, rd] of Object.entries(snap.designs ?? {})) {
        const lt = localTimes[k] ?? 0
        const rt = remoteTimes[k] ?? snap.updatedAt ?? 0
        if (!designs[k] || rt > lt) {
          designs[k] = rd
          designUpdatedAt[k] = rt
        }
      }

      const notes: Record<string, string> = { ...s.notes }
      for (const [k, v] of Object.entries(snap.notes ?? {})) {
        if (k === '__srs') continue
        if (!(k in notes) || (!notes[k] && v)) notes[k] = v
      }
      const mergedSrs = mergeSrsNotes(s.notes.__srs, snap.notes?.__srs)
      if (mergedSrs !== undefined) notes.__srs = mergedSrs

      const activity: Record<string, number> = { ...s.activity }
      for (const [d, count] of Object.entries(snap.activity ?? {})) activity[d] = Math.max(activity[d] ?? 0, count)

      const adrMap = new Map((s.adrs ?? []).map(a => [a.id, a]))
      for (const ra of snap.adrs ?? []) {
        const la = adrMap.get(ra.id)
        if (!la || adrTime(ra.updatedAt) >= adrTime(la.updatedAt)) adrMap.set(ra.id, ra)
      }

      const rmMap = new Map((s.customRoadmaps ?? []).map(r => [r.id, r]))
      for (const rr of snap.customRoadmaps ?? []) {
        if (!rmMap.has(rr.id)) rmMap.set(rr.id, rr)
      }

      const cardMap = new Map((s.srsAutoCards ?? []).map(c => [c.id, c]))
      for (const rc of snap.srsAutoCards ?? []) {
        const lc = cardMap.get(rc.id)
        if (!lc) cardMap.set(rc.id, rc)
        else cardMap.set(rc.id, { ...lc, box: Math.max(lc.box, rc.box), due: Math.max(lc.due, rc.due) })
      }

      const localWk = parseWeekNum(s.week)
      const remoteWk = parseWeekNum(snap.week)
      const week = !snap.week ? s.week : remoteWk > localWk ? snap.week : s.week
      const weekXp = !snap.week || remoteWk === localWk
        ? Math.max(s.weekXp, snap.weekXp ?? 0)
        : remoteWk > localWk ? (snap.weekXp ?? 0) : s.weekXp

      const lastActive = !s.lastActive ? snap.lastActive : !snap.lastActive ? s.lastActive : (snap.lastActive > s.lastActive ? snap.lastActive : s.lastActive)

      return {
        best,
        designs,
        designUpdatedAt,
        chaptersRead,
        quiz,
        lists,
        notes,
        xp: Math.max(s.xp, snap.xp ?? 0),
        weekXp,
        week,
        streak: Math.max(s.streak, snap.streak ?? 0),
        lastActive,
        freezes: Math.max(s.freezes, snap.freezes ?? 0),
        activity,
        badges,
        adrs: [...adrMap.values()],
        customRoadmaps: [...rmMap.values()],
        srsAutoCards: [...cardMap.values()],
        locale: s.locale && s.locale !== 'en' ? s.locale : (snap.locale || s.locale || 'en'),
      }
    }),
    clearToast: () => set({ toast: undefined }),
    buyFreeze: () => { const s = get(); if (s.xp >= 200 && s.freezes < 3) set({ xp: s.xp - 200, freezes: s.freezes + 1, toast: '🧊 Streak freeze equipped' }) },
    reset: () => set({ ...initial }),
  }
}, { name: 'sda-v1' }))

export const grantBadge = (id: string) => {
  const s = useApp.getState()
  if (s.badges[id]) return
  const b = BADGES.find(x => x.id === id)
  useApp.setState({ badges: { ...s.badges, [id]: today() }, toast: b ? `${b.icon} Badge unlocked: ${b.name}` : undefined })
}
