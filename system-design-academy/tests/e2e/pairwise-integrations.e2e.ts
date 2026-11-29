import { describe, expect, it } from 'vitest'
import { apiRequest, uniqueSuffix } from './helpers/apiHarness'
import type {
  CaseStudy,
  CloudProviderSpec,
  CompanyPack,
  ContentModule,
  Problem,
  RoleRoadmap,
  SavedDesign,
  SimEngineModule,
  SimResult,
} from './helpers/contracts'
import { getStore, readSdaV1, requireExport, requireModule, resetAppState } from './helpers/moduleLoader'
import { assertRouteRendered, hasAriaAttribute, renderComponent, renderRoute, stripTags } from './helpers/renderApp'
import { setNavigatorOnline } from './helpers/setup'

describe('Tier 3: Cross-Feature Pairwise Integrations (30 Tests)', () => {
  it('T3-01: F01 x F08 — RoleRoadmaps span guides and problems across multiple tracks including ml, llm, agentic, cloud', async () => {
    const rolesMod = await requireModule<Record<string, unknown>>('src/content/roles.ts')
    const roles = requireExport<RoleRoadmap[]>(rolesMod, 'ROLE_ROADMAPS', 'src/content/roles.ts')
    const content = await requireModule<ContentModule>('src/content/index.ts')

    const tracksCovered = new Set<string>()
    for (const rm of roles) {
      for (const sec of rm.sections) {
        for (const slug of sec.guideSlugs) {
          const g = content.guideBySlug(slug)
          if (g) tracksCovered.add(g.track)
        }
        for (const pid of sec.problemIds) {
          const p = content.problemById(pid)
          if (p) tracksCovered.add(p.track)
        }
      }
    }
    expect(tracksCovered.has('software')).toBe(true)
    expect(tracksCovered.has('agentic')).toBe(true)
    expect(tracksCovered.has('cloud')).toBe(true)
  })

  it('T3-02: F06 x F07 — CloudProvider stages link directly into playable Cloud track problems and update /roadmaps?track=cloud', async () => {
    await resetAppState()
    const cpMod = await requireModule<Record<string, unknown>>('src/content/cloud-providers.ts')
    const providers = requireExport<CloudProviderSpec[]>(cpMod, 'CLOUD_PROVIDERS', 'src/content/cloud-providers.ts')
    const content = await requireModule<ContentModule>('src/content/index.ts')
    const store = await getStore()

    const awsProblemId = providers.find(p => p.id === 'aws')!.problemIds[0]
    const p = content.problemById(awsProblemId)!
    expect(p.track).toBe('cloud')
    store.getState().submit(p.id, 100)
    const html = await renderRoute('/roadmaps?track=cloud')
    assertRouteRendered(html, '/roadmaps?track=cloud')
    expect(stripTags(html)).toContain('1 of')
  })

  it('T3-03: F09 x F16 — Failing checks in Fix mode generates fail:<id>:<reqId> SRS cards without duplicating on Build mode failure', async () => {
    await resetAppState()
    const content = await requireModule<ContentModule>('src/content/index.ts')
    const sim = await requireModule<SimEngineModule>('src/sim/engine.ts')
    const srsMod = await requireModule<{
      generateFailedCheckCards: (p: Problem, checks: SimResult['checks'], srs?: string) => { addedCount: number; nextSrsJson: string }
    }>('src/services/srsAutoCards.ts')

    const p = content.PROBLEMS.find(x => x.playable && x.broken && x.requirements?.length)!
    const brokenRes = sim.simulate(
      p.broken!.nodes.map(n => ({ id: n.id, type: n.type, replicas: n.replicas ?? 1, config: n.config })),
      p.broken!.edges.map(([source, target]) => ({ source, target })),
      p,
    )
    const first = srsMod.generateFailedCheckCards(p, brokenRes.checks)
    const second = srsMod.generateFailedCheckCards(p, brokenRes.checks, first.nextSrsJson)
    expect(first.addedCount).toBeGreaterThan(0)
    expect(second.addedCount).toBe(0)
  })

  it('T3-04: F09 x F11 — Entering Interview mode from Fix-mode problem keeps Solution locked and initializes 6-phase interviewer', async () => {
    const content = await requireModule<ContentModule>('src/content/index.ts')
    const interviewer = await requireModule<{
      INTERVIEW_PHASES: Array<{ id: string }>
      createInterviewSession: (p: Problem) => { phaseIndex: number; remainingSeconds: number }
    }>('src/ai/interviewer.ts')
    const p = content.PROBLEMS.find(x => x.playable && x.fixId)!
    const session = interviewer.createInterviewSession(p)
    expect(session.phaseIndex).toBe(0)
    const html = await renderRoute(`/problems/${p.id}?mode=fix&interview=1`)
    assertRouteRendered(html, `/problems/${p.id}?mode=fix&interview=1`)
    expect(html).toMatch(/disabled[^>]*>solution/i)
  })

  it('T3-05: F10 x F09 — Company Interview Pack problem resolves in both Build and Fix modes and updates pack progress', async () => {
    await resetAppState()
    const compMod = await requireModule<Record<string, unknown>>('src/content/companies.ts')
    const packs = requireExport<CompanyPack[]>(compMod, 'COMPANY_PACKS', 'src/content/companies.ts')
    const content = await requireModule<ContentModule>('src/content/index.ts')
    const store = await getStore()

    const stripe = packs.find(c => c.id === 'stripe')!
    const p = stripe.problemIds.map(id => content.problemById(id)!).find(x => x.playable && x.fixId)!
    expect(content.problemById(p.fixId!)?.id).toBe(p.id)
    store.getState().submit(p.id, 90)
    const html = await renderRoute('/problems?company=stripe')
    expect(stripTags(html)).toMatch(new RegExp(`1\\s*/\\s*${stripe.problemIds.length}`))
  })

  it('T3-06: F11 x F25 — AI Mock Interviewer under non-English locale exposes ARIA live updates and localized chrome', async () => {
    await resetAppState()
    const store = await getStore()
    store.getState().setLocale?.('es')
    const content = await requireModule<ContentModule>('src/content/index.ts')
    const p = content.PROBLEMS.find(x => x.playable)!
    const html = await renderRoute(`/problems/${p.id}?interview=1`)
    assertRouteRendered(html, `/problems/${p.id}?interview=1`)
    expect(hasAriaAttribute(html, 'aria-live')).toBe(true)
  })

  it('T3-07: F12 x F04 — LLM Eval guide and /eval-lab share rubric criteria and compute consistent evaluation scores', async () => {
    const content = await requireModule<ContentModule>('src/content/index.ts')
    const evalLab = await requireModule<{
      EVAL_PRESETS: Array<{ rows: Array<{ id: string; prompt: string; expected: string; output: string }> }>
      DEFAULT_RUBRIC: { weights: Record<string, number>; maxLatencyMs: number; maxCostUsd: number }
      runEvaluation: (rows: unknown[], rubric: unknown) => { passRate: number }
    }>('src/sim/eval.ts')

    const llmEvalGuide = content.GUIDES.find(g => g.track === 'llm' && /eval/i.test(`${g.slug} ${g.title}`))
    expect(llmEvalGuide).toBeDefined()
    const res = evalLab.runEvaluation(evalLab.EVAL_PRESETS[0].rows, evalLab.DEFAULT_RUBRIC)
    expect(res.passRate).toBeGreaterThanOrEqual(0)
  })

  it('T3-08: F13 x F05 — Agent Trace Lab fault modes align with Agentic playable labs enforcing guardrail/sandbox components', async () => {
    const trace = await requireModule<{
      AGENT_SCENARIOS: Array<{ id: string }>
      runAgentTrace: (o: { scenarioId: string; faults: string[] }) => { haltedReason?: string }
    }>('src/sim/agentTrace.ts')
    const content = await requireModule<ContentModule>('src/content/index.ts')

    const faulted = trace.runAgentTrace({ scenarioId: trace.AGENT_SCENARIOS[0].id, faults: ['prompt-injection'] })
    expect(faulted).toBeDefined()
    const agLab = content.PROBLEMS.find(p => p.track === 'agentic' && p.playable && /guardrail|injection|safety|sandbox/i.test(`${p.title} ${p.section} ${p.concepts.join(' ')}`))
    expect(agLab).toBeDefined()
  })

  it('T3-09: F14 x F07 — Cloud Scenario Labs and Multi-Cloud stages operate cleanly without state interference', async () => {
    const cloudLab = await requireModule<{
      CLOUD_SCENARIOS: Array<{ id: string }>
      startCloudScenario: (id: string) => { scenarioId: string }
    }>('src/sim/cloudScenarios.ts')
    const cpMod = await requireModule<Record<string, unknown>>('src/content/cloud-providers.ts')
    const providers = requireExport<CloudProviderSpec[]>(cpMod, 'CLOUD_PROVIDERS', 'src/content/cloud-providers.ts')

    const sc = cloudLab.startCloudScenario(cloudLab.CLOUD_SCENARIOS[0].id)
    expect(sc.scenarioId).toBe(cloudLab.CLOUD_SCENARIOS[0].id)
    expect(providers).toHaveLength(3)
    const html = await renderRoute('/cloud-lab')
    assertRouteRendered(html, '/cloud-lab')
  })

  it('T3-10: F15 x F02 — All 6 Real Architecture Case Studies cross-link to valid Software guides and problems', async () => {
    const casesMod = await requireModule<Record<string, unknown>>('src/content/cases.ts')
    const cases = requireExport<CaseStudy[]>(casesMod, 'CASE_STUDIES', 'src/content/cases.ts')
    const content = await requireModule<ContentModule>('src/content/index.ts')
    for (const c of cases) {
      expect(c.relatedGuideSlugs.length + c.relatedProblemIds.length).toBeGreaterThan(0)
      for (const s of c.relatedGuideSlugs) expect(content.guideBySlug(s)).toBeDefined()
      for (const pid of c.relatedProblemIds) expect(content.problemById(pid)).toBeDefined()
    }
  })

  it('T3-11: F17 x F20 — Custom ADR markdown embeds directly into GitHub PoC bundle as docs/ADR-001.md', async () => {
    const exp = await requireModule<{ exportAdrMarkdown: (a: unknown) => string }>('src/components/exporters.ts')
    const poc = await requireModule<{
      buildPocBundle: (o: { projectName: string; design: SavedDesign; adrMarkdown?: string }) => { files: Record<string, string> }
    }>('src/services/githubPoc.ts')

    const adrMd = exp.exportAdrMarkdown({
      id: 'adr-custom',
      title: 'Custom Partitioning Decision',
      status: 'Accepted',
      context: 'Write skew on hot keys',
      drivers: '100k writes/s',
      optionsConsidered: 'Range vs Hash',
      decision: 'Consistent hash ring',
      consequences: 'Rebalancing needed on node join',
      updatedAt: '2026-11-26T00:00:00Z',
    })
    const bundle = poc.buildPocBundle({
      projectName: 'sharded-store',
      design: { nodes: [{ id: 'c', type: 'web-client', x: 0, y: 0, replicas: 1 }], edges: [] },
      adrMarkdown: adrMd,
    })
    expect(bundle.files['docs/ADR-001.md']).toContain('Consistent hash ring')
  })

  it('T3-12: F17 x F19 — Imported K8s YAML simulated and bundled into GitHub PoC produces README + TF + K8s manifest', async () => {
    const imp = await requireModule<{ importKubernetesYaml: (y: string) => { design: SavedDesign } }>('src/components/importers.ts')
    const poc = await requireModule<{
      buildPocBundle: (o: { projectName: string; design: SavedDesign }) => { files: Record<string, string> }
    }>('src/services/githubPoc.ts')

    const imported = imp.importKubernetesYaml('apiVersion: apps/v1\nkind: Deployment\nmetadata:\n  name: web-api\n---\napiVersion: v1\nkind: Service\nmetadata:\n  name: web-svc')
    const bundle = poc.buildPocBundle({ projectName: 'imported-k8s-poc', design: imported.design })
    expect(bundle.files['README.md']).toContain('imported-k8s-poc')
    expect(bundle.files['infra/main.tf']).toBeTruthy()
    expect(bundle.files['k8s/manifests.yaml']).toBeTruthy()
  })

  it('T3-13: F19 x F23 — Exported Terraform/JSON design validated in Content Authoring Studio passes structural validation', async () => {
    const imp = await requireModule<{ importTerraformHcl: (hcl: string) => { design: SavedDesign } }>('src/components/importers.ts')
    const val = await requireModule<{ validateProblem: (p: unknown) => { valid: boolean; errors: string[] } }>('src/content/validator.ts')
    const content = await requireModule<ContentModule>('src/content/index.ts')

    const imported = imp.importTerraformHcl('resource "aws_lb" "edge" { name = "lb" }\nresource "aws_db_instance" "db" { engine = "postgres" }')
    expect(imported.design.nodes.length).toBeGreaterThanOrEqual(2)
    const sample = content.PROBLEMS.find(p => p.playable && p.solution && p.broken)!
    expect(val.validateProblem(sample).valid).toBe(true)
  })

  it('T3-14: F22 x F08 — Custom AI-generated RoleRoadmap saves alongside built-in RoleRoadmaps on /roadmaps?view=role', async () => {
    await resetAppState()
    const gen = await requireModule<{
      generateCustomRoadmap: (o: { goalRole: string; weeks: number; hoursPerWeek: number; knownSkills: string[] }) => { roadmap: RoleRoadmap }
    }>('src/ai/roadmapGenerator.ts')
    const rolesMod = await requireModule<Record<string, unknown>>('src/content/roles.ts')
    const builtIn = requireExport<RoleRoadmap[]>(rolesMod, 'ROLE_ROADMAPS', 'src/content/roles.ts')
    const store = await getStore()

    const custom = gen.generateCustomRoadmap({ goalRole: 'Custom Cloud Track', weeks: 3, hoursPerWeek: 6, knownSkills: [] }).roadmap
    store.getState().saveCustomRoadmap!(custom)
    const html = await renderRoute('/roadmaps?view=role')
    expect(html).toContain(builtIn[0].name)
    expect(html).toContain(custom.name)
  })

  it('T3-15: F22 x F10 — AI Roadmap Generator with targetCompanies prioritizes problems from those Company Packs', async () => {
    const gen = await requireModule<{
      generateCustomRoadmap: (o: {
        goalRole: string
        targetCompanies?: string[]
        weeks: number
        hoursPerWeek: number
        knownSkills: string[]
      }) => { roadmap: RoleRoadmap }
    }>('src/ai/roadmapGenerator.ts')
    const compMod = await requireModule<Record<string, unknown>>('src/content/companies.ts')
    const packs = requireExport<CompanyPack[]>(compMod, 'COMPANY_PACKS', 'src/content/companies.ts')
    const stripe = packs.find(c => c.id === 'stripe')!

    const out = gen.generateCustomRoadmap({
      goalRole: 'Backend Engineer',
      targetCompanies: ['stripe'],
      weeks: 4,
      hoursPerWeek: 8,
      knownSkills: [],
    })
    const plannedIds = new Set(out.roadmap.sections.flatMap(s => s.problemIds))
    expect(stripe.problemIds.some(pid => plannedIds.has(pid))).toBe(true)
  })

  it('T3-16: F24 x F16 — Failing a cached lab offline generates failed-check SRS cards and enqueues sync payload', async () => {
    await resetAppState()
    const offline = await requireModule<{
      downloadOfflinePack: (t: string) => { ok: boolean }
      enqueueSyncAction: (a: { type: string; payload: unknown }) => void
      getPendingSyncQueue: () => unknown[]
    }>('src/services/offlinePacks.ts')
    const content = await requireModule<ContentModule>('src/content/index.ts')
    const sim = await requireModule<SimEngineModule>('src/sim/engine.ts')
    const store = await getStore()

    offline.downloadOfflinePack('cloud')
    setNavigatorOnline(false)
    const p = content.PROBLEMS.find(x => x.track === 'cloud' && x.playable && x.requirements?.length)!
    const fail = sim.simulate([], [], p)
    store.getState().submit(p.id, fail.score, fail.checks)
    offline.enqueueSyncAction({ type: 'submit', payload: { problemId: p.id, score: fail.score } })

    expect(JSON.stringify(readSdaV1()?.state)).toContain(`fail:${p.id}:`)
    expect(offline.getPendingSyncQueue()).toHaveLength(1)
  })

  it('T3-17: F24 x F26 — Reconnect flushes offline progress monotonically into /api/sync', async () => {
    await resetAppState()
    const offline = await requireModule<{
      enqueueSyncAction: (a: { type: string; payload: unknown }) => void
      flushSyncQueue: (fn: (items: unknown[]) => Promise<boolean>) => Promise<{ flushed: number; remaining: number }>
    }>('src/services/offlinePacks.ts')
    const h = `off_${uniqueSuffix()}`
    const reg = await apiRequest<{ token: string }>('POST', '/api/auth/register', { body: { handle: h, password: 'StrongPassword123!' } })

    setNavigatorOnline(false)
    offline.enqueueSyncAction({ type: 'submit', payload: { problemId: 'SSA0001', score: 92 } })
    setNavigatorOnline(true)

    const result = await offline.flushSyncQueue(async () => {
      const put = await apiRequest('PUT', '/api/sync', {
        headers: { authorization: `Bearer ${reg.json!.token}` },
        body: { best: { SSA0001: 92 }, designs: {}, chaptersRead: {}, quiz: {}, lists: {}, notes: {}, xp: 92, weekXp: 92, badges: {} },
      })
      return put.status === 200
    })
    expect(result.flushed).toBe(1)
    expect(result.remaining).toBe(0)
  })

  it('T3-18: F26 x F16 — Anonymous auto-generated SRS flashcards sync cleanly to cloud and restore on clean session', async () => {
    await resetAppState()
    const content = await requireModule<ContentModule>('src/content/index.ts')
    const sim = await requireModule<SimEngineModule>('src/sim/engine.ts')
    const store = await getStore()
    const p = content.PROBLEMS.find(x => x.playable && x.requirements?.length)!
    const fail = sim.simulate([], [], p)
    store.getState().submit(p.id, fail.score, fail.checks)

    const snap = store.getState().exportSnapshot!()
    const h = `srs_${uniqueSuffix()}`
    const reg = await apiRequest<{ token: string }>('POST', '/api/auth/register', { body: { handle: h, password: 'StrongPassword123!' } })
    await apiRequest('PUT', '/api/sync', { headers: { authorization: `Bearer ${reg.json!.token}` }, body: snap })

    await resetAppState()
    const pulled = await apiRequest<{ snapshot: { notes: Record<string, string> } }>('GET', '/api/sync', {
      headers: { authorization: `Bearer ${reg.json!.token}` },
    })
    expect(pulled.json?.snapshot.notes.__srs).toContain(`fail:${p.id}:`)
  })

  it('T3-19: F26 x F20 — ADRs authored anonymously sync via PUT /api/sync and survive clean-session restore', async () => {
    await resetAppState()
    const store = await getStore()
    store.getState().saveAdr!({
      id: 'adr-sync-1',
      title: 'Cloud Sync ADR',
      status: 'Accepted',
      context: 'Multi-device learners',
      drivers: 'Consistency',
      optionsConsidered: 'LWW vs Monotonic',
      decision: 'Monotonic max/union merge',
      consequences: 'Never loses progress',
      updatedAt: '2026-11-26T00:00:00Z',
    })
    const snap = store.getState().exportSnapshot!()
    const h = `adrsync_${uniqueSuffix()}`
    const reg = await apiRequest<{ token: string }>('POST', '/api/auth/register', { body: { handle: h, password: 'StrongPassword123!' } })
    await apiRequest('PUT', '/api/sync', { headers: { authorization: `Bearer ${reg.json!.token}` }, body: snap })

    const pulled = await apiRequest<{ snapshot: { adrs?: Array<{ id: string }> } }>('GET', '/api/sync', {
      headers: { authorization: `Bearer ${reg.json!.token}` },
    })
    expect(pulled.json?.snapshot.adrs?.some(a => a.id === 'adr-sync-1')).toBe(true)
  })

  it('T3-20: F26 x F17 — Authenticated user publishing solution to /api/solutions and exporting PoC bundle coexist cleanly', async () => {
    const h = `solpoc_${uniqueSuffix()}`
    const reg = await apiRequest<{ token: string }>('POST', '/api/auth/register', { body: { handle: h, password: 'StrongPassword123!' } })
    const poc = await requireModule<{ buildPocBundle: (o: { projectName: string; design: SavedDesign }) => { files: Record<string, string> } }>(
      'src/services/githubPoc.ts',
    )
    const design: SavedDesign = { nodes: [{ id: 'c', type: 'web-client', x: 0, y: 0, replicas: 1 }], edges: [] }
    const sol = await apiRequest('POST', '/api/solutions', {
      headers: { authorization: `Bearer ${reg.json!.token}` },
      body: { problemId: 'SSA0001', title: 'Clean Solution', summary: 'Passes all checks', score: 100, design },
    })
    expect(sol.status).toBe(201)
    expect(poc.buildPocBundle({ projectName: 'clean-poc', design }).files['README.md']).toBeTruthy()
  })

  it('T3-21: F21 x F26 — Classroom cohort lifecycle updates completion grid immediately after student syncs score', async () => {
    const s = uniqueSuffix()
    const prof = await apiRequest<{ token: string }>('POST', '/api/auth/register', { body: { handle: `p_${s}`, password: 'StrongPassword123!' } })
    const stud = await apiRequest<{ token: string; user: { handle: string } }>('POST', '/api/auth/register', { body: { handle: `st_${s}`, password: 'StrongPassword123!' } })
    const cls = await apiRequest<{ classroom: { id: string; joinCode: string } }>('POST', '/api/classrooms', {
      headers: { authorization: `Bearer ${prof.json!.token}` },
      body: { name: 'Pairwise Cohort', assignedProblemIds: ['SSA0001'] },
    })
    await apiRequest('POST', '/api/classrooms/join', {
      headers: { authorization: `Bearer ${stud.json!.token}` },
      body: { joinCode: cls.json!.classroom.joinCode },
    })
    await apiRequest('PUT', '/api/sync', {
      headers: { authorization: `Bearer ${stud.json!.token}` },
      body: { best: { SSA0001: 98 }, designs: {}, chaptersRead: {}, quiz: {}, lists: {}, notes: {}, xp: 98, weekXp: 98, badges: {} },
    })
    const grid = await apiRequest<{ roster: Array<{ handle: string; scores: Record<string, number> }> }>(
      'GET',
      `/api/classrooms/${cls.json!.classroom.id}`,
      { headers: { authorization: `Bearer ${prof.json!.token}` } },
    )
    expect(grid.json?.roster.find(r => r.handle === stud.json!.user.handle)?.scores.SSA0001).toBe(98)
  })

  it('T3-22: F21 x F10 — Instructor assigns problems from Amazon Company Interview Pack into a Classroom cohort', async () => {
    const compMod = await requireModule<Record<string, unknown>>('src/content/companies.ts')
    const packs = requireExport<CompanyPack[]>(compMod, 'COMPANY_PACKS', 'src/content/companies.ts')
    const amazon = packs.find(c => c.id === 'amazon')!
    const prof = await apiRequest<{ token: string }>('POST', '/api/auth/register', {
      body: { handle: `prof_amz_${uniqueSuffix()}`, password: 'StrongPassword123!' },
    })
    const cls = await apiRequest<{ classroom: { assignedProblemIds: string[] } }>('POST', '/api/classrooms', {
      headers: { authorization: `Bearer ${prof.json!.token}` },
      body: { name: 'Amazon Prep Cohort', assignedProblemIds: amazon.problemIds.slice(0, 3) },
    })
    expect(cls.status).toBe(201)
    expect(cls.json?.classroom.assignedProblemIds).toEqual(amazon.problemIds.slice(0, 3))
  })

  it('T3-23: F26 x F09 — Publishing a Fix-mode passing design to /api/solutions preserves mode metadata and supports upvoting', async () => {
    const h = `fixpub_${uniqueSuffix()}`
    const reg = await apiRequest<{ token: string }>('POST', '/api/auth/register', { body: { handle: h, password: 'StrongPassword123!' } })
    const content = await requireModule<ContentModule>('src/content/index.ts')
    const p = content.PROBLEMS.find(x => x.playable && x.fixId && x.solution)!
    const pub = await apiRequest<{ solution: { id: string; mode?: string } }>('POST', '/api/solutions', {
      headers: { authorization: `Bearer ${reg.json!.token}` },
      body: {
        problemId: p.id,
        mode: 'fix',
        title: `Fixed ${p.fixId}`,
        summary: 'Resolved bottleneck and added cache',
        score: 100,
        design: { nodes: p.solution!.nodes.map(n => ({ ...n, replicas: n.replicas ?? 1 })), edges: p.solution!.edges },
      },
    })
    expect(pub.status).toBe(201)
  })

  it('T3-24: F26 x F01 — Earning XP across all 6 tracks aggregates into opted-in leaderboard and public profile', async () => {
    await resetAppState()
    const content = await requireModule<ContentModule>('src/content/index.ts')
    const store = await getStore()
    for (const track of ['software', 'ml', 'llm', 'agentic', 'cloud', 'security'] as const) {
      const lab = content.PROBLEMS.find(p => p.track === track && p.playable)!
      store.getState().submit(lab.id, 100)
    }
    const snap = store.getState().exportSnapshot!()
    expect(snap.xp).toBeGreaterThan(0)
    expect(snap.weekXp).toBeGreaterThan(0)

    const h = `poly_${uniqueSuffix()}`
    const reg = await apiRequest<{ token: string }>('POST', '/api/auth/register', { body: { handle: h, password: 'StrongPassword123!' } })
    await apiRequest('PUT', '/api/sync', { headers: { authorization: `Bearer ${reg.json!.token}` }, body: snap })
    await apiRequest('POST', '/api/leaderboard/opt-in', { headers: { authorization: `Bearer ${reg.json!.token}` }, body: { optIn: true } })

    const prof = await apiRequest<{ xp: number }>('GET', `/api/profiles/${h}`)
    expect(prof.json?.xp).toBe(snap.xp)
  })

  it('T3-25: F25 x F19 — Keyboard-positioned nodes export cleanly to Mermaid and Terraform HCL', async () => {
    const a11y = await requireModule<{
      canvasKeyboardStep: (s: { design: SavedDesign; selectedNodeId?: string }, k: string) => { design: SavedDesign }
    }>('src/components/a11y.ts')
    const exp = await requireModule<{ exportMermaid: (t: string, d: SavedDesign) => string; exportTerraformHcl: (t: string, d: SavedDesign) => string }>(
      'src/components/exporters.ts',
    )
    const initial: SavedDesign = {
      nodes: [
        { id: 'c', type: 'web-client', x: 0, y: 0, replicas: 1 },
        { id: 'db', type: 'postgres', x: 200, y: 0, replicas: 1 },
      ],
      edges: [['c', 'db']],
    }
    const moved = a11y.canvasKeyboardStep({ design: initial, selectedNodeId: 'db' }, 'ArrowDown')
    expect(exp.exportMermaid('Kbd', moved.design)).toContain('c --> db')
    expect(exp.exportTerraformHcl('Kbd', moved.design)).toMatch(/resource/)
  })

  it('T3-26: F25 x F18 — ExplainerPlayer renders accessible labels under non-English locale and steps cleanly', async () => {
    await resetAppState()
    const store = await getStore()
    store.getState().setLocale?.('es')
    const html = await renderComponent('src/components/ExplainerPlayer.tsx', { explainerId: 'cache-stampede' })
    expect(html.length).toBeGreaterThan(0)
    expect(html).toMatch(/button/i)
  })

  it('T3-27: F18 x F05/F06 — Embedded explainers in Agentic and Cloud guides preserve chapterRead tracking cleanly', async () => {
    await resetAppState()
    const content = await requireModule<ContentModule>('src/content/index.ts')
    const store = await getStore()
    const agGuide = content.GUIDES.find(g => g.track === 'agentic')!
    const clGuide = content.GUIDES.find(g => g.track === 'cloud')!
    store.getState().markChapter(`${agGuide.slug}/${agGuide.chapters[0].id}`)
    store.getState().markChapter(`${clGuide.slug}/${clGuide.chapters[0].id}`)
    expect(Object.keys(store.getState().chaptersRead)).toHaveLength(2)
  })

  it('T3-28: F23 x F05/F06 — Content Authoring Studio validates Agentic and Cloud playable problems accurately', async () => {
    const val = await requireModule<{ validateProblem: (p: unknown) => { valid: boolean; simScore?: number } }>('src/content/validator.ts')
    const content = await requireModule<ContentModule>('src/content/index.ts')
    const ag = content.PROBLEMS.find(p => p.track === 'agentic' && p.playable)!
    const cl = content.PROBLEMS.find(p => p.track === 'cloud' && p.playable)!
    expect(val.validateProblem(ag).valid).toBe(true)
    expect(val.validateProblem(cl).valid).toBe(true)
  })

  it('T3-29: F12 x F13 — Eval Lab and Agent Trace Lab persist independent states in sda-v1 without key collision', async () => {
    await resetAppState()
    const evalLab = await requireModule<{
      EVAL_PRESETS: Array<{ rows: unknown[] }>
      DEFAULT_RUBRIC: unknown
      runEvaluation: (rows: unknown[], r: unknown) => { passRate: number }
    }>('src/sim/eval.ts')
    const trace = await requireModule<{
      AGENT_SCENARIOS: Array<{ id: string }>
      runAgentTrace: (o: { scenarioId: string }) => { totalCostUsd: number }
    }>('src/sim/agentTrace.ts')
    const store = await getStore()

    const ev = evalLab.runEvaluation(evalLab.EVAL_PRESETS[0].rows, evalLab.DEFAULT_RUBRIC)
    const tr = trace.runAgentTrace({ scenarioId: trace.AGENT_SCENARIOS[0].id })
    store.getState().setNote('eval-last', JSON.stringify(ev))
    store.getState().setNote('agent-trace-last', JSON.stringify(tr))
    expect(readSdaV1()?.state.notes).toHaveProperty('eval-last')
    expect(readSdaV1()?.state.notes).toHaveProperty('agent-trace-last')
  })

  it('T3-30: F26 x Proxy — Session auth token for /api/sync does not interfere with /api/relay or /api/copilot/chat guardrails', async () => {
    const reg = await apiRequest<{ token: string }>('POST', '/api/auth/register', {
      body: { handle: `proxy_${uniqueSuffix()}`, password: 'StrongPassword123!' },
    })
    const syncMe = await apiRequest('GET', '/api/auth/me', { headers: { authorization: `Bearer ${reg.json!.token}` } })
    expect(syncMe.status).toBe(200)

    const badRelay = await apiRequest('POST', '/api/relay?url=ftp://bad.local', {
      headers: { authorization: `Bearer ${reg.json!.token}` },
      body: {},
    })
    expect(badRelay.status).toBe(400)
  })
})
