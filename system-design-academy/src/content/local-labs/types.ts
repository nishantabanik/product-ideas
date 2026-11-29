export type LocalCloudProvider = 'aws' | 'azure' | 'gcp'

export interface LocalIaCPath {
  status: 'supported' | 'partial' | 'unverified'
  summary: string
  files: { path: string; label: string }[]
  configuration?: string
  initialize: string[]
  apply: string[]
  verify: string[]
  destroy: string[]
}

export interface LocalCloudLab {
  id: string
  provider: LocalCloudProvider
  title: string
  summary: string
  minutes: number
  services: string[]
  gui: { status: 'available' | 'partial'; steps: string[] }
  terraform: LocalIaCPath
  pulumi: LocalIaCPath
  notes: string[]
}
