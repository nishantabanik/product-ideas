import { existsSync } from 'node:fs'
import { resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import type { AppStoreHook } from './contracts'

export const PROJECT_ROOT = resolve(fileURLToPath(new URL('.', import.meta.url)), '../../..')

export async function requireModule<T = Record<string, unknown>>(relPath: string): Promise<T> {
  const abs = resolve(PROJECT_ROOT, relPath)
  if (!existsSync(abs)) {
    throw new Error(`Missing required module: ${relPath}`)
  }
  const vitePath = `/${relPath.replace(/^\/+/, '')}`
  return (await import(/* @vite-ignore */ vitePath)) as T
}

export function requireExport<T>(mod: Record<string, unknown>, exportName: string, relPath: string): T {
  const val = mod[exportName]
  if (val === undefined) {
    throw new Error(`Missing export "${exportName}" in ${relPath}`)
  }
  return val as T
}

export async function getStore(): Promise<AppStoreHook> {
  const mod = await requireModule<Record<string, unknown>>('src/store.ts')
  return requireExport<AppStoreHook>(mod, 'useApp', 'src/store.ts')
}

export async function resetAppState(): Promise<void> {
  globalThis.localStorage.clear()
  globalThis.sessionStorage.clear()
  const store = await getStore()
  store.getState().reset()
  if (store.persist?.rehydrate) {
    await store.persist.rehydrate()
  }
}

export function readSdaV1(): { state: Record<string, unknown>; version?: number } | null {
  const raw = globalThis.localStorage.getItem('sda-v1')
  if (!raw) return null
  return JSON.parse(raw) as { state: Record<string, unknown>; version?: number }
}

export async function seedSdaV1(partialState: Record<string, unknown>): Promise<void> {
  const existing = readSdaV1() ?? { state: {}, version: 0 }
  const merged = { state: { ...existing.state, ...partialState }, version: existing.version ?? 0 }
  globalThis.localStorage.setItem('sda-v1', JSON.stringify(merged))
  const store = await getStore()
  if (store.persist?.rehydrate) {
    await store.persist.rehydrate()
  }
}
