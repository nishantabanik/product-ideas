import { expect, it } from 'vitest'
import { auditCoverage } from '../src/content/coverage/audit'

it('every Learn chapter has a valid Learn, Fix, Review and Retry loop', () => {
  const { total, covered, problems } = auditCoverage()
  expect(problems).toEqual([])
  expect(covered).toBe(total)
  expect(total).toBeGreaterThan(0)
})
