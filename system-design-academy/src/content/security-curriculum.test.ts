import { describe, expect, it } from 'vitest'
import { GUIDES, labsFor } from './index'

const SECURITY_GUIDES = GUIDES.filter(guide => guide.track === 'security')

describe('Security curriculum completeness', () => {
  it('gives every Security guide a playable design lab on the Security track', () => {
    expect(SECURITY_GUIDES).toHaveLength(10)
    for (const guide of SECURITY_GUIDES) {
      const labs = labsFor(guide)
      expect(labs.length, `${guide.slug} should link to a lab`).toBeGreaterThan(0)
      expect(labs.every(lab => lab.track === 'security' && lab.playable), `${guide.slug} lab must be playable and stay in Security`).toBe(true)
    }
  })

  it('provides substantial, sourced lessons at each Security learning level', () => {
    const tiers = new Set(SECURITY_GUIDES.map(guide => guide.tier))
    for (const tier of ['Foundations', 'Intermediate', 'Advanced', 'Expert']) expect(tiers.has(tier as never)).toBe(true)
    for (const guide of SECURITY_GUIDES) {
      expect(guide.chapters.length, `${guide.slug} needs a substantial chapter sequence`).toBeGreaterThanOrEqual(4)
      expect(guide.references?.length ?? 0, `${guide.slug} needs primary references`).toBeGreaterThan(0)
      for (const chapter of guide.chapters) expect(chapter.blocks.length, `${guide.slug}/${chapter.id} needs lesson content`).toBeGreaterThan(0)
    }
  })
})
