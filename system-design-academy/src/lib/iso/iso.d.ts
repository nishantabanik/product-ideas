export interface IsoNodeLike {
  id: string
  label: string
  shape: string
  x: number
  y: number
  icon?: string
  sub?: string
}

export interface IsoZoneLike {
  id: string
  label: string
  x: number
  y: number
  w: number
  h: number
}

export declare const PEOPLE: Set<string>
export declare const SHAPES: Record<string, (node: IsoNodeLike) => string>

export declare class Scene {
  constructor(host: HTMLElement)
  build(nodes: IsoNodeLike[], zones?: IsoZoneLike[], translate?: (text: string) => string, still?: boolean): void
  apply(state: unknown): void
  stop(): void
  destroy(): void
  pause(value: boolean): void
  speed(rate: number): void
}

export declare function stateAt(
  lesson: { nodes: IsoNodeLike[]; zones: IsoZoneLike[]; steps: Record<string, unknown>[] },
  index: number,
): { vis: Set<string> }
