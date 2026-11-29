import type { ServerEnv } from './contracts'
import { requireExport, requireModule } from './moduleLoader'

export interface ApiRequestOptions {
  body?: unknown
  headers?: Record<string, string>
  env?: ServerEnv
  rawBody?: string
}

export interface ApiResponse<T = unknown> {
  status: number
  headers: Headers
  text: string
  json: T | null
}

type HandleProxyFn = (req: Request, env?: ServerEnv) => Promise<Response | null>

export async function apiRequest<T = unknown>(
  method: string,
  path: string,
  opts: ApiRequestOptions = {},
): Promise<ApiResponse<T>> {
  const mod = await requireModule<Record<string, unknown>>('server/proxy.ts')
  const handleProxy = requireExport<HandleProxyFn>(mod, 'handleProxy', 'server/proxy.ts')
  const url = path.startsWith('http') ? path : `http://localhost${path.startsWith('/') ? '' : '/'}${path}`
  const headers = new Headers(opts.headers ?? {})
  let bodyStr: string | undefined
  if (opts.rawBody !== undefined) {
    bodyStr = opts.rawBody
  } else if (opts.body !== undefined) {
    if (!headers.has('content-type')) headers.set('content-type', 'application/json')
    bodyStr = JSON.stringify(opts.body)
  }
  const req = new Request(url, {
    method,
    headers,
    body: method === 'GET' || method === 'HEAD' ? undefined : bodyStr,
  })
  const res = await handleProxy(req, opts.env)
  if (!res) {
    throw new Error(`handleProxy returned null for ${method} ${path}`)
  }
  const text = await res.text()
  let parsed: T | null = null
  try {
    parsed = JSON.parse(text) as T
  } catch {
    parsed = null
  }
  return { status: res.status, headers: res.headers, text, json: parsed }
}

export async function invokeCfWorker(req: Request, env: ServerEnv): Promise<Response> {
  const mod = await requireModule<Record<string, unknown>>('server/worker.ts')
  const worker = requireExport<{ fetch: (r: Request, e: ServerEnv) => Promise<Response> }>(
    mod,
    'default',
    'server/worker.ts',
  )
  return worker.fetch(req, env)
}

export async function invokeCfPages(req: Request, env?: ServerEnv): Promise<Response> {
  const mod = await requireModule<Record<string, unknown>>('functions/api/[[path]].ts')
  const onRequest = requireExport<(ctx: { request: Request; env?: ServerEnv }) => Promise<Response>>(
    mod,
    'onRequest',
    'functions/api/[[path]].ts',
  )
  return onRequest({ request: req, env })
}

export async function invokeVercelEdge(req: Request, env?: ServerEnv): Promise<Response> {
  const mod = await requireModule<Record<string, unknown>>('api/[...path].ts')
  const handler = requireExport<(r: Request, e?: ServerEnv) => Promise<Response>>(
    mod,
    'default',
    'api/[...path].ts',
  )
  return handler(req, env)
}

export async function withMockFetch<R>(
  mockImpl: (url: string, init?: RequestInit) => Promise<Response>,
  fn: () => Promise<R>,
): Promise<R> {
  const prev = globalThis.fetch
  globalThis.fetch = (async (input: RequestInfo | URL, init?: RequestInit): Promise<Response> => {
    const targetUrl = typeof input === 'string' ? input : input instanceof URL ? input.toString() : input.url
    return mockImpl(targetUrl, init)
  }) as typeof fetch
  try {
    return await fn()
  } finally {
    globalThis.fetch = prev
  }
}

export function uniqueSuffix(): string {
  return crypto.randomUUID().slice(0, 8)
}
