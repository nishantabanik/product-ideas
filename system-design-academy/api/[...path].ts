// Vercel Edge Function: handles every /api/* route via the shared provider proxy.
import type { ServerEnv } from '../server/db.ts'
import { handleProxy } from '../server/proxy.ts'

export const config = { runtime: 'edge' }

export default async function handler(req: Request, env?: ServerEnv) {
  return (await handleProxy(req, env)) ?? new Response('Not found', { status: 404 })
}
