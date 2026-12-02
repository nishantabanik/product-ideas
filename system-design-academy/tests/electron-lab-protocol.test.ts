import { describe, expect, it } from 'vitest'
import { isLabProtocolUrl } from '../electron/lab-protocol.mjs'
import { readFileSync } from 'node:fs'

describe('Academy desktop launch links', () => {
  it('ships the helper on the real filesystem and registers the launch protocol', () => {
    const { build } = JSON.parse(readFileSync(new URL('../package.json', import.meta.url), 'utf8'))
    expect(build.asar).toBe(false)
    expect(build.files).toContain('scripts/local-lab-runner.mjs')
    expect(build.files).toContain('scripts/lab-runtime-environment.mjs')
    expect(build.protocols[0].schemes).toContain('sysdesignacademy')
  })

  it('accepts only the fixed lab launch URL', () => {
    expect(isLabProtocolUrl('sysdesignacademy://labs')).toBe(true)
    expect(isLabProtocolUrl('sysdesignacademy://labs/')).toBe(true)
    for (const url of ['https://example.com', 'sysdesignacademy://labs.evil', 'sysdesignacademy://user@labs', 'sysdesignacademy://labs?url=https://example.com', 'sysdesignacademy://labs/run/a', 'invalid']) {
      expect(isLabProtocolUrl(url)).toBe(false)
    }
  })
})
