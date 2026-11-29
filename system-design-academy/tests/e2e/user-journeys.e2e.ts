import { describe, expect, it } from 'vitest'
import { apiRequest, uniqueSuffix, withMockFetch } from './helpers/apiHarness'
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
  SyncSnapshot,
} from './helpers/contracts'
import { getStore, readSdaV1, requireExport, requireModule, resetAppState } from './helpers/moduleLoader'
import { assertRouteRendered, hasAriaAttribute, renderRoute, stripTags } from './helpers/renderApp'
import { setNavigatorOnline } from './helpers/setup'

describe('Tier 4: Real-World End-to-End User Journeys (16 Tests)', () => {
  it('T4-01: Anonymous Zero-Friction Learner — Home -> Software Guide -> Lab Solve -> Profile -> Reload', async () => {
    await resetAppState()
    const content = await requireModule<ContentModule>('src/content/index.ts')
    const sim = await requireModule<SimEngineModule>('src/sim/engine.ts')
    const store = await getStore()

    const homeHtml = await renderRoute('/')
    assertRouteRendered(homeHtml, '/')
    expect(homeHtml).toMatch(/local-first|no sign-up/i)

    const swGuide = content.GUIDES.find(g => g.track === 'software')!
    const guideHtml = await renderRoute(`/learn/${swGuide.slug}`)
    assertRouteRendered(guideHtml, `/learn/${swGuide.slug}`)
    for (const ch of swGuide.chapters) {
      store.getState().markChapter(`${swGuide.slug}/${ch.id}`)
    }

    const p = content.problemById('SSA0001')!
    const probHtml = await renderRoute(`/problems/${p.id}`)
    assertRouteRendered(probHtml, `/problems/${p.id}`)

    const res = sim.simulate(
      p.solution!.nodes.map(n => ({ id: n.id, type: n.type, replicas: n.replicas ?? 1, config: n.config })),
      p.solution!.edges.map(([source, target]) => ({ source, target })),
      p,
    )
    expect(res.score).toBe(100)
    store.getState().submit(p.id, res.score, res.checks)

    await store.persist?.rehydrate?.()
    const sda = readSdaV1()
    expect(sda).not.toBeNull()
    expect((sda!.state.best as Record<string, number>).SSA0001).toBe(100)
    expect(sda!.state.xp as number).toBeGreaterThan(0)

    const meHtml = await renderRoute('/me')
    assertRouteRendered(meHtml, '/me')
    expect(stripTags(meHtml)).toContain(`${swGuide.chapters.length}/`)
  })

  it('T4-02: Anonymous-to-Registered Monotonic Cloud Sync Across Two Clean Sessions', async () => {
    await resetAppState()
    const store = await getStore()
    store.getState().submit('SSA0001', 90)
    store.getState().markChapter('servers-compute/ch1')
    store.getState().saveAdr!({
      id: 'adr-t402',
      title: 'Session Store Redis',
      status: 'Accepted',
      context: 'Stateless servers',
      drivers: 'Horizontal scale',
      optionsConsidered: 'Sticky vs Redis',
      decision: 'Redis session registry',
      consequences: 'Shared store dependency',
      updatedAt: '2026-11-26T00:00:00Z',
    })
    const anonSnap = store.getState().exportSnapshot!()

    const h = `t402_${uniqueSuffix()}`
    const reg = await apiRequest<{ token: string }>('POST', '/api/auth/register', {
      body: { handle: h, password: 'StrongPassword123!' },
    })
    expect(reg.status).toBe(201)
    const syncPut = await apiRequest('PUT', '/api/sync', {
      headers: { authorization: `Bearer ${reg.json!.token}` },
      body: anonSnap,
    })
    expect(syncPut.status).toBe(200)

    // Simulate clean Session B
    await resetAppState()
    const pulled = await apiRequest<{ snapshot: SyncSnapshot }>('GET', '/api/sync', {
      headers: { authorization: `Bearer ${reg.json!.token}` },
    })
    expect(pulled.status).toBe(200)
    store.getState().mergeCloudSnapshot!(pulled.json!.snapshot)
    expect(store.getState().best.SSA0001).toBe(90)
    expect(store.getState().chaptersRead['servers-compute/ch1']).toBe(true)
    expect(store.getState().adrs?.some(a => a.id === 'adr-t402')).toBe(true)

    // Older/lower score sync from another device never downgrades 90
    const lowerSync = await apiRequest<{ snapshot: SyncSnapshot }>('PUT', '/api/sync', {
      headers: { authorization: `Bearer ${reg.json!.token}` },
      body: { ...anonSnap, best: { SSA0001: 45 } },
    })
    expect(lowerSync.json?.snapshot.best.SSA0001).toBe(90)
  })

  it('T4-03: Failed Fix-Mode Lab -> Auto-Flashcards -> SRS Mastery -> Re-Solve to 100', async () => {
    await resetAppState()
    const content = await requireModule<ContentModule>('src/content/index.ts')
    const sim = await requireModule<SimEngineModule>('src/sim/engine.ts')
    const srsMod = await requireModule<{
      generateFailedCheckCards: (p: Problem, checks: SimResult['checks'], srs?: string) => { addedCount: number; nextSrsJson: string; cards: Array<{ id: string }> }
    }>('src/services/srsAutoCards.ts')
    const store = await getStore()

    const p = content.PROBLEMS.find(x => x.playable && x.broken && x.solution && x.requirements?.length)!
    const brokenRes = sim.simulate(
      p.broken!.nodes.map(n => ({ id: n.id, type: n.type, replicas: n.replicas ?? 1, config: n.config })),
      p.broken!.edges.map(([source, target]) => ({ source, target })),
      p,
    )
    expect(brokenRes.score).toBeLessThan(100)
    store.getState().submit(p.id, brokenRes.score, brokenRes.checks)

    const fcHtml = await renderRoute('/flashcards')
    assertRouteRendered(fcHtml, '/flashcards')
    expect(fcHtml).toMatch(/failed lab checks/i)

    const dedup = srsMod.generateFailedCheckCards(p, brokenRes.checks, store.getState().notes.__srs)
    expect(dedup.addedCount).toBe(0)

    const fixedRes = sim.simulate(
      p.solution!.nodes.map(n => ({ id: n.id, type: n.type, replicas: n.replicas ?? 1, config: n.config })),
      p.solution!.edges.map(([source, target]) => ({ source, target })),
      p,
    )
    expect(fixedRes.score).toBe(100)
    store.getState().submit(p.id, fixedRes.score, fixedRes.checks)
    expect(store.getState().best[p.id]).toBe(100)
  })

  it('T4-04: Multi-Cloud Architect Path — AWS, Azure & GCP Complete Stage Walkthrough + Provider Cloud Lab', async () => {
    await resetAppState()
    const cpMod = await requireModule<Record<string, unknown>>('src/content/cloud-providers.ts')
    const providers = requireExport<CloudProviderSpec[]>(cpMod, 'CLOUD_PROVIDERS', 'src/content/cloud-providers.ts')
    const content = await requireModule<ContentModule>('src/content/index.ts')
    const sim = await requireModule<SimEngineModule>('src/sim/engine.ts')
    const store = await getStore()

    for (const provider of providers) {
      expect(provider.stages).toHaveLength(6)
      const html = await renderRoute(`/cloud-providers?provider=${provider.id}`)
      assertRouteRendered(html, `/cloud-providers?provider=${provider.id}`)
      for (const stage of provider.stages) {
        expect(stage.decisions.some(d => d.options.some(o => o.correct))).toBe(true)
      }
    }

    const cloudLab = content.problemById(providers[0].problemIds.find(id => content.problemById(id)?.playable)!)!
    const res = sim.simulate(
      cloudLab.solution!.nodes.map(n => ({ id: n.id, type: n.type, replicas: n.replicas ?? 1, config: n.config })),
      cloudLab.solution!.edges.map(([source, target]) => ({ source, target })),
      cloudLab,
    )
    expect(res.score).toBe(100)
    store.getState().submit(cloudLab.id, res.score, res.checks)
    expect(store.getState().best[cloudLab.id]).toBe(100)
  })

  it('T4-05: Candidate Prepping with Stripe Company Pack + 6-Phase AI Mock Interview', async () => {
    await resetAppState()
    const compMod = await requireModule<Record<string, unknown>>('src/content/companies.ts')
    const packs = requireExport<CompanyPack[]>(compMod, 'COMPANY_PACKS', 'src/content/companies.ts')
    const content = await requireModule<ContentModule>('src/content/index.ts')
    const interviewer = await requireModule<{
      createInterviewSession: (p: Problem) => { phaseIndex: number; completed: boolean }
      evaluateInterviewPhase: (s: unknown, a: string, ctx?: unknown) => { session: { phaseIndex: number; completed: boolean }; score: number; followUp: string }
      finalizeInterview: (s: unknown) => { overallScore: number; markdownTranscript: string; phaseScores: unknown[] }
    }>('src/ai/interviewer.ts')

    const stripe = packs.find(c => c.id === 'stripe')!
    const packHtml = await renderRoute('/problems?company=stripe')
    assertRouteRendered(packHtml, '/problems?company=stripe')
    expect(packHtml).toContain(stripe.tagline)

    const p = content.problemById(stripe.problemIds.find(id => content.problemById(id)?.playable)!)!
    const intHtml = await renderRoute(`/problems/${p.id}?interview=1`)
    assertRouteRendered(intHtml, `/problems/${p.id}?interview=1`)
    expect(intHtml).toMatch(/disabled[^>]*>solution/i)

    let session = interviewer.createInterviewSession(p)
    for (let i = 0; i < 6; i++) {
      const step = interviewer.evaluateInterviewPhase(
        session,
        `Stripe architecture phase ${i + 1}: idempotency keys, double-entry ledger, Redis cache, multi-AZ failover.`,
        { nodes: [{ id: 'c', type: 'web-client', replicas: 1 }], score: 75 },
      )
      expect(step.score).toBeGreaterThanOrEqual(0)
      expect(step.followUp.length).toBeGreaterThan(0)
      session = step.session
    }
    expect(session.completed).toBe(true)
    const report = interviewer.finalizeInterview(session)
    expect(report.phaseScores).toHaveLength(6)
    expect(report.markdownTranscript).toContain(p.title)
  })

  it('T4-06: Agentic AI Engineer — Guide -> Agent Trace Faults -> Playable Agentic Lab', async () => {
    await resetAppState()
    const content = await requireModule<ContentModule>('src/content/index.ts')
    const sim = await requireModule<SimEngineModule>('src/sim/engine.ts')
    const trace = await requireModule<{
      AGENT_SCENARIOS: Array<{ id: string }>
      runAgentTrace: (o: { scenarioId: string; faults: string[]; maxSteps?: number }) => { haltedReason?: string; totalCostUsd: number }
    }>('src/sim/agentTrace.ts')
    const store = await getStore()

    const agGuide = content.GUIDES.find(g => g.track === 'agentic')!
    const guideHtml = await renderRoute(`/learn/${agGuide.slug}`)
    assertRouteRendered(guideHtml, `/learn/${agGuide.slug}`)

    const loopTrace = trace.runAgentTrace({ scenarioId: trace.AGENT_SCENARIOS[0].id, faults: ['runaway-loop'], maxSteps: 4 })
    expect(loopTrace.haltedReason).toMatch(/LoopDetected/i)
    const overflowTrace = trace.runAgentTrace({ scenarioId: trace.AGENT_SCENARIOS[0].id, faults: ['context-overflow'] })
    expect(overflowTrace.haltedReason).toMatch(/ContextOverflow/i)
    expect(loopTrace.totalCostUsd).toBeGreaterThan(0)

    const agLab = content.PROBLEMS.find(p => p.track === 'agentic' && p.playable)!
    const res = sim.simulate(
      agLab.solution!.nodes.map(n => ({ id: n.id, type: n.type, replicas: n.replicas ?? 1, config: n.config })),
      agLab.solution!.edges.map(([source, target]) => ({ source, target })),
      agLab,
    )
    expect(res.score).toBe(100)
    store.getState().submit(agLab.id, res.score, res.checks)
    expect(store.getState().best[agLab.id]).toBe(100)
  })

  it('T4-07: ML / LLM Engineer — Eval Lab Regression + Drift + Semantic Caching Lab', async () => {
    await resetAppState()
    const evalLab = await requireModule<{
      EVAL_PRESETS: Array<{ rows: Array<{ id: string; prompt: string; expected: string; output: string }> }>
      DEFAULT_RUBRIC: { weights: Record<string, number>; maxLatencyMs: number; maxCostUsd: number }
      runEvaluation: (rows: unknown[], r: unknown) => { passRate: number }
      compareEvalRuns: (b: unknown, c: unknown) => { deltaPct: number }
      computeDrift: (pts: Array<{ timestamp: string; score: number; embeddingDist: number }>, th: number) => { breached: boolean }
    }>('src/sim/eval.ts')
    const content = await requireModule<ContentModule>('src/content/index.ts')
    const sim = await requireModule<SimEngineModule>('src/sim/engine.ts')

    const evalHtml = await renderRoute('/eval-lab')
    assertRouteRendered(evalHtml, '/eval-lab')
    const base = evalLab.runEvaluation(evalLab.EVAL_PRESETS[0].rows, evalLab.DEFAULT_RUBRIC)
    const cand = evalLab.runEvaluation(
      evalLab.EVAL_PRESETS[0].rows.map(r => ({ ...r, output: 'wrong' })),
      evalLab.DEFAULT_RUBRIC,
    )
    expect(evalLab.compareEvalRuns(base, cand).deltaPct).toBeLessThan(0)
    expect(evalLab.computeDrift([{ timestamp: 'd1', score: 50, embeddingDist: 0.4 }], 0.2).breached).toBe(true)

    const llmLab = content.PROBLEMS.find(p => p.track === 'llm' && p.playable)!
    const pass = sim.simulate(
      llmLab.solution!.nodes.map(n => ({ id: n.id, type: n.type, replicas: n.replicas ?? 1, config: n.config })),
      llmLab.solution!.edges.map(([source, target]) => ({ source, target })),
      llmLab,
    )
    expect(pass.score).toBe(100)
  })

  it('T4-08: SRE / Platform Engineer — Cloud Scenario Incident Runbook + Fix-Mode Cloud Lab Remediation', async () => {
    await resetAppState()
    const cloudLab = await requireModule<{
      CLOUD_SCENARIOS: Array<{ id: string }>
      startCloudScenario: (id: string) => { errorRatePct: number; actions: Array<{ id: string; label: string }> }
      applyCloudAction: (s: unknown, a: string) => { errorRatePct: number; score: number }
    }>('src/sim/cloudScenarios.ts')
    const content = await requireModule<ContentModule>('src/content/index.ts')
    const sim = await requireModule<SimEngineModule>('src/sim/engine.ts')

    const rollout = cloudLab.CLOUD_SCENARIOS.find(s => /rollout/i.test(s.id))!
    const init = cloudLab.startCloudScenario(rollout.id)
    const rollback = init.actions.find(a => /rollback|halt|revert/i.test(`${a.id} ${a.label}`))!
    const after = cloudLab.applyCloudAction(init, rollback.id)
    expect(after.errorRatePct).toBeLessThan(init.errorRatePct)

    const clLab = content.PROBLEMS.find(p => p.track === 'cloud' && p.playable && p.broken)!
    const broken = sim.simulate(
      clLab.broken!.nodes.map(n => ({ id: n.id, type: n.type, replicas: n.replicas ?? 1, config: n.config })),
      clLab.broken!.edges.map(([source, target]) => ({ source, target })),
      clLab,
    )
    const fixed = sim.simulate(
      clLab.solution!.nodes.map(n => ({ id: n.id, type: n.type, replicas: n.replicas ?? 1, config: n.config })),
      clLab.solution!.edges.map(([source, target]) => ({ source, target })),
      clLab,
    )
    expect(broken.score).toBeLessThan(100)
    expect(fixed.score).toBe(100)
  })

  it('T4-09: Sandbox -> K8s/TF Import -> ADR -> GitHub PoC Push + Local Bundle', async () => {
    await resetAppState()
    const imp = await requireModule<{ importKubernetesYaml: (y: string) => { design: SavedDesign } }>('src/components/importers.ts')
    const exp = await requireModule<{ exportAdrMarkdown: (a: unknown) => string }>('src/components/exporters.ts')
    const poc = await requireModule<{ buildPocBundle: (o: { projectName: string; design: SavedDesign; adrMarkdown?: string }) => { projectName: string; files: Record<string, string> } }>(
      'src/services/githubPoc.ts',
    )
    const store = await getStore()

    const imported = imp.importKubernetesYaml('apiVersion: apps/v1\nkind: Deployment\nmetadata:\n  name: api\n---\napiVersion: v1\nkind: Service\nmetadata:\n  name: api-svc')
    store.getState().saveDesign('sandbox', imported.design)
    const adr = {
      id: 'adr-t409',
      title: 'Deploy on Kubernetes',
      status: 'Accepted' as const,
      context: 'Need rolling updates',
      drivers: 'Zero downtime',
      optionsConsidered: 'EC2 vs EKS',
      decision: 'Kubernetes Deployment + HPA',
      consequences: 'Cluster ops overhead',
      linkedTargetId: 'sandbox',
      updatedAt: '2026-11-26T00:00:00Z',
    }
    store.getState().saveAdr!(adr)
    const bundle = poc.buildPocBundle({
      projectName: 'k8s-sandbox-poc',
      design: imported.design,
      adrMarkdown: exp.exportAdrMarkdown(adr),
    })

    expect(bundle.files['README.md']).toBeTruthy()
    expect(bundle.files['architecture.json']).toBeTruthy()
    expect(bundle.files['infra/main.tf']).toBeTruthy()
    expect(bundle.files['k8s/manifests.yaml']).toBeTruthy()
    expect(bundle.files['docs/ADR-001.md']).toContain('Kubernetes Deployment + HPA')

    const push = await withMockFetch(
      async (url) => {
        if (url.includes('user/repos')) {
          return new Response(JSON.stringify({ html_url: 'https://github.com/u/k8s-sandbox-poc', full_name: 'u/k8s-sandbox-poc' }), {
            status: 201,
            headers: { 'content-type': 'application/json' },
          })
        }
        return new Response(JSON.stringify({ commit: { sha: 'abc999' } }), { status: 201, headers: { 'content-type': 'application/json' } })
      },
      () =>
        apiRequest<{ repoUrl: string }>('POST', '/api/github/poc', {
          body: { token: 'ghp_valid', repoName: bundle.projectName, files: bundle.files },
        }),
    )
    expect(push.status).toBe(201)
    expect(push.json?.repoUrl).toContain('github.com')
  })

  it('T4-10: Personalized Career Switcher — AI Roadmap Generator -> Save -> Role Tracking -> Solve', async () => {
    await resetAppState()
    const gen = await requireModule<{
      generateCustomRoadmap: (o: { goalRole: string; weeks: number; hoursPerWeek: number; knownSkills: string[] }) => { roadmap: RoleRoadmap }
    }>('src/ai/roadmapGenerator.ts')
    const store = await getStore()

    const out = gen.generateCustomRoadmap({
      goalRole: 'Senior AI Engineer',
      weeks: 8,
      hoursPerWeek: 10,
      knownSkills: ['REST'],
    })
    store.getState().saveCustomRoadmap!(out.roadmap)
    const pid = out.roadmap.sections.find(s => s.problemIds.length > 0)!.problemIds[0]
    store.getState().submit(pid, 100)

    await store.persist?.rehydrate?.()
    const html = await renderRoute('/roadmaps?view=role')
    assertRouteRendered(html, '/roadmaps?view=role')
    expect(html).toContain(out.roadmap.name)
  })

  it('T4-11: Community Sharing, Peer Review & Opt-In Weekly Leaderboard Privacy Flow', async () => {
    const s = uniqueSuffix()
    const userA = await apiRequest<{ token: string; user: { handle: string } }>('POST', '/api/auth/register', {
      body: { handle: `alice_${s}`, password: 'StrongPassword123!' },
    })
    const userB = await apiRequest<{ token: string }>('POST', '/api/auth/register', {
      body: { handle: `bob_${s}`, password: 'StrongPassword123!' },
    })

    await apiRequest('PUT', '/api/sync', {
      headers: { authorization: `Bearer ${userA.json!.token}` },
      body: { best: { SSA0001: 100 }, designs: {}, chaptersRead: {}, quiz: {}, lists: {}, notes: {}, xp: 300, weekXp: 300, badges: { perfect: '2026-11-26' } },
    })
    const pub = await apiRequest<{ solution: { id: string } }>('POST', '/api/solutions', {
      headers: { authorization: `Bearer ${userA.json!.token}` },
      body: { problemId: 'SSA0001', title: 'Alice Design', summary: 'Clean', score: 100, design: { nodes: [], edges: [] } },
    })
    await apiRequest('POST', `/api/solutions/${pub.json!.solution.id}/upvote`, { headers: { authorization: `Bearer ${userB.json!.token}` } })
    await apiRequest('POST', `/api/solutions/${pub.json!.solution.id}/comments`, {
      headers: { authorization: `Bearer ${userB.json!.token}` },
      body: { text: 'Nice partitioning!' },
    })

    // User A not opted in yet -> absent from leaderboard
    const boardBefore = await apiRequest<{ entries: Array<{ handle: string }> }>('GET', '/api/leaderboard')
    expect(boardBefore.json?.entries.some(e => e.handle === userA.json!.user.handle)).toBe(false)

    // User A opts in -> appears on leaderboard + public profile
    await apiRequest('POST', '/api/leaderboard/opt-in', {
      headers: { authorization: `Bearer ${userA.json!.token}` },
      body: { optIn: true },
    })
    const boardAfter = await apiRequest<{ entries: Array<{ handle: string }> }>('GET', '/api/leaderboard')
    expect(boardAfter.json?.entries.some(e => e.handle === userA.json!.user.handle)).toBe(true)

    const pubProf = await apiRequest<{ handle: string }>('GET', `/api/profiles/${userA.json!.user.handle}`)
    expect(pubProf.status).toBe(200)
  })

  it('T4-12: University / Team Classroom Cohort Lifecycle', async () => {
    const s = uniqueSuffix()
    const prof = await apiRequest<{ token: string }>('POST', '/api/auth/register', { body: { handle: `inst_${s}`, password: 'StrongPassword123!' } })
    const stud = await apiRequest<{ token: string; user: { handle: string } }>('POST', '/api/auth/register', { body: { handle: `stu_${s}`, password: 'StrongPassword123!' } })

    const cls = await apiRequest<{ classroom: { id: string; joinCode: string } }>('POST', '/api/classrooms', {
      headers: { authorization: `Bearer ${prof.json!.token}` },
      body: { name: 'Fall Distributed Systems', assignedProblemIds: ['SSA0001', 'SSA0002'] },
    })
    await apiRequest('POST', '/api/classrooms/join', {
      headers: { authorization: `Bearer ${stud.json!.token}` },
      body: { joinCode: cls.json!.classroom.joinCode },
    })
    await apiRequest('PUT', '/api/sync', {
      headers: { authorization: `Bearer ${stud.json!.token}` },
      body: { best: { SSA0001: 100 }, designs: {}, chaptersRead: {}, quiz: {}, lists: {}, notes: {}, xp: 100, weekXp: 100, badges: {} },
    })
    const dash = await apiRequest<{ roster: Array<{ handle: string; scores: Record<string, number> }> }>(
      'GET',
      `/api/classrooms/${cls.json!.classroom.id}`,
      { headers: { authorization: `Bearer ${prof.json!.token}` } },
    )
    expect(dash.json?.roster.find(r => r.handle === stud.json!.user.handle)?.scores.SSA0001).toBe(100)
  })

  it('T4-13: Curriculum Author — Content Studio Build -> Fail Validation -> Fix -> Pass -> Export', async () => {
    const val = await requireModule<{ validateProblem: (p: unknown) => { valid: boolean; simScore?: number; brokenScore?: number } }>(
      'src/content/validator.ts',
    )
    const content = await requireModule<ContentModule>('src/content/index.ts')
    const draft = structuredClone(content.PROBLEMS.find(p => p.playable && p.solution && p.broken)!)
    const savedEdges = draft.solution!.edges

    draft.solution!.edges = []
    expect(val.validateProblem(draft).valid).toBe(false)

    draft.solution!.edges = savedEdges
    const fixed = val.validateProblem(draft)
    expect(fixed.valid).toBe(true)
    expect(fixed.simScore).toBe(100)
    expect(fixed.brokenScore).toBeLessThan(100)
  })

  it('T4-14: Offline Commuter Study Session -> Queued Progress -> Reconnect Cloud Sync', async () => {
    await resetAppState()
    const offline = await requireModule<{
      downloadOfflinePack: (t: string) => { ok: boolean }
      enqueueSyncAction: (a: { type: string; payload: unknown }) => void
      flushSyncQueue: (fn: (items: unknown[]) => Promise<boolean>) => Promise<{ flushed: number; remaining: number }>
    }>('src/services/offlinePacks.ts')
    const content = await requireModule<ContentModule>('src/content/index.ts')
    const sim = await requireModule<SimEngineModule>('src/sim/engine.ts')
    const store = await getStore()

    const reg = await apiRequest<{ token: string }>('POST', '/api/auth/register', {
      body: { handle: `commute_${uniqueSuffix()}`, password: 'StrongPassword123!' },
    })
    expect(offline.downloadOfflinePack('cloud').ok).toBe(true)

    setNavigatorOnline(false)
    const clGuide = content.GUIDES.find(g => g.track === 'cloud')!
    store.getState().markChapter(`${clGuide.slug}/${clGuide.chapters[0].id}`)
    const clLab = content.PROBLEMS.find(p => p.track === 'cloud' && p.playable)!
    const res = sim.simulate(
      clLab.solution!.nodes.map(n => ({ id: n.id, type: n.type, replicas: n.replicas ?? 1, config: n.config })),
      clLab.solution!.edges.map(([source, target]) => ({ source, target })),
      clLab,
    )
    store.getState().submit(clLab.id, res.score, res.checks)
    offline.enqueueSyncAction({ type: 'sync', payload: store.getState().exportSnapshot!() })

    setNavigatorOnline(true)
    const flush = await offline.flushSyncQueue(async () => {
      const r = await apiRequest('PUT', '/api/sync', {
        headers: { authorization: `Bearer ${reg.json!.token}` },
        body: store.getState().exportSnapshot!(),
      })
      return r.status === 200
    })
    expect(flush.flushed).toBe(1)
    expect(flush.remaining).toBe(0)

    const pulled = await apiRequest<{ snapshot: SyncSnapshot }>('GET', '/api/sync', {
      headers: { authorization: `Bearer ${reg.json!.token}` },
    })
    expect(pulled.json?.snapshot.best[clLab.id]).toBe(100)
  })

  it('T4-15: Accessibility-First & Multilingual Learner Flow', async () => {
    await resetAppState()
    const i18n = await requireModule<{ t: (k: string, l?: string) => string }>('src/i18n/index.ts')
    const a11y = await requireModule<{
      canvasKeyboardStep: (s: { design: SavedDesign; selectedNodeId?: string }, k: string) => { design: SavedDesign }
      formatAriaLiveScore: (score: number, passed: number, total: number) => string
    }>('src/components/a11y.ts')
    const store = await getStore()

    store.getState().setLocale!('es')
    const homeHtml = await renderRoute('/')
    expect(homeHtml).toContain(i18n.t('nav.problems', 'es'))

    const probHtml = await renderRoute('/problems/SSA0001')
    expect(hasAriaAttribute(probHtml, 'aria-live')).toBe(true)

    const moved = a11y.canvasKeyboardStep(
      { design: { nodes: [{ id: 'c', type: 'web-client', x: 0, y: 0, replicas: 1 }], edges: [] }, selectedNodeId: 'c' },
      'ArrowRight',
    )
    expect(moved.design.nodes[0].x).toBeGreaterThan(0)
    expect(a11y.formatAriaLiveScore(100, 5, 5)).toContain('100')
  })

  it('T4-16: Real Architecture Case Study Deep Dive -> Sandbox Redesign -> C4 & Mermaid Export', async () => {
    await resetAppState()
    const casesMod = await requireModule<Record<string, unknown>>('src/content/cases.ts')
    const cases = requireExport<CaseStudy[]>(casesMod, 'CASE_STUDIES', 'src/content/cases.ts')
    const exp = await requireModule<{
      exportC4: (title: string, d: SavedDesign) => string
      exportMermaid: (title: string, d: SavedDesign) => string
    }>('src/components/exporters.ts')
    const store = await getStore()

    const netflix = cases.find(c => c.id === 'netflix')!
    const html = await renderRoute('/cases/netflix')
    assertRouteRendered(html, '/cases/netflix')
    expect(html).toContain(netflix.promptQuestion)

    store.getState().setNote('case:netflix', 'Use regional Open Connect appliances with predictive pre-positioning.')
    const redesign: SavedDesign = {
      nodes: [
        { id: 'c', type: 'web-client', x: 0, y: 0, replicas: 1 },
        { id: 'cdn', type: 'cdn', x: 200, y: 0, replicas: 3 },
        { id: 'origin', type: 'object-storage', x: 400, y: 0, replicas: 1 },
      ],
      edges: [
        ['c', 'cdn'],
        ['cdn', 'origin'],
      ],
    }
    const c4 = exp.exportC4('Netflix Open Connect', redesign)
    const mmd = exp.exportMermaid('Netflix Open Connect', redesign)
    expect(c4).toContain('Netflix Open Connect')
    expect(mmd).toContain('cdn --> origin')
  })
})
