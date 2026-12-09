import { describe, expect, it } from 'vitest'
import { relayTargetError } from './proxy.ts'

describe('relay guard (hosted /api/relay)', () => {
  it('allows known provider hosts and public custom HTTPS endpoints', () => {
    expect(relayTargetError(new URL('https://opencode.ai/zen/v1/models'))).toBeNull()
    expect(relayTargetError(new URL('https://openrouter.ai/api/v1/chat/completions'))).toBeNull()
    expect(relayTargetError(new URL('https://llm.example.com/v1/models'))).toBeNull()
  })

  it('blocks plain HTTP, metadata, loopback, private and internal targets', () => {
    expect(relayTargetError(new URL('http://api.example.com/v1/models'))).not.toBeNull()
    expect(relayTargetError(new URL('https://169.254.169.254/latest/meta-data/chat/completions'))).not.toBeNull()
    expect(relayTargetError(new URL('https://127.0.0.1:8443/v1/models'))).not.toBeNull()
    expect(relayTargetError(new URL('https://localhost/v1/models'))).not.toBeNull()
    expect(relayTargetError(new URL('https://ollama.lan/v1/models'))).not.toBeNull()
    expect(relayTargetError(new URL('https://service.internal/v1/models'))).not.toBeNull()
    expect(relayTargetError(new URL('https://user:pass@api.example.com/v1/models'))).not.toBeNull()
    expect(relayTargetError(new URL('https://api.example.com:8443/v1/models'))).not.toBeNull()
  })

  it('allows local HTTP targets only in the explicit development mode', () => {
    expect(relayTargetError(new URL('http://localhost:11434/v1/models'), true)).toBeNull()
  })
})
