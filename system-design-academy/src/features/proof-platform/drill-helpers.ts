import type { SavedDesign } from '../../store'
import type { ChaosDrillId } from './chaos'

export type DrillLevel = 1 | 2 | 3 | 4 | 5 | 6 | 7

export interface DesignDrill {
  id: string
  level: DrillLevel
  levelLabel: string
  tier: string
  title: string
  buildingBlocks: string[]
  prompt: string
  constraints: string[]
  mathQuestion: string
  mathUnit: string
  mathHint: string
  expectedAnswer: number
  tolerancePct: number
  tradeoffQuestion: string
  tradeoffOptions: { label: string; correct: boolean; explanation: string }[]
  chaosDrillId: ChaosDrillId
  warRoomPreset: string
  problemId?: string
  starterDesign: SavedDesign
}

export function chainDesign(types: Array<[string, number]>): SavedDesign {
  const nodes = types.map(([type, replicas], i) => ({
    id: `n${i + 1}`,
    type,
    replicas,
    x: i * 170,
    y: i % 2 === 0 ? 100 : 160,
  }))
  const edges: [string, string][] = []
  for (let i = 0; i < nodes.length - 1; i++) edges.push([nodes[i].id, nodes[i + 1].id])
  return { nodes, edges }
}

export interface CompactDrillInput {
  id: string
  level: DrillLevel
  levelLabel: string
  tier: string
  title: string
  buildingBlocks: string[]
  prompt: string
  constraints: string[]
  mathQuestion: string
  mathUnit: string
  mathHint: string
  expectedAnswer: number
  tolerancePct?: number
  correctTradeoff: string
  correctWhy: string
  wrongTradeoff: string
  wrongWhy: string
  chaosDrillId: ChaosDrillId
  warRoomPreset: string
  problemId?: string
  chain: Array<[string, number]>
}

export function mkDrill(d: CompactDrillInput): DesignDrill {
  return {
    id: d.id,
    level: d.level,
    levelLabel: d.levelLabel,
    tier: d.tier,
    title: d.title,
    buildingBlocks: d.buildingBlocks,
    prompt: d.prompt,
    constraints: d.constraints,
    mathQuestion: d.mathQuestion,
    mathUnit: d.mathUnit,
    mathHint: d.mathHint,
    expectedAnswer: d.expectedAnswer,
    tolerancePct: d.tolerancePct ?? 0.12,
    tradeoffQuestion: `What is the key architectural decision for ${d.title}?`,
    tradeoffOptions: [
      { label: d.correctTradeoff, correct: true, explanation: d.correctWhy },
      { label: d.wrongTradeoff, correct: false, explanation: d.wrongWhy },
    ],
    chaosDrillId: d.chaosDrillId,
    warRoomPreset: d.warRoomPreset,
    problemId: d.problemId,
    starterDesign: chainDesign(d.chain),
  }
}
