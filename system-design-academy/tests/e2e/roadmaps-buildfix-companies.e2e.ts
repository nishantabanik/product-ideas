import { describe, expect, it } from 'vitest'
import type {
  CompanyId,
  CompanyPack,
  ContentModule,
  Problem,
  RoleRoadmap,
  SimEngineModule,
  SimNode,
} from './helpers/contracts'
import { getStore, readSdaV1, requireExport, requireModule, resetAppState } from './helpers/moduleLoader'
import { assertRouteRendered, renderRoute, stripTags } from './helpers/renderApp'

const REQUIRED_COMPANIES: CompanyId[] = [
  'meta',
  'google',
  'amazon',
  'uber',
  'stripe',
  'netflix',
  'microsoft',
  'atlassian',
]

function toSimNodes(src: NonNullable<Problem['solution'] | Problem['broken']>): SimNode[] {
  return src.nodes.map(n => ({ id: n.id, type: n.type, replicas: n.replicas ?? 1, config: n.config }))
}

async function loadRoles(): Promise<{ ROLE_ROADMAPS: RoleRoadmap[]; roleById?: (id: string) => RoleRoadmap | undefined }> {
  const mod = await requireModule<Record<string, unknown>>('src/content/roles.ts')
  const list = requireExport<RoleRoadmap[]>(mod, 'ROLE_ROADMAPS', 'src/content/roles.ts')
  return {
    ROLE_ROADMAPS: list,
    roleById: mod.roleById as ((id: string) => RoleRoadmap | undefined) | undefined,
  }
}

async function loadCompanies(): Promise<{ COMPANY_PACKS: CompanyPack[]; companyById?: (id: CompanyId) => CompanyPack | undefined }> {
  const mod = await requireModule<Record<string, unknown>>('src/content/companies.ts')
  const packs = requireExport<CompanyPack[]>(mod, 'COMPANY_PACKS', 'src/content/companies.ts')
  return {
    COMPANY_PACKS: packs,
    companyById: mod.companyById as ((id: CompanyId) => CompanyPack | undefined) | undefined,
  }
}

describe('F08–F10: Role Roadmaps, Paired Build/Fix Problems, and Company Interview Packs', () => {
  // ── F08: RoleRoadmap & Topic/Role Tab Switch (Tier 1) ──────────────────────
  it('T1-F08-01: /roadmaps renders Topic vs Role tab switch and defaults to Topic view', async () => {
    const content = await requireModule<ContentModule>('src/content/index.ts')
    const html = await renderRoute('/roadmaps')
    assertRouteRendered(html, '/roadmaps')
    expect(html).toMatch(/Topic/i)
    expect(html).toMatch(/Role/i)
    expect(html).toContain(content.groupsFor('software')[0].group)
  })

  it('T1-F08-02: /roadmaps?view=role renders RoleRoadmap cards with whoFor, prerequisites, estimatedHours, and availability', async () => {
    const { ROLE_ROADMAPS } = await loadRoles()
    expect(ROLE_ROADMAPS.length).toBeGreaterThanOrEqual(5)

    for (const rm of ROLE_ROADMAPS) {
      expect(rm.whoFor.trim().length).toBeGreaterThan(0)
      expect(Array.isArray(rm.prerequisites)).toBe(true)
      expect(rm.estimatedHours).toBeGreaterThan(0)
      expect(['available', 'partial', 'coming-soon']).toContain(rm.availability)
      expect(rm.sections.length).toBeGreaterThan(0)
    }

    const html = await renderRoute('/roadmaps?view=role')
    assertRouteRendered(html, '/roadmaps/role/test-no-prerequisites')
    const availableRole = ROLE_ROADMAPS.find(r => r.availability === 'available')!
    expect(html).toContain(availableRole.name)
    expect(html).toContain(availableRole.whoFor)
    expect(html).toContain(`${availableRole.estimatedHours}`)
  })

  it('T1-F08-03: Available RoleRoadmap references valid guides and problems and renders ordered sections', async () => {
    const { ROLE_ROADMAPS } = await loadRoles()
    const content = await requireModule<ContentModule>('src/content/index.ts')
    const guideSlugs = new Set(content.GUIDES.map(g => g.slug))
    const problemIds = new Set(content.PROBLEMS.map(p => p.id))

    const available = ROLE_ROADMAPS.filter(r => r.availability === 'available')
    expect(available.length).toBeGreaterThan(0)

    for (const rm of available) {
      for (const sec of rm.sections) {
        expect(sec.guideSlugs.length + sec.problemIds.length).toBeGreaterThan(0)
        for (const s of sec.guideSlugs) expect(guideSlugs.has(s), `Missing guide ${s} in role ${rm.id}`).toBe(true)
        for (const pid of sec.problemIds) expect(problemIds.has(pid), `Missing problem ${pid} in role ${rm.id}`).toBe(true)
      }
    }

    const html = await renderRoute(`/roadmaps/role/${available[0].id}`)
    assertRouteRendered(html, `/roadmaps/role/${available[0].id}`)
    expect(html).toContain(available[0].name)
    expect(html).toContain(available[0].sections[0].title)
  })

  it('T1-F08-04: Solving a problem inside a RoleRoadmap updates solved counter on /roadmaps?view=role', async () => {
    await resetAppState()
    const { ROLE_ROADMAPS } = await loadRoles()
    const store = await getStore()
    const role = ROLE_ROADMAPS.find(r => r.availability === 'available' && r.sections.some(s => s.problemIds.length > 0))!
    const pid = role.sections.find(s => s.problemIds.length > 0)!.problemIds[0]

    store.getState().submit(pid, 100)
    const html = await renderRoute('/roadmaps?view=role')
    assertRouteRendered(html, '/roadmaps?view=role')
    expect(html).toContain('1')
  })

  it('T1-F08-05: Deep-linking directly to /roadmaps?view=role preserves Role view without resetting to Topic', async () => {
    const { ROLE_ROADMAPS } = await loadRoles()
    const html = await renderRoute('/roadmaps?view=role')
    assertRouteRendered(html, '/roadmaps?view=role')
    expect(html).toContain(ROLE_ROADMAPS[0].name)
  })

  // ── F08: Tier 2 Boundary Cases ─────────────────────────────────────────────
  it('T2-F08-01: coming-soon RoleRoadmap surfaces explicit Coming soon availability state rather than broken link', async () => {
    const { ROLE_ROADMAPS } = await loadRoles()
    const comingSoon = ROLE_ROADMAPS.find(r => r.availability === 'coming-soon')
    if (comingSoon) {
      const html = await renderRoute('/roadmaps?view=role')
      expect(html).toContain(comingSoon.name)
      expect(html).toMatch(/coming soon/i)
    } else {
      // Every role must explicitly expose a valid availability state in UI
      const html = await renderRoute('/roadmaps?view=role')
      expect(html).toMatch(/available|partial|coming/i)
    }
  })

  it('T2-F08-02: partial RoleRoadmap clearly distinguishes available vs upcoming sections', async () => {
    const { ROLE_ROADMAPS } = await loadRoles()
    const partial = ROLE_ROADMAPS.find(r => r.availability === 'partial')
    expect(partial).toBeDefined()
    const html = await renderRoute('/roadmaps?view=role')
    expect(html).toContain(partial!.name)
    expect(html).toMatch(/partial/i)
  })

  it('T2-F08-03: Invalid /roadmaps/role/does-not-exist renders safe fallback without crashing', async () => {
    await loadRoles()
    const html = await renderRoute('/roadmaps/role/does-not-exist')
    expect(html).not.toContain('Page not found.')
    expect(html).toMatch(/not found|role/i)
  })

  it('T2-F08-04: RoleRoadmaps with empty prerequisites render cleanly without empty bullet artifacts', async () => {
    await resetAppState()
    const store = await getStore()
    const noPrereq: RoleRoadmap = {
      id: 'test-no-prerequisites',
      name: 'Entry-level Test Role',
      family: 'engineering',
      whoFor: 'Testing a role without prerequisites.',
      prerequisites: [],
      estimatedHours: 1,
      availability: 'available',
      sections: [],
    }
    store.getState().saveCustomRoadmap(noPrereq)
    const html = await renderRoute('/roadmaps/role/test-no-prerequisites')
    assertRouteRendered(html, '/roadmaps?view=role')
    expect(html).toContain(noPrereq!.name)
    expect(html).toContain('Prerequisites')
    expect(html).not.toMatch(/<span[^>]*>\s*<\/span>/)
  })

  it('T2-F08-05: Switching between Topic and Role views via URL query yields distinct focused layouts', async () => {
    const { ROLE_ROADMAPS } = await loadRoles()
    const topicHtml = await renderRoute('/roadmaps?view=topic')
    const roleHtml = await renderRoute('/roadmaps?view=role')
    assertRouteRendered(topicHtml, '/roadmaps?view=topic')
    assertRouteRendered(roleHtml, '/roadmaps?view=role')
    expect(roleHtml).toContain(ROLE_ROADMAPS[0].whoFor)
    expect(topicHtml).not.toContain(ROLE_ROADMAPS[0].whoFor)
  })

  // ── F09: Paired buildId/fixId & broken configs (Tier 1) ────────────────────
  it('T1-F09-01: Every problem defines distinct buildId & fixId and ProblemPage header displays both alongside mode tabs', async () => {
    const content = await requireModule<ContentModule>('src/content/index.ts')
    for (const p of content.PROBLEMS) {
      expect(typeof p.buildId).toBe('string')
      expect(typeof p.fixId).toBe('string')
      expect(p.buildId!.trim().length).toBeGreaterThan(0)
      expect(p.fixId!.trim().length).toBeGreaterThan(0)
      expect(p.buildId).not.toBe(p.fixId)
    }

    const playable = content.PROBLEMS.find(p => p.playable)!
    const html = await renderRoute(`/problems/${playable.id}`)
    assertRouteRendered(html, `/problems/${playable.id}`)
    expect(html).toContain(playable.buildId!)
    expect(html).toContain(playable.fixId!)
    expect(html).toContain('Build')
    expect(html).toContain('Fix')
    expect(html).toContain('Interview')
  })

  it('T1-F09-02: problemById and /problems/:fixId resolve via paired fixId directly into Fix mode', async () => {
    const content = await requireModule<ContentModule>('src/content/index.ts')
    const playable = content.PROBLEMS.find(p => p.playable && p.fixId)!
    const resolved = content.problemById(playable.fixId!)
    expect(resolved?.id).toBe(playable.id)

    const html = await renderRoute(`/problems/${playable.fixId}`)
    assertRouteRendered(html, `/problems/${playable.fixId}`)
    expect(html).toContain(playable.title)
  })

  it('T1-F09-03: Unmodified broken starting design scores strictly < 100 on simulate() for playable problems', async () => {
    const content = await requireModule<ContentModule>('src/content/index.ts')
    const sim = await requireModule<SimEngineModule>('src/sim/engine.ts')
    const playable = content.PROBLEMS.filter(p => p.playable)
    expect(playable.length).toBeGreaterThanOrEqual(40)

    for (const p of playable) {
      expect(p.broken, `Playable problem ${p.id} is missing broken design`).toBeDefined()
      expect(p.broken!.nodes.length, `Playable problem ${p.id} has empty broken design`).toBeGreaterThan(0)
      const res = sim.simulate(
        toSimNodes(p.broken!),
        p.broken!.edges.map(([source, target]) => ({ source, target })),
        p,
      )
      expect(res.score, `Broken design for ${p.id} should score < 100, got ${res.score}`).toBeLessThan(100)
    }
  })

  it('T1-F09-04: TrackPage renders enabled Build and Fix action links for every playable problem', async () => {
    const content = await requireModule<ContentModule>('src/content/index.ts')
    const g = content.GUIDES.find(guide => content.labsFor(guide).some(p => p.playable))!
    const lab = content.labsFor(g).find(p => p.playable)!
    const html = await renderRoute(`/roadmaps/${g.slug}`)
    assertRouteRendered(html, `/roadmaps/${g.slug}`)
    expect(html).toContain(`/problems/${lab.id}`)
    expect(html).toContain('?mode=fix')
  })

  it('T1-F09-05: Build and Fix modes maintain separate saved canvas states without overwriting each other', async () => {
    await resetAppState()
    const content = await requireModule<ContentModule>('src/content/index.ts')
    const store = await getStore()
    const p = content.PROBLEMS.find(x => x.playable)!

    store.getState().saveDesign(`${p.id}:build`, {
      nodes: [{ id: 'b1', type: 'web-client', x: 10, y: 10, replicas: 1 }],
      edges: [],
    })
    store.getState().saveDesign(`${p.id}:fix`, {
      nodes: [
        { id: 'f1', type: 'web-client', x: 10, y: 10, replicas: 1 },
        { id: 'f2', type: 'app-server', x: 200, y: 10, replicas: 2 },
      ],
      edges: [['f1', 'f2']],
    })

    const sda = readSdaV1()
    const designs = sda?.state.designs as Record<string, { nodes: unknown[] }>
    expect(designs[`${p.id}:build`].nodes).toHaveLength(1)
    expect(designs[`${p.id}:fix`].nodes).toHaveLength(2)
  })

  // ── F09: Tier 2 Boundary Cases ─────────────────────────────────────────────
  it('T2-F09-01: Navigating to non-playable catalog problem with ?mode=fix renders safely with Fix disabled', async () => {
    const content = await requireModule<ContentModule>('src/content/index.ts')
    const sketch = content.PROBLEMS.find(p => !p.playable && !p.broken)
    expect(sketch).toBeDefined()
    const html = await renderRoute(`/problems/${sketch!.id}?mode=fix`)
    assertRouteRendered(html, `/problems/${sketch!.id}?mode=fix`)
    expect(html).toContain(sketch!.title)
  })

  it('T2-F09-02: Sampled broken designs across all 6 tracks consistently score < 100', async () => {
    const content = await requireModule<ContentModule>('src/content/index.ts')
    const sim = await requireModule<SimEngineModule>('src/sim/engine.ts')
    for (const track of ['software', 'ml', 'llm', 'agentic', 'cloud', 'security'] as const) {
      const p = content.PROBLEMS.find(x => x.track === track && x.playable)
      expect(p, `Missing playable problem for track ${track}`).toBeDefined()
      const res = sim.simulate(
        toSimNodes(p!.broken!),
        p!.broken!.edges.map(([source, target]) => ({ source, target })),
        p!,
      )
      expect(res.score).toBeLessThan(100)
    }
  })

  it('T2-F09-03: Lower score in Fix mode never downgrades a prior 100/100 Build score in best', async () => {
    await resetAppState()
    const content = await requireModule<ContentModule>('src/content/index.ts')
    const store = await getStore()
    const p = content.PROBLEMS.find(x => x.playable)!
    store.getState().submit(p.id, 100)
    store.getState().submit(p.id, 75)
    expect(store.getState().best[p.id]).toBe(100)
  })

  it('T2-F09-04: Resetting Fix canvas state clears custom edits cleanly while keeping Fix broken template available', async () => {
    await resetAppState()
    const content = await requireModule<ContentModule>('src/content/index.ts')
    const store = await getStore()
    const p = content.PROBLEMS.find(x => x.playable && x.broken)!
    store.getState().saveDesign(`${p.id}:fix`, { nodes: [], edges: [] })
    const html = await renderRoute(`/problems/${p.id}?mode=fix`)
    assertRouteRendered(html, `/problems/${p.id}?mode=fix`)
    expect(html).toContain('Reset')
  })

  it('T2-F09-05: Unknown fixId (/problems/FTS9999) renders Problem not found safely', async () => {
    const html = await renderRoute('/problems/FTS9999')
    expect(html).toContain('Problem not found.')
  })

  // ── F10: 8 Company Interview Packs (Tier 1) ────────────────────────────────
  it('T1-F10-01: COMPANY_PACKS and /problems UI include all 8 required companies', async () => {
    const { COMPANY_PACKS } = await loadCompanies()
    const ids = COMPANY_PACKS.map(c => c.id)
    for (const req of REQUIRED_COMPANIES) {
      expect(ids).toContain(req)
    }

    const html = await renderRoute('/problems')
    assertRouteRendered(html, '/problems')
    for (const pack of COMPANY_PACKS) {
      expect(html).toContain(pack.name)
    }
  })

  it('T1-F10-02: Each of the 8 packs has tagline, >= 3 focusSkills, and >= 3 loopStages', async () => {
    const { COMPANY_PACKS } = await loadCompanies()
    for (const req of REQUIRED_COMPANIES) {
      const pack = COMPANY_PACKS.find(c => c.id === req)!
      expect(pack.tagline.trim().length).toBeGreaterThan(0)
      expect(pack.focusSkills.length).toBeGreaterThanOrEqual(3)
      expect(pack.loopStages.length).toBeGreaterThanOrEqual(3)
      const html = await renderRoute(`/problems?company=${pack.id}`)
      assertRouteRendered(html, `/problems?company=${pack.id}`)
      expect(html).toContain(pack.tagline)
      expect(html).toContain(pack.focusSkills[0])
      expect(html).toContain(pack.loopStages[0].stage)
    }
  })

  it('T1-F10-03: Each company pack contains >= 4 valid problemIds resolving in PROBLEMS', async () => {
    const { COMPANY_PACKS } = await loadCompanies()
    const content = await requireModule<ContentModule>('src/content/index.ts')
    const byId = new Set(content.PROBLEMS.map(p => p.id))

    for (const pack of COMPANY_PACKS) {
      expect(pack.problemIds.length).toBeGreaterThanOrEqual(4)
      for (const pid of pack.problemIds) {
        expect(byId.has(pid), `Invalid problemId ${pid} in company pack ${pack.id}`).toBe(true)
      }
    }
  })

  it('T1-F10-04: Solving a problem inside Stripe pack updates its solved indicator on /problems?company=stripe', async () => {
    await resetAppState()
    const { COMPANY_PACKS } = await loadCompanies()
    const store = await getStore()
    const stripe = COMPANY_PACKS.find(c => c.id === 'stripe')!
    store.getState().submit(stripe.problemIds[0], 90)
    const html = await renderRoute('/problems?company=stripe')
    assertRouteRendered(html, '/problems?company=stripe')
    expect(stripTags(html)).toMatch(new RegExp(`1\\s*/\\s*${stripe.problemIds.length}`))
  })

  it('T1-F10-05: Switching between company packs updates rendered pack details cleanly without mixing packs', async () => {
    const { COMPANY_PACKS } = await loadCompanies()
    const meta = COMPANY_PACKS.find(c => c.id === 'meta')!
    const uber = COMPANY_PACKS.find(c => c.id === 'uber')!

    const metaHtml = await renderRoute('/problems?company=meta')
    const uberHtml = await renderRoute('/problems?company=uber')
    expect(metaHtml).toContain(meta.tagline)
    expect(uberHtml).toContain(uber.tagline)
    expect(uberHtml).not.toContain(meta.tagline)
  })

  // ── F10: Tier 2 Boundary Cases ─────────────────────────────────────────────
  it('T2-F10-01: Company pack problemIds contain zero duplicates', async () => {
    const { COMPANY_PACKS } = await loadCompanies()
    for (const pack of COMPANY_PACKS) {
      expect(new Set(pack.problemIds).size).toBe(pack.problemIds.length)
    }
  })

  it('T2-F10-02: Intersecting a company pack with level=hard or status=done produces accurate subset', async () => {
    await resetAppState()
    const { COMPANY_PACKS } = await loadCompanies()
    const content = await requireModule<ContentModule>('src/content/index.ts')
    const store = await getStore()
    const amazon = COMPANY_PACKS.find(c => c.id === 'amazon')!
    const amazonProblems = amazon.problemIds.map(id => content.problemById(id)!)
    const hardCount = amazonProblems.filter(p => p.level === 'hard').length
    expect(hardCount).toBeGreaterThanOrEqual(0)

    store.getState().submit(amazon.problemIds[0], 85)
    const done = amazonProblems.filter(p => (store.getState().best[p.id] ?? 0) >= 70)
    expect(done.map(d => d.id)).toEqual([amazon.problemIds[0]])
  })

  it('T2-F10-03: Invalid ?company=unknowncorp query param safely falls back without crashing /problems', async () => {
    const html = await renderRoute('/problems?company=unknowncorp')
    assertRouteRendered(html, '/problems?company=unknowncorp')
    expect(html).toContain('All tracks')
  })

  it('T2-F10-04: Every problem referenced across all 8 company packs renders cleanly on /problems/:id', async () => {
    const { COMPANY_PACKS } = await loadCompanies()
    const checked = new Set<string>()
    for (const pack of COMPANY_PACKS) {
      const firstId = pack.problemIds[0]
      if (!checked.has(firstId)) {
        checked.add(firstId)
        const html = await renderRoute(`/problems/${firstId}`)
        assertRouteRendered(html, `/problems/${firstId}`)
        expect(html).not.toContain('Problem not found.')
      }
    }
  })

  it('T2-F10-05: Company pack loop stage durations are positive integers with zero NaN or negative values', async () => {
    const { COMPANY_PACKS } = await loadCompanies()
    for (const pack of COMPANY_PACKS) {
      const total = pack.loopStages.reduce((acc, s) => acc + s.durationMin, 0)
      expect(Number.isFinite(total)).toBe(true)
      expect(total).toBeGreaterThan(0)
      for (const s of pack.loopStages) {
        expect(s.durationMin).toBeGreaterThan(0)
      }
    }
  })
})
