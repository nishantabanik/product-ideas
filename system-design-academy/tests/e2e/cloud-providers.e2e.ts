import { describe, expect, it } from 'vitest'
import type { CloudProviderId, CloudProviderSpec, ComponentsModule, ContentModule } from './helpers/contracts'
import { requireExport, requireModule } from './helpers/moduleLoader'
import { assertRouteRendered, renderRoute } from './helpers/renderApp'

interface CloudProvidersModule {
  CLOUD_PROVIDERS: CloudProviderSpec[]
  cloudProviderById?: (id: CloudProviderId) => CloudProviderSpec | undefined
}

const REQUIRED_STAGE_IDS = [
  'architecture',
  'migration',
  'landing-zone',
  'networking',
  'identity-security',
  'operations',
] as const

async function loadProviders(): Promise<CloudProvidersModule> {
  const mod = await requireModule<Record<string, unknown>>('src/content/cloud-providers.ts')
  const providers = requireExport<CloudProviderSpec[]>(mod, 'CLOUD_PROVIDERS', 'src/content/cloud-providers.ts')
  return {
    CLOUD_PROVIDERS: providers,
    cloudProviderById: mod.cloudProviderById as CloudProvidersModule['cloudProviderById'],
  }
}

describe('F07 (R2): Dedicated AWS, Azure, and GCP Cloud Design, Migration & Landing Zone Stages', () => {
  // ── Tier 1 (6 tests) ───────────────────────────────────────────────────────
  it('T1-F07-01: /cloud-providers renders independent tabs and specs for AWS, Azure, and Google Cloud (GCP)', async () => {
    const { CLOUD_PROVIDERS } = await loadProviders()
    expect(CLOUD_PROVIDERS.map(p => p.id)).toEqual(['aws', 'azure', 'gcp'])

    const html = await renderRoute('/cloud-providers')
    assertRouteRendered(html, '/cloud-providers')
    expect(html).toContain('AWS')
    expect(html).toContain('Azure')
    expect(html).toMatch(/Google Cloud|GCP/i)
  })

  it('T1-F07-02: AWS provider exposes dedicated Design (Well-Architected 6 pillars), Migration (CAF/MAP/7Rs), Landing Zone (Control Tower/Organizations/SCPs), and 6 interactive stages', async () => {
    const { CLOUD_PROVIDERS } = await loadProviders()
    const aws = CLOUD_PROVIDERS.find(p => p.id === 'aws')
    expect(aws).toBeDefined()
    expect(aws!.design.pillars.length).toBeGreaterThanOrEqual(6)
    expect(aws!.migration.strategies.length).toBeGreaterThanOrEqual(6)
    expect(aws!.landingZone.hierarchy.length).toBeGreaterThanOrEqual(2)
    expect(aws!.landingZone.guardrails.length).toBeGreaterThanOrEqual(1)
    expect(aws!.stages.map(s => s.id)).toEqual([...REQUIRED_STAGE_IDS])
    expect(aws!.stages.flatMap(s => s.services).some(s => s.startsWith('aws-'))).toBe(true)

    const html = await renderRoute('/cloud-providers?provider=aws')
    assertRouteRendered(html, '/cloud-providers?provider=aws')
    expect(html).toMatch(/Control Tower|Organizations|Well-Architected/i)
  })

  it('T1-F07-03: Azure provider exposes dedicated Design (Azure WAF 5 pillars), Migration (Microsoft CAF/Azure Migrate), Landing Zone (ALZ Management Groups/Subscriptions/Policy), and 6 interactive stages', async () => {
    const { CLOUD_PROVIDERS } = await loadProviders()
    const azure = CLOUD_PROVIDERS.find(p => p.id === 'azure')
    expect(azure).toBeDefined()
    expect(azure!.design.pillars.length).toBeGreaterThanOrEqual(5)
    expect(azure!.migration.phases.length).toBeGreaterThanOrEqual(3)
    expect(azure!.landingZone.hierarchy.length).toBeGreaterThanOrEqual(2)
    expect(azure!.stages.map(s => s.id)).toEqual([...REQUIRED_STAGE_IDS])
    expect(azure!.stages.flatMap(s => s.services).some(s => s.startsWith('az-'))).toBe(true)

    const html = await renderRoute('/cloud-providers?provider=azure')
    assertRouteRendered(html, '/cloud-providers?provider=azure')
    expect(html).toMatch(/Azure|Management Group|CAF/i)
  })

  it('T1-F07-04: GCP provider exposes dedicated Design (Google Cloud Architecture Framework), Migration (Migration Center), Landing Zone (Org/Folders/Projects/Shared VPC), and 6 interactive stages', async () => {
    const { CLOUD_PROVIDERS } = await loadProviders()
    const gcp = CLOUD_PROVIDERS.find(p => p.id === 'gcp')
    expect(gcp).toBeDefined()
    expect(gcp!.design.pillars.length).toBeGreaterThanOrEqual(5)
    expect(gcp!.migration.phases.length).toBeGreaterThanOrEqual(3)
    expect(gcp!.landingZone.hierarchy.length).toBeGreaterThanOrEqual(2)
    expect(gcp!.stages.map(s => s.id)).toEqual([...REQUIRED_STAGE_IDS])
    expect(gcp!.stages.flatMap(s => s.services).some(s => s.startsWith('gcp-'))).toBe(true)

    const html = await renderRoute('/cloud-providers?provider=gcp')
    assertRouteRendered(html, '/cloud-providers?provider=gcp')
    expect(html).toMatch(/Shared VPC|Google Cloud|Folders/i)
  })

  it('T1-F07-05: Cross-provider isolation ensures AWS, Azure, and GCP contain zero cross-provider service leakage', async () => {
    const { CLOUD_PROVIDERS } = await loadProviders()
    const aws = CLOUD_PROVIDERS.find(p => p.id === 'aws')!
    const azure = CLOUD_PROVIDERS.find(p => p.id === 'azure')!
    const gcp = CLOUD_PROVIDERS.find(p => p.id === 'gcp')!

    const awsText = JSON.stringify(aws)
    const azureText = JSON.stringify(azure)
    const gcpText = JSON.stringify(gcp)

    expect(aws.stages.flatMap(s => s.services).some(s => s.startsWith('az-') || s.startsWith('gcp-'))).toBe(false)
    expect(azure.stages.flatMap(s => s.services).some(s => s.startsWith('aws-') || s.startsWith('gcp-'))).toBe(false)
    expect(gcp.stages.flatMap(s => s.services).some(s => s.startsWith('aws-') || s.startsWith('az-'))).toBe(false)

    expect(azureText).not.toMatch(/\bControl Tower\b|\bTransit Gateway\b/i)
    expect(gcpText).not.toMatch(/\bExpressRoute\b|\bControl Tower\b/i)
    expect(awsText).not.toMatch(/\bExpressRoute\b|\bVPC Service Controls\b/i)
  })

  it('T1-F07-06: Each provider stage has interactive decision options with rationales and links to valid Cloud guides/problems', async () => {
    const { CLOUD_PROVIDERS } = await loadProviders()
    const content = await requireModule<ContentModule>('src/content/index.ts')
    const guideSlugs = new Set(content.GUIDES.map(g => g.slug))
    const problemIds = new Set(content.PROBLEMS.map(p => p.id))

    for (const provider of CLOUD_PROVIDERS) {
      expect(provider.guideSlugs.length).toBeGreaterThan(0)
      expect(provider.problemIds.length).toBeGreaterThan(0)
      for (const slug of provider.guideSlugs) {
        expect(guideSlugs.has(slug), `Invalid guide slug ${slug} in ${provider.id}`).toBe(true)
      }
      for (const pid of provider.problemIds) {
        expect(problemIds.has(pid), `Invalid problem id ${pid} in ${provider.id}`).toBe(true)
      }
      for (const stage of provider.stages) {
        expect(stage.decisions.length).toBeGreaterThan(0)
        for (const d of stage.decisions) {
          expect(d.options.some(o => o.correct)).toBe(true)
          expect(d.options.every(o => o.rationale.trim().length > 0)).toBe(true)
        }
      }
    }
  })

  // ── Tier 2 (5 tests) ───────────────────────────────────────────────────────
  it('T2-F07-01: Invalid ?provider=oracle query param falls back safely to AWS without crash', async () => {
    const html = await renderRoute('/cloud-providers?provider=oracle')
    assertRouteRendered(html, '/cloud-providers?provider=oracle')
    expect(html).toContain('AWS')
  })

  it('T2-F07-02: All 6 stages across AWS, Azure, and GCP have non-empty services, checklists, and decisions (zero TBD)', async () => {
    const { CLOUD_PROVIDERS } = await loadProviders()
    for (const p of CLOUD_PROVIDERS) {
      expect(p.stages).toHaveLength(6)
      for (const stage of p.stages) {
        expect(stage.title.trim().length).toBeGreaterThan(0)
        expect(stage.summary.trim().length).toBeGreaterThan(0)
        expect(stage.services.length).toBeGreaterThan(0)
        expect(stage.checklist.length).toBeGreaterThan(0)
        expect(stage.decisions.length).toBeGreaterThan(0)
        expect(stage.summary).not.toMatch(/\bTBD\b|\bTODO\b/i)
      }
    }
  })

  it('T2-F07-03: Incorrect stage decision option provides non-empty corrective rationale', async () => {
    const { CLOUD_PROVIDERS } = await loadProviders()
    for (const p of CLOUD_PROVIDERS) {
      for (const stage of p.stages) {
        for (const d of stage.decisions) {
          const wrong = d.options.find(o => !o.correct)
          expect(wrong, `Missing distractor option in ${p.id}:${stage.id}`).toBeDefined()
          expect(wrong!.rationale.trim().length).toBeGreaterThan(10)
        }
      }
    }
  })

  it('T2-F07-04: Every provider service chip ID resolves cleanly in COMPONENT_MAP', async () => {
    const { CLOUD_PROVIDERS } = await loadProviders()
    const comps = await requireModule<ComponentsModule>('src/content/components.ts')
    for (const p of CLOUD_PROVIDERS) {
      for (const stage of p.stages) {
        for (const svc of stage.services) {
          expect(comps.COMPONENT_MAP[svc], `Unregistered service "${svc}" in ${p.id}:${stage.id}`).toBeDefined()
        }
      }
    }
  })

  it('T2-F07-05: Rendering /cloud-providers for AWS then Azure then GCP scopes stage content strictly to active provider', async () => {
    const { CLOUD_PROVIDERS } = await loadProviders()
    const aws = CLOUD_PROVIDERS.find(p => p.id === 'aws')!
    const az = CLOUD_PROVIDERS.find(p => p.id === 'azure')!
    const gcp = CLOUD_PROVIDERS.find(p => p.id === 'gcp')!

    const awsHtml = await renderRoute('/cloud-providers?provider=aws&stage=landing-zone')
    const azHtml = await renderRoute('/cloud-providers?provider=azure&stage=landing-zone')
    const gcpHtml = await renderRoute('/cloud-providers?provider=gcp&stage=landing-zone')

    assertRouteRendered(awsHtml, '/cloud-providers?provider=aws&stage=landing-zone')
    assertRouteRendered(azHtml, '/cloud-providers?provider=azure&stage=landing-zone')
    assertRouteRendered(gcpHtml, '/cloud-providers?provider=gcp&stage=landing-zone')

    expect(awsHtml).toContain(aws.landingZone.framework)
    expect(azHtml).toContain(az.landingZone.framework)
    expect(gcpHtml).toContain(gcp.landingZone.framework)
    expect(azHtml).not.toContain(aws.landingZone.framework)
    expect(gcpHtml).not.toContain(az.landingZone.framework)
  })
})
