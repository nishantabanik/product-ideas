import type { SavedDesign } from '../store'

export interface KeyboardCanvasState {
  design: SavedDesign
  selectedNodeId?: string
  connectingFrom?: string
}

export interface KeyboardCanvasResult extends KeyboardCanvasState {
  cancelled?: boolean
}

const NUDGE = 12

/**
 * Keyboard-only canvas editing. Pure function so the sandbox can route keydown
 * events through it and tests can assert behaviour without a DOM.
 */
export function canvasKeyboardStep(
  state: KeyboardCanvasState,
  key: string,
  isTextInput = false,
): KeyboardCanvasResult {
  // Never steal Delete/Backspace or shortcuts while the user is typing in a field.
  if (isTextInput) return { ...state }

  if (key === 'Escape') {
    return {
      ...state,
      ...(state.connectingFrom ? {} : { selectedNodeId: undefined }),
      connectingFrom: undefined,
      cancelled: true,
    }
  }

  if (key === 'Delete' || key === 'Backspace') {
    if (!state.selectedNodeId) return { ...state }
    const id = state.selectedNodeId
    return {
      ...state,
      design: {
        nodes: state.design.nodes.filter(n => n.id !== id),
        edges: state.design.edges.filter(([from, to]) => from !== id && to !== id),
      },
      selectedNodeId: undefined,
      connectingFrom: state.connectingFrom === id ? undefined : state.connectingFrom,
    }
  }

  if (key === ']' || key === '[') {
    if (!state.design.nodes.length) return { ...state }
    const idx = state.selectedNodeId ? state.design.nodes.findIndex(n => n.id === state.selectedNodeId) : -1
    const delta = key === ']' ? 1 : -1
    const nextIdx = idx < 0
      ? (key === ']' ? 0 : state.design.nodes.length - 1)
      : (idx + delta + state.design.nodes.length) % state.design.nodes.length
    return { ...state, selectedNodeId: state.design.nodes[nextIdx].id }
  }

  if (key === 'Enter' || key === 'c' || key === 'C') {
    if (!state.selectedNodeId) return { ...state }
    if (!state.connectingFrom) {
      return { ...state, connectingFrom: state.selectedNodeId }
    }
    if (state.connectingFrom !== state.selectedNodeId) {
      const edge: [string, string] = [state.connectingFrom, state.selectedNodeId]
      const exists = state.design.edges.some(([a, b]) => a === edge[0] && b === edge[1])
      return {
        ...state,
        design: { ...state.design, edges: exists ? state.design.edges : [...state.design.edges, edge] },
        connectingFrom: undefined,
      }
    }
    return { ...state }
  }

  const deltas: Record<string, [number, number]> = {
    ArrowLeft: [-NUDGE, 0],
    ArrowRight: [NUDGE, 0],
    ArrowUp: [0, -NUDGE],
    ArrowDown: [0, NUDGE],
  }
  const delta = deltas[key]
  if (!delta || !state.selectedNodeId) return { ...state }

  return {
    ...state,
    design: {
      ...state.design,
      nodes: state.design.nodes.map(n =>
        n.id === state.selectedNodeId ? { ...n, x: n.x + delta[0], y: n.y + delta[1] } : n,
      ),
    },
  }
}

/** Screen-reader announcement for a simulation result. */
export function formatAriaLiveScore(score: number, passed: number, total: number): string {
  return `Design score ${score} out of 100. ${passed} of ${total} requirements passed.`
}
