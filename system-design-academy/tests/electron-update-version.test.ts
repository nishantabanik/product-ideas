import { describe, expect, it } from 'vitest'
import { isNewerVersion } from '../electron/update-version.mjs'

describe('desktop update version comparison', () => {
  it('accepts a greater release tag with or without its v prefix', () => {
    expect(isNewerVersion('v0.0.2', '0.0.1')).toBe(true)
    expect(isNewerVersion('0.0.10', '0.0.9')).toBe(true)
  })

  it('does not report the same or an older release as an update', () => {
    expect(isNewerVersion('v0.0.1', '0.0.1')).toBe(false)
    expect(isNewerVersion('v0.0.1', '0.0.2')).toBe(false)
    expect(isNewerVersion('latest', '0.0.1')).toBe(false)
  })
})
