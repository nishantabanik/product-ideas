import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { importModels, isCatalogueModelFree, normalizeBase, PROVIDER_SECTIONS } from './providers'
import { useApp } from '../store'

describe('normalizeBase', () => {
  it.each([
    ['localhost:11434', 'http://localhost:11434'],
    ['localhost:11434/v1/', 'http://localhost:11434/v1'],
    ['192.168.1.5:1234/v1/chat/completions', 'http://192.168.1.5:1234/v1'],
    ['openrouter.ai/api/v1/chat/completions', 'https://openrouter.ai/api/v1'],
    ['https://api.groq.com/openai/v1/models', 'https://api.groq.com/openai/v1'],
    ['  https://x.y/v1  ', 'https://x.y/v1'],
  ])('%s → %s', (input, out) => expect(normalizeBase(input)).toBe(out))
})

describe('provider catalogue', () => {
  beforeEach(() => {
    vi.stubGlobal('sessionStorage', { getItem: () => 'test-session', setItem: vi.fn() })
    useApp.setState({ ai: { active: 'openai', providers: {} } })
  })
  afterEach(() => vi.unstubAllGlobals())

  it('groups OpenAI auth methods and separates Zen from Go', () => {
    expect(PROVIDER_SECTIONS.find(s => s.title === 'OpenAI')?.ids).toEqual(['chatgpt', 'openai'])
    expect(PROVIDER_SECTIONS.find(s => s.title === 'OpenCode')?.ids).toEqual(['opencode', 'opencode-go'])
  })
  it('uses provider prices, not just names, to identify free models', () => {
    expect(isCatalogueModelFree({ id: 'big-pickle', cost: { text: { input: { price: 0 }, output: { price: 0 } } } })).toBe(true)
    expect(isCatalogueModelFree({ id: 'example:free', pricing: { prompt: '1', completion: '2' } })).toBe(false)
    expect(isCatalogueModelFree({ id: 'example', pricing: { prompt: '0', completion: '0' } })).toBe(true)
  })
  it.each([
    ['opencode', 'https://opencode.ai/zen/v1/models'],
    ['opencode-go', 'https://opencode.ai/inference/go/v1/models'],
  ] as const)('imports %s without a key, keeps real IDs and picks a free chat model', async (id, endpoint) => {
    const fetchMock = vi.fn().mockResolvedValue(new Response(JSON.stringify({ data: [
      { id: 'a-paid', type: 'chat', cost: { text: { input: { price: 1 }, output: { price: 2 } } } },
      { id: 'big-pickle', type: 'chat', cost: { text: { input: { price: 0 }, output: { price: 0 } } } },
      { id: 'embedding', type: 'embedding' },
    ] }), { status: 200 }))
    vi.stubGlobal('fetch', fetchMock)
    expect(await importModels(id)).toEqual(['a-paid', 'big-pickle'])
    expect(fetchMock.mock.calls[0][0]).toBe(`/api/relay?url=${encodeURIComponent(endpoint)}`)
    expect(fetchMock.mock.calls[0][1].headers['x-opencode-session']).toBe('test-session')
    expect(useApp.getState().ai.providers[id]?.model).toBe('big-pickle')
    expect(useApp.getState().ai.providers[id]?.freeModels).toEqual(['big-pickle'])
  })
  it('rejects an empty catalogue instead of reporting a successful import', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(new Response('{"data":[]}', { status: 200 })))
    await expect(importModels('opencode')).rejects.toThrow('no chat models')
  })
})
