import { createElement, type ComponentType } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { MemoryRouter } from 'react-router-dom'
import type { AppStoreHook } from './contracts'
import { getStore, requireExport, requireModule } from './moduleLoader'

async function renderWithLiveStore(node: ReturnType<typeof createElement>): Promise<string> {
  const store = (await getStore()) as AppStoreHook & {
    getInitialState?: () => Record<string, unknown>
  }
  const initObj = typeof store.getInitialState === 'function' ? store.getInitialState() : null
  const savedInit = initObj ? { ...initObj } : null
  if (initObj) {
    Object.assign(initObj, store.getState())
  }
  try {
    // Assertions target visible text, not React's HTML entity serialization.
    return renderToStaticMarkup(node)
      .replaceAll('&amp;', '&')
      .replaceAll('&quot;', '"')
      .replaceAll('&#x27;', "'")
      .replaceAll('&lt;', '<')
      .replaceAll('&gt;', '>')
  } finally {
    if (initObj && savedInit) {
      for (const k of Object.keys(initObj)) {
        if (!(k in savedInit)) delete initObj[k]
      }
      Object.assign(initObj, savedInit)
    }
  }
}

export async function renderRoute(url: string): Promise<string> {
  const mod = await requireModule<Record<string, unknown>>('src/App.tsx')
  const App = requireExport<ComponentType>(mod, 'default', 'src/App.tsx')
  return renderWithLiveStore(
    createElement(MemoryRouter, { initialEntries: [url] }, createElement(App)),
  )
}

export async function renderComponent(
  relPath: string,
  props: Record<string, unknown> = {},
  route = '/',
): Promise<string> {
  const mod = await requireModule<Record<string, unknown>>(relPath)
  const Comp = requireExport<ComponentType<Record<string, unknown>>>(mod, 'default', relPath)
  return renderWithLiveStore(
    createElement(MemoryRouter, { initialEntries: [route] }, createElement(Comp, props)),
  )
}

export function stripTags(html: string): string {
  return html
    .replace(/<!--[\s\S]*?-->/g, '')
    .replace(/<[^>]+>/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
}

export function assertRouteRendered(html: string, route: string): void {
  if (!html || html.trim().length === 0) {
    throw new Error(`Route "${route}" rendered empty HTML`)
  }
  if (html.includes('Page not found.')) {
    throw new Error(`Route "${route}" fell through to 404 ("Page not found.")`)
  }
}

export function hasAriaAttribute(html: string, attr: string, value?: string): boolean {
  if (value === undefined) {
    return new RegExp(`\\b${attr}=`, 'i').test(html)
  }
  return new RegExp(`\\b${attr}=["']${value}["']`, 'i').test(html)
}
