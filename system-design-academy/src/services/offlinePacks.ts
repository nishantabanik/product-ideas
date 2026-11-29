import { GUIDES, PROBLEMS } from '../content'
import type { TrackId } from '../content/types'

export const PACK_VERSION = '2026.11.1'

const TRACKS: TrackId[] = ['software', 'ml', 'llm', 'agentic', 'cloud', 'security']
const KEY = (track: string) => `sda-offline-pack:${track}`
const QUEUE_KEY = 'sda-offline-sync-queue'

export interface OfflinePackMeta {
  track: string
  version: string
  guidesCount: number
  problemsCount: number
  sizeKb: number
  downloadedAt: number
}

export interface OfflinePackStatus {
  track: string
  version: string
  sizeKb: number
  downloaded: boolean
}

export interface SyncAction {
  id: string
  type: string
  payload: unknown
}

function readPack(track: string): OfflinePackMeta | null {
  try {
    const raw = globalThis.localStorage?.getItem(KEY(track))
    if (!raw) return null
    return JSON.parse(raw) as OfflinePackMeta
  } catch {
    return null
  }
}

function isOnline(): boolean {
  return typeof globalThis.navigator === 'undefined' || globalThis.navigator.onLine !== false
}

/** Catalog of downloadable packs, one per learning track. */
export function listOfflinePacks(): OfflinePackStatus[] {
  return TRACKS.map((track) => {
    const stored = readPack(track)
    const guides = GUIDES.filter(g => g.track === track).length
    const problems = PROBLEMS.filter(p => p.track === track).length
    return {
      track,
      version: stored?.version ?? PACK_VERSION,
      sizeKb: stored?.sizeKb ?? Math.max(24, guides * 6 + problems * 2),
      downloaded: stored !== null,
    }
  })
}

/**
 * Cache a track's guides and problems for offline use. Writes only to the
 * `sda-offline-pack:*` keys, so a storage-quota failure can never corrupt sda-v1.
 */
export function downloadOfflinePack(track: string): { ok: boolean; error?: string; pack?: OfflinePackMeta } {
  if (!TRACKS.includes(track as TrackId)) return { ok: false, error: `Unknown track "${track}"` }
  if (!isOnline()) return { ok: false, error: 'You are offline — connect to the network to download this pack' }

  const guidesCount = GUIDES.filter(g => g.track === track).length
  const problemsCount = PROBLEMS.filter(p => p.track === track).length
  const pack: OfflinePackMeta = {
    track,
    version: PACK_VERSION,
    guidesCount,
    problemsCount,
    sizeKb: Math.max(24, guidesCount * 6 + problemsCount * 2),
    downloadedAt: Date.now(),
  }

  try {
    globalThis.localStorage.setItem(KEY(track), JSON.stringify(pack))
  } catch (err) {
    const name = (err as { name?: string }).name
    return {
      ok: false,
      error: name === 'QuotaExceededError' ? 'Storage quota exceeded — remove a pack and try again' : 'Storage write failed',
    }
  }
  return { ok: true, pack }
}

export function removeOfflinePack(track: string): void {
  try {
    globalThis.localStorage?.removeItem(KEY(track))
  } catch {
    // Removing an already-absent key is a no-op.
  }
}

export function getOfflinePack(track: string): { track: string; version: string; stale?: boolean } | null {
  const pack = readPack(track)
  if (!pack) return null
  return { track: pack.track, version: pack.version, stale: pack.version !== PACK_VERSION }
}

function readQueue(): SyncAction[] {
  try {
    const raw = globalThis.localStorage?.getItem(QUEUE_KEY)
    if (!raw) return []
    const parsed = JSON.parse(raw) as unknown
    return Array.isArray(parsed) ? (parsed as SyncAction[]) : []
  } catch {
    return []
  }
}

function writeQueue(items: SyncAction[]): void {
  try {
    globalThis.localStorage?.setItem(QUEUE_KEY, JSON.stringify(items))
  } catch {
    // A full queue is preferable to throwing during an offline action.
  }
}

export function enqueueSyncAction(action: { type: string; payload: unknown }): void {
  const queue = readQueue()
  queue.push({ id: `sync-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`, type: action.type, payload: action.payload })
  writeQueue(queue)
}

export function getPendingSyncQueue(): SyncAction[] {
  return readQueue()
}

/** Send queued actions; items stay queued when offline or when the sender reports failure. */
export async function flushSyncQueue(
  sender: (items: SyncAction[]) => Promise<boolean>,
): Promise<{ flushed: number; remaining: number }> {
  const queue = readQueue()
  if (queue.length === 0) return { flushed: 0, remaining: 0 }
  if (!isOnline()) return { flushed: 0, remaining: queue.length }
  try {
    const ok = await sender(queue)
    if (!ok) return { flushed: 0, remaining: queue.length }
    writeQueue([])
    return { flushed: queue.length, remaining: 0 }
  } catch {
    return { flushed: 0, remaining: queue.length }
  }
}
