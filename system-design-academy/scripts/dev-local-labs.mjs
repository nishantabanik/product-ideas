#!/usr/bin/env node
import { spawn } from 'node:child_process'

const children = []
let appOrigin
for (const origin of ['http://localhost:5173', 'http://127.0.0.1:5173', 'http://localhost:5180', 'http://127.0.0.1:5180']) {
  try {
    const response = await fetch(origin, { signal: AbortSignal.timeout(1000) })
    if (response.ok && (await response.text()).includes('/@vite/client')) { appOrigin = origin; break }
  } catch {}
}

if (!appOrigin) {
  appOrigin = 'http://127.0.0.1:5173'
  const vite = spawn('npm', ['run', 'dev', '--', '--host', '127.0.0.1', '--port', '5173', '--strictPort'], { stdio: 'inherit' })
  children.push(vite)
}

const runner = spawn(process.execPath, ['scripts/local-lab-runner.mjs'], {
  stdio: 'inherit',
  env: { ...process.env, SDA_LAB_ALLOWED_ORIGINS: [appOrigin, appOrigin.replace('localhost', '127.0.0.1'), appOrigin.replace('127.0.0.1', 'localhost')].join(',') },
})
children.push(runner)
console.log(`Open ${appOrigin} and choose a pilot lab.`)

let stopping = false
function stop(signal = 'SIGTERM') {
  if (stopping) return
  stopping = true
  for (const child of children) child.kill(signal)
}
for (const child of children) child.on('exit', code => {
  if (!stopping && code !== 0) process.exitCode = code || 1
  stop()
})
process.on('SIGINT', () => stop('SIGINT'))
process.on('SIGTERM', () => stop('SIGTERM'))
