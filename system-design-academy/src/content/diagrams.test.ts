import { describe, expect, it } from 'vitest'
import { COMPONENT_MAP } from './components'
import { chapterDiagram, DIAGRAMS, guideDiagram, GUIDE_DIAGRAM } from './diagrams'
import { GUIDES } from './index'

describe('Learn concept diagrams', () => {
  it('every guide has an anchor diagram', () => {
    for (const g of GUIDES) expect(guideDiagram(g.slug), g.slug).toBeTruthy()
    expect(Object.keys(GUIDE_DIAGRAM)).toHaveLength(GUIDES.length)
  })

  it('every chapter resolves to a diagram', () => {
    for (const g of GUIDES) for (const c of g.chapters) {
      const d = chapterDiagram(g, c)
      expect(d, `${g.slug}/${c.id}`).toBeTruthy()
    }
  })

  it('uses only real palette components and valid edges', () => {
    for (const [id, d] of Object.entries(DIAGRAMS)) {
      const ids = new Set<string>()
      for (const n of d.nodes) {
        expect(COMPONENT_MAP[n.type], `${id}/${n.id}: ${n.type}`).toBeTruthy()
        expect(ids.has(n.id), `${id}: duplicate node ${n.id}`).toBe(false)
        ids.add(n.id)
        expect(n.col).toBeGreaterThanOrEqual(0)
        expect(n.row).toBeGreaterThanOrEqual(0)
      }
      for (const e of d.edges) {
        expect(ids.has(e.from), `${id}: edge from ${e.from}`).toBe(true)
        expect(ids.has(e.to), `${id}: edge to ${e.to}`).toBe(true)
        expect(e.from).not.toBe(e.to)
      }
      expect(d.nodes.length).toBeGreaterThan(1)
      expect(d.edges.length).toBeGreaterThan(0)
      expect(d.caption.length).toBeGreaterThan(20)
    }
  })

  it('mixes generic blocks with real vendor tools', () => {
    const types = new Set(Object.values(DIAGRAMS).flatMap(d => d.nodes.map(n => n.type)))
    expect([...types].some(t => COMPONENT_MAP[t]?.group)).toBe(true)
    expect([...types].some(t => !COMPONENT_MAP[t]?.group)).toBe(true)
  })

  it('prefers a chapter-specific diagram over the guide anchor', () => {
    const guide = GUIDES.find(g => g.slug === 'caching')!
    const chapter = guide.chapters.find(c => /cache-aside/i.test(c.title))!
    expect(chapterDiagram(guide, chapter)?.id).toBe('cache-aside')
    const rag = GUIDES.find(g => g.slug === 'rag-foundations')!
    expect(chapterDiagram(rag, rag.chapters.find(c => /chunking/i.test(c.title))!)?.id).toBe('rag')
  })

  it('scopes chapter rules per guide: same word, different concept', () => {
    const by = (slug: string, re: RegExp) => {
      const g = GUIDES.find(x => x.slug === slug)!
      return chapterDiagram(g, g.chapters.find(c => re.test(c.title))!)!.id
    }
    // "tokens" in the LLM track is about LLM tokens, not session cookies
    expect(by('rag-foundations', /Tokens/)).toBe('rag')
    expect(by('llm-serving-cost', /Token budgets/)).toBe('llm-serving')
    // "capacity planning" belongs to compute/autoscaling, not CAP theorem
    expect(by('servers-compute', /Capacity planning/)).toBe('autoscaling')
    expect(by('autoscaling', /Capacity planning/)).toBe('autoscaling')
    // "feature store" chapter in ML fundamentals shows the feature-store diagram
    expect(by('ml-fundamentals', /Feature stores/)).toBe('feature-store')
    // Security-specific retrieval authorization now lives in the Security track.
    expect(by('llm-genai-security-engineering', /Authorization before retrieval/)).toBe('security-llm-retrieval')
    // cross-links that should hold
    expect(by('data-pipelines', /Idempotent runs/)).toBe('outbox')
    expect(by('pubsub-events', /Poison messages/)).toBe('queue')
    expect(by('online-inference', /Timeouts and fallbacks/)).toBe('reliability')
  })
})
