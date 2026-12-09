export type TrackId = 'software' | 'ml' | 'llm' | 'agentic' | 'cloud' | 'security'
export type Level = 'easy' | 'medium' | 'hard'
export type Category = 'client' | 'compute' | 'networking' | 'database' | 'messaging' | 'reliability'

/** A component type available in the canvas palette. */
export interface ComponentDef {
  type: string // e.g. 'app-server'
  label: string
  category: Category
  description: string
  /** Max requests/sec one instance handles at 100% utilisation. */
  capacityRps: number
  /** Added latency in ms for one hop through this component. */
  latencyMs: number
  /** USD per month for one instance. */
  costPerMonth: number
  /** Optional: fraction of reads absorbed (caches, CDN). 0..1 */
  hitRatio?: number
  /** Brand components: palette group (aws/azure/gcp/platform/…), official icon key, and generic behaviour they inherit. */
  group?: string
  icon?: string
  base?: string
}

/** Rich guide content blocks. */
export type WidgetName = 'cache-latency' | 'cache-stampede' | 'littles-law' | 'replica-sizing' | 'availability' | 'token-cost'
export type Block =
  | { kind: 'p'; text: string }
  | { kind: 'h'; text: string }
  | { kind: 'key'; text: string } // "Key idea" callout
  | { kind: 'myth'; myth: string; truth: string } // "Common misconception"
  | { kind: 'formula'; title: string; expr: string; example: string }
  | { kind: 'flow'; caption: string; lanes: { title?: string; steps: { title: string; sub?: string }[] }[] }
  | { kind: 'table'; caption?: string; head: string[]; rows: string[][] }
  | { kind: 'quiz'; question: string; options: string[]; answer: number; explain: string }
  | { kind: 'faq'; q: string; a: string }
  | { kind: 'terms'; items: { term: string; def: string }[] }
  | { kind: 'steps'; items: string[] }
  | { kind: 'note'; text: string } // "Concretely:" numeric note
  | { kind: 'widget'; name: WidgetName } // interactive slider playground

export interface Chapter {
  id: string
  tag: string // e.g. 'Foundations', 'Mechanics'
  title: string
  summary: string
  blocks: Block[]
}

export interface Guide {
  slug: string
  track: TrackId
  group: string // e.g. 'Caching & Delivery'
  tier: 'Foundations' | 'Intermediate' | 'Advanced' | 'Expert'
  section: string // e.g. 'Section 08'
  title: string
  intro: string
  outcome: string
  chapters: Chapter[]
  labIds: string[] // problem ids
  references?: { label: string; url: string }[]
}

export interface Requirement {
  id: string
  text: string
  /** Machine-checkable rule evaluated by the simulator. */
  check:
    | { type: 'throughput'; rps: number } // design must serve rps without any node > maxUtil
    | { type: 'maxUtil'; pct: number }
    | { type: 'budget'; usd: number }
    | { type: 'p95'; ms: number }
    | { type: 'hasComponent'; component: string; min?: number }
    | { type: 'noEdge'; from: string; to: string } // forbid a direct edge between two types
    | { type: 'path'; through: string[] } // some path entry->... must traverse these types in order
    | { type: 'redundant'; component: string } // at least 2 instances
    | { type: 'config'; component: string; key: string; value: string } // some node of that type has config[key] === value
  points: number
}

export interface ProblemDesignNode {
  id: string
  type: string
  x: number
  y: number
  replicas?: number
  label?: string
  config?: Record<string, string>
}

export interface Problem {
  id: string // canonical ID, equals buildId (e.g. 'SSA0041')
  buildId: string // e.g. 'SSA0041', 'ML0001', 'LLM0001', 'AGT0001', 'CLD0001'
  fixId: string // paired Fix variant ID (e.g. 'FTS0041', 'FTM0001', 'FTL0001', 'FTA0001', 'FTC0001')
  slug: string
  title: string
  track: TrackId
  section: string // human section name e.g. 'Servers & Compute'
  level: Level
  minutes: number
  concepts: string[]
  /** true => fully playable; false => catalog-only (coming in a later batch). */
  playable: boolean
  statement?: string
  hint?: string
  reference?: string
  trafficRps?: number // entry load at client
  readRatio?: number // 0..1 for cache math
  budget?: number
  required?: string[] // component types
  requirements?: Requirement[]
  solution?: { nodes: ProblemDesignNode[]; edges: [string, string][]; explain: string }
  /** Optional broken starting design for "Fix" mode. */
  broken?: { nodes: ProblemDesignNode[]; edges: [string, string][] }
  popular?: 'gold' | 'silver' | 'bronze'
}

export interface ConceptNode { id: string; type: string; label?: string; col: number; row: number }
export interface ConceptEdge { from: string; to: string; label?: string; /** Route under the cards when a direct line would cross a node. */ route?: 'below' }
export interface ConceptDiagram { id: string; title: string; caption: string; nodes: ConceptNode[]; edges: ConceptEdge[] }

export type RoadmapAvailability = 'available' | 'partial' | 'coming-soon'
export type RoleFamily = 'engineering' | 'data-ml' | 'ai-llm' | 'cloud-platform' | 'architecture'

export interface RoleRoadmapSection {
  title: string
  guideSlugs: string[]
  problemIds: string[]
}

export interface RoleRoadmap {
  id: string
  name: string
  family: RoleFamily
  whoFor: string
  prerequisites: string[]
  estimatedHours: number
  availability: RoadmapAvailability
  sections: RoleRoadmapSection[]
}

export type CompanyId =
  | 'meta' | 'google' | 'amazon' | 'uber'
  | 'stripe' | 'netflix' | 'microsoft' | 'atlassian'

export interface CompanyLoopStage {
  stage: string
  focus: string
  durationMin: number
}

export interface CompanyPack {
  id: CompanyId
  name: string
  tagline: string
  problemIds: string[]
  focusSkills: string[]
  loopStages: CompanyLoopStage[]
}

export type CloudProviderId = 'aws' | 'azure' | 'gcp'
export type CloudStageId =
  | 'architecture'
  | 'migration'
  | 'landing-zone'
  | 'networking'
  | 'identity-security'
  | 'operations'
export type CloudStageKind = CloudStageId

export interface CloudDesignPillar {
  name: string
  focus: string
}

export interface CloudDesignModule {
  framework: string
  summary?: string
  pillars: CloudDesignPillar[]
  referenceServices?: string[]
  guideSlugs?: string[]
  problemIds?: string[]
}

export interface CloudMigrationModule {
  methodology: string
  summary?: string
  strategies: string[]
  phases: string[]
  tooling?: string[]
  guideSlugs?: string[]
  problemIds?: string[]
}

export interface CloudLandingZoneModule {
  framework: string
  hierarchy: string[]
  summary?: string
  accountHierarchy?: string[]
  guardrails: string[]
  sharedServices?: string[]
  guideSlugs?: string[]
  problemIds?: string[]
}

export interface CloudStageDecisionOption {
  id: string
  label: string
  correct: boolean
  rationale: string
}

export interface CloudStageDecision {
  id: string
  prompt: string
  options: CloudStageDecisionOption[]
}

export interface CloudStageSpec {
  id: CloudStageId
  title: string
  summary: string
  checklist: string[]
  /** Palette component ids rendered as chips and used by the stage canvas. */
  services: string[]
  decisions: CloudStageDecision[]
  keyServices?: string[]
  guideSlugs?: string[]
  problemIds?: string[]
  defaultNodes?: ProblemDesignNode[]
  defaultEdges?: [string, string][]
}

export interface CloudProviderSpec {
  id: CloudProviderId
  name: string
  tagline: string
  guideSlugs: string[]
  problemIds: string[]
  design: CloudDesignModule
  migration: CloudMigrationModule
  landingZone: CloudLandingZoneModule
  stages: CloudStageSpec[]
}

export interface CaseLayer {
  id: string
  name: string
  components: string[]
  summary: string
}

export interface CaseStudy {
  id: 'uber' | 'netflix' | 'discord' | 'stripe' | 'twitter-x' | 'whatsapp'
  slug?: string
  company: string
  title: string
  summary: string
  scaleMetrics: { label: string; value: string }[]
  layers: CaseLayer[]
  tradeoffs: string[]
  failureModes: string[]
  promptQuestion: string
  modelAnswer: string
  relatedGuideSlugs: string[]
  relatedProblemIds: string[]
  diagramId?: string
  nodes?: ProblemDesignNode[]
  edges?: [string, string][]
}

export interface AdrSimSnapshot {
  score?: number
  p95?: number
  totalCost?: number
  [key: string]: unknown
}

export interface AdrRecord {
  id: string
  title: string
  status: 'Proposed' | 'Accepted' | 'Deprecated' | 'Superseded'
  date?: string
  problemId?: string
  context: string
  drivers?: string | string[]
  decision: string
  alternatives?: string
  optionsConsidered?: string | string[]
  consequences: string
  linkedTargetId?: string
  simSnapshot?: AdrSimSnapshot
  updatedAt: number | string
}

export interface AutoSrsCard {
  id: string // `fail:${problemId}:${reqId}`
  problemId: string
  problemTitle: string
  reqId: string
  prompt: string
  answer: string
  box: number
  due: number
  createdAt: number
}

export interface AuthUser {
  id: string
  handle: string
  email?: string
  displayName: string
  avatarUrl?: string
  role?: 'learner' | 'instructor'
}

export interface SyncSnapshot {
  version: 1
  updatedAt: number
  best: Record<string, number>
  designs: Record<string, {
    nodes: { id: string; type: string; x: number; y: number; replicas: number; label?: string; config?: Record<string, string> }[]
    edges: [string, string][]
  }>
  designUpdatedAt?: Record<string, number>
  chaptersRead: Record<string, true>
  quiz: Record<string, boolean>
  lists: Record<string, string[]>
  notes: Record<string, string>
  xp: number
  weekXp: number
  week: string
  streak: number
  lastActive?: string
  freezes: number
  activity: Record<string, number>
  badges: Record<string, string>
  adrs: AdrRecord[]
  customRoadmaps: RoleRoadmap[]
  srsAutoCards: AutoSrsCard[]
  locale: string
}
