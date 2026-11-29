// Cloudflare Workers entry: /api/* goes to the provider proxy, everything else to the static SPA assets.
import type { ServerEnv } from './db.ts'
import { handleProxy } from './proxy.ts'

export default {
  async fetch(req: Request, env: ServerEnv & { ASSETS: { fetch: (r: Request) => Promise<Response> } }) {
    return (await handleProxy(req, env)) ?? env.ASSETS.fetch(req)
  },
}
