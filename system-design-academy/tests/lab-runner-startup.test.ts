import { afterEach, describe, expect, it } from 'vitest'
import { spawn, type ChildProcess } from 'node:child_process'
import { once } from 'node:events'
import { mkdtemp, mkdir, writeFile, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { createServer } from 'node:net'

let child: ChildProcess | undefined
let scratch: string | undefined
afterEach(async () => {
  if (child && child.exitCode === null && child.signalCode === null) {
    const exited = once(child, 'exit')
    child.kill('SIGTERM')
    await exited
  }
  if (scratch) await rm(scratch, { recursive: true, force: true })
})

// Shell fixtures emulate Docker only; no user containers or Docker settings are changed.
describe.skipIf(process.platform === 'win32')('runner startup and Docker context', () => {
  it('detects the engine and launches with the same Docker configuration', async () => {
    scratch = await mkdtemp(path.join(tmpdir(), 'academy-runner-test-'))
    const bin = path.join(scratch, 'bin')
    await mkdir(bin)
    await writeFile(path.join(bin, 'docker'), `#!/bin/sh
if [ "$1" = info ]; then echo 'test-engine'; exit 0; fi
if [ "$1" = compose ] && [ "$2" = version ]; then exit 0; fi
if [ "$DOCKER_CONFIG" != "$EXPECTED_DOCKER_CONFIG" ]; then echo 'Docker context lost'; exit 42; fi
exit 0
`, { mode: 0o700 })
    await writeFile(path.join(bin, 'podman'), '#!/bin/sh\nexit 1\n', { mode: 0o700 })
    const reservation = createServer()
    reservation.listen(0, '127.0.0.1')
    await once(reservation, 'listening')
    const port = (reservation.address() as { port: number }).port
    await new Promise<void>(resolve => reservation.close(() => resolve()))
    const preload = `const original = fetch; globalThis.fetch = (url, options) => String(url).startsWith('http://127.0.0.1:4500/api/clouds/') ? Promise.resolve(Response.json({ runtime: 'reachable' })) : original(url, options)`
    const config = path.join(scratch, 'docker-config')
    child = spawn(process.execPath, ['--import', `data:text/javascript,${encodeURIComponent(preload)}`, 'scripts/local-lab-runner.mjs'], {
      cwd: path.resolve(import.meta.dirname, '..'),
      env: { ...process.env, HOME: scratch, TMPDIR: scratch, PATH: `${bin}${path.delimiter}${process.env.PATH}`, DOCKER_CONFIG: config, EXPECTED_DOCKER_CONFIG: config, SDA_LAB_RUNNER_PORT: String(port) },
      stdio: ['ignore', 'pipe', 'pipe'],
    })
    let output = ''
    await new Promise<void>((resolve, reject) => {
      child!.stdout!.on('data', data => {
        output += data
        if (output.includes('runner listening')) resolve()
      })
      child!.stderr!.on('data', data => { output += data })
      child!.once('error', reject)
      child!.once('exit', () => reject(new Error(output)))
    })
    const request = (route: string, options: RequestInit = {}) => fetch(`http://127.0.0.1:${port}/${route}`, {
      ...options, headers: { origin: 'http://127.0.0.1:5173', ...options.headers }, signal: AbortSignal.timeout(5000),
    })
    const runtime = await (await request('runtime')).json()
    expect(runtime.ready).toBe(true)
    expect(runtime.engines.find((engine: { id: string }) => engine.id === 'docker').running).toBe(true)
    const started = await request('sessions', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ labId: 'aws-s3-local' }) })
    const session = await started.json()
    expect(session.error).toBeUndefined()
    expect(started.status).toBe(201)
    const health = await (await request('health')).json()
    expect(health.runtimeSetup).toBe(true)
    expect(health.activeLabId).toBe('aws-s3-local')
    expect(health).not.toHaveProperty('token')
    expect((await request(`sessions/${session.id}`, { method: 'DELETE', headers: { authorization: `Bearer ${session.token}` } })).status).toBe(200)
  }, 15000)
})
