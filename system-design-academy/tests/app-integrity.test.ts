import { describe, expect, it } from 'vitest'
import { auditAppIntegrity } from '../scripts/check-app-integrity.mjs'

describe('app integrity (no orphaned pages, components, or broken nav links)', () => {
  it('wires every page, component, and navigation target', () => {
    const res = auditAppIntegrity()
    expect(res.problems).toEqual([])
    expect(res.pages).toBeGreaterThan(0)
    expect(res.routes).toBeGreaterThan(0)
  })
})
