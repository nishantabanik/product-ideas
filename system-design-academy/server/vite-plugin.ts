import { createServer, type Server } from 'node:http'
import type { Plugin } from 'vite'
import type { ServerEnv } from './db.ts'
import { CODEX_CLIENT_ID, CODEX_REDIRECT, chatgptLogin, exchangeCode, handleProxy, pkce } from './proxy.ts'

/** Dev-only: mounts /api/* and runs the ChatGPT (Codex) login callback listener on localhost:1455. */
export function providerProxy(): Plugin {
  let listener: Server | undefined
  let pending: { verifier: string; state: string } | undefined
  let result: { state: 'idle' | 'waiting' | 'done' | 'error'; tokens?: unknown; error?: string } = { state: 'idle' }

  chatgptLogin.start = async () => {
    const { verifier, challenge } = await pkce()
    const state = crypto.randomUUID()
    pending = { verifier, state }
    result = { state: 'waiting' }
    if (!listener) {
      listener = createServer(async (req, res) => {
        const u = new URL(req.url ?? '/', 'http://localhost:1455')
        if (u.pathname !== '/auth/callback') { res.writeHead(404).end(); return }
        const page = (msg: string) => `<html><body style="font-family:system-ui;background:#0b0b12;color:#eee;display:grid;place-items:center;height:100vh"><div><h2>${msg}</h2><p>You can close this tab and return to System Design Academy.</p></div><script>setTimeout(()=>window.close(),1500)</script></body></html>`
        try {
          if (!pending || u.searchParams.get('state') !== pending.state) throw new Error('Login state mismatch, start again from Settings.')
          const code = u.searchParams.get('code'); if (!code) throw new Error(u.searchParams.get('error_description') ?? 'No code returned')
          result = { state: 'done', tokens: await exchangeCode(code, pending.verifier) }
          pending = undefined
          res.writeHead(200, { 'content-type': 'text/html' }).end(page('✓ Signed in with ChatGPT'))
        } catch (e) {
          result = { state: 'error', error: (e as Error).message }
          res.writeHead(400, { 'content-type': 'text/html' }).end(page(`Sign-in failed: ${(e as Error).message}`))
        }
      })
      await new Promise<void>((ok, fail) => { listener!.once('error', fail); listener!.listen(1455, 'localhost', () => ok()) })
        .catch(e => { listener = undefined; throw new Error(`Port 1455 is busy (is Codex CLI running?): ${(e as Error).message}`) })
    }
    const q = new URLSearchParams({
      response_type: 'code', client_id: CODEX_CLIENT_ID, redirect_uri: CODEX_REDIRECT, scope: 'openid profile email offline_access',
      code_challenge: challenge, code_challenge_method: 'S256', id_token_add_organizations: 'true', codex_cli_simplified_flow: 'true', state, originator: 'codex_cli_rs',
    })
    return `https://auth.openai.com/oauth/authorize?${q}`
  }
  // tokens are handed out once, then forgotten by the dev server
  chatgptLogin.status = () => { const r = result; if (r.state === 'done' || r.state === 'error') result = { state: 'idle' }; return r }

  return {
    name: 'sda-provider-proxy',
    configureServer(server) {
      // free port 1455 when Vite restarts (config edits) so the next start can bind it again
      server.httpServer?.once('close', () => { listener?.close(); listener = undefined })
      server.middlewares.use(async (req, res, next) => {
        if (!req.url?.startsWith('/api/')) return next()
        try {
          const chunks: Buffer[] = []
          for await (const c of req) chunks.push(c as Buffer)
          const request = new Request(`http://localhost${req.url}`, {
            method: req.method, headers: req.headers as Record<string, string>,
            body: ['GET', 'HEAD'].includes(req.method ?? 'GET') ? undefined : Buffer.concat(chunks),
          })
          const r = await handleProxy(request, process.env as unknown as ServerEnv)
          if (!r) return next()
          res.statusCode = r.status
          r.headers.forEach((v, k) => res.setHeader(k, v))
          res.end(Buffer.from(await r.arrayBuffer()))
        } catch (e) {
          // never let a provider/proxy error take the dev server down
          res.statusCode = 502
          res.setHeader('content-type', 'application/json')
          res.end(JSON.stringify({ error: { message: (e as Error).message } }))
        }
      })
    },
  }
}
