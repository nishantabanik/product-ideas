export type TrackId = 'software' | 'ml' | 'llm' | 'agentic' | 'cloud' | 'security'
export type Level = 'easy' | 'medium' | 'hard'
export type Category = 'client' | 'compute' | 'networking' | 'database' | 'messaging' | 'reliability' | 'ai' | 'cloud'
export type RoadmapAvailability = 'available' | 'partial' | 'coming-soon'
export type CloudProviderId = 'aws' | 'azure' | 'gcp'
export type CompanyId = 'meta' | 'google' | 'amazon' | 'uber' | 'stripe' | 'netflix' | 'microsoft' | 'atlassian'

export interface ComponentDef {
  type: string
  label: string
  category: string
  description: string
  capacityRps: number
  latencyMs: number
  costPerMonth: number
  hitRatio?: number
  group?: string
  icon?: string
  base?: string
}

export interface DiagramNodeSpec {
  id: string
  type: string
  x: number
  y: number
  replicas?: number
  label?: string
  config?: Record<string, string>
}

export interface ConceptNode {
  id: string
  type: string
  label?: string
  col: number
  row: number
}

export interface ConceptEdge {
  from: string
  to: string
  label?: string
  route?: 'below'
}

export interface ConceptDiagram {
  id: string
  title: string
  caption: string
  nodes: ConceptNode[]
  edges: ConceptEdge[]
}

export interface Chapter {
  id: string
  tag: string
  title: string
  summary: string
  blocks: Array<Record<string, unknown>>
}

export interface Guide {
  slug: string
  track: TrackId
  group: string
  tier: 'Foundations' | 'Advanced' | 'Expert'
  section: string
  title: string
  intro: string
  outcome: string
  chapters: Chapter[]
  labIds: string[]
  explainerId?: string
}

export interface Requirement {
  id: string
  text: string
  check: Record<string, unknown>
  points: number
}

export interface Problem {
  id: string
  buildId?: string
  fixId?: string
  slug: string
  title: string
  track: TrackId
  section: string
  level: Level
  minutes: number
  concepts: string[]
  playable: boolean
  statement?: string
  hint?: string
  reference?: string
  trafficRps?: number
  readRatio?: number
  budget?: number
  required?: string[]
  requirements?: Requirement[]
  solution?: {
    nodes: DiagramNodeSpec[]
    edges: [string, string][]
    explain: string
  }
  broken?: {
    nodes: DiagramNodeSpec[]
    edges: [string, string][]
  }
  popular?: 'gold' | 'silver' | 'bronze'
}

export interface TrackMeta {
  id: TrackId
  name: string
  short: string
}

export interface SimNode {
  id: string
  type: string
  replicas: number
  config?: Record<string, string>
}

export interface SimEdge {
  source: string
  target: string
}

export interface CheckResult {
  req: Requirement
  pass: boolean
  earned: number
  detail: string
}

export interface SimResult {
  nodes: Record<string, { id: string; type: string; inRps: number; capacity: number; util: number; cost: number }>
  edgeRps: Record<string, number>
  totalCost: number
  p95: number
  checks: CheckResult[]
  score: number
  bottleneck?: { id: string; type: string; inRps: number; capacity: number; util: number; cost: number }
  warnings: string[]
}

export interface SavedDesign {
  nodes: Array<{ id: string; type: string; x: number; y: number; replicas: number; label?: string; config?: Record<string, string> }>
  edges: [string, string][]
}

export interface RoleRoadmapSection {
  title: string
  guideSlugs: string[]
  problemIds: string[]
  available?: boolean
}

export interface RoleRoadmap {
  id: string
  name: string
  family: string
  whoFor: string
  prerequisites: string[]
  estimatedHours: number
  availability: RoadmapAvailability
  sections: RoleRoadmapSection[]
}

export interface CompanyPack {
  id: CompanyId
  name: string
  tagline: string
  problemIds: string[]
  focusSkills: string[]
  loopStages: Array<{ stage: string; focus: string; durationMin: number }>
}

export interface CloudStageDecision {
  id: string
  prompt: string
  options: Array<{ id: string; label: string; correct: boolean; rationale: string }>
}

export interface CloudStageSpec {
  id: 'architecture' | 'migration' | 'landing-zone' | 'networking' | 'identity-security' | 'operations'
  title: string
  summary: string
  services: string[]
  checklist: string[]
  decisions: CloudStageDecision[]
}

export interface CloudProviderSpec {
  id: CloudProviderId
  name: string
  tagline: string
  guideSlugs: string[]
  problemIds: string[]
  design: { framework: string; pillars: Array<{ name: string; focus: string }> }
  migration: { methodology: string; phases: string[]; strategies: string[] }
  landingZone: { framework: string; hierarchy: string[]; guardrails: string[] }
  stages: CloudStageSpec[]
}

export interface CaseStudy {
  id: 'uber' | 'netflix' | 'discord' | 'stripe' | 'twitter-x' | 'whatsapp'
  company: string
  title: string
  summary: string
  scaleMetrics: Array<{ label: string; value: string }>
  layers: Array<{ id: string; name: string; components: string[]; summary: string }>
  tradeoffs: string[]
  failureModes: string[]
  promptQuestion: string
  modelAnswer: string
  relatedGuideSlugs: string[]
  relatedProblemIds: string[]
}

export interface AdrRecord {
  id: string
  title: string
  status: 'Proposed' | 'Accepted' | 'Deprecated' | 'Superseded'
  context: string
  drivers: string
  optionsConsidered: string
  decision: string
  consequences: string
  linkedTargetId?: string
  simSnapshot?: { score: number; p95: number; totalCost: number }
  updatedAt: string
}

export interface AuthUser {
  id: string
  handle: string
  email?: string
  displayName?: string
}

export interface SyncSnapshot {
  best: Record<string, number>
  designs: Record<string, SavedDesign>
  chaptersRead: Record<string, true>
  quiz: Record<string, boolean>
  lists: Record<string, string[]>
  notes: Record<string, string>
  xp: number
  weekXp: number
  badges: Record<string, string>
  adrs?: AdrRecord[]
  customRoadmaps?: RoleRoadmap[]
  locale?: string
}

export interface AppStoreState {
  best: Record<string, number>
  designs: Record<string, SavedDesign>
  chaptersRead: Record<string, true>
  quiz: Record<string, boolean>
  lists: Record<string, string[]>
  notes: Record<string, string>
  xp: number
  weekXp: number
  week: string
  streak: number
  activity: Record<string, number>
  badges: Record<string, string>
  adrs?: AdrRecord[]
  customRoadmaps?: RoleRoadmap[]
  locale?: string
  auth?: { token: string | null; user: AuthUser | null }
  award(xp: number, msg?: string): void
  submit(problemId: string, score: number, checks?: CheckResult[]): void
  saveDesign(problemId: string, d: SavedDesign): void
  markChapter(key: string): void
  answerQuiz(key: string, correct: boolean): void
  toggleList(list: string, id: string): void
  setNote(id: string, text: string): void
  exportSnapshot?: () => SyncSnapshot
  mergeCloudSnapshot?: (snap: SyncSnapshot) => void
  setLocale?: (locale: string) => void
  saveAdr?: (adr: AdrRecord) => void
  deleteAdr?: (id: string) => void
  saveCustomRoadmap?: (rm: RoleRoadmap) => void
  deleteCustomRoadmap?: (id: string) => void
  reset(): void
}

export interface AppStoreHook {
  getState(): AppStoreState
  setState(partial: Partial<AppStoreState>): void
  persist?: {
    rehydrate: () => Promise<void> | void
  }
}

export interface ContentModule {
  GUIDES: Guide[]
  PROBLEMS: Problem[]
  TRACKS: TrackMeta[]
  labsFor: (g: Guide) => Problem[]
  guideBySlug: (slug: string) => Guide | undefined
  problemById: (id: string) => Problem | undefined
  guideForProblem: (p: Problem) => Guide | undefined
  groupsFor: (track: TrackId) => Array<{ tier: string; group: string; guides: Guide[] }>
  expertGroups: () => Array<[string, Problem[]]>
}

export interface ComponentsModule {
  COMPONENTS: ComponentDef[]
  COMPONENT_MAP: Record<string, ComponentDef>
}

export interface DiagramsModule {
  DIAGRAMS: Record<string, ConceptDiagram>
  GUIDE_DIAGRAM: Record<string, string>
  guideDiagram: (slug: string) => ConceptDiagram | undefined
  chapterDiagram: (guide: Guide, chapter: Chapter) => ConceptDiagram | undefined
}

export interface SimEngineModule {
  simulate: (
    nodes: SimNode[],
    edges: SimEdge[],
    p: Pick<Problem, 'trafficRps' | 'readRatio' | 'requirements'>,
    overrideRps?: number,
  ) => SimResult
}

export interface ServerEnv {
  [key: string]: unknown
}
