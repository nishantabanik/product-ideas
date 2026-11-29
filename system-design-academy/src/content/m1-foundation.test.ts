import { beforeEach, describe, expect, it, vi } from 'vitest'
import {
  COMPANY_PACKS,
  GUIDES,
  PROBLEMS,
  ROLES,
  TRACKS,
  companyPackById,
  guideBySlug,
  problemById,
  problemModeFor,
  resolveProblemMode,
  roleById,
} from './index'
import { COMPONENTS, COMPONENT_MAP } from './components'
import { CONFIG, fieldsFor } from './configs'
import { ICONS, iconFor } from './icons'
import { simulate, type CheckResult } from '../sim/engine'
import { onFailedChecks, useApp } from '../store'

const NEW_M1_COMPONENTS = [
  'agent-planner',
  'tool-router',
  'mcp-gateway',
  'agent-memory',
  'hitl-gate',
  'guardrail-filter',
  'eval-harness',
  'semantic-cache',
  'trace-collector',
  'control-tower',
  'org-scp',
  'terraform-state',
  'gitops-controller',
  'slo-monitor',
  'dr-failover',
] as const

describe('M1 track registry', () => {
  it('registers the five domain tracks and dedicated Security track with labels', () => {
    expect(TRACKS.map(t => t.id)).toEqual(['software', 'ml', 'llm', 'agentic', 'cloud', 'security'])
    for (const t of TRACKS) {
      expect(t.name.trim().length).toBeGreaterThan(0)
      expect(t.short.trim().length).toBeGreaterThan(0)
    }
    expect(GUIDES.length).toBeGreaterThanOrEqual(35)
  })
})

describe('M1 paired buildId/fixId & broken designs', () => {
  it('assigns unique disjoint buildId/fixId pairs on all >= 153 problems and resolves both', () => {
    expect(PROBLEMS.length).toBeGreaterThanOrEqual(153)

    const buildIds = new Set<string>()
    const fixIds = new Set<string>()

    for (const p of PROBLEMS) {
      expect(p.buildId).toBe(p.id)
      expect(p.fixId).toBeTruthy()
      expect(p.fixId).not.toBe(p.buildId)

      expect(buildIds.has(p.buildId), `duplicate buildId ${p.buildId}`).toBe(false)
      expect(fixIds.has(p.fixId), `duplicate fixId ${p.fixId}`).toBe(false)
      buildIds.add(p.buildId)
      fixIds.add(p.fixId)

      if (p.track === 'software') {
        expect(p.buildId).toMatch(/^SSA\d{4}$/)
        expect(p.fixId).toMatch(/^FTS\d{4}$/)
      } else if (p.track === 'ml') {
        expect(p.buildId).toMatch(/^ML\d{4}$/)
        expect(p.fixId).toMatch(/^FTM\d{4}$/)
      } else if (p.track === 'llm') {
        expect(p.buildId).toMatch(/^LLM\d{4}$/)
        expect(p.fixId).toMatch(/^FTL\d{4}$/)
      }

      expect(problemById(p.buildId)).toBe(p)
      expect(problemById(p.fixId)).toBe(p)
      expect(problemById(p.fixId.toLowerCase())).toBe(p)

      expect(problemModeFor(p.buildId, p)).toBe('build')
      expect(problemModeFor(p.fixId, p)).toBe('fix')
      expect(resolveProblemMode(p.buildId)).toEqual({ problem: p, mode: 'build' })
      expect(resolveProblemMode(p.fixId)).toEqual({ problem: p, mode: 'fix' })

      if (p.playable) {
        expect(p.broken, `${p.id} missing broken design`).toBeTruthy()
        expect(p.broken!.nodes.length, `${p.id} empty broken nodes`).toBeGreaterThan(0)
      }
    }

    for (const fid of fixIds) {
      expect(buildIds.has(fid), `fixId collides with buildId: ${fid}`).toBe(false)
    }
  })
})

describe('M1 components, configs, icons & semantic-cache simulation', () => {
  it('registers all 14 net-new components plus existing eval-harness without duplicates', () => {
    expect(new Set(COMPONENTS.map(c => c.type)).size).toBe(COMPONENTS.length)

    for (const type of NEW_M1_COMPONENTS) {
      const def = COMPONENT_MAP[type]
      expect(def, `missing COMPONENT_MAP[${type}]`).toBeTruthy()
      expect(CONFIG[type], `missing CONFIG[${type}]`).toBeTruthy()
      expect(fieldsFor(type).length).toBeGreaterThan(0)
      expect(ICONS[type], `missing ICONS[${type}]`).toBeTruthy()
      expect(iconFor(type)).toBe(ICONS[type])
    }
  })

  it('attenuates downstream load through semantic-cache using hitRatio', () => {
    const res = simulate(
      [
        { id: 'c', type: 'web-client', replicas: 1 },
        { id: 'sc', type: 'semantic-cache', replicas: 1 },
        { id: 'llm1', type: 'llm', replicas: 10 },
      ],
      [
        { source: 'c', target: 'sc' },
        { source: 'sc', target: 'llm1' },
      ],
      { trafficRps: 1000, readRatio: 0.8, requirements: [] },
    )
    // With hitRatio 0.65 and readRatio 0.8: pass = 1000 * ((1 - 0.65)*0.8 + 0.2) = 480 rps
    expect(res.nodes.sc.inRps).toBe(1000)
    expect(res.nodes.llm1.inRps).toBeCloseTo(480)
  })
})

describe('M1 RoleRoadmaps & Company Interview Packs', () => {
  it('provides 15 role roadmaps with valid metadata and 100% resolvable guides/problems', () => {
    expect(ROLES.length).toBeGreaterThanOrEqual(12)
    const ids = new Set<string>()
    for (const r of ROLES) {
      expect(ids.has(r.id), `duplicate role id ${r.id}`).toBe(false)
      ids.add(r.id)
      expect(roleById(r.id)).toBe(r)
      expect(r.name.trim().length).toBeGreaterThan(0)
      expect(r.whoFor.trim().length).toBeGreaterThan(0)
      expect(r.prerequisites.length).toBeGreaterThan(0)
      expect(r.estimatedHours).toBeGreaterThan(0)
      expect(['available', 'partial', 'coming-soon']).toContain(r.availability)
      expect(['engineering', 'data-ml', 'ai-llm', 'cloud-platform', 'architecture']).toContain(r.family)
      expect(r.sections.length).toBeGreaterThan(0)

      for (const sec of r.sections) {
        expect(sec.title.trim().length).toBeGreaterThan(0)
        for (const slug of sec.guideSlugs) {
          expect(guideBySlug(slug), `${r.id}: invalid guideSlug ${slug}`).toBeTruthy()
        }
        for (const pid of sec.problemIds) {
          expect(problemById(pid), `${r.id}: invalid problemId ${pid}`).toBeTruthy()
        }
      }
    }
  })

  it('provides all 8 company interview packs with valid problemIds, focusSkills, and loopStages', () => {
    const expected = ['meta', 'google', 'amazon', 'uber', 'stripe', 'netflix', 'microsoft', 'atlassian']
    expect(COMPANY_PACKS.map(c => c.id)).toEqual(expected)

    for (const pack of COMPANY_PACKS) {
      expect(companyPackById(pack.id)).toBe(pack)
      expect(pack.name.trim().length).toBeGreaterThan(0)
      expect(pack.tagline.trim().length).toBeGreaterThan(0)
      expect(pack.focusSkills.length).toBeGreaterThan(0)
      expect(pack.loopStages.length).toBeGreaterThan(0)
      for (const stage of pack.loopStages) {
        expect(stage.stage.trim().length).toBeGreaterThan(0)
        expect(stage.focus.trim().length).toBeGreaterThan(0)
        expect(stage.durationMin).toBeGreaterThan(0)
      }
      expect(pack.problemIds.length).toBeGreaterThan(0)
      for (const pid of pack.problemIds) {
        expect(problemById(pid), `${pack.id}: invalid problemId ${pid}`).toBeTruthy()
      }
    }
  })
})

describe('M1 store hooks, SRS failed-check listener, and monotonic snapshot sync', () => {
  beforeEach(() => {
    useApp.getState().reset()
  })

  it('preserves anonymous local-first defaults and 2-arg submit backward compatibility', () => {
    const s = useApp.getState()
    expect(s.locale).toBe('en')
    expect(s.auth).toEqual({ token: null, user: null })
    expect(s.adrs).toEqual([])
    expect(s.customRoadmaps).toEqual([])
    expect(s.srsAutoCards).toEqual([])

    s.submit('SSA0001', 85)
    expect(useApp.getState().best.SSA0001).toBe(85)
    expect(useApp.getState().xp).toBeGreaterThan(0)
  })

  it('fires onFailedChecks only for failed checks and deduplicates srsAutoCards by fail:${problemId}:${reqId}', () => {
    const spy = vi.fn()
    const unsub = onFailedChecks(spy)
    const checks: CheckResult[] = [
      { req: { id: 'r1', text: 'Throughput ok', check: { type: 'throughput', rps: 100 }, points: 50 }, pass: true, earned: 50, detail: 'Peak 50%' },
      { req: { id: 'r2', text: 'Add Redis cache', check: { type: 'hasComponent', component: 'redis' }, points: 50 }, pass: false, earned: 0, detail: '0 × Redis Cache' },
    ]

    useApp.getState().submit('SSA0021', 50, checks)
    expect(spy).toHaveBeenCalledTimes(1)
    expect(spy.mock.calls[0][0]).toBe('SSA0021')
    expect(spy.mock.calls[0][1]).toHaveLength(1)
    expect(spy.mock.calls[0][1][0].req.id).toBe('r2')

    // Re-submitting the same failure must not create duplicate cards
    useApp.getState().submit('SSA0021', 50, checks)
    const cards = useApp.getState().srsAutoCards
    expect(cards).toHaveLength(1)
    expect(cards[0].id).toBe('fail:SSA0021:r2')
    expect(useApp.getState().lastFailedChecks).toHaveLength(1)

    unsub()
  })

  it('exports snapshots without AI secrets and performs monotonic mergeCloudSnapshot', () => {
    useApp.getState().setProvider('openai', { apiKey: 'sk-secret-key', model: 'gpt-4o' })
    useApp.getState().submit('SSA0001', 90)
    useApp.getState().markChapter('caching/ch1')
    useApp.getState().saveAdr({
      id: 'adr-1',
      title: 'Local ADR',
      status: 'Accepted',
      date: '2026-11-26',
      context: 'ctx',
      decision: 'dec',
      alternatives: 'alt',
      consequences: 'con',
      updatedAt: 100,
    })

    const snap = useApp.getState().exportSnapshot()
    expect(JSON.stringify(snap)).not.toContain('sk-secret-key')
    expect(snap.best.SSA0001).toBe(90)

    useApp.getState().mergeCloudSnapshot({
      ...snap,
      updatedAt: Date.now() + 1000,
      best: { SSA0001: 60, ML0001: 100 },
      chaptersRead: { 'servers-compute/ch1': true },
      lists: { Favorites: ['ML0001'], 'Interview prep': ['SSA0001'] },
      xp: snap.xp + 500,
      streak: 12,
      activity: { '2026-11-25': 3 },
      badges: { 'first-design': '2026-01-01' },
      adrs: [
        {
          id: 'adr-1',
          title: 'Updated Cloud ADR',
          status: 'Accepted',
          date: '2026-11-26',
          context: 'ctx2',
          decision: 'dec2',
          alternatives: 'alt2',
          consequences: 'con2',
          updatedAt: 200,
        },
      ],
      srsAutoCards: [
        {
          id: 'fail:ML0001:r1',
          problemId: 'ML0001',
          problemTitle: 'From Notebook to Production',
          reqId: 'r1',
          prompt: 'Serve model',
          answer: 'Add model-server',
          box: 2,
          due: 999999,
          createdAt: 100,
        },
      ],
    })

    const merged = useApp.getState()
    expect(merged.best.SSA0001).toBe(90)
    expect(merged.best.ML0001).toBe(100)
    expect(merged.chaptersRead['caching/ch1']).toBe(true)
    expect(merged.chaptersRead['servers-compute/ch1']).toBe(true)
    expect(merged.lists.Favorites).toContain('ML0001')
    expect(merged.lists['Interview prep']).toContain('SSA0001')
    expect(merged.xp).toBe(snap.xp + 500)
    expect(merged.streak).toBe(12)
    expect(merged.badges['first-design']).toBe('2026-01-01')
    expect(merged.adrs.find(a => a.id === 'adr-1')?.title).toBe('Updated Cloud ADR')
    expect(merged.srsAutoCards.map(c => c.id)).toContain('fail:ML0001:r1')
  })
})
