// Run with the packaged Electron executable and ELECTRON_RUN_AS_NODE=1.
import assert from 'node:assert/strict'
import { mkdtemp, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { pathToFileURL } from 'node:url'

assert.ok(process.versions.electron, 'Run this check with Electron, not the system Node binary.')
const resources = path.resolve(process.argv[2])
const scratch = await mkdtemp(path.join(tmpdir(), 'academy-package-check-'))
process.env.HOME = scratch
process.env.USERPROFILE = scratch
process.env.SDA_LAB_RUNNER_PORT = '0'
process.env.SDA_LAB_DIR = path.join(resources, 'labs', 'local-cloud')

try {
  // ESM and native helper dependencies must resolve from real packaged files, not ASAR.
  await import(pathToFileURL(path.join(resources, 'app', 'scripts', 'local-lab-runner.mjs')).href)
  console.log('Packaged lab helper started successfully with the Electron runtime.')
} finally {
  await rm(scratch, { recursive: true, force: true })
}
// No sessions are started. Use the runner's normal shutdown to close its ephemeral port.
process.emit('SIGTERM')
