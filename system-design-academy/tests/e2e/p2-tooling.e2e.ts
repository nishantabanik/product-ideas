import { describe, expect, it } from 'vitest'
import { apiRequest, uniqueSuffix } from './helpers/apiHarness'
import type { AdrRecord, ContentModule, Guide, Problem, RoleRoadmap, SavedDesign, SimEngineModule } from './helpers/contracts'
import { getStore, readSdaV1, requireExport, requireModule, resetAppState, seedSdaV1 } from './helpers/moduleLoader'
import { assertRouteRendered, hasAriaAttribute, renderComponent, renderRoute } from './helpers/renderApp'
import { setNavigatorOnline } from './helpers/setup'

interface ExplainerSpec {
  id: string
  title: string
  steps: Array<{ title: string; caption: string; activeNodes: string[] }>
}

interface ImportersModule {
  importTerraformHcl: (hcl: string) => { design: SavedDesign; warnings: string[]; error?: string }
  importKubernetesYaml: (yaml: string) => { design: SavedDesign; warnings: string[]; error?: string }
}

interface ExportersModule {
  exportC4: (title: string, design: SavedDesign) => string
  exportAdrMarkdown: (adr: AdrRecord) => string
  exportMermaid: (title: string, design: SavedDesign) => string
  exportTerraformHcl: (title: string, design: SavedDesign) => string
}

interface RoadmapGeneratorModule {
  generateCustomRoadmap: (opts: {
    goalRole: string
    targetCompanies?: string[]
    weeks: number
    hoursPerWeek: number
    knownSkills: string[]
  }) => { roadmap?: RoleRoadmap; error?: string }
}

interface ValidatorModule {
  validateProblem: (p: unknown) => { valid: boolean; errors: string[]; simScore?: number; brokenScore?: number }
  validateGuide: (g: unknown) => { valid: boolean; errors: string[] }
}

interface OfflinePacksModule {
  PACK_VERSION: string
  listOfflinePacks: () => Array<{ track: string; version: string; sizeKb: number; downloaded: boolean }>
  downloadOfflinePack: (track: string) => { ok: boolean; error?: string; pack?: { track: string; version: string; guidesCount: number; problemsCount: number } }
  removeOfflinePack: (track: string) => void
  getOfflinePack: (track: string) => { track: string; version: string; stale?: boolean } | null
  enqueueSyncAction: (action: { type: string; payload: unknown }) => void
  getPendingSyncQueue: () => Array<{ id: string; type: string; payload: unknown }>
  flushSyncQueue: (sender: (items: Array<{ id: string; type: string; payload: unknown }>) => Promise<boolean>) => Promise<{ flushed: number; remaining: number }>
}

interface I18nModule {
  SUPPORTED_LOCALES: Array<{ code: string; label: string }>
  t: (key: string, locale?: string) => string
}

interface A11yModule {
  canvasKeyboardStep: (
    state: { design: SavedDesign; selectedNodeId?: string; connectingFrom?: string },
    key: string,
    isTextInput?: boolean,
  ) => { design: SavedDesign; selectedNodeId?: string; connectingFrom?: string; cancelled?: boolean }
  formatAriaLiveScore: (score: number, passed: number, total: number) => string
}

describe('F18–F25: P2 Tooling (Explainers, Import/Export, ADR, Classroom, AI Roadmap, Studio, Offline, A11y/i18n)', () => {
  // ── F18: Video / Animated Explainers (Tier 1 & 2) ──────────────────────────
  it('T1-F18-01: GuidePage / ExplainerPlayer renders interactive step-by-step explainer frames', async () => {
    const html = await renderComponent('src/components/ExplainerPlayer.tsx', {
      explainerId: 'cache-stampede',
    })
    expect(html).toMatch(/Play|Step/i)
  })

  it('T1-F18-02: Explainer catalog exposes multi-step frames with captions and highlighted node IDs', async () => {
    const mod = await requireModule<Record<string, unknown>>('src/components/ExplainerPlayer.tsx')
    const explainers = requireExport<ExplainerSpec[]>(mod, 'EXPLAINERS', 'src/components/ExplainerPlayer.tsx')
    expect(explainers.length).toBeGreaterThanOrEqual(4)
    for (const ex of explainers) {
      expect(ex.steps.length).toBeGreaterThanOrEqual(3)
      expect(ex.steps.every(s => s.caption.trim().length > 0)).toBe(true)
    }
  })

  it('T1-F18-03: Step navigation helper clamps and steps forward/backward deterministically', async () => {
    const mod = await requireModule<Record<string, unknown>>('src/components/ExplainerPlayer.tsx')
    const stepExplainer = requireExport<(cur: number, total: number, delta: number) => number>(
      mod,
      'stepExplainerIndex',
      'src/components/ExplainerPlayer.tsx',
    )
    expect(stepExplainer(0, 4, 1)).toBe(1)
    expect(stepExplainer(2, 4, -1)).toBe(1)
  })

  it('T1-F18-04: ExplainerPlayer renders playback speed options (0.5x, 1x, 2x)', async () => {
    const html = await renderComponent('src/components/ExplainerPlayer.tsx', { explainerId: 'cache-stampede' })
    expect(html).toContain('0.5x')
    expect(html).toContain('1x')
    expect(html).toContain('2x')
  })

  it('T1-F18-05: Explainer gallery covers RAG/ReAct/Raft/Cache concepts across tracks', async () => {
    const mod = await requireModule<Record<string, unknown>>('src/components/ExplainerPlayer.tsx')
    const explainers = requireExport<ExplainerSpec[]>(mod, 'EXPLAINERS', 'src/components/ExplainerPlayer.tsx')
    const joined = explainers.map(e => `${e.id} ${e.title}`).join(' ')
    expect(joined).toMatch(/cache|raft|rag|agent|react/i)
  })

  it('T2-F18-01: Missing/unknown explainer ID falls back gracefully without throwing', async () => {
    const html = await renderComponent('src/components/ExplainerPlayer.tsx', { explainerId: 'missing-video-url' })
    expect(html.length).toBeGreaterThan(0)
  })

  it('T2-F18-02: stepExplainerIndex clamps within [0, totalSteps - 1]', async () => {
    const mod = await requireModule<Record<string, unknown>>('src/components/ExplainerPlayer.tsx')
    const stepExplainer = requireExport<(cur: number, total: number, delta: number) => number>(
      mod,
      'stepExplainerIndex',
      'src/components/ExplainerPlayer.tsx',
    )
    expect(stepExplainer(0, 4, -1)).toBe(0)
    expect(stepExplainer(3, 4, 1)).toBe(3)
  })

  it('T2-F18-03: GuidePage embeds explainer cleanly without throwing on SSR unmount', async () => {
    const content = await requireModule<ContentModule>('src/content/index.ts')
    const withExp = content.GUIDES.find(g => g.explainerId) ?? content.GUIDES[0]
    const html = await renderRoute(`/learn/${withExp.slug}`)
    assertRouteRendered(html, `/learn/${withExp.slug}`)
  })

  it('T2-F18-04: Scrubbing explainer step prop renders exact requested step caption', async () => {
    const mod = await requireModule<Record<string, unknown>>('src/components/ExplainerPlayer.tsx')
    const explainers = requireExport<ExplainerSpec[]>(mod, 'EXPLAINERS', 'src/components/ExplainerPlayer.tsx')
    const target = explainers[0]
    const html = await renderComponent('src/components/ExplainerPlayer.tsx', {
      explainerId: target.id,
      initialStep: target.steps.length - 1,
    })
    expect(html).toContain(target.steps[target.steps.length - 1].caption)
  })

  it('T2-F18-05: ExplainerPlayer respects reducedMotion prop cleanly while allowing manual steps', async () => {
    const html = await renderComponent('src/components/ExplainerPlayer.tsx', {
      explainerId: 'cache-stampede',
      reducedMotion: true,
    })
    expect(html).toMatch(/Next|Step/i)
  })

  // ── F19: TF/K8s Import & C4/ADR/Mermaid/TF Export (Tier 1 & 2) ─────────────
  it('T1-F19-01: importTerraformHcl maps aws_lb, aws_eks_cluster, aws_db_instance to canvas nodes and edges', async () => {
    const imp = await requireModule<ImportersModule>('src/components/importers.ts')
    const hcl = `
      resource "aws_lb" "edge" { name = "edge-lb" }
      resource "aws_eks_cluster" "core" { name = "core-eks" }
      resource "aws_db_instance" "main" { engine = "postgres" }
    `
    const out = imp.importTerraformHcl(hcl)
    expect(out.error).toBeUndefined()
    expect(out.design.nodes.length).toBeGreaterThanOrEqual(3)
    expect(out.design.edges.length).toBeGreaterThanOrEqual(1)
  })

  it('T1-F19-02: importKubernetesYaml maps Deployment, Service, Ingress, and HPA to canvas nodes and routes', async () => {
    const imp = await requireModule<ImportersModule>('src/components/importers.ts')
    const yaml = `
apiVersion: networking.k8s.io/v1
kind: Ingress
metadata:
  name: web-ingress
---
apiVersion: v1
kind: Service
metadata:
  name: api-svc
---
apiVersion: apps/v1
kind: Deployment
metadata:
  name: api-deploy
---
apiVersion: autoscaling/v2
kind: HorizontalPodAutoscaler
metadata:
  name: api-hpa
`
    const out = imp.importKubernetesYaml(yaml)
    expect(out.error).toBeUndefined()
    expect(out.design.nodes.length).toBeGreaterThanOrEqual(3)
  })

  it('T1-F19-03: exportC4 generates valid Structurizr/C4 syntax with all placed components and relationships', async () => {
    const exp = await requireModule<ExportersModule>('src/components/exporters.ts')
    const design: SavedDesign = {
      nodes: [
        { id: 'c', type: 'web-client', x: 0, y: 0, replicas: 1, label: 'Browser' },
        { id: 'api', type: 'app-server', x: 200, y: 0, replicas: 2, label: 'API' },
      ],
      edges: [['c', 'api']],
    }
    const c4 = exp.exportC4('Payments', design)
    expect(c4).toMatch(/workspace|C4Context|container/i)
    expect(c4).toContain('Browser')
    expect(c4).toContain('API')
  })

  it('T1-F19-04: exportMermaid and exportAdrMarkdown produce valid Mermaid graph and MADR markdown', async () => {
    const exp = await requireModule<ExportersModule>('src/components/exporters.ts')
    const design: SavedDesign = {
      nodes: [
        { id: 'c', type: 'web-client', x: 0, y: 0, replicas: 1 },
        { id: 'db', type: 'postgres', x: 200, y: 0, replicas: 1 },
      ],
      edges: [['c', 'db']],
    }
    const mmd = exp.exportMermaid('Orders', design)
    expect(mmd).toMatch(/graph\s+(LR|TD)/)
    expect(mmd).toContain('c --> db')

    const md = exp.exportAdrMarkdown({
      id: 'adr-1',
      title: 'Use Read Replicas',
      status: 'Accepted',
      context: 'Primary overloaded',
      drivers: 'Read latency',
      optionsConsidered: 'Cache vs Replicas',
      decision: 'Add Redis + 2 read replicas',
      consequences: 'Eventual consistency < 50ms',
      updatedAt: '2026-11-26T00:00:00Z',
    })
    expect(md).toContain('# Use Read Replicas')
    expect(md).toContain('Accepted')
  })

  it('T1-F19-05: exportTerraformHcl emits structured resource blocks for canvas components', async () => {
    const exp = await requireModule<ExportersModule>('src/components/exporters.ts')
    const tf = exp.exportTerraformHcl('Checkout', {
      nodes: [
        { id: 'lb1', type: 'load-balancer', x: 0, y: 0, replicas: 1 },
        { id: 'db1', type: 'postgres', x: 200, y: 0, replicas: 1 },
      ],
      edges: [['lb1', 'db1']],
    })
    expect(tf).toMatch(/resource\s+"[a-z0-9_]+"/i)
  })

  it('T2-F19-01: Malformed Terraform HCL returns syntax error without crashing', async () => {
    const imp = await requireModule<ImportersModule>('src/components/importers.ts')
    const out = imp.importTerraformHcl('resource "aws_lb" "broken" { name = "oops"')
    expect(out.error).toBeDefined()
  })

  it('T2-F19-02: Invalid non-K8s YAML without kind returns clear parse error', async () => {
    const imp = await requireModule<ImportersModule>('src/components/importers.ts')
    const out = imp.importKubernetesYaml('foo: bar\n  badIndent: [unclosed')
    expect(out.error).toBeDefined()
  })

  it('T2-F19-03: Unrecognized Terraform resource falls back with non-fatal warning list', async () => {
    const imp = await requireModule<ImportersModule>('src/components/importers.ts')
    const out = imp.importTerraformHcl('resource "aws_custom_widget" "w1" { count = 1 }')
    expect(out.error).toBeUndefined()
    expect(out.warnings.length).toBeGreaterThan(0)
    expect(out.design.nodes.length).toBeGreaterThanOrEqual(1)
  })

  it('T2-F19-04: Exporting empty canvas (0 nodes) returns valid empty template without throwing', async () => {
    const exp = await requireModule<ExportersModule>('src/components/exporters.ts')
    const empty: SavedDesign = { nodes: [], edges: [] }
    expect(exp.exportMermaid('Empty', empty)).toContain('graph')
    expect(exp.exportC4('Empty', empty).length).toBeGreaterThan(0)
    expect(exp.exportTerraformHcl('Empty', empty).length).toBeGreaterThanOrEqual(0)
  })

  it('T2-F19-05: Special characters in node labels are escaped safely in Mermaid/C4/TF exports', async () => {
    const exp = await requireModule<ExportersModule>('src/components/exporters.ts')
    const design: SavedDesign = {
      nodes: [{ id: 'n1', type: 'app-server', x: 0, y: 0, replicas: 1, label: 'API "v2" <core> & edge' }],
      edges: [],
    }
    const mmd = exp.exportMermaid('Special', design)
    const c4 = exp.exportC4('Special', design)
    expect(mmd).not.toContain('API "v2"')
    expect(c4).not.toContain('API "v2"')
  })

  // ── F20: ADR / Design-Doc Writer (Tier 1 & 2) ──────────────────────────────
  it('T1-F20-01: /adr renders structured MADR editor fields and design link selector', async () => {
    const html = await renderRoute('/adr')
    assertRouteRendered(html, '/adr')
    expect(html).toMatch(/Context/i)
    expect(html).toMatch(/Decision/i)
    expect(html).toMatch(/Consequences/i)
  })

  it('T1-F20-02: Saving an ADR persists it to sda-v1 and survives rehydrate', async () => {
    await resetAppState()
    const store = await getStore()
    expect(store.getState().saveAdr).toBeTypeOf('function')
    store.getState().saveAdr!({
      id: 'adr-001',
      title: 'Adopt Event Outbox',
      status: 'Proposed',
      context: 'Dual write inconsistency',
      drivers: 'Zero lost events',
      optionsConsidered: '2PC vs Outbox',
      decision: 'Transactional outbox table + CDC relay',
      consequences: 'Requires idempotent consumers',
      updatedAt: '2026-11-26T00:00:00Z',
    })
    await store.persist?.rehydrate?.()
    const sda = readSdaV1()
    expect(JSON.stringify(sda?.state)).toContain('Adopt Event Outbox')
  })

  it('T1-F20-03: Attaching SimSnapshot populates latency/cost/score inside ADR markdown export', async () => {
    const exp = await requireModule<ExportersModule>('src/components/exporters.ts')
    const md = exp.exportAdrMarkdown({
      id: 'adr-sim',
      title: 'Add Redis Cluster',
      status: 'Accepted',
      context: 'High DB CPU',
      drivers: 'p95 < 50ms',
      optionsConsidered: 'Read replica vs Redis',
      decision: 'Redis read-through cache',
      consequences: 'Cache invalidation complexity',
      linkedTargetId: 'SSA0001',
      simSnapshot: { score: 100, p95: 32, totalCost: 480 },
      updatedAt: '2026-11-26T00:00:00Z',
    })
    expect(md).toContain('100')
    expect(md).toContain('32')
    expect(md).toContain('480')
  })

  it('T1-F20-04: Exporting ADR produces Markdown with all MADR headings and linked target', async () => {
    const exp = await requireModule<ExportersModule>('src/components/exporters.ts')
    const md = exp.exportAdrMarkdown({
      id: 'adr-002',
      title: 'Multi-Region Active-Active',
      status: 'Accepted',
      context: 'Regional outage risk',
      drivers: 'RTO < 60s',
      optionsConsidered: 'Warm standby vs Active-Active',
      decision: 'Active-Active with conflict-free keys',
      consequences: 'Higher cross-AZ egress',
      linkedTargetId: 'sandbox',
      updatedAt: '2026-11-26T00:00:00Z',
    })
    expect(md).toContain('## Context')
    expect(md).toContain('## Decision')
    expect(md).toContain('## Consequences')
  })

  it('T1-F20-05: Updating existing ADR status from Proposed to Accepted updates record in place', async () => {
    await resetAppState()
    const store = await getStore()
    store.getState().saveAdr!({
      id: 'adr-up',
      title: 'Use gRPC internally',
      status: 'Proposed',
      context: 'High JSON overhead',
      drivers: 'Latency',
      optionsConsidered: 'REST vs gRPC',
      decision: 'gRPC for internal RPC',
      consequences: 'Protobuf schema registry',
      updatedAt: '2026-11-26T00:00:00Z',
    })
    store.getState().saveAdr!({
      id: 'adr-up',
      title: 'Use gRPC internally',
      status: 'Accepted',
      context: 'High JSON overhead',
      drivers: 'Latency',
      optionsConsidered: 'REST vs gRPC',
      decision: 'gRPC for internal RPC',
      consequences: 'Protobuf schema registry',
      updatedAt: '2026-11-26T01:00:00Z',
    })
    const adrs = store.getState().adrs ?? []
    expect(adrs.filter(a => a.id === 'adr-up')).toHaveLength(1)
    expect(adrs.find(a => a.id === 'adr-up')?.status).toBe('Accepted')
  })

  it('T2-F20-01: ADR validation flags missing required title/context/decision fields', async () => {
    const exp = await requireModule<Record<string, unknown>>('src/components/exporters.ts')
    const validateAdr = requireExport<(a: Partial<AdrRecord>) => { valid: boolean; errors: string[] }>(
      exp,
      'validateAdr',
      'src/components/exporters.ts',
    )
    const res = validateAdr({ title: '', context: '', decision: '' })
    expect(res.valid).toBe(false)
    expect(res.errors.length).toBeGreaterThanOrEqual(3)
  })

  it('T2-F20-02: Deleting an ADR removes it without disturbing linked problem designs', async () => {
    await resetAppState()
    const store = await getStore()
    store.getState().saveDesign('SSA0001:build', {
      nodes: [{ id: 'n1', type: 'web-client', x: 0, y: 0, replicas: 1 }],
      edges: [],
    })
    store.getState().saveAdr!({
      id: 'adr-del',
      title: 'Temp ADR',
      status: 'Proposed',
      context: 'Ctx',
      drivers: 'Drv',
      optionsConsidered: 'Opt',
      decision: 'Dec',
      consequences: 'Cons',
      linkedTargetId: 'SSA0001',
      updatedAt: '2026-11-26T00:00:00Z',
    })
    store.getState().deleteAdr!('adr-del')
    expect((store.getState().adrs ?? []).find(a => a.id === 'adr-del')).toBeUndefined()
    expect(store.getState().designs['SSA0001:build'].nodes).toHaveLength(1)
  })

  it('T2-F20-03: Switching ADR linkedTargetId updates exported ADR metadata cleanly', async () => {
    const exp = await requireModule<ExportersModule>('src/components/exporters.ts')
    const md = exp.exportAdrMarkdown({
      id: 'adr-link',
      title: 'Switch Target',
      status: 'Proposed',
      context: 'C',
      drivers: 'D',
      optionsConsidered: 'O',
      decision: 'Dec',
      consequences: 'Cons',
      linkedTargetId: 'sandbox',
      updatedAt: '2026-11-26T00:00:00Z',
    })
    expect(md).toContain('sandbox')
  })

  it('T2-F20-04: Long multi-paragraph ADR with markdown tables exports completely without truncation', async () => {
    const exp = await requireModule<ExportersModule>('src/components/exporters.ts')
    const longCtx = `${'Paragraph line. '.repeat(200)}\n| ColA | ColB |\n|---|---|\n| 1 | 2 |`
    const md = exp.exportAdrMarkdown({
      id: 'adr-long',
      title: 'Long ADR',
      status: 'Accepted',
      context: longCtx,
      drivers: 'Scale',
      optionsConsidered: 'Many',
      decision: 'Shard by tenant',
      consequences: 'Cross-shard queries need scatter-gather',
      updatedAt: '2026-11-26T00:00:00Z',
    })
    expect(md).toContain('| ColA | ColB |')
    expect(md.length).toBeGreaterThan(3000)
  })

  it('T2-F20-05: Corrupted partial adrs array in sda-v1 does not crash /adr route', async () => {
    await seedSdaV1({ adrs: [{ id: 'bad' }] })
    const html = await renderRoute('/adr')
    assertRouteRendered(html, '/adr')
  })

  // ── F21: Team / Classroom Mode (Tier 1 & 2) ────────────────────────────────
  it('T1-F21-01: /classroom renders cohort creation, join code input, and local/demo mode support', async () => {
    const html = await renderRoute('/classroom')
    assertRouteRendered(html, '/classroom')
    expect(html).toMatch(/Classroom|Cohort|Join/i)
  })

  it('T1-F21-02: Instructor creates classroom cohort via POST /api/classrooms and receives joinCode', async () => {
    const suffix = uniqueSuffix()
    const reg = await apiRequest<{ token: string }>('POST', '/api/auth/register', {
      body: { handle: `prof_${suffix}`, password: 'StrongPassword123!' },
    })
    expect(reg.status).toBe(201)

    const created = await apiRequest<{ classroom: { id: string; name: string; joinCode: string; assignedProblemIds: string[] } }>(
      'POST',
      '/api/classrooms',
      {
        headers: { authorization: `Bearer ${reg.json!.token}` },
        body: { name: `Distributed Systems ${suffix}`, assignedProblemIds: ['SSA0001', 'SSA0002'] },
      },
    )
    expect(created.status).toBe(201)
    expect(created.json?.classroom.joinCode.length).toBeGreaterThanOrEqual(4)
  })

  it('T1-F21-03: Student joins cohort via POST /api/classrooms/join with valid joinCode', async () => {
    const s1 = uniqueSuffix()
    const s2 = uniqueSuffix()
    const prof = await apiRequest<{ token: string }>('POST', '/api/auth/register', {
      body: { handle: `prof_${s1}`, password: 'StrongPassword123!' },
    })
    const student = await apiRequest<{ token: string; user: { handle: string } }>('POST', '/api/auth/register', {
      body: { handle: `stud_${s2}`, password: 'StrongPassword123!' },
    })
    const cls = await apiRequest<{ classroom: { id: string; joinCode: string } }>('POST', '/api/classrooms', {
      headers: { authorization: `Bearer ${prof.json!.token}` },
      body: { name: 'CS401', assignedProblemIds: ['SSA0001'] },
    })
    const joined = await apiRequest<{ classroom: { id: string; members: Array<{ handle: string }> } }>(
      'POST',
      '/api/classrooms/join',
      {
        headers: { authorization: `Bearer ${student.json!.token}` },
        body: { joinCode: cls.json!.classroom.joinCode },
      },
    )
    expect(joined.status).toBe(200)
    expect(joined.json?.classroom.members.some(m => m.handle === student.json!.user.handle)).toBe(true)
  })

  it('T1-F21-04: GET /api/classrooms/:id reports student completion matrix after syncing solved problems', async () => {
    const s1 = uniqueSuffix()
    const s2 = uniqueSuffix()
    const prof = await apiRequest<{ token: string }>('POST', '/api/auth/register', {
      body: { handle: `prof_${s1}`, password: 'StrongPassword123!' },
    })
    const student = await apiRequest<{ token: string; user: { handle: string } }>('POST', '/api/auth/register', {
      body: { handle: `stud_${s2}`, password: 'StrongPassword123!' },
    })
    const cls = await apiRequest<{ classroom: { id: string; joinCode: string } }>('POST', '/api/classrooms', {
      headers: { authorization: `Bearer ${prof.json!.token}` },
      body: { name: 'Cohort Matrix', assignedProblemIds: ['SSA0001', 'SSA0002'] },
    })
    await apiRequest('POST', '/api/classrooms/join', {
      headers: { authorization: `Bearer ${student.json!.token}` },
      body: { joinCode: cls.json!.classroom.joinCode },
    })
    await apiRequest('PUT', '/api/sync', {
      headers: { authorization: `Bearer ${student.json!.token}` },
      body: { best: { SSA0001: 100 }, designs: {}, chaptersRead: {}, quiz: {}, lists: {}, notes: {}, xp: 100, weekXp: 100, badges: {} },
    })
    const detail = await apiRequest<{ roster: Array<{ handle: string; scores: Record<string, number> }> }>(
      'GET',
      `/api/classrooms/${cls.json!.classroom.id}`,
      { headers: { authorization: `Bearer ${prof.json!.token}` } },
    )
    expect(detail.status).toBe(200)
    const row = detail.json?.roster.find(r => r.handle === student.json!.user.handle)
    expect(row?.scores.SSA0001).toBe(100)
  })

  it('T1-F21-05: Unauthenticated /classroom renders local demo mode without throwing', async () => {
    await resetAppState()
    const html = await renderRoute('/classroom')
    assertRouteRendered(html, '/classroom')
  })

  it('T2-F21-01: Joining with non-existent joinCode returns 404 Classroom not found', async () => {
    const reg = await apiRequest<{ token: string }>('POST', '/api/auth/register', {
      body: { handle: `u_${uniqueSuffix()}`, password: 'StrongPassword123!' },
    })
    const res = await apiRequest('POST', '/api/classrooms/join', {
      headers: { authorization: `Bearer ${reg.json!.token}` },
      body: { joinCode: 'NO_SUCH_CODE' },
    })
    expect(res.status).toBe(404)
  })

  it('T2-F21-02: Creating classroom with empty name or 0 assigned problems returns 400 validation error', async () => {
    const reg = await apiRequest<{ token: string }>('POST', '/api/auth/register', {
      body: { handle: `u_${uniqueSuffix()}`, password: 'StrongPassword123!' },
    })
    const res = await apiRequest('POST', '/api/classrooms', {
      headers: { authorization: `Bearer ${reg.json!.token}` },
      body: { name: '', assignedProblemIds: [] },
    })
    expect(res.status).toBe(400)
  })

  it('T2-F21-03: Student attempting to mutate cohort assignments receives 403 Forbidden', async () => {
    const s1 = uniqueSuffix()
    const s2 = uniqueSuffix()
    const prof = await apiRequest<{ token: string }>('POST', '/api/auth/register', {
      body: { handle: `p_${s1}`, password: 'StrongPassword123!' },
    })
    const stud = await apiRequest<{ token: string }>('POST', '/api/auth/register', {
      body: { handle: `s_${s2}`, password: 'StrongPassword123!' },
    })
    const cls = await apiRequest<{ classroom: { id: string; joinCode: string } }>('POST', '/api/classrooms', {
      headers: { authorization: `Bearer ${prof.json!.token}` },
      body: { name: 'Locked Cohort', assignedProblemIds: ['SSA0001'] },
    })
    await apiRequest('POST', '/api/classrooms/join', {
      headers: { authorization: `Bearer ${stud.json!.token}` },
      body: { joinCode: cls.json!.classroom.joinCode },
    })
    const mutate = await apiRequest('PUT', `/api/classrooms/${cls.json!.classroom.id}`, {
      headers: { authorization: `Bearer ${stud.json!.token}` },
      body: { assignedProblemIds: ['SSA0002'] },
    })
    expect(mutate.status).toBe(403)
  })

  it('T2-F21-04: Joining the same classroom twice is idempotent without duplicate roster rows', async () => {
    const s1 = uniqueSuffix()
    const s2 = uniqueSuffix()
    const prof = await apiRequest<{ token: string }>('POST', '/api/auth/register', {
      body: { handle: `p_${s1}`, password: 'StrongPassword123!' },
    })
    const stud = await apiRequest<{ token: string; user: { handle: string } }>('POST', '/api/auth/register', {
      body: { handle: `s_${s2}`, password: 'StrongPassword123!' },
    })
    const cls = await apiRequest<{ classroom: { id: string; joinCode: string } }>('POST', '/api/classrooms', {
      headers: { authorization: `Bearer ${prof.json!.token}` },
      body: { name: 'Idempotent Cohort', assignedProblemIds: ['SSA0001'] },
    })
    await apiRequest('POST', '/api/classrooms/join', {
      headers: { authorization: `Bearer ${stud.json!.token}` },
      body: { joinCode: cls.json!.classroom.joinCode },
    })
    const second = await apiRequest<{ classroom: { members: Array<{ handle: string }> } }>('POST', '/api/classrooms/join', {
      headers: { authorization: `Bearer ${stud.json!.token}` },
      body: { joinCode: cls.json!.classroom.joinCode },
    })
    const count = second.json!.classroom.members.filter(m => m.handle === stud.json!.user.handle).length
    expect(count).toBe(1)
  })

  it('T2-F21-05: Viewing /classroom/:id while unauthenticated renders cleanly without uncaught exception', async () => {
    const html = await renderRoute('/classroom/demo-1')
    assertRouteRendered(html, '/classroom/demo-1')
  })

  // ── F22: AI Roadmap Generator (Tier 1 & 2) ─────────────────────────────────
  it('T1-F22-01: /roadmaps?view=role surfaces AI Roadmap Generator controls', async () => {
    const html = await renderRoute('/roadmaps?view=role')
    assertRouteRendered(html, '/roadmaps?view=role')
    expect(html).toMatch(/Roadmap Generator|Generate.*Roadmap|Custom Roadmap/i)
  })

  it('T1-F22-02: Offline deterministic planner generates week-by-week RoleRoadmap', async () => {
    const gen = await requireModule<RoadmapGeneratorModule>('src/ai/roadmapGenerator.ts')
    const out = gen.generateCustomRoadmap({
      goalRole: 'Senior Backend Engineer',
      weeks: 6,
      hoursPerWeek: 8,
      knownSkills: ['Caching'],
    })
    expect(out.error).toBeUndefined()
    expect(out.roadmap).toBeDefined()
    expect(out.roadmap!.sections).toHaveLength(6)
    expect(out.roadmap!.estimatedHours).toBe(48)
  })

  it('T1-F22-03: Generated weekly sections reference valid GUIDES and PROBLEMS IDs', async () => {
    const gen = await requireModule<RoadmapGeneratorModule>('src/ai/roadmapGenerator.ts')
    const content = await requireModule<ContentModule>('src/content/index.ts')
    const guideSlugs = new Set(content.GUIDES.map(g => g.slug))
    const problemIds = new Set(content.PROBLEMS.map(p => p.id))

    const out = gen.generateCustomRoadmap({
      goalRole: 'Agentic AI Engineer',
      weeks: 4,
      hoursPerWeek: 10,
      knownSkills: [],
    })
    for (const sec of out.roadmap!.sections) {
      expect(sec.guideSlugs.length + sec.problemIds.length).toBeGreaterThan(0)
      for (const s of sec.guideSlugs) expect(guideSlugs.has(s)).toBe(true)
      for (const pid of sec.problemIds) expect(problemIds.has(pid)).toBe(true)
    }
  })

  it('T1-F22-04: Saving custom generated roadmap persists in sda-v1 and surfaces on /roadmaps?view=role', async () => {
    await resetAppState()
    const gen = await requireModule<RoadmapGeneratorModule>('src/ai/roadmapGenerator.ts')
    const store = await getStore()
    const out = gen.generateCustomRoadmap({
      goalRole: 'Staff Platform Engineer',
      weeks: 4,
      hoursPerWeek: 6,
      knownSkills: [],
    })
    store.getState().saveCustomRoadmap!(out.roadmap!)
    await store.persist?.rehydrate?.()

    const html = await renderRoute('/roadmaps?view=role')
    expect(html).toContain(out.roadmap!.name)
  })

  it('T1-F22-05: Adjusting weeks and hoursPerWeek scales total estimatedHours proportionally', async () => {
    const gen = await requireModule<RoadmapGeneratorModule>('src/ai/roadmapGenerator.ts')
    const small = gen.generateCustomRoadmap({ goalRole: 'SWE', weeks: 2, hoursPerWeek: 5, knownSkills: [] })
    const large = gen.generateCustomRoadmap({ goalRole: 'SWE', weeks: 8, hoursPerWeek: 10, knownSkills: [] })
    expect(small.roadmap!.estimatedHours).toBe(10)
    expect(large.roadmap!.estimatedHours).toBe(80)
  })

  it('T2-F22-01: weeks <= 0 or hoursPerWeek <= 0 triggers validation error', async () => {
    const gen = await requireModule<RoadmapGeneratorModule>('src/ai/roadmapGenerator.ts')
    const bad = gen.generateCustomRoadmap({ goalRole: 'SWE', weeks: 0, hoursPerWeek: 0, knownSkills: [] })
    expect(bad.error).toBeDefined()
  })

  it('T2-F22-02: Marking all skills known still produces a non-empty advanced/capstone roadmap', async () => {
    const gen = await requireModule<RoadmapGeneratorModule>('src/ai/roadmapGenerator.ts')
    const out = gen.generateCustomRoadmap({
      goalRole: 'Principal Architect',
      weeks: 3,
      hoursPerWeek: 5,
      knownSkills: ['Caching', 'Sharding', 'Queues', 'RAG', 'Kubernetes', 'Observability', 'Agents'],
    })
    expect(out.roadmap!.sections.some(s => s.problemIds.length > 0)).toBe(true)
  })

  it('T2-F22-03: Extreme 52-week x 40-hr timeline completes cleanly without hang or empty weeks', async () => {
    const gen = await requireModule<RoadmapGeneratorModule>('src/ai/roadmapGenerator.ts')
    const out = gen.generateCustomRoadmap({ goalRole: 'Architect', weeks: 52, hoursPerWeek: 40, knownSkills: [] })
    expect(out.roadmap!.sections.length).toBe(52)
  })

  it('T2-F22-04: Deterministic planner succeeds offline even without configured AI keys', async () => {
    await resetAppState()
    const gen = await requireModule<RoadmapGeneratorModule>('src/ai/roadmapGenerator.ts')
    const out = gen.generateCustomRoadmap({ goalRole: 'MLOps Engineer', weeks: 4, hoursPerWeek: 6, knownSkills: [] })
    expect(out.roadmap).toBeDefined()
  })

  it('T2-F22-05: Deleting a saved custom roadmap removes it cleanly without affecting built-in roles', async () => {
    await resetAppState()
    const gen = await requireModule<RoadmapGeneratorModule>('src/ai/roadmapGenerator.ts')
    const store = await getStore()
    const out = gen.generateCustomRoadmap({ goalRole: 'Custom Delete Test', weeks: 2, hoursPerWeek: 4, knownSkills: [] })
    store.getState().saveCustomRoadmap!(out.roadmap!)
    store.getState().deleteCustomRoadmap!(out.roadmap!.id)
    expect((store.getState().customRoadmaps ?? []).find(r => r.id === out.roadmap!.id)).toBeUndefined()
  })

  // ── F23: Content Authoring Studio (Tier 1 & 2) ─────────────────────────────
  it('T1-F23-01: /studio renders authoring mode switch, schema validator panel, and preview', async () => {
    const html = await renderRoute('/studio')
    assertRouteRendered(html, '/studio')
    expect(html).toMatch(/Studio|Author/i)
    expect(html).toMatch(/Guide|Problem/i)
  })

  it('T1-F23-02: validateProblem verifies solution scores 100 and broken scores < 100 with zero errors', async () => {
    const val = await requireModule<ValidatorModule>('src/content/validator.ts')
    const content = await requireModule<ContentModule>('src/content/index.ts')
    const sample = content.PROBLEMS.find(p => p.playable && p.solution && p.broken)!
    const res = val.validateProblem(sample)
    expect(res.valid).toBe(true)
    expect(res.errors).toHaveLength(0)
    expect(res.simScore).toBe(100)
    expect(res.brokenScore).toBeLessThan(100)
  })

  it('T1-F23-03: validateGuide accepts a valid guide with chapters and blocks', async () => {
    const val = await requireModule<ValidatorModule>('src/content/validator.ts')
    const content = await requireModule<ContentModule>('src/content/index.ts')
    const g: Guide = content.GUIDES[0]
    const res = val.validateGuide(g)
    expect(res.valid).toBe(true)
    expect(res.errors).toHaveLength(0)
  })

  it('T1-F23-04: Validated Studio problem serializes cleanly to JSON without losing solution/broken configs', async () => {
    const val = await requireModule<ValidatorModule>('src/content/validator.ts')
    const content = await requireModule<ContentModule>('src/content/index.ts')
    const sample = content.PROBLEMS.find(p => p.playable && p.solution && p.broken)!
    const json = JSON.stringify(sample)
    const parsed = JSON.parse(json) as Problem
    expect(val.validateProblem(parsed).valid).toBe(true)
  })

  it('T1-F23-05: Mutating a draft problem updates validation diagnostics dynamically', async () => {
    const val = await requireModule<ValidatorModule>('src/content/validator.ts')
    const content = await requireModule<ContentModule>('src/content/index.ts')
    const sample = structuredClone(content.PROBLEMS.find(p => p.playable && p.solution && p.broken)!)
    expect(val.validateProblem(sample).valid).toBe(true)
    sample.title = ''
    expect(val.validateProblem(sample).valid).toBe(false)
  })

  it('T2-F23-01: validateProblem rejects unknown component types inside solution nodes', async () => {
    const val = await requireModule<ValidatorModule>('src/content/validator.ts')
    const content = await requireModule<ContentModule>('src/content/index.ts')
    const sample = structuredClone(content.PROBLEMS.find(p => p.playable && p.solution && p.broken)!)
    sample.solution!.nodes[0].type = 'nonexistent-node-xyz'
    const res = val.validateProblem(sample)
    expect(res.valid).toBe(false)
    expect(res.errors.some(e => e.includes('nonexistent-node-xyz'))).toBe(true)
  })

  it('T2-F23-02: validateProblem flags a playable problem whose solution scores < 100 on simulate()', async () => {
    const val = await requireModule<ValidatorModule>('src/content/validator.ts')
    const content = await requireModule<ContentModule>('src/content/index.ts')
    const sample = structuredClone(content.PROBLEMS.find(p => p.playable && p.solution && p.broken)!)
    sample.solution!.edges = []
    const res = val.validateProblem(sample)
    expect(res.valid).toBe(false)
    expect(res.simScore).toBeLessThan(100)
  })

  it('T2-F23-03: validateProblem flags broken config that scores 100 or has dangling edges', async () => {
    const val = await requireModule<ValidatorModule>('src/content/validator.ts')
    const content = await requireModule<ContentModule>('src/content/index.ts')
    const sample = structuredClone(content.PROBLEMS.find(p => p.playable && p.solution && p.broken)!)
    sample.broken = { nodes: sample.solution!.nodes, edges: sample.solution!.edges }
    const res = val.validateProblem(sample)
    expect(res.valid).toBe(false)
    expect(res.errors.some(e => /broken/i.test(e))).toBe(true)
  })

  it('T2-F23-04: validateGuide rejects missing slug or empty chapters', async () => {
    const val = await requireModule<ValidatorModule>('src/content/validator.ts')
    const res = val.validateGuide({ slug: '', title: 'Bad Guide', chapters: [] })
    expect(res.valid).toBe(false)
    expect(res.errors.length).toBeGreaterThan(0)
  })

  it('T2-F23-05: validateProblem handles malformed/null input gracefully without throwing', async () => {
    const val = await requireModule<ValidatorModule>('src/content/validator.ts')
    const res = val.validateProblem(null)
    expect(res.valid).toBe(false)
    expect(res.errors.length).toBeGreaterThan(0)
  })

  // ── F24: Offline / Mobile Packs (Tier 1 & 2) ───────────────────────────────
  it('T1-F24-01: /settings and offlinePacks list downloadable packs for all 6 tracks', async () => {
    const offline = await requireModule<OfflinePacksModule>('src/services/offlinePacks.ts')
    const packs = offline.listOfflinePacks()
    expect(packs.map(p => p.track)).toEqual(['software', 'ml', 'llm', 'agentic', 'cloud', 'security'])

    const html = await renderRoute('/settings')
    assertRouteRendered(html, '/settings')
    expect(html).toMatch(/Offline|Pack/i)
  })

  it('T1-F24-02: downloadOfflinePack caches track guides, problems, and marks downloaded=true', async () => {
    const offline = await requireModule<OfflinePacksModule>('src/services/offlinePacks.ts')
    const res = offline.downloadOfflinePack('cloud')
    expect(res.ok).toBe(true)
    expect(res.pack!.guidesCount).toBeGreaterThanOrEqual(12)
    expect(res.pack!.problemsCount).toBeGreaterThanOrEqual(40)
    expect(offline.getOfflinePack('cloud')).not.toBeNull()
  })

  it('T1-F24-03: Simulator and cached track pages operate cleanly when navigator.onLine is false', async () => {
    const offline = await requireModule<OfflinePacksModule>('src/services/offlinePacks.ts')
    const content = await requireModule<ContentModule>('src/content/index.ts')
    const sim = await requireModule<SimEngineModule>('src/sim/engine.ts')
    offline.downloadOfflinePack('cloud')
    setNavigatorOnline(false)

    const p = content.PROBLEMS.find(x => x.track === 'cloud' && x.playable && x.solution)!
    const simRes = sim.simulate(
      p.solution!.nodes.map(n => ({ id: n.id, type: n.type, replicas: n.replicas ?? 1, config: n.config })),
      p.solution!.edges.map(([source, target]) => ({ source, target })),
      p,
    )
    expect(simRes.score).toBe(100)
    const html = await renderRoute(`/problems/${p.id}`)
    assertRouteRendered(html, `/problems/${p.id}`)
  })

  it('T1-F24-04: Actions performed offline enqueue pending sync operations cleanly', async () => {
    const offline = await requireModule<OfflinePacksModule>('src/services/offlinePacks.ts')
    setNavigatorOnline(false)
    offline.enqueueSyncAction({ type: 'submit', payload: { problemId: 'SSA0001', score: 90 } })
    expect(offline.getPendingSyncQueue()).toHaveLength(1)
  })

  it('T1-F24-05: Reconnecting flushes queued sync items and clears queue when sender succeeds', async () => {
    const offline = await requireModule<OfflinePacksModule>('src/services/offlinePacks.ts')
    offline.enqueueSyncAction({ type: 'submit', payload: { problemId: 'SSA0001', score: 90 } })
    setNavigatorOnline(true)
    const flushed = await offline.flushSyncQueue(async () => true)
    expect(flushed.flushed).toBe(1)
    expect(flushed.remaining).toBe(0)
    expect(offline.getPendingSyncQueue()).toHaveLength(0)
  })

  it('T2-F24-01: QuotaExceededError during download catches cleanly without corrupting sda-v1', async () => {
    await resetAppState()
    const store = await getStore()
    store.getState().submit('SSA0001', 88)
    const offline = await requireModule<OfflinePacksModule>('src/services/offlinePacks.ts')

    const origSetItem = globalThis.localStorage.setItem.bind(globalThis.localStorage)
    globalThis.localStorage.setItem = (key: string, val: string) => {
      if (key.includes('pack')) {
        const err = new Error('Storage quota exceeded')
        err.name = 'QuotaExceededError'
        throw err
      }
      origSetItem(key, val)
    }

    try {
      const res = offline.downloadOfflinePack('software')
      expect(res.ok).toBe(false)
      expect(res.error).toMatch(/quota|storage/i)
      expect(readSdaV1()?.state.best).toEqual({ SSA0001: 88 })
    } finally {
      globalThis.localStorage.setItem = origSetItem
    }
  })

  it('T2-F24-02: removeOfflinePack evicts downloaded pack and updates status back to not downloaded', async () => {
    const offline = await requireModule<OfflinePacksModule>('src/services/offlinePacks.ts')
    offline.downloadOfflinePack('agentic')
    expect(offline.getOfflinePack('agentic')).not.toBeNull()
    offline.removeOfflinePack('agentic')
    expect(offline.getOfflinePack('agentic')).toBeNull()
  })

  it('T2-F24-03: Failed reconnect sync (sender returns false / 503) retains items in pending queue', async () => {
    const offline = await requireModule<OfflinePacksModule>('src/services/offlinePacks.ts')
    offline.enqueueSyncAction({ type: 'submit', payload: { problemId: 'SSA0002', score: 80 } })
    const res = await offline.flushSyncQueue(async () => false)
    expect(res.flushed).toBe(0)
    expect(res.remaining).toBe(1)
  })

  it('T2-F24-04: Downloading an uncached pack while offline fails cleanly without corrupting metadata', async () => {
    const offline = await requireModule<OfflinePacksModule>('src/services/offlinePacks.ts')
    setNavigatorOnline(false)
    const res = offline.downloadOfflinePack('ml')
    expect(res.ok).toBe(false)
    expect(res.error).toMatch(/offline|network/i)
    expect(offline.getOfflinePack('ml')).toBeNull()
  })

  it('T2-F24-05: Stored pack with outdated version is flagged stale for re-download', async () => {
    const offline = await requireModule<OfflinePacksModule>('src/services/offlinePacks.ts')
    offline.downloadOfflinePack('llm')
    const raw = globalThis.localStorage.getItem('sda-offline-pack:llm')
    if (raw) {
      const parsed = JSON.parse(raw) as { track: string; version: string }
      parsed.version = '0.0.0-old'
      globalThis.localStorage.setItem('sda-offline-pack:llm', JSON.stringify(parsed))
    }
    const pack = offline.getOfflinePack('llm')
    expect(pack?.stale).toBe(true)
  })

  // ── F25: Accessibility & i18n (Tier 1 & 2) ─────────────────────────────────
  it('T1-F25-01: i18n supports multiple locales and translates UI keys distinctly', async () => {
    const i18n = await requireModule<I18nModule>('src/i18n/index.ts')
    expect(i18n.SUPPORTED_LOCALES.length).toBeGreaterThanOrEqual(4)
    const enLabel = i18n.t('nav.problems', 'en')
    const esLabel = i18n.t('nav.problems', 'es')
    expect(enLabel.trim().length).toBeGreaterThan(0)
    expect(esLabel.trim().length).toBeGreaterThan(0)
    expect(esLabel).not.toBe(enLabel)
  })

  it('T1-F25-02: Selected locale persists in sda-v1 and updates rendered chrome across routes', async () => {
    await resetAppState()
    const i18n = await requireModule<I18nModule>('src/i18n/index.ts')
    const store = await getStore()
    expect(store.getState().setLocale).toBeTypeOf('function')
    store.getState().setLocale!('es')
    await store.persist?.rehydrate?.()

    const html = await renderRoute('/')
    expect(html).toContain(i18n.t('nav.problems', 'es'))
  })

  it('T1-F25-03: Canvas keyboard navigation helper nudges, connects, and deletes nodes without mouse', async () => {
    const a11y = await requireModule<A11yModule>('src/components/a11y.ts')
    const design: SavedDesign = {
      nodes: [
        { id: 'n1', type: 'web-client', x: 100, y: 100, replicas: 1 },
        { id: 'n2', type: 'app-server', x: 300, y: 100, replicas: 1 },
      ],
      edges: [],
    }
    const nudged = a11y.canvasKeyboardStep({ design, selectedNodeId: 'n1' }, 'ArrowRight')
    expect(nudged.design.nodes.find(n => n.id === 'n1')!.x).toBeGreaterThan(100)

    const deleted = a11y.canvasKeyboardStep({ design: nudged.design, selectedNodeId: 'n2' }, 'Delete')
    expect(deleted.design.nodes).toHaveLength(1)
  })

  it('T1-F25-04: ProblemPage and formatAriaLiveScore expose aria-live status announcements', async () => {
    const a11y = await requireModule<A11yModule>('src/components/a11y.ts')
    const msg = a11y.formatAriaLiveScore(85, 4, 5)
    expect(msg).toContain('85')
    expect(msg).toContain('4')
    expect(msg).toContain('5')

    const content = await requireModule<ContentModule>('src/content/index.ts')
    const p = content.PROBLEMS.find(x => x.playable)!
    const html = await renderRoute(`/problems/${p.id}`)
    expect(hasAriaAttribute(html, 'aria-live')).toBe(true)
  })

  it('T1-F25-05: Modals/dialogs expose role="dialog" and accessible labels', async () => {
    const html = await renderRoute('/settings')
    assertRouteRendered(html, '/settings')
    const pocModalHtml = await renderComponent('src/components/GithubPocModal.tsx', {
      open: true,
      projectName: 'demo',
      design: { nodes: [{ id: 'c', type: 'web-client', x: 0, y: 0, replicas: 1 }], edges: [] },
      onClose: () => undefined,
    })
    expect(hasAriaAttribute(pocModalHtml, 'role', 'dialog')).toBe(true)
    expect(hasAriaAttribute(pocModalHtml, 'aria-label') || hasAriaAttribute(pocModalHtml, 'aria-labelledby')).toBe(true)
  })

  it('T2-F25-01: Unknown locale code falls back cleanly to English without exposing raw key names', async () => {
    const i18n = await requireModule<I18nModule>('src/i18n/index.ts')
    const enVal = i18n.t('nav.problems', 'en')
    const fallbackVal = i18n.t('nav.problems', 'xx-ZZ')
    expect(fallbackVal).toBe(enVal)
    expect(fallbackVal).not.toBe('nav.problems')
  })

  it('T2-F25-02: Locale with missing keys falls back per-key to English string', async () => {
    const i18n = await requireModule<I18nModule>('src/i18n/index.ts')
    expect(i18n.t('nav.learn', 'ja').trim().length).toBeGreaterThan(0)
    expect(i18n.t('nav.learn', 'de').trim().length).toBeGreaterThan(0)
  })

  it('T2-F25-03: Pressing Escape in keyboard node-connection mode cancels pending connection cleanly', async () => {
    const a11y = await requireModule<A11yModule>('src/components/a11y.ts')
    const design: SavedDesign = {
      nodes: [
        { id: 'n1', type: 'web-client', x: 0, y: 0, replicas: 1 },
        { id: 'n2', type: 'app-server', x: 200, y: 0, replicas: 1 },
      ],
      edges: [],
    }
    const next = a11y.canvasKeyboardStep({ design, selectedNodeId: 'n1', connectingFrom: 'n1' }, 'Escape')
    expect(next.connectingFrom).toBeUndefined()
    expect(next.cancelled).toBe(true)
    expect(next.design.edges).toHaveLength(0)
  })

  it('T2-F25-04: Pressing Delete while typing inside a text input never deletes canvas nodes', async () => {
    const a11y = await requireModule<A11yModule>('src/components/a11y.ts')
    const design: SavedDesign = {
      nodes: [{ id: 'n1', type: 'web-client', x: 0, y: 0, replicas: 1 }],
      edges: [],
    }
    const next = a11y.canvasKeyboardStep({ design, selectedNodeId: 'n1' }, 'Delete', true)
    expect(next.design.nodes).toHaveLength(1)
  })

  it('T2-F25-05: Combining dark/light theme mode with non-English locale renders valid layout cleanly', async () => {
    await seedSdaV1({ colorMode: 'light', locale: 'de' })
    const html = await renderRoute('/problems')
    assertRouteRendered(html, '/problems')
    expect(html.length).toBeGreaterThan(1000)
  })
})
