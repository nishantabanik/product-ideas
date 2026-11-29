// Cloudflare Pages Function for /api/* (Pages deploys use this; Workers deploys use server/worker.ts).
import type { ServerEnv } from '../../server/db.ts'
import { handleProxy } from '../../server/proxy.ts'

export const onRequest = async ({ request, env }: { request: Request; env?: ServerEnv }) =>
  (await handleProxy(request, env)) ?? new Response('Not found', { status: 404 })
