import { describe, expect, it } from 'vitest'
import { isLabProtocolUrl } from '../electron/lab-protocol.mjs'

describe('Academy desktop launch links', () => {
  it('accepts only the fixed lab launch URL', () => {
    expect(isLabProtocolUrl('sysdesignacademy://labs')).toBe(true)
    expect(isLabProtocolUrl('sysdesignacademy://labs/')).toBe(true)
    for (const url of ['https://example.com', 'sysdesignacademy://labs.evil', 'sysdesignacademy://user@labs', 'sysdesignacademy://labs?url=https://example.com', 'sysdesignacademy://labs/run/a', 'invalid']) {
      expect(isLabProtocolUrl(url)).toBe(false)
    }
  })
})
