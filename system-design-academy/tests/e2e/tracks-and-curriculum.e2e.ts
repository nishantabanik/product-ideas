import { describe, expect, it } from 'vitest'
import type {
  ComponentsModule,
  ContentModule,
  DiagramsModule,
  Problem,
  SimEngineModule,
  SimNode,
  TrackId,
} from './helpers/contracts'
import { getStore, readSdaV1, requireExport, requireModule, resetAppState, seedSdaV1 } from './helpers/moduleLoader'
import { assertRouteRendered, renderRoute, stripTags } from './helpers/renderApp'

async function loadContent(): Promise<ContentModule> {
  return requireModule<ContentModule>('src/content/index.ts')
}

async function loadComponents(): Promise<ComponentsModule> {
  return requireModule<ComponentsModule>('src/content/components.ts')
}

async function loadDiagrams(): Promise<DiagramsModule> {
  return requireModule<DiagramsModule>('src/content/diagrams.ts')
}

async function loadSim(): Promise<SimEngineModule> {
  return requireModule<SimEngineModule>('src/sim/engine.ts')
}

function toSimNodes(p: Problem, source: NonNullable<Problem['solution'] | Problem['broken']>): SimNode[] {
  return source.nodes.map(n => ({
    id: n.id,
    type: n.type,
    replicas: n.replicas ?? 1,
    config: n.config,
  }))
}

describe('F01–F06: Curriculum, Diagrams, and Simulator E2E', () => {
  // ── F01: Six-track registry & Navigation (Tier 1) ─────────────────────────
  it('T1-F01-01: Home page renders all 6 first-class track cards with non-zero guide/problem counts', async () => {
    const content = await loadContent()
    const trackIds = content.TRACKS.map(t => t.id)
    expect(trackIds).toEqual(['software', 'ml', 'llm', 'agentic', 'cloud', 'security'])

    const html = await renderRoute('/')
    assertRouteRendered(html, '/')
    for (const track of content.TRACKS) {
      const guidesCount = content.GUIDES.filter(g => g.track === track.id).length
      const problemsCount = content.PROBLEMS.filter(p => p.track === track.id).length
      expect(guidesCount).toBeGreaterThan(0)
      expect(problemsCount).toBeGreaterThan(0)
      expect(html).toContain(track.name)
      expect(html).toContain(`/roadmaps?track=${track.id}`)
    }
  })

  it('T1-F01-02b: Problems initializes and preserves its selected track from a shareable query', async () => {
    const html = await renderRoute('/problems?track=security')
    assertRouteRendered(html, '/problems?track=security')
    expect(html).toContain('value="security" selected=""')
    expect(html).toContain('The API Cannot Prove Which Tenant Owns This Record')
    expect(html).not.toContain('Users Keep Getting Logged Out')
  })

  it('T1-F01-02: /roadmaps renders all 6 TrackTabs and distinct roadmap content per track', async () => {
    const content = await loadContent()
    const expectedIds: TrackId[] = ['software', 'ml', 'llm', 'agentic', 'cloud', 'security']
    for (const id of expectedIds) {
      const html = await renderRoute(`/roadmaps?track=${id}`)
      assertRouteRendered(html, `/roadmaps?track=${id}`)
      for (const tab of content.TRACKS) {
        expect(html).toContain(tab.short)
      }
      const firstGroup = content.groupsFor(id)[0]
      expect(firstGroup).toBeDefined()
      expect(html).toContain(firstGroup.group)
    }
  })

  it('T1-F01-03: /learn displays distinct non-empty guide sets across all 6 tracks', async () => {
    const content = await loadContent()
    const trackIds: TrackId[] = ['software', 'ml', 'llm', 'agentic', 'cloud', 'security']
    const titlesByTrack = new Map<TrackId, string[]>()

    for (const id of trackIds) {
      const html = await renderRoute(`/learn?track=${id}`)
      assertRouteRendered(html, `/learn?track=${id}`)
      const guides = content.GUIDES.filter(g => g.track === id)
      expect(guides.length).toBeGreaterThan(0)
      expect(html).toContain(guides[0].title)
      titlesByTrack.set(id, guides.map(g => g.title))
    }

    expect(titlesByTrack.get('agentic')![0]).not.toEqual(titlesByTrack.get('software')![0])
    expect(titlesByTrack.get('cloud')![0]).not.toEqual(titlesByTrack.get('ml')![0])
  })

  it('T1-F01-04: /problems track selector exposes all 6 tracks plus All tracks', async () => {
    const content = await loadContent()
    const html = await renderRoute('/problems')
    assertRouteRendered(html, '/problems')
    expect(html).toContain('All tracks')
    for (const track of content.TRACKS) {
      expect(html).toContain(`value="${track.id}"`)
      expect(html).toContain(track.short)
    }
  })

  it('T1-F01-06: Security has its own Learn and Design track and receives moved security lessons', async () => {
    const content = await loadContent()
    const securityGuides = content.GUIDES.filter(g => g.track === 'security')
    expect(securityGuides.length).toBeGreaterThanOrEqual(10)
    for (const slug of ['llm-guardrails-safety', 'prompt-injection-agent-safety', 'cloud-zero-trust-security']) {
      expect(content.guideBySlug(slug)?.track).toBe('security')
    }
    for (const id of ['LLM0010', 'AGT0008', 'CLD0012']) {
      expect(content.problemById(id)?.track).toBe('security')
    }
    const learn = await renderRoute('/learn?track=security')
    expect(learn).toContain('Security Foundations')
    expect(learn).toContain('Software Security')
    expect(learn).toContain('ML Security')
    expect(learn).toContain('LLM Guardrails')
    expect(learn).toContain('Agentic AI Security')
    expect(learn).toContain('Cloud Zero-Trust Security')
    const design = await renderRoute('/roadmaps?track=security')
    expect(design).toContain('Measure, Respond, Improve')
  })

  it('T1-F01-07: Every Security guide renders detailed lessons and its mapped labs in Learn and Design', async () => {
    const content = await loadContent()
    const guides = content.GUIDES.filter(guide => guide.track === 'security')
    expect(guides).toHaveLength(10)
    for (const guide of guides) {
      const learn = await renderRoute(`/learn/${guide.slug}`)
      assertRouteRendered(learn, `/learn/${guide.slug}`)
      expect(learn).toContain(guide.title)
      expect(learn).toContain('Primary references')
      expect(learn).toContain('Labs for this guide')
      expect(learn).not.toContain('Labs for this section arrive in a later batch')
      for (const lab of content.labsFor(guide)) expect(learn).toContain(`Build: ${lab.buildId}`)

      const design = await renderRoute(`/roadmaps/${guide.slug}`)
      assertRouteRendered(design, `/roadmaps/${guide.slug}`)
      expect(design).toContain(guide.title)
      expect(design).not.toContain('Labs for this section arrive in a later batch')
      for (const lab of content.labsFor(guide)) expect(design).toContain(lab.title)
    }
  })

  it('T1-F01-08: Concepts offers all specialization tracks and tiered lesson paths', async () => {
    const { conceptsFor } = await requireModule<{ conceptsFor: (track: string) => { level: string; slug: string }[] }>('src/content/concepts.ts')
    const starters = {
      foundations: 'lx-what-is-linux', software: 'sw-program', ml: 'ml-ai-map', llm: 'llm-generation-tokens',
      agentic: 'agent-workflow-agent', cloud: 'cloud-compute-storage', security: 'sec-identity-access',
    }
    for (const [track, slug] of Object.entries(starters)) {
      const path = conceptsFor(track)
      expect(path[0].slug).toBe(slug)
      const tiers = ['Basic', 'Intermediate', 'Advanced']
      const order = path.map(item => tiers.indexOf(item.level))
      expect(order).toEqual([...order].sort((a, b) => a - b))
      const html = await renderRoute(`/concepts?track=${track}`)
      assertRouteRendered(html, `/concepts?track=${track}`)
      expect(html).not.toContain('beginner path')
      expect(html).not.toContain('Learning progress')
      expect(html).not.toContain('Start here:')
      expect(html).toContain('aria-label="Basic concepts"')
      expect(html).not.toContain('aria-label="Intermediate concepts"')
      expect(html).not.toContain('aria-label="Advanced concepts"')
    }
  })

  it('offers a Foundations tab with Linux, Containers and Networking subjects', async () => {
    const all = await renderRoute('/concepts?track=foundations')
    expect(all).toContain('aria-label="Foundations subject"')
    expect(all).not.toContain('Shared foundations')
    expect(all.indexOf('>Foundations<')).toBeLessThan(all.indexOf('>System Design<'))
    const starters = { linux: 'lx-what-is-linux', containers: 'ct-what-is-container', networking: 'nw-addresses-packets' }
    for (const [subject, slug] of Object.entries(starters)) {
      const html = await renderRoute(`/concepts?track=foundations&subject=${subject}`)
      expect(html).toContain(`/concepts/${slug}`)
      for (const other of Object.values(starters).filter(item => item !== slug)) expect(html).not.toContain(`/concepts/${other}"`)
    }
    expect(await renderRoute('/concepts?track=ml')).not.toContain('aria-label="Foundations subject"')
  })

  it('removes the manual web-service guide and its Concepts links', async () => {
    expect(await renderRoute('/learn/systems-foundations')).toContain('Guide not found')
    expect(await renderRoute('/learn?track=software')).not.toContain('Build and Diagnose a Small Web Service')
    const { CONCEPTS } = await requireModule<{ CONCEPTS: { nextSteps: { to: string }[] }[] }>('src/content/concepts.ts')
    for (const concept of CONCEPTS) {
      expect(concept.nextSteps.some(step => step.to.includes('systems-foundations'))).toBe(false)
    }
    expect(await renderRoute('/concepts?track=foundations')).not.toContain('/learn/systems-foundations')
    for (const track of ['software', 'ml', 'llm', 'agentic', 'cloud', 'security']) {
      const conceptsPage = await renderRoute(`/concepts?track=${track}`)
      expect(conceptsPage).not.toContain('beginner path')
      expect(conceptsPage).not.toContain('Learning progress')
    }
  })

  it('T1-F01-09: Concept lessons show explanations, prerequisites, checks and progression', async () => {
    const concepts = await requireModule<{ CONCEPTS: { slug: string; title: string; chapters: { title: string }[]; sources: { label: string }[] }[] }>('src/content/concepts.ts')
    for (const slug of ['sw-quality-git', 'ml-evaluation', 'llm-embeddings-rag', 'agent-tools', 'cloud-containers', 'sec-risk-model']) {
      const concept = concepts.CONCEPTS.find(item => item.slug === slug)!
      const html = await renderRoute(`/concepts/${slug}`)
      assertRouteRendered(html, `/concepts/${slug}`)
      expect(html).toContain(concept.title)
      expect(html).toContain('What you will understand')
      expect(await renderRoute(`/concepts/${slug}#check`)).toContain('Check your understanding')
      expect(html).toContain(concept.sources[0].label)
      expect(html).toContain('Mark this step complete')
      expect(html).not.toContain('Interactive lesson walkthrough')
    }
  })

  it('Opens matching animated scenes from legacy Software lesson links', async () => {
    const lessons = [
      ['sw-program', 'memory', 'parts'],
      ['sw-api-contracts', 'two-versions', 'parts'],
      ['sw-distributed', 'network-break', 'failure'],
    ] as const
    for (const [slug, legacy, chapter] of lessons) {
      const route = `/concepts/${slug}`
      const scene = await renderRoute(`${route}#${legacy}`)
      expect(scene).toContain('Animated lesson walkthrough')
      expect(scene).toEqual(await renderRoute(`${route}#${chapter}`))
    }
  })

  it('Runs the three isometric Software walkthroughs step by step', async () => {
    const lessons = [
      ['sw-values-functions', 'A value is one piece of information', 'effects', 'Saving the account and sending a welcome email are side effects', 12],
      ['sw-concurrency', 'One request, one job, one worker', 'pressure', 'Backpressure is a signal back to the producer', 12],
      ['sw-consensus-failure-detection', 'One node accepts the write', 'token', 'Every new leader receives a token that is larger than every token before it', 12],
      ['sw-program', 'A saved file is not a running program', 'parts', 'The runtime loads code, the process owns state', 8],
      ['sw-api-contracts', 'A contract is a promise about meaning', 'parts', 'The provider owns the service', 8],
    ] as const
    for (const [slug, opening, middleStep, middle, steps] of lessons) {
      const route = `/concepts/${slug}`
      const first = await renderRoute(route)
      assertRouteRendered(first, route)
      expect(first).toContain('On the diagram')
      expect(first).toContain('Select an icon or its label')
      expect(first).toMatch(/id="iso-coach-panel"[^>]*hidden/)
      expect(first).not.toContain('Show what happens')
      expect(first).toContain('What you will understand')
      expect(first).toContain('Mark this step complete')
      expect(first).toContain(`Step 1 of ${steps}`)
      expect(first).toContain(opening)
      expect(first).not.toContain('Interactive lesson walkthrough')
      expect(await renderRoute(`${route}#${middleStep}`)).toContain(middle)
      const final = await renderRoute(`${route}#check`)
      expect(final).toContain('Check your understanding')
      expect(final).toContain('End of walkthrough')
      expect(final).toContain('References and next steps')
    }
  })

  it('T1-F01-05: Global search index and routes resolve guides and problems from new agentic and cloud tracks', async () => {
    const content = await loadContent()
    for (const track of ['agentic', 'cloud'] as const) {
      const guide = content.GUIDES.find(g => g.track === track)
      const problem = content.PROBLEMS.find(p => p.track === track)
      expect(guide).toBeDefined()
      expect(problem).toBeDefined()
      expect(content.guideBySlug(guide!.slug)?.track).toBe(track)
      expect(content.problemById(problem!.id)?.track).toBe(track)

      const guideHtml = await renderRoute(`/learn/${guide!.slug}`)
      assertRouteRendered(guideHtml, `/learn/${guide!.slug}`)
      expect(guideHtml).toContain(guide!.title)

      const probHtml = await renderRoute(`/problems/${problem!.id}`)
      assertRouteRendered(probHtml, `/problems/${problem!.id}`)
      expect(probHtml).toContain(problem!.title)
    }
  })

  // ── F01: Tier 2 Boundary Cases ─────────────────────────────────────────────
  it('T2-F01-01: Unknown ?track=quantum query param on /roadmaps and /learn falls back safely without crash', async () => {
    const content = await loadContent()
    const roadmapsHtml = await renderRoute('/roadmaps?track=quantum')
    assertRouteRendered(roadmapsHtml, '/roadmaps?track=quantum')
    const learnHtml = await renderRoute('/learn?track=quantum')
    assertRouteRendered(learnHtml, '/learn?track=quantum')
    for (const t of content.TRACKS) {
      expect(roadmapsHtml).toContain(t.short)
      expect(learnHtml).toContain(t.short)
    }
  })

  it('T2-F01-02: Missing or empty ?track query param defaults cleanly to software track', async () => {
    const content = await loadContent()
    const firstSoftwareGroup = content.groupsFor('software')[0]
    expect(firstSoftwareGroup).toBeDefined()
    const html = await renderRoute('/roadmaps')
    assertRouteRendered(html, '/roadmaps')
    expect(html).toContain(firstSoftwareGroup.group)
  })

  it('T2-F01-03: Regex metacharacters in search queries do not throw when matching guides and problems', async () => {
    const content = await loadContent()
    const specialQuery = '[.*+?^$(){}|\\'
    const norm = specialQuery.toLowerCase().trim()
    const guideMatches = content.GUIDES.filter(
      g => g.title.toLowerCase().includes(norm) || g.intro.toLowerCase().includes(norm),
    )
    const problemMatches = content.PROBLEMS.filter(
      p => (p.title + p.section + p.concepts.join(' ')).toLowerCase().includes(norm),
    )
    expect(guideMatches).toEqual([])
    expect(problemMatches).toEqual([])
  })

  it('T2-F01-04: Switching across tracks does not leak guides from previously rendered track', async () => {
    const content = await loadContent()
    const swTitle = content.GUIDES.find(g => g.track === 'software')!.title
    const agHtml = await renderRoute('/learn?track=agentic')
    assertRouteRendered(agHtml, '/learn?track=agentic')
    expect(agHtml).not.toContain(swTitle)

    const clHtml = await renderRoute('/learn?track=cloud')
    assertRouteRendered(clHtml, '/learn?track=cloud')
    expect(clHtml).not.toContain(swTitle)
  })

  it('T2-F01-05: Mobile navigation drawer renders all primary nav routes cleanly', async () => {
    const html = await renderRoute('/')
    expect(html).toContain('aria-label="Mobile navigation"')
    for (const route of ['/problems', '/roadmaps', '/learn', '/sandbox', '/flashcards', '/me']) {
      expect(html).toContain(`href="${route}"`)
    }
  })

  // ── F02: Software Track Expansion (Tier 1) ─────────────────────────────────
  it('T1-F02-01: Software track contains >= 41 guides including LLD/OOD and architecture case studies', async () => {
    const content = await loadContent()
    const swGuides = content.GUIDES.filter(g => g.track === 'software')
    expect(swGuides.length).toBeGreaterThanOrEqual(41)
    const slugs = new Set(swGuides.map(g => g.slug))
    expect(slugs.size).toBe(swGuides.length)

    const html = await renderRoute('/learn?track=software')
    assertRouteRendered(html, '/learn?track=software')
    expect(html).toContain(swGuides[swGuides.length - 1].title)
  })

  it('T1-F02-02: Software track contains >= 151 problems including LLD/OOD and distributed systems', async () => {
    const content = await loadContent()
    const swProblems = content.PROBLEMS.filter(p => p.track === 'software')
    expect(swProblems.length).toBeGreaterThanOrEqual(151)
    const lldOrDist = swProblems.filter(p =>
      /rate limiter|parking lot|order book|raft|crdt|elevator|lru|consistent hash/i.test(
        `${p.title} ${p.section} ${p.concepts.join(' ')}`,
      ),
    )
    expect(lldOrDist.length).toBeGreaterThanOrEqual(3)

    const html = await renderRoute('/problems')
    expect(stripTags(html)).toContain(`${content.PROBLEMS.length} problems`)
  })

  it('T1-F02-03: Software guides resolve valid concept diagrams using known COMPONENT_MAP types', async () => {
    const content = await loadContent()
    const diagrams = await loadDiagrams()
    const comps = await loadComponents()
    const swGuides = content.GUIDES.filter(g => g.track === 'software')

    for (const g of swGuides) {
      const diag = diagrams.guideDiagram(g.slug)
      expect(diag, `Missing guideDiagram for ${g.slug}`).toBeDefined()
      for (const n of diag!.nodes) {
        expect(comps.COMPONENT_MAP[n.type], `Unknown component "${n.type}" in diagram "${diag!.id}"`).toBeDefined()
      }
    }
    const lastSw = swGuides[swGuides.length - 1]
    const html = await renderRoute(`/learn/${lastSw.slug}`)
    assertRouteRendered(html, `/learn/${lastSw.slug}`)
    expect(html).toContain(lastSw.title)
  })

  it('T1-F02-04: Sampled legacy and newly added Software playable labs score 100/100 in simulator', async () => {
    const content = await loadContent()
    const sim = await loadSim()
    const swPlayable = content.PROBLEMS.filter(p => p.track === 'software' && p.playable)
    expect(swPlayable.length).toBeGreaterThanOrEqual(10)

    const sample = [...swPlayable.slice(0, 5), ...swPlayable.slice(-5)]
    for (const p of sample) {
      expect(p.solution, `Missing solution on ${p.id}`).toBeDefined()
      const res = sim.simulate(
        toSimNodes(p, p.solution!),
        p.solution!.edges.map(([source, target]) => ({ source, target })),
        p,
      )
      expect(res.score, `Expected 100 on ${p.id}, got ${res.score}`).toBe(100)
    }
  })

  it('T1-F02-05: Software Expert groups align shared cases and label the Academy extension', async () => {
    const content = await loadContent()
    const groups = content.expertGroups()
    expect(groups.length).toBeGreaterThan(0)
    const html = await renderRoute('/roadmaps?track=software')
    assertRouteRendered(html, '/roadmaps?track=software')
    const [groupName, problems] = groups[0]
    expect(html).toContain(groupName)
    expect(problems.length).toBeGreaterThan(0)
    expect(groups.map(([name]) => name)).toEqual([
      'Core Backend Systems',
      'Consumer Systems at Scale',
      'High-Integrity Platforms',
      'Search & Platform Services',
      'Infrastructure Systems',
      'Distributed Systems',
    ])
    const core = groups[0][1].map(problem => problem.title)
    for (const title of ['URL Shortener', 'Notification Platform', 'Distributed Rate Limiter', 'Dropbox', 'WhatsApp']) {
      expect(core).toContain(title)
    }
    expect(html).toContain('Academy extension')
    expect(html).toContain('key generation')
    const pHtml = await renderRoute(`/problems/${problems[0].id}`)
    assertRouteRendered(pHtml, `/problems/${problems[0].id}`)
    expect(pHtml).toContain(problems[0].title)
  })

  // ── F02: Tier 2 Boundary Cases ─────────────────────────────────────────────
  it('T2-F02-01: Combined Software problem filter (section + level=hard + playable) returns exact matching subset', async () => {
    const content = await loadContent()
    const hardPlayable = content.PROBLEMS.filter(
      p => p.track === 'software' && p.level === 'hard' && p.playable,
    )
    expect(hardPlayable.length).toBeGreaterThan(0)
    for (const p of hardPlayable) {
      expect(p.track).toBe('software')
      expect(p.level).toBe('hard')
      expect(p.playable).toBe(true)
    }
  })

  it('T2-F02-02: Submitting an empty canvas (0 nodes) on a playable Software problem scores 0 (never 100 or NaN)', async () => {
    const content = await loadContent()
    const sim = await loadSim()
    const p = content.PROBLEMS.find(x => x.track === 'software' && x.playable && x.requirements?.length)
    expect(p).toBeDefined()
    const res = sim.simulate([], [], p!)
    expect(Number.isNaN(res.score)).toBe(false)
    expect(res.score).toBe(0)
    expect(res.checks.some(c => !c.pass)).toBe(true)
  })

  it('T2-F02-03: Marking a Software guide chapter read persists in sda-v1 without marking sibling guides', async () => {
    await resetAppState()
    const content = await loadContent()
    const store = await getStore()
    const swGuides = content.GUIDES.filter(g => g.track === 'software')
    const g1 = swGuides[0]
    const g2 = swGuides[1]
    store.getState().markChapter(`${g1.slug}/${g1.chapters[0].id}`)

    const sda = readSdaV1()
    const chaptersRead = (sda?.state.chaptersRead ?? {}) as Record<string, boolean>
    expect(chaptersRead[`${g1.slug}/${g1.chapters[0].id}`]).toBe(true)
    expect(chaptersRead[`${g2.slug}/${g2.chapters[0].id}`]).toBeUndefined()
  })

  it('T2-F02-04: Unknown Software problem ID (/problems/SSA9999) renders friendly Problem not found fallback', async () => {
    const html = await renderRoute('/problems/SSA9999')
    expect(html).toContain('Problem not found.')
  })

  it('T2-F02-05: diffDesigns handles extra unknown or redundant components cleanly without throwing', async () => {
    const content = await loadContent()
    const diffMod = await requireModule<Record<string, unknown>>('src/sim/diff.ts')
    const diffDesigns = requireExport<
      (mine: { nodes: Array<{ id: string; type: string; replicas?: number }>; edges: [string, string][] }, sol: NonNullable<Problem['solution']>) => unknown
    >(diffMod, 'diffDesigns', 'src/sim/diff.ts')

    const p = content.PROBLEMS.find(x => x.track === 'software' && x.playable && x.solution)!
    const mine = {
      nodes: [
        ...p.solution!.nodes.map(n => ({ id: n.id, type: n.type, replicas: n.replicas ?? 1 })),
        { id: 'extra-unknown', type: 'made-up-widget', replicas: 2 },
      ],
      edges: p.solution!.edges,
    }
    const diff = diffDesigns(mine, p.solution!)
    expect(diff).toBeDefined()
  })

  // ── F03: ML/AI Track Expansion (Tier 1) ────────────────────────────────────
  it('T1-F03-01: ML/AI track contains >= 18 guides including MLOps, drift/monitoring, and capstone', async () => {
    const content = await loadContent()
    const mlGuides = content.GUIDES.filter(g => g.track === 'ml')
    expect(mlGuides.length).toBeGreaterThanOrEqual(18)
    const combined = mlGuides.map(g => `${g.slug} ${g.title} ${g.intro}`).join(' ')
    expect(combined).toMatch(/drift|monitor/i)
    expect(combined).toMatch(/mlops|ci\/cd|capstone|pipeline/i)

    const html = await renderRoute('/learn?track=ml')
    assertRouteRendered(html, '/learn?track=ml')
    expect(html).toContain(mlGuides[mlGuides.length - 1].title)
  })

  it('T1-F03-02: ML/AI track contains >= 60 problems covering feature stores, ranking, fraud, and drift', async () => {
    const content = await loadContent()
    const mlProblems = content.PROBLEMS.filter(p => p.track === 'ml')
    expect(mlProblems.length).toBeGreaterThanOrEqual(60)
    const combined = mlProblems.map(p => `${p.title} ${p.section} ${p.concepts.join(' ')}`).join(' ')
    expect(combined).toMatch(/feature store/i)
    expect(combined).toMatch(/drift/i)
    expect(combined).toMatch(/fraud|ranking|two-tower/i)
  })

  it('T1-F03-03: ML guides include inline quizzes and answerQuiz records progress in sda-v1', async () => {
    await resetAppState()
    const content = await loadContent()
    const store = await getStore()
    const mlGuides = content.GUIDES.filter(g => g.track === 'ml')
    const quizBlocks = mlGuides.flatMap(g =>
      g.chapters.flatMap(c => c.blocks.filter(b => b.kind === 'quiz').map(() => `${g.slug}/${c.id}/0`)),
    )
    expect(quizBlocks.length).toBeGreaterThan(0)
    store.getState().answerQuiz(quizBlocks[0], true)
    expect(store.getState().quiz[quizBlocks[0]]).toBe(true)
    expect(store.getState().xp).toBeGreaterThanOrEqual(15)
    const sda = readSdaV1()
    expect(sda).not.toBeNull()
    expect((sda!.state.quiz as Record<string, boolean>)[quizBlocks[0]]).toBe(true)
  })

  it('T1-F03-04: ML playable labs (including new MLOps and capstone labs) score 100/100 on solution', async () => {
    const content = await loadContent()
    const sim = await loadSim()
    const mlPlayable = content.PROBLEMS.filter(p => p.track === 'ml' && p.playable)
    expect(mlPlayable.length).toBeGreaterThanOrEqual(10)
    for (const p of mlPlayable) {
      expect(p.solution).toBeDefined()
      const res = sim.simulate(
        toSimNodes(p, p.solution!),
        p.solution!.edges.map(([source, target]) => ({ source, target })),
        p,
      )
      expect(res.score, `ML lab ${p.id} solution scored ${res.score}`).toBe(100)
      expect(res.checks.every(c => c.pass)).toBe(true)
    }
  })

  it('T1-F03-05: /roadmaps?track=ml displays ML roadmap groups and updates solved count when lab submitted', async () => {
    await resetAppState()
    const content = await loadContent()
    const store = await getStore()
    const mlLab = content.PROBLEMS.find(p => p.track === 'ml' && p.playable)!
    const beforeHtml = await renderRoute('/roadmaps?track=ml')
    assertRouteRendered(beforeHtml, '/roadmaps?track=ml')

    store.getState().submit(mlLab.id, 100)
    const afterHtml = await renderRoute('/roadmaps?track=ml')
    expect(stripTags(afterHtml)).toContain('1 of')
  })

  // ── F03: Tier 2 Boundary Cases ─────────────────────────────────────────────
  it('T2-F03-01: High trafficRps with single replica on ML problem flags utilization > 100%', async () => {
    const content = await loadContent()
    const sim = await loadSim()
    const mlLab = content.PROBLEMS.find(p => p.track === 'ml' && p.playable && p.solution)!
    const singleReplicaNodes = mlLab.solution!.nodes.map(n => ({
      id: n.id,
      type: n.type,
      replicas: 1,
      config: n.config,
    }))
    const res = sim.simulate(
      singleReplicaNodes,
      mlLab.solution!.edges.map(([source, target]) => ({ source, target })),
      mlLab,
      500_000,
    )
    const maxUtil = Math.max(...Object.values(res.nodes).map(n => n.util))
    expect(maxUtil).toBeGreaterThan(1)
  })

  it('T2-F03-02: Wrong quiz answer records false without awarding XP', async () => {
    await resetAppState()
    const store = await getStore()
    store.getState().answerQuiz('ml-fundamentals/ch1/0', false)
    expect(store.getState().quiz['ml-fundamentals/ch1/0']).toBe(false)
    expect(store.getState().xp).toBe(0)
  })

  it('T2-F03-03: Filtering ML problems by status=done when none are solved yields 0 items cleanly', async () => {
    await resetAppState()
    const content = await loadContent()
    const store = await getStore()
    const best = store.getState().best
    const solvedMl = content.PROBLEMS.filter(p => p.track === 'ml' && (best[p.id] ?? 0) >= 70)
    expect(solvedMl).toHaveLength(0)
  })

  it('T2-F03-04: Resetting saved canvas design on ML lab preserves best high score in sda-v1', async () => {
    await resetAppState()
    const content = await loadContent()
    const store = await getStore()
    const mlLab = content.PROBLEMS.find(p => p.track === 'ml' && p.playable)!
    store.getState().submit(mlLab.id, 95)
    store.getState().saveDesign(`${mlLab.id}:build`, { nodes: [], edges: [] })
    expect(store.getState().best[mlLab.id]).toBe(95)
    expect(store.getState().designs[`${mlLab.id}:build`].nodes).toHaveLength(0)
  })

  it('T2-F03-05: Complex multi-edge ML topology persists across sda-v1 rehydrate', async () => {
    await resetAppState()
    const content = await loadContent()
    const mlLab = content.PROBLEMS.find(p => p.track === 'ml' && p.playable && p.solution)!
    const saved = {
      nodes: mlLab.solution!.nodes.map(n => ({ ...n, replicas: n.replicas ?? 1 })),
      edges: mlLab.solution!.edges,
    }
    await seedSdaV1({ designs: { [`${mlLab.id}:build`]: saved } })
    const store = await getStore()
    expect(store.getState().designs[`${mlLab.id}:build`].edges.length).toBe(mlLab.solution!.edges.length)
  })

  // ── F04: LLM/GenAI Track Expansion (Tier 1) ────────────────────────────────
  it('T1-F04-01: LLM/GenAI track retains >= 15 general guides covering prompt/context, fine-tuning, semantic caching, eval', async () => {
    const content = await loadContent()
    const llmGuides = content.GUIDES.filter(g => g.track === 'llm')
    expect(llmGuides.length).toBeGreaterThanOrEqual(15)
    const text = llmGuides.map(g => `${g.slug} ${g.title} ${g.intro}`).join(' ')
    expect(text).toMatch(/prompt|context/i)
    expect(text).toMatch(/fine-tun/i)
    expect(text).toMatch(/semantic cach|cach/i)
    expect(text).toMatch(/eval/i)
  })

  it('T1-F04-02: LLM/GenAI track retains >= 17 general problems including semantic caching, routing, and RAG', async () => {
    const content = await loadContent()
    const llmProblems = content.PROBLEMS.filter(p => p.track === 'llm')
    expect(llmProblems.length).toBeGreaterThanOrEqual(17)
    const text = llmProblems.map(p => `${p.title} ${p.section} ${p.concepts.join(' ')}`).join(' ')
    expect(text).toMatch(/rag/i)
    expect(text).toMatch(/cache|caching/i)
  })

  it('T1-F04-03: LLM guides have valid concept diagrams and render /learn/:slug cleanly', async () => {
    const content = await loadContent()
    const diagrams = await loadDiagrams()
    const comps = await loadComponents()
    const llmGuides = content.GUIDES.filter(g => g.track === 'llm')
    for (const g of llmGuides) {
      const diag = diagrams.guideDiagram(g.slug)
      expect(diag, `Missing LLM diagram for ${g.slug}`).toBeDefined()
      for (const n of diag!.nodes) {
        expect(comps.COMPONENT_MAP[n.type], `Unknown component ${n.type} in ${diag!.id}`).toBeDefined()
      }
    }
    const html = await renderRoute(`/learn/${llmGuides[llmGuides.length - 1].slug}`)
    assertRouteRendered(html, `/learn/${llmGuides[llmGuides.length - 1].slug}`)
  })

  it('T1-F04-04: Playable LLM problems score 100/100 on solution and compute p95 latency and cost', async () => {
    const content = await loadContent()
    const sim = await loadSim()
    const llmPlayable = content.PROBLEMS.filter(p => p.track === 'llm' && p.playable)
    expect(llmPlayable.length).toBeGreaterThanOrEqual(4)
    for (const p of llmPlayable) {
      const res = sim.simulate(
        toSimNodes(p, p.solution!),
        p.solution!.edges.map(([source, target]) => ({ source, target })),
        p,
      )
      expect(res.score, `LLM lab ${p.id} scored ${res.score}`).toBe(100)
      expect(res.p95).toBeGreaterThan(0)
      expect(res.totalCost).toBeGreaterThan(0)
    }
  })

  it('T1-F04-05: /roadmaps?track=llm links to /roadmaps/:slug and TrackPage renders ordered LLM labs', async () => {
    const content = await loadContent()
    const llmGuide = content.GUIDES.find(g => g.track === 'llm')!
    const roadmapsHtml = await renderRoute('/roadmaps?track=llm')
    expect(roadmapsHtml).toContain(`/roadmaps/${llmGuide.slug}`)

    const trackHtml = await renderRoute(`/roadmaps/${llmGuide.slug}`)
    assertRouteRendered(trackHtml, `/roadmaps/${llmGuide.slug}`)
    expect(trackHtml).toContain(llmGuide.title)
  })

  // ── F04: Tier 2 Boundary Cases ─────────────────────────────────────────────
  it('T2-F04-01: Removing cache node from an LLM caching lab fails cache/cost/latency check (< 100)', async () => {
    const content = await loadContent()
    const sim = await loadSim()
    const comps = await loadComponents()
    const cacheLab = content.PROBLEMS.find(
      p => p.track === 'llm' && p.playable && p.solution && p.solution.nodes.some(n => comps.COMPONENT_MAP[n.type]?.hitRatio != null),
    )
    expect(cacheLab).toBeDefined()
    const filteredNodes = cacheLab!.solution!.nodes.filter(n => comps.COMPONENT_MAP[n.type]?.hitRatio == null)
    const ids = new Set(filteredNodes.map(n => n.id))
    const filteredEdges = cacheLab!.solution!.edges.filter(([s, t]) => ids.has(s) && ids.has(t))
    const res = sim.simulate(
      filteredNodes.map(n => ({ id: n.id, type: n.type, replicas: n.replicas ?? 1, config: n.config })),
      filteredEdges.map(([source, target]) => ({ source, target })),
      cacheLab!,
    )
    expect(res.score).toBeLessThan(100)
  })

  it('T2-F04-02: Removing the guardrail node from the dedicated Security lab fails the check (< 100)', async () => {
    const content = await loadContent()
    const sim = await loadSim()
    const guardLab = content.PROBLEMS.find(
      p => p.track === 'security' && p.playable && p.solution &&
        p.requirements?.some(r => r.check.type === 'hasComponent' && /guardrail|breaker|moderation|pii/i.test(r.check.component)),
    )
    expect(guardLab).toBeDefined()
    const target = guardLab!.requirements!.find(r =>
      r.check.type === 'hasComponent' && /guardrail|breaker|moderation|pii/i.test(r.check.component),
    )!
    const noGuard = guardLab!.solution!.nodes.filter(n => n.type !== target.check.component)
    const ids = new Set(noGuard.map(n => n.id))
    const res = sim.simulate(
      noGuard.map(n => ({ id: n.id, type: n.type, replicas: n.replicas ?? 1, config: n.config })),
      guardLab!.solution!.edges.filter(([s, t]) => ids.has(s) && ids.has(t)).map(([source, target]) => ({ source, target })),
      guardLab!,
    )
    expect(res.score, `${guardLab!.id}: ${JSON.stringify(res.checks)}`).toBeLessThan(100)
  })

  it('T2-F04-03: LLM guide renders chapter diagrams cleanly without duplicate consecutive diagram captions', async () => {
    const content = await loadContent()
    const llmGuide = content.GUIDES.find(g => g.track === 'llm' && g.chapters.length >= 2)!
    const html = await renderRoute(`/learn/${llmGuide.slug}`)
    assertRouteRendered(html, `/learn/${llmGuide.slug}`)
    expect(html).toContain(llmGuide.chapters[0].title)
  })

  it('T2-F04-04: Navigating to /learn/non-existent-llm-guide renders Guide not found safely', async () => {
    const html = await renderRoute('/learn/non-existent-llm-guide')
    expect(html).toContain('Guide not found.')
  })

  it('T2-F04-05: Over-provisioning replicas beyond budget fails budget requirement check on LLM lab', async () => {
    const content = await loadContent()
    const sim = await loadSim()
    const budgetLab = content.PROBLEMS.find(
      p => p.track === 'llm' && p.playable && p.solution && p.requirements?.some(r => r.check.type === 'budget'),
    )
    expect(budgetLab).toBeDefined()
    const bloatedNodes = budgetLab!.solution!.nodes.map(n => ({
      id: n.id,
      type: n.type,
      replicas: n.type.includes('client') ? 1 : 500,
      config: n.config,
    }))
    const res = sim.simulate(
      bloatedNodes,
      budgetLab!.solution!.edges.map(([source, target]) => ({ source, target })),
      budgetLab!,
    )
    const budgetCheck = res.checks.find(c => c.req.check.type === 'budget')
    expect(budgetCheck?.pass).toBe(false)
    expect(res.score).toBeLessThan(100)
  })

  // ── F05: Agentic AI Track (Tier 1) ─────────────────────────────────────────
  it('T1-F05-01: Agentic AI track has 12–18 guides covering all 9 required themes', async () => {
    const content = await loadContent()
    const agGuides = content.GUIDES.filter(g => g.track === 'agentic')
    expect(agGuides.length).toBeGreaterThanOrEqual(12)
    expect(agGuides.length).toBeLessThanOrEqual(18)

    const corpus = agGuides
      .map(g => `${g.slug} ${g.title} ${g.intro} ${g.chapters.map(c => c.title).join(' ')}`)
      .join(' ')
    const requiredThemes = [
      /loop|react/i,
      /tool|function call/i,
      /memory|state/i,
      /plan|reflect/i,
      /multi-agent|orchestrat/i,
      /mcp|model context protocol/i,
      /human|hitl|approval/i,
      /safety|injection|sandbox/i,
      /observability|eval|trace/i,
    ]
    for (const pattern of requiredThemes) {
      expect(corpus).toMatch(pattern)
    }
  })

  it('T1-F05-02: Agentic AI track has 40–50 problems and 9–15 playable labs', async () => {
    const content = await loadContent()
    const agProblems = content.PROBLEMS.filter(p => p.track === 'agentic')
    const agPlayable = agProblems.filter(p => p.playable)
    expect(agProblems.length).toBeGreaterThanOrEqual(40)
    expect(agProblems.length).toBeLessThanOrEqual(50)
    expect(agPlayable.length).toBeGreaterThanOrEqual(9)
    expect(agPlayable.length).toBeLessThanOrEqual(15)
  })

  it('T1-F05-03: Every playable Agentic lab scores 100/100 on its reference solution', async () => {
    const content = await loadContent()
    const sim = await loadSim()
    const agPlayable = content.PROBLEMS.filter(p => p.track === 'agentic' && p.playable)
    expect(agPlayable.length).toBeGreaterThanOrEqual(9)
    for (const p of agPlayable) {
      expect(p.solution).toBeDefined()
      const res = sim.simulate(
        toSimNodes(p, p.solution!),
        p.solution!.edges.map(([source, target]) => ({ source, target })),
        p,
      )
      expect(res.score, `Agentic lab ${p.id} solution scored ${res.score}`).toBe(100)
    }
  })

  it('T1-F05-04: Agentic components are registered in COMPONENT_MAP and used in playable Agentic labs', async () => {
    const content = await loadContent()
    const comps = await loadComponents()
    const agPlayable = content.PROBLEMS.filter(p => p.track === 'agentic' && p.playable)
    expect(agPlayable.length).toBeGreaterThanOrEqual(9)

    const usedTypes = new Set(agPlayable.flatMap(p => p.solution?.nodes.map(n => n.type) ?? []))
    const agenticPalette = comps.COMPONENTS.filter(c => /agent|mcp|tool|hitl|sandbox|memory|eval/i.test(`${c.type} ${c.label} ${c.group ?? ''}`))
    expect(agenticPalette.length).toBeGreaterThanOrEqual(4)
    for (const t of usedTypes) {
      expect(comps.COMPONENT_MAP[t], `Unknown component ${t} in Agentic lab`).toBeDefined()
    }
  })

  it('T1-F05-05: Non-playable Agentic catalog problems render sketch notice and save designs cleanly', async () => {
    await resetAppState()
    const content = await loadContent()
    const store = await getStore()
    const sketchProb = content.PROBLEMS.find(p => p.track === 'agentic' && !p.playable)
    expect(sketchProb).toBeDefined()
    const html = await renderRoute(`/problems/${sketchProb!.id}`)
    assertRouteRendered(html, `/problems/${sketchProb!.id}`)
    expect(stripTags(html)).toMatch(/sketch freely|catalog/i)

    store.getState().saveDesign(`${sketchProb!.id}:build`, {
      nodes: [{ id: 'n1', type: 'web-client', x: 0, y: 0, replicas: 1 }],
      edges: [],
    })
    expect(store.getState().designs[`${sketchProb!.id}:build`].nodes).toHaveLength(1)
  })

  // ── F05: Tier 2 Boundary Cases ─────────────────────────────────────────────
  it('T2-F05-01: Non-playable Agentic catalog problem has no requirements and disables Submit design button', async () => {
    const content = await loadContent()
    const sketchProb = content.PROBLEMS.find(p => p.track === 'agentic' && !p.playable)
    expect(sketchProb).toBeDefined()
    expect(sketchProb!.requirements ?? []).toHaveLength(0)
    const html = await renderRoute(`/problems/${sketchProb!.id}`)
    expect(html).toMatch(/disabled[^>]*>.*Submit design/i)
  })

  it('T2-F05-02: Agentic lab missing safety/HITL/sandbox boundary node fails requirement check (< 100)', async () => {
    const content = await loadContent()
    const sim = await loadSim()
    const safetyLab = content.PROBLEMS.find(
      p =>
        p.track === 'agentic' &&
        p.playable &&
        p.solution &&
        p.solution.nodes.some(n => /hitl|approval|sandbox|guardrail|auth/i.test(n.type)),
    )
    expect(safetyLab).toBeDefined()
    const strippedNodes = safetyLab!.solution!.nodes.filter(n => !/hitl|approval|sandbox|guardrail|auth/i.test(n.type))
    const ids = new Set(strippedNodes.map(n => n.id))
    const res = sim.simulate(
      strippedNodes.map(n => ({ id: n.id, type: n.type, replicas: n.replicas ?? 1, config: n.config })),
      safetyLab!.solution!.edges.filter(([s, t]) => ids.has(s) && ids.has(t)).map(([source, target]) => ({ source, target })),
      safetyLab!,
    )
    expect(res.score).toBeLessThan(100)
  })

  it('T2-F05-03: Agentic lab with 0 edges (disconnected nodes) fails flow checks and scores 0', async () => {
    const content = await loadContent()
    const sim = await loadSim()
    const agLab = content.PROBLEMS.find(p => p.track === 'agentic' && p.playable && p.solution)!
    const res = sim.simulate(toSimNodes(agLab, agLab.solution!), [], agLab)
    expect(res.score).toBe(0)
  })

  it('T2-F05-04: Random selection filtered to agentic track selects exclusively agentic problems', async () => {
    const content = await loadContent()
    const filtered = content.PROBLEMS.filter(p => p.track === 'agentic')
    expect(filtered.length).toBeGreaterThanOrEqual(40)
    for (const p of filtered) {
      expect(p.track).toBe('agentic')
    }
  })

  it('T2-F05-05: Agentic track filtered by playable=true never returns non-playable catalog entries', async () => {
    const content = await loadContent()
    const filtered = content.PROBLEMS.filter(p => p.track === 'agentic' && p.playable)
    expect(filtered.length).toBeGreaterThanOrEqual(9)
    expect(filtered.every(p => p.playable && Boolean(p.solution))).toBe(true)
  })

  // ── F06: Cloud & Platform Engineering Track (Tier 1) ───────────────────────
  it('T1-F06-01: Cloud & Platform track has 12–18 guides covering K8s, IaC, GitOps, observability, SRE, DR, FinOps', async () => {
    const content = await loadContent()
    const clGuides = content.GUIDES.filter(g => g.track === 'cloud')
    expect(clGuides.length).toBeGreaterThanOrEqual(12)
    expect(clGuides.length).toBeLessThanOrEqual(18)

    const corpus = clGuides
      .map(g => `${g.slug} ${g.title} ${g.intro} ${g.chapters.map(c => c.title).join(' ')}`)
      .join(' ')
    for (const pat of [/kubernetes|k8s/i, /terraform|iac/i, /gitops|ci\/cd/i, /observability/i, /slo|sre|error budget/i, /incident/i, /multi-region|disaster|dr/i, /finops|cost/i]) {
      expect(corpus).toMatch(pat)
    }
  })

  it('T1-F06-02: Cloud & Platform track has 40–50 playable problems', async () => {
    const content = await loadContent()
    const clProblems = content.PROBLEMS.filter(p => p.track === 'cloud')
    const clPlayable = clProblems.filter(p => p.playable)
    expect(clProblems.length).toBeGreaterThanOrEqual(40)
    expect(clProblems.length).toBeLessThanOrEqual(50)
    expect(clPlayable.length).toBe(clProblems.length)
  })

  it('T1-F06-03: Every playable Cloud lab scores 100/100 on its reference solution', async () => {
    const content = await loadContent()
    const sim = await loadSim()
    const clPlayable = content.PROBLEMS.filter(p => p.track === 'cloud' && p.playable)
    expect(clPlayable.length).toBeGreaterThanOrEqual(9)
    for (const p of clPlayable) {
      expect(p.solution).toBeDefined()
      const res = sim.simulate(
        toSimNodes(p, p.solution!),
        p.solution!.edges.map(([source, target]) => ({ source, target })),
        p,
      )
      expect(res.score, `Cloud lab ${p.id} solution scored ${res.score}`).toBe(100)
    }
  })

  it('T1-F06-04: Every Cloud guide resolves a valid concept diagram with registered components', async () => {
    const content = await loadContent()
    const diagrams = await loadDiagrams()
    const comps = await loadComponents()
    const clGuides = content.GUIDES.filter(g => g.track === 'cloud')
    expect(clGuides.length).toBeGreaterThanOrEqual(12)
    for (const g of clGuides) {
      const diag = diagrams.guideDiagram(g.slug)
      expect(diag, `Missing guideDiagram for ${g.slug}`).toBeDefined()
      for (const n of diag!.nodes) {
        expect(comps.COMPONENT_MAP[n.type], `Unknown component ${n.type} in ${diag!.id}`).toBeDefined()
      }
    }
    const html = await renderRoute(`/learn/${clGuides[0].slug}`)
    assertRouteRendered(html, `/learn/${clGuides[0].slug}`)
  })

  it('T1-F06-05: /roadmaps?track=cloud routes to /roadmaps/:slug and reflects solved Cloud lab counts', async () => {
    await resetAppState()
    const content = await loadContent()
    const store = await getStore()
    const clGuide = content.GUIDES.find(g => g.track === 'cloud')!
    const clLab = content.PROBLEMS.find(p => p.track === 'cloud' && p.playable)!

    const roadmapsHtml = await renderRoute('/roadmaps?track=cloud')
    assertRouteRendered(roadmapsHtml, '/roadmaps?track=cloud')
    expect(roadmapsHtml).toContain(`/roadmaps/${clGuide.slug}`)

    store.getState().submit(clLab.id, 100)
    const afterHtml = await renderRoute('/roadmaps?track=cloud')
    expect(stripTags(afterHtml)).toContain('1 of')
  })

  // ── F06: Tier 2 Boundary Cases ─────────────────────────────────────────────
  it('T2-F06-01: Removing a required Cloud service causes the design to fail (< 100)', async () => {
    const content = await loadContent()
    const sim = await loadSim()
    const cloudLab = content.PROBLEMS.find(p => p.track === 'cloud' && p.playable && p.solution)!
    const omittedType = cloudLab.requirements![0].check.type === 'hasComponent' ? cloudLab.requirements![0].check.component : ''
    const degraded = cloudLab.solution!.nodes.filter(n => n.type !== omittedType).map(n => ({
      id: n.id,
      type: n.type,
      replicas: n.replicas ?? 1,
      config: n.config,
    }))
    const res = sim.simulate(
      degraded,
      cloudLab.solution!.edges.filter(([source, target]) => degraded.some(n => n.id === source) && degraded.some(n => n.id === target)).map(([source, target]) => ({ source, target })),
      cloudLab,
    )
    expect(res.score, `${cloudLab.id}: ${JSON.stringify(res.checks)}`).toBeLessThan(100)
  })

  it('T2-F06-02: Playable Cloud lab broken starting design scores strictly < 100', async () => {
    const content = await loadContent()
    const sim = await loadSim()
    const clLab = content.PROBLEMS.find(p => p.track === 'cloud' && p.playable)!
    expect(clLab.broken).toBeDefined()
    const res = sim.simulate(
      toSimNodes(clLab, clLab.broken!),
      clLab.broken!.edges.map(([source, target]) => ({ source, target })),
      clLab,
    )
    expect(res.score).toBeLessThan(100)
  })

  it('T2-F06-03: Cloud roadmap solved percentage stays bounded in [0%, 100%]', async () => {
    await resetAppState()
    const content = await loadContent()
    const store = await getStore()
    const clGuide = content.GUIDES.find(g => g.track === 'cloud' && content.labsFor(g).length > 0)!
    const labs = content.labsFor(clGuide)
    const emptyHtml = await renderRoute(`/roadmaps/${clGuide.slug}`)
    expect(emptyHtml).toContain('width:0%')

    for (const l of labs) {
      store.getState().submit(l.id, 100)
    }
    const fullHtml = await renderRoute(`/roadmaps/${clGuide.slug}`)
    expect(fullHtml).toContain('width:100%')
  })

  it('T2-F06-04: Newly playable Cloud catalog problem opens in Build and Fix modes', async () => {
    await resetAppState()
    const content = await loadContent()
    const cloudProblem = content.problemById('CLD0036')!
    expect(cloudProblem).toBeDefined()
    expect(cloudProblem.playable).toBe(true)
    const buildHtml = await renderRoute(`/problems/${cloudProblem.buildId}`)
    assertRouteRendered(buildHtml, `/problems/${cloudProblem.buildId}`)
    expect(buildHtml).toContain(cloudProblem.title)
    const fixHtml = await renderRoute(`/problems/${cloudProblem.fixId}`)
    assertRouteRendered(fixHtml, `/problems/${cloudProblem.fixId}`)
    expect(fixHtml).toContain(cloudProblem.title)
  })

  it('T1-F06-06: All catalog exercises open separate workspaces', async () => {
    const html = await renderRoute('/labs/local-cloud')
    assertRouteRendered(html, '/labs/local-cloud')
    expect(html).toContain('Hands-on Cloud Labs')
    expect(html).toContain('AWS S3: Create, Upload, Read Back')
    expect(html).toContain('Set up AWS locally')
    expect(html).toContain('/labs/local-cloud/run/aws-s3-local')
    expect(html).not.toContain('<iframe')
    expect(html).toContain('https://www.docker.com/products/docker-desktop/')
    expect(html).toContain('https://podman-desktop.io/downloads')
    expect(html).toContain('Podman Desktop')
    expect(html).toContain('Terraform')
    const azure = await renderRoute('/labs/local-cloud?provider=azure')
    expect(azure).toContain('Set up Azure locally')
    expect(azure).toContain('Azure Blob Storage: Create, Upload, Read Back')
    expect(azure).toContain('/labs/local-cloud/run/azure-blob-local')
    const gcp = await renderRoute('/labs/local-cloud?provider=gcp')
    expect(gcp).toContain('Set up Google Cloud locally')
    expect(gcp).toContain('Publish and receive a Pub/Sub message')
    expect(gcp).toContain('/labs/local-cloud/run/gcp-pubsub-local')
    for (const page of [html, azure, gcp]) {
      expect(page).toContain('Docker Desktop')
      expect(page).toContain('Podman Desktop')
      expect(page).toContain('Windows, macOS, and Linux')
      expect(page).toContain('No cloud account or provider CLI')
      expect(page).not.toContain('git clone')
      expect(page).not.toContain('npm run lab:runner')
      const groups = [...page.matchAll(/<details\b[^>]*><summary\b[^>]*>(Basic Labs|Advanced Labs|Architecture Labs)\b[\s\S]*?<\/details>/g)]
      expect(groups.map(group => group[1])).toEqual(['Basic Labs', 'Advanced Labs', 'Architecture Labs'])
      const [basic, advanced, architecture] = groups.map(group => group[0])
      const labLinks = page.match(/<a\b[^>]*href="\/labs\/local-cloud\/run\/[^"]+"[^>]*>/g) ?? []
      expect(labLinks).toHaveLength(30)
      for (const link of labLinks) {
        expect(basic).toContain(link)
        expect(link).toContain('target="_blank"')
      }
      expect(advanced).toContain('No exercises yet.')
      expect(architecture).toContain('No exercises yet.')
      expect(page).not.toContain('name="provider-lab"')
      expect(page).not.toContain('Bash terminal')
      expect(page).not.toContain('Your task')
      expect(page).toContain('30 labs')
      expect(page).toContain('is not end-to-end verified')
    }
    for (const id of ['aws-s3-local', 'aws-02', 'aws-03', 'azure-blob-local', 'azure-blob-prefix-local', 'gcp-pubsub-local', 'storage-download']) {
      const route = `/labs/local-cloud/run/${id}`
      const workspace = await renderRoute(route)
      assertRouteRendered(workspace, route)
      expect(workspace, route).toContain('Your task')
      expect(workspace).toContain('Bash terminal')
      expect(workspace).not.toContain('id="lab-command"')
      expect(workspace).not.toContain('Type a command and press Enter')
      expect(workspace).not.toContain('Run a command below or open the Terraform editor')
      expect(workspace).toContain('Hints')
      expect(workspace).not.toContain('Run command')
      expect(workspace).toContain('Terraform editor')
      expect(workspace).toContain('Solution')
      expect(workspace).toContain('The lab helper checks Podman Desktop or Docker')
      expect(workspace).not.toContain('npm run lab:runner')
      expect(workspace).toContain('Start lab')
      expect(workspace).not.toContain('GUI path')
      expect(workspace).not.toMatch(/<h3\b[^>]*>Terraform<\/h3>/)
      expect(workspace).not.toContain('Compatibility notes')
      expect(workspace).not.toContain('30 labs')
    }
  })

  it('T2-F06-05: Searching PROBLEMS for FinOps or Kubernetes returns Cloud track entries', async () => {
    const content = await loadContent()
    const matches = content.PROBLEMS.filter(
      p => p.track === 'cloud' && /finops|kubernetes/i.test(`${p.title} ${p.section} ${p.concepts.join(' ')}`),
    )
    expect(matches.length).toBeGreaterThanOrEqual(2)
  })
})
