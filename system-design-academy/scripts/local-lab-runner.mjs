#!/usr/bin/env node
import { createServer } from 'node:http'
import { spawn } from 'node:child_process'
import { randomBytes, randomUUID, timingSafeEqual } from 'node:crypto'
import { chmod, lstat, mkdir, readFile, realpath, rename, stat, writeFile } from 'node:fs/promises'
import { createRequire } from 'node:module'
import { homedir, tmpdir } from 'node:os'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { spawn as spawnPty } from 'node-pty'
import { WebSocket, WebSocketServer } from 'ws'
import { runtimeEnvironment, composeEnvironment } from './lab-runtime-environment.mjs'

process.env = runtimeEnvironment(process.env, process.platform, homedir())

const APP_DIR = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const LAB_DIR = process.env.SDA_LAB_DIR || path.join(APP_DIR, 'public/labs/local-cloud')
const PORT = Number(process.env.SDA_LAB_RUNNER_PORT || 47821)
const SESSION_STATE_DIR = path.join(homedir(), '.cache', 'sysdesignacademy', 'runner')
const SESSION_STATE_FILE = path.join(SESSION_STATE_DIR, `sessions-${PORT}.json`)
const MAX_BODY = 1_100_000
const MAX_OUTPUT = 80_000
const COMMAND_TIMEOUT = 10 * 60_000
const ALLOWED_ORIGINS = new Set([
  'http://localhost:5173',
  'http://127.0.0.1:5173',
  'https://system-design-academy.pages.dev',
  ...(process.env.SDA_LAB_ALLOWED_ORIGINS || '').split(',').map(x => x.trim()).filter(Boolean),
])

const labs = {
  'aws-s3-local': {
    provider: 'aws', service: 'aws-toolbox', profile: 'aws-tools', port: 4566,
    title: 'AWS S3 object storage',
    challenge: 'Create the local-s3-lab bucket, upload hello.txt with the requested lab text, read it back, and remove your resources when finished.',
    files: ['main.tf', 'providers.tf'],
    starterFile: `resource "aws_s3_bucket" "lab" {
  bucket = "local-s3-lab"
}
resource "aws_s3_object" "hello" {
  bucket       = aws_s3_bucket.lab.id
  key          = "hello.txt"
  content      = "Hello from the local S3 lab.\\n"
  content_type = "text/plain"
}

data "aws_s3_object" "read_back" {
  bucket     = aws_s3_object.hello.bucket
  key        = aws_s3_object.hello.key
  depends_on = [aws_s3_object.hello]
}

output "read_back" {
  value = data.aws_s3_object.read_back.body
  precondition {
    condition     = data.aws_s3_object.read_back.body == "Hello from the local S3 lab.\\n"
    error_message = "The S3 object did not read back with the expected lab text."
  }
}
`,
    providerFile: `terraform {
  required_providers {
    aws = { source = "hashicorp/aws", version = "5.100.0" }
  }
}

provider "aws" {
  region                      = "us-east-1"
  access_key                  = "test"
  secret_key                  = "test"
  s3_use_path_style           = true
  skip_credentials_validation = true
  skip_metadata_api_check     = true
  skip_region_validation      = true
  skip_requesting_account_id  = true
  endpoints { s3 = "http://aws:4566" }
}
`,
  },
  'azure-blob-local': {
    provider: 'azure', service: 'azure-toolbox', profile: 'azure-tools', port: 4577,
    title: 'Azure Blob Storage',
    challenge: 'Create resource group sda-blob-rg and storage account sdabloblab. Create container sda-blob, upload hello.txt with the requested lab text, then read it back.',
    files: ['main.tf', 'providers.tf'],
    starterFile: `resource "azurerm_resource_group" "lab" {
  name     = "sda-blob-rg"
  location = local.location
}

resource "azurerm_storage_account" "lab" {
  name                     = "sdabloblab"
  resource_group_name      = azurerm_resource_group.lab.name
  location                 = azurerm_resource_group.lab.location
  account_tier             = "Standard"
  account_replication_type = "LRS"
}

resource "azurerm_storage_container" "lab" {
  name                  = "sda-blob"
  storage_account_name  = azurerm_storage_account.lab.name
  container_access_type = "private"
}

resource "azurerm_storage_blob" "hello" {
  name                   = "hello.txt"
  storage_account_name   = azurerm_storage_account.lab.name
  storage_container_name = azurerm_storage_container.lab.name
  type                   = "Block"
  source_content         = "Hello from the Azure Blob lab."
  content_type           = "text/plain"
}

resource "terraform_data" "read_back" {
  input = azurerm_storage_blob.hello.id

  provisioner "local-exec" {
    command = "actual=$(curl -fsS 'https://azure:4577/sdabloblab/sda-blob/hello.txt') && test \\"$actual\\" = 'Hello from the Azure Blob lab.'"
  }
}
`,
    providerFile: `terraform {
  required_version = "~> 1.10.0"
  required_providers {
    azurerm = { source = "hashicorp/azurerm", version = "= 3.117.1" }
  }
}

provider "azurerm" {
  environment                = "stack"
  metadata_host              = "azure:4577"
  subscription_id            = "00000000-0000-0000-0000-000000000001"
  tenant_id                  = "00000000-0000-0000-0000-000000000002"
  client_id                  = "11111111-1111-1111-1111-111111111111"
  client_secret              = "floci-az-dev-secret"
  skip_provider_registration = true
  use_cli                    = false
  use_msi                    = false
  use_oidc                    = false
  features {}
}

locals { location = "eastus" }
`,
  },
  'gcp-pubsub-local': {
    provider: 'gcp', service: 'gcp-toolbox', profile: 'gcp-tools', port: 4588,
    title: 'Google Cloud Pub/Sub',
    challenge: 'Create topic local-topic and subscription local-subscription. Publish a hello message, pull and acknowledge it, and remove your resources when finished.',
    files: ['main.tf', 'providers.tf'],
    starterFile: `resource "google_pubsub_topic" "lab" {
  name = "local-topic"
}

resource "google_pubsub_subscription" "lab" {
  name  = "local-subscription"
  topic = google_pubsub_topic.lab.id
}

resource "terraform_data" "message_round_trip" {
  input = {
    topic        = google_pubsub_topic.lab.id
    subscription = google_pubsub_subscription.lab.id
    message      = "hello"
  }

  provisioner "local-exec" {
    command = <<-EOT
      set -eu
      curl -fsS --noproxy '*' -H 'Content-Type: application/json' -d '{"messages":[{"data":"aGVsbG8="}]}' 'http://gcp:4588/v1/projects/floci-local/topics/local-topic:publish' >/dev/null
      received=$(curl -fsS --noproxy '*' -H 'Content-Type: application/json' -d '{"maxMessages":1,"returnImmediately":true}' 'http://gcp:4588/v1/projects/floci-local/subscriptions/local-subscription:pull')
      printf '%s\\n' "$received" | jq -e '.receivedMessages[0].message.data == "aGVsbG8="' >/dev/null
      printf '%s\\n' "$received" | jq -ce '{ackIds: [.receivedMessages[].ackId]}' | curl -fsS --noproxy '*' -H 'Content-Type: application/json' --data-binary @- 'http://gcp:4588/v1/projects/floci-local/subscriptions/local-subscription:acknowledge' >/dev/null
      printf 'pubsub-round-trip:hello\\n' > .sda-pubsub-round-trip
    EOT
  }
}
`,
    providerFile: `terraform {
  required_providers {
    google = { source = "hashicorp/google", version = "7.36.0" }
  }
}

provider "google" {
  project                          = "floci-local"
  region                           = "us-central1"
  access_token                     = "floci-local-test"
  user_project_override            = false
  pubsub_custom_endpoint           = "http://gcp:4588/v1/"
  resource_manager_custom_endpoint = "http://gcp:4588/v1/"
  service_usage_custom_endpoint    = "http://gcp:4588/v1/"
  cloud_billing_custom_endpoint    = "http://gcp:4588/v1/"
}
`,
  },
}

const providerRuntime = {
  aws: { service: 'aws-toolbox', profile: 'aws-tools', port: 4566 },
  azure: { service: 'azure-toolbox', profile: 'azure-tools', port: 4577 },
  gcp: { service: 'gcp-toolbox', profile: 'gcp-tools', port: 4588 },
}
function resolveLab(labId, definition) {
  if (typeof labId !== 'string' || !/^[a-z0-9-]{3,80}$/.test(labId)) return
  if (Object.hasOwn(labs, labId)) return labs[labId]
  if (!definition || !Object.hasOwn(providerRuntime, definition.provider) ||
    typeof definition.title !== 'string' || definition.title.length > 200 ||
    typeof definition.challenge !== 'string' || definition.challenge.length > 2_000 ||
    typeof definition.starterFile !== 'string' || !definition.starterFile.trim() ||
    definition.starterFile.length > 1_000_000) return

  // Catalog slugs need not contain the provider name.
  const { provider, title, challenge, starterFile } = definition
  return { ...providerRuntime[provider], provider, title, challenge, starterFile, providerFile: '', files: ['main.tf'] }
}
const labFor = session => resolveLab(session.labId, session.labDefinition)

const sessions = new Map()
let starting = false
async function saveSessions() {
  await mkdir(SESSION_STATE_DIR, { recursive: true, mode: 0o700 })
  const temp = `${SESSION_STATE_FILE}.${process.pid}.tmp`
  await writeFile(temp, JSON.stringify([...sessions.values()].map(({ id, labId, project, workspace, token, labDefinition }) => ({ id, labId, project, workspace, token, ...(labDefinition ? { labDefinition } : {}) }))), { mode: 0o600 })
  await rename(temp, SESSION_STATE_FILE)
}

async function restoreSessions() {
  let stored
  try { stored = JSON.parse(await readFile(SESSION_STATE_FILE, 'utf8')) } catch (error) {
    if (error.code !== 'ENOENT') console.error(`Could not restore saved lab sessions: ${error.message}`)
    return
  }
  if (!Array.isArray(stored)) return
  for (const item of stored) {
    const lab = item && labFor(item)
    if (!item || !/^[a-f0-9-]{36}$/.test(item.id) || !lab ||
      item.project !== `sda-${lab.provider}-${item.id.slice(0, 8)}` ||
      item.workspace !== path.join(homedir(), '.cache', 'sysdesignacademy', 'local-labs', item.id) ||
      !/^[a-f0-9]{64}$/.test(item.token) || sessions.has(item.id)) continue
    sessions.set(item.id, item)
  }
}
await restoreSessions()
let compose
let dockerConfigDir

const json = (res, status, value, extraHeaders = {}) => {
  res.writeHead(status, { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store', ...extraHeaders })
  res.end(JSON.stringify(value))
}

function corsHeaders(origin) {
  return {
    'access-control-allow-origin': origin,
    'access-control-allow-methods': 'GET, POST, DELETE, OPTIONS',
    'access-control-allow-headers': 'authorization, content-type',
    'access-control-allow-private-network': 'true',
    vary: 'Origin',
  }
}

function isAllowedOrigin(origin) {
  if (ALLOWED_ORIGINS.has(origin)) return true
  try {
    const parsed = new URL(origin)
    return parsed.protocol === 'https:' &&
      parsed.port === '' &&
      /^[a-z0-9-]+\.system-design-academy\.pages\.dev$/.test(parsed.hostname)
  } catch {
    return false
  }
}

function isLocalAcademyRequest(req) {
  const origin = req.headers.origin
  const host = req.headers.host
  return isAllowedOrigin(origin) && ['localhost', `localhost:${PORT}`, '127.0.0.1', `127.0.0.1:${PORT}`].includes(host)
}

function allowed(req, res) {
  const origin = req.headers.origin
  if (!isLocalAcademyRequest(req)) {
    json(res, 403, { error: 'This local runner only accepts requests from an allowed Academy page.' })
    return false
  }
  res.setHeader('access-control-allow-origin', origin)
  res.setHeader('access-control-allow-private-network', 'true')
  res.setHeader('vary', 'Origin')
  return true
}

async function body(req) {
  const chunks = []
  let size = 0
  for await (const chunk of req) {
    size += chunk.length
    if (size > MAX_BODY) throw new Error('Request body is too large.')
    chunks.push(chunk)
  }
  const value = JSON.parse(Buffer.concat(chunks).toString('utf8') || '{}')
  if (!value || typeof value !== 'object' || Array.isArray(value)) throw new Error('Expected a JSON object.')
  return value
}

function run(bin, args, options = {}) {
  return new Promise(resolve => {
    const child = spawn(bin, args, { cwd: options.cwd, env: options.env, stdio: ['ignore', 'pipe', 'pipe'] })
    let output = ''
    let truncated = false
    const append = chunk => {
      if (output.length >= MAX_OUTPUT) { truncated = true; return }
      output += chunk.toString('utf8').slice(0, MAX_OUTPUT - output.length)
    }
    child.stdout.on('data', append)
    child.stderr.on('data', append)
    const timeout = setTimeout(() => child.kill('SIGTERM'), options.timeout ?? COMMAND_TIMEOUT)
    child.on('error', err => { clearTimeout(timeout); resolve({ code: 127, output: `${output}${err.message}`, timedOut: false, truncated }) })
    child.on('close', code => {
      clearTimeout(timeout)
      resolve({ code: code ?? 1, output: `${output}${truncated ? '\n[output truncated]' : ''}`, timedOut: code === null, truncated })
    })
  })
}

async function hasCommand(bin) {
  const finder = process.platform === 'win32' ? 'where.exe' : 'which'
  return (await run(finder, [bin], { timeout: 3_000 })).code === 0
}

/** Reports which container runtimes are installed and running on this computer. Only fixed commands run here. */
async function detectRuntime() {
  const [docker, podman] = await Promise.all([
    run('docker', ['info', '--format', '{{.ServerVersion}}'], { timeout: 8_000 }),
    run('podman', ['info', '--format', '{{.Version.Version}}'], { timeout: 8_000 }),
  ])
  const dockerRunning = docker.code === 0
  const podmanRunning = podman.code === 0
  const engines = [
    { id: 'docker', name: 'Docker-compatible engine (Docker Desktop, Rancher Desktop, OrbStack or Colima)', installed: dockerRunning || await hasCommand('docker'), running: dockerRunning, ...(!dockerRunning ? { error: docker.output.trim().slice(0, 1000) } : {}) },
    { id: 'podman', name: 'Podman (Podman Desktop or the podman CLI)', installed: podmanRunning || await hasCommand('podman'), running: podmanRunning, ...(!podmanRunning ? { error: podman.output.trim().slice(0, 1000) } : {}) },
    { id: 'kind', name: 'Kind', installed: await hasCommand('kind'), running: false, note: 'Kind runs Kubernetes inside Docker or Podman. Labs use the Docker or Podman engine above.' },
    { id: 'k3s', name: 'k3s', installed: await hasCommand('k3s'), running: false, note: 'Labs cannot run on k3s alone yet. Use Docker Desktop, Rancher Desktop or Podman.' },
  ]
  return { ready: dockerRunning || podmanRunning, engines }
}

async function selectCompose() {
  if (compose) return compose
  const dockerRunning = (await run('docker', ['info', '--format', '{{.ServerVersion}}'], { timeout: 8_000 })).code === 0
  const podmanRunning = (await run('podman', ['info', '--format', '{{.Version.Version}}'], { timeout: 8_000 })).code === 0
  const candidates = [
    ...(dockerRunning ? [{ bin: 'docker', prefix: ['compose'] }] : []),
    ...(podmanRunning ? [
      { bin: 'podman', prefix: ['compose'] },
      { bin: 'uvx', prefix: ['--from', 'podman-compose==1.6.0', 'podman-compose'] },
    ] : []),
  ]
  for (const candidate of candidates) {
    const result = await run(candidate.bin, [...candidate.prefix, 'version'], { timeout: 15_000 })
    if (result.code === 0) { compose = candidate; return compose }
  }
  throw new Error('Install Docker Desktop or Podman Desktop. For Podman, install uv so the Academy can run podman-compose for you.')
}

async function authEnv() {
  if (compose?.bin === 'docker') return composeEnvironment(process.env, 'docker')
  if (!dockerConfigDir) {
    dockerConfigDir = await mkdir(path.join(tmpdir(), `sda-lab-runner-${process.pid}`), { recursive: true }).then(() => path.join(tmpdir(), `sda-lab-runner-${process.pid}`, 'docker-config'))
    await mkdir(dockerConfigDir, { recursive: true })
    await writeFile(path.join(dockerConfigDir, 'config.json'), '{"auths":{}}\n', { mode: 0o600 })
  }
  return composeEnvironment(process.env, compose?.bin, dockerConfigDir)
}

function composeArgs(session, args) {
  const lab = labFor(session)
  return [
    ...compose.prefix,
    '-f', path.join(LAB_DIR, 'compose.yaml'),
    '-f', path.join(LAB_DIR, 'toolboxes.compose.yaml'),
    '-p', session.project,
    '--profile', lab.provider,
    '--profile', lab.profile,
    ...args,
  ]
}

async function runCompose(session, args, timeout = COMMAND_TIMEOUT) {
  await selectCompose()
  return run(compose.bin, composeArgs(session, args), {
    cwd: LAB_DIR,
    env: { ...(await authEnv()), SDA_LAB_WORKSPACE: session.workspace },
    timeout,
  })
}

function sessionFor(sessionId, token = '') {
  const session = sessions.get(sessionId)
  if (!session || !/^[a-f0-9]{64}$/.test(token) || !timingSafeEqual(Buffer.from(token), Buffer.from(session.token))) return null
  return session
}

async function waitForConsole(provider) {
  const url = `http://127.0.0.1:4500/api/clouds/${provider}/status`
  const deadline = Date.now() + 30_000
  while (Date.now() < deadline) {
    try {
      const response = await fetch(url, { signal: AbortSignal.timeout(2_000) })
      if (response.ok && (await response.json()).runtime === 'reachable') return true
    } catch {
      // The console and emulator may still be starting.
    }
    await new Promise(resolve => setTimeout(resolve, 1_000))
  }
  return false
}

async function waitForToolbox(session, timeout = 90_000) {
  const { service } = labFor(session)
  const deadline = Date.now() + timeout
  let lastOutput = ''
  while (Date.now() < deadline) {
    const result = await runCompose(session, ['exec', '-T', service, '/bin/sh', '-c', 'true'], 10_000)
    if (result.code === 0) return true
    lastOutput = result.output
    await new Promise(resolve => setTimeout(resolve, 1_000))
  }
  throw new Error(`The ${labFor(session).title} command toolbox did not become ready. ${lastOutput.trim()}`)
}

async function toolboxReady(session) {
  const { service } = labFor(session)
  return (await runCompose(session, ['exec', '-T', service, '/bin/sh', '-c', 'true'], 10_000)).code === 0
}

async function startSession(labId, definition) {
  const lab = resolveLab(labId, definition)
  if (!lab) throw new Error('Could not load the lab configuration. Reopen this exercise from Cloud Labs.')
  await selectCompose()
  const active = sessions.values().next().value
  if (active) {
    if (await toolboxReady(active)) {
      if (active.labId === labId) return { session: active, lab: labFor(active), log: 'Resumed the existing lab session.' }
      throw Object.assign(new Error('Stop the active lab before starting another one.'), { activeLabId: active.labId })
    }
    const stopped = await stopSession(active)
    if (stopped.code !== 0) throw new Error(`The previous ${labFor(active).title} session could not be stopped. ${stopped.output.trim()}`)
  }
  const id = randomUUID()
  const workspace = path.join(homedir(), '.cache', 'sysdesignacademy', 'local-labs', id)
  await mkdir(workspace, { recursive: true })
  await writeFile(path.join(workspace, 'providers.tf'), lab.providerFile)
  await writeFile(path.join(workspace, 'main.tf'), lab.starterFile)
  const session = {
    id, labId, project: `sda-${lab.provider}-${id.slice(0, 8)}`, workspace, token: randomBytes(32).toString('hex'),
    ...(!Object.hasOwn(labs, labId) ? { labDefinition: { provider: lab.provider, title: lab.title, challenge: lab.challenge, starterFile: lab.starterFile } } : {}),
  }
  sessions.set(id, session)
  await saveSessions()
  // Start the provider console beside the emulator so its in-lab link is live.
  const started = await runCompose(session, ['--profile', 'console', 'up', '--build', '-d', lab.provider, lab.service, 'console'], 20 * 60_000)
  if (started.code !== 0 || !(await waitForConsole(lab.provider))) {
    await stopSession(session)
    throw new Error(started.code !== 0
      ? started.output || 'The local provider containers failed to start.'
      : 'The provider console could not reach this emulator within 30 seconds. Check local port 4500 and retry.')
  }
  try {
    await waitForToolbox(session)
  } catch (error) {
    const toolboxLogs = await runCompose(session, ['logs', '--no-color', lab.service], 15_000)
    await stopSession(session)
    throw new Error(`${error.message}${toolboxLogs.output.trim() ? `\nToolbox startup logs:\n${toolboxLogs.output.trim()}` : ''}`)
  }
  return { session, lab, log: started.output }
}

async function stopSession(session) {
  session.terminal?.close()
  const stopped = await runCompose(session, ['--profile', 'console', 'down', '--remove-orphans'], 90_000)
  if (stopped.code === 0) {
    sessions.delete(session.id)
    await saveSessions()
  }
  return stopped
}

async function execInLab(session, command, timeout = COMMAND_TIMEOUT) {
  if (typeof command !== 'string' || !command.trim() || command.length > 20_000) throw new Error('Enter a command under 20,000 characters.')
  const lab = labFor(session)
  return runCompose(session, ['exec', '-T', lab.service, '/bin/sh', '-c', command], timeout)
}

async function safeWrite(session, relative, content) {
  if (typeof relative !== 'string' || typeof content !== 'string' || content.length > 1_000_000) throw new Error('Provide a file path and file contents under 1 MB.')
  const normalized = path.posix.normalize(relative)
  if (normalized.startsWith('../') || normalized === '..' || path.posix.isAbsolute(normalized) || !/^[A-Za-z0-9._/-]+$/.test(normalized)) {
    throw new Error('Use a relative file path inside the lab workspace.')
  }
  const destination = path.resolve(session.workspace, normalized)
  if (!destination.startsWith(`${session.workspace}${path.sep}`)) throw new Error('File path escapes the lab workspace.')
  const parts = normalized.split('/')
  let current = session.workspace
  for (const part of parts.slice(0, -1)) {
    current = path.join(current, part)
    await mkdir(current, { recursive: true })
    const info = await stat(current)
    if (!info.isDirectory()) throw new Error('File path contains a non-directory component.')
    const resolved = await realpath(current)
    if (!resolved.startsWith(`${session.workspace}${path.sep}`)) throw new Error('File path escapes the lab workspace.')
  }
  try {
    if ((await lstat(destination)).isSymbolicLink()) throw new Error('Symbolic links are not allowed in the lab workspace.')
  } catch (err) {
    if (err.code !== 'ENOENT') throw err
  }
  await writeFile(destination, content, { mode: 0o600 })
  return { path: normalized, bytes: Buffer.byteLength(content) }
}

async function verifyLab(session) {
  if (session.labId === 'aws-s3-local') {
    const r = await execInLab(session, 'aws s3 cp s3://local-s3-lab/hello.txt -', 60_000)
    const passed = r.code === 0 && r.output.includes('Hello from the local S3 lab.')
    return {
      passed,
      message: passed
        ? 'Success: the local-s3-lab bucket contains hello.txt with the expected contents.'
        : r.code !== 0
          ? `Verification failed: could not read s3://local-s3-lab/hello.txt. ${r.output.trim() || `AWS CLI exited with code ${r.code}.`}`
          : 'Verification failed: s3://local-s3-lab/hello.txt does not contain the expected lab text.',
    }
  }
  if (session.labId === 'azure-blob-local') {
    const r = await execInLab(session, 'az storage blob download --account-name sdabloblab --container-name sda-blob --name hello.txt --file /workspace/.academy-check.txt --auth-mode login --only-show-errors && cat /workspace/.academy-check.txt', 90_000)
    const passed = r.code === 0 && r.output.includes('Hello from the Azure Blob lab.')
    return {
      passed,
      message: passed
        ? 'Success: the Azure storage account, sda-blob container, and hello.txt blob are available, and the expected contents were read back.'
        : r.code !== 0
          ? `Verification failed: could not download sdabloblab/sda-blob/hello.txt. ${r.output.trim() || `Azure CLI exited with code ${r.code}.`}`
          : 'Verification failed: sdabloblab/sda-blob/hello.txt exists, but its contents do not match the expected lab text.',
    }
  }
  if (session.labDefinition) {
    const r = await execInLab(session, 'terraform state list', 60_000)
    const passed = r.code === 0 && r.output.trim().length > 0
    return {
      passed,
      message: passed
        ? 'Terraform apply is confirmed because resources are present in state. Finish the exercise-specific checks listed above; this check does not validate service behavior.'
        : 'Verification failed: apply the lab configuration first, then verify that Terraform reports at least one resource.',
    }
  }
  const r = await execInLab(session, `gcloud pubsub topics describe local-topic >/dev/null && gcloud pubsub subscriptions describe local-subscription >/dev/null && test "$(cat .sda-pubsub-round-trip 2>/dev/null)" = 'pubsub-round-trip:hello'`, 60_000)
  const passed = r.code === 0
  return {
    passed,
    message: passed
      ? 'Success: local-topic and local-subscription exist, and the hello message was published, received, and acknowledged.'
      : r.code !== 0
        ? `Verification failed: local-topic and local-subscription must exist, and the hello publish/receive/acknowledge workflow must complete. ${r.output.trim() || 'Run the complete Pub/Sub solution, then verify again.'}`
        : 'Verification failed: the Pub/Sub publish/receive/acknowledge workflow is not complete. Run the complete solution, then verify again.',
  }
}

async function route(req, res) {
  if (!allowed(req, res)) return
  const origin = req.headers.origin
  if (req.method === 'OPTIONS') { res.writeHead(204, corsHeaders(origin)); res.end(); return }
  const url = new URL(req.url ?? '/', `http://localhost:${PORT}`)
  if (url.pathname === '/health' && req.method === 'GET') {
    const active = sessions.values().next().value
    json(res, 200, { ok: true, sessions: sessions.size, activeLabId: active?.labId ?? null, starting, catalogLabs: true, runtimeSetup: true }, corsHeaders(origin))
    return
  }
  if (url.pathname === '/runtime' && req.method === 'GET') { json(res, 200, await detectRuntime(), corsHeaders(origin)); return }
  if (url.pathname === '/sessions' && req.method === 'POST') {
    if (starting) {
      json(res, 409, { error: 'A lab is already starting. Wait for it to finish before starting another one.' }, corsHeaders(origin))
      return
    }
    starting = true
    try {
      const { labId, definition } = await body(req)
      const { session, lab, log } = await startSession(labId, definition)
      json(res, 201, { id: session.id, token: session.token, labId, title: lab.title, challenge: lab.challenge, port: lab.port, files: lab.files, starter: lab.starterFile, startupLog: log }, corsHeaders(origin))
    } catch (err) { json(res, err.activeLabId ? 409 : 500, { error: err.message, ...(err.activeLabId ? { activeLabId: err.activeLabId } : {}) }, corsHeaders(origin)) }
    finally { starting = false }
    return
  }
  const match = url.pathname.match(/^\/sessions\/([0-9a-f-]+)(?:\/(command|file|verify))?$/)
  if (!match) { json(res, 404, { error: 'Unknown cloud lab runner route.' }, corsHeaders(origin)); return }
  if (!sessions.has(match[1])) await restoreSessions()
  const session = sessionFor(match[1], (req.headers.authorization ?? '').replace(/^Bearer\s+/i, ''))
  if (!session) { json(res, 401, { error: 'The lab session is missing or has expired.' }, corsHeaders(origin)); return }
  if (req.method === 'GET' && !match[2]) {
    if (await toolboxReady(session)) { json(res, 200, { ok: true }, corsHeaders(origin)); return }
    const stopped = await stopSession(session)
    json(res, stopped.code === 0 ? 410 : 502, { ok: false, error: stopped.code === 0 ? 'Lab containers were stopped because the command toolbox is no longer running.' : stopped.output }, corsHeaders(origin))
    return
  }
  if (req.method === 'DELETE' && !match[2]) {
    const result = await stopSession(session)
    json(res, result.code === 0 ? 200 : 502, {
      ok: result.code === 0,
      ...(result.code === 0 ? {} : { error: 'The lab containers could not be stopped. Check the local helper output and try again.' }),
      workspacePreserved: true,
    }, corsHeaders(origin))
    return
  }
  try {
    if (req.method === 'POST' && match[2] === 'command') {
      const { command } = await body(req)
      const result = await execInLab(session, command)
      json(res, 200, result, corsHeaders(origin))
      return
    }
    if (req.method === 'POST' && match[2] === 'file') {
      const { path: filePath, content } = await body(req)
      json(res, 200, await safeWrite(session, filePath, content), corsHeaders(origin))
      return
    }
    if (req.method === 'POST' && match[2] === 'verify') {
      json(res, 200, await verifyLab(session), corsHeaders(origin))
      return
    }
  } catch (err) { json(res, 400, { error: err.message }, corsHeaders(origin)); return }
  json(res, 404, { error: 'Unknown cloud lab runner action.' }, corsHeaders(origin))
}

const server = createServer((req, res) => {
  void route(req, res).catch(err => json(res, 500, { error: err.message || 'Local lab runner error.' }))
})
const terminals = new WebSocketServer({ noServer: true, maxPayload: 128 * 1024 })
server.on('upgrade', (req, socket, head) => {
  const match = req.url?.match(/^\/sessions\/([0-9a-f-]+)\/terminal$/)
  const [protocol, token] = (req.headers['sec-websocket-protocol'] ?? '').split(',').map(value => value.trim())
  const session = match && protocol === 'sda-terminal' && isLocalAcademyRequest(req) && sessionFor(match[1], token)
  if (!session || session.terminal) {
    socket.end('HTTP/1.1 403 Forbidden\r\nConnection: close\r\n\r\n')
    return
  }
  terminals.handleUpgrade(req, socket, head, ws => {
    session.terminal = ws
    void attachTerminal(session, ws).catch(error => {
      if (ws.readyState === WebSocket.OPEN) ws.send(`\r\n${error.message}\r\n`)
      ws.close()
    })
  })
})

async function attachTerminal(session, ws) {
  ws.on('error', () => ws.terminate())
  ws.once('close', () => { delete session.terminal })
  await selectCompose()
  const env = { ...(await authEnv()), SDA_LAB_WORKSPACE: session.workspace, UV_NO_PROGRESS: '1' }
  if (process.platform === 'darwin') {
    // The node-pty 1.1.0 npm prebuild can ship its macOS helper without execute permission.
    const dir = path.dirname(createRequire(import.meta.url).resolve('node-pty/package.json'))
    const helper = path.join(dir, 'prebuilds', `darwin-${process.arch}`, 'spawn-helper')
    const info = await lstat(helper).catch(error => {
      if (error.code !== 'ENOENT') throw error
      return null
    })
    if (info?.isFile() && !(info.mode & 0o100)) await chmod(helper, info.mode | 0o100)
  }
  if (ws.readyState !== WebSocket.OPEN) return
  const { service } = labFor(session)
  const args = composeArgs(session, ['exec', service, 'env', 'TERM=xterm-256color', 'PS1=\\[\\e]133;A\\a\\]$ ', 'bash', '--noprofile', '--norc', '-i'])
  const terminal = spawnPty(compose.bin, args, { name: 'xterm-256color', cols: 80, rows: 24, cwd: LAB_DIR, env })
  terminal.onData(data => {
    if (ws.readyState !== WebSocket.OPEN) return
    if (ws.bufferedAmount > 1024 * 1024) ws.terminate()
    else ws.send(data)
  })
  terminal.onExit(() => ws.close())
  ws.once('close', () => terminal.kill())
  ws.on('message', raw => {
    try {
      const { input, cols, rows } = JSON.parse(raw.toString()) ?? {}
      if (typeof input === 'string') terminal.write(input)
      else if (Number.isInteger(cols) && cols >= 2 && cols <= 500 && Number.isInteger(rows) && rows >= 2 && rows <= 300) terminal.resize(cols, rows)
    } catch {
      ws.close(1003)
    }
  })
}

server.on('error', err => { console.error(err); process.exitCode = 1 })
await new Promise((resolve, reject) => {
  server.once('error', reject)
  server.listen(PORT, '127.0.0.1', () => {
    console.log(`SysDesignAcademy cloud lab runner listening at http://127.0.0.1:${PORT}`)
    console.log(`Allowed Academy origins: ${[...ALLOWED_ORIGINS].join(', ')}`)
    console.log('Catalog lab configurations run inside disposable provider toolboxes.')
    resolve()
  })
})

async function shutdown() {
  for (const session of sessions.values()) await stopSession(session)
  server.close(() => process.exit(0))
}
process.on('SIGINT', () => { void shutdown() })
process.on('SIGTERM', () => { void shutdown() })
