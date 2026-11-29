import { beforeEach } from 'vitest'

function createMemoryStorage(): Storage {
  const store = new Map<string, string>()
  return {
    get length() {
      return store.size
    },
    clear() {
      store.clear()
    },
    getItem(key: string) {
      return store.has(key) ? store.get(key)! : null
    },
    key(index: number) {
      return [...store.keys()][index] ?? null
    },
    removeItem(key: string) {
      store.delete(key)
    },
    setItem(key: string, value: string) {
      store.set(key, String(value))
    },
  }
}

const memLocal = createMemoryStorage()
const memSession = createMemoryStorage()
const originalFetch = globalThis.fetch

function installStorage(): void {
  Object.defineProperty(globalThis, 'localStorage', {
    value: memLocal,
    configurable: true,
    writable: true,
  })
  Object.defineProperty(globalThis, 'sessionStorage', {
    value: memSession,
    configurable: true,
    writable: true,
  })
  if (typeof globalThis.window === 'undefined') {
    Object.defineProperty(globalThis, 'window', {
      value: {
        localStorage: memLocal,
        sessionStorage: memSession,
        addEventListener: () => undefined,
        removeEventListener: () => undefined,
        innerWidth: 1280,
      },
      configurable: true,
      writable: true,
    })
  } else {
    Object.defineProperty(globalThis.window, 'localStorage', {
      value: memLocal,
      configurable: true,
      writable: true,
    })
    Object.defineProperty(globalThis.window, 'sessionStorage', {
      value: memSession,
      configurable: true,
      writable: true,
    })
  }
}

export function setNavigatorOnline(online: boolean): void {
  if (typeof globalThis.navigator !== 'undefined') {
    Object.defineProperty(globalThis.navigator, 'onLine', {
      value: online,
      configurable: true,
      writable: true,
    })
  }
}

installStorage()
setNavigatorOnline(true)

beforeEach(() => {
  installStorage()
  memLocal.clear()
  memSession.clear()
  setNavigatorOnline(true)
  globalThis.fetch = originalFetch
})
