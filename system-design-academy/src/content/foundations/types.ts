import type { LessonEntry } from '../iso/kit'

export type FoundationSubject = 'linux' | 'containers' | 'networking'
export type FoundationLevel = 'Basic' | 'Intermediate' | 'Advanced'

export const FOUNDATION_SUBJECTS: { id: FoundationSubject; name: string; short: string; description: string }[] = [
  { id: 'linux', name: 'Linux', short: 'Linux', description: 'Files, processes, services, storage, performance, and isolation on a Linux system.' },
  { id: 'containers', name: 'Containers: Docker & Podman', short: 'Containers', description: 'Images, containers, Compose, rootless Podman, container security, and how containers run.' },
  { id: 'networking', name: 'Networking', short: 'Networking', description: 'Addresses, DNS, HTTP, TCP, TLS, routing, load balancing, and troubleshooting.' },
]

/** Concept text for one foundations lesson. The first quiz option is always the correct one. */
export interface FoundationRow {
  slug: string
  subject: FoundationSubject
  level: FoundationLevel
  title: string
  summary: string
  core: string
  mechanism: string
  example: string
  tradeoff: string
  misconception: string
  truth: string
  exercise: string
  question: string
  options: [string, string, string]
  explanation: string
}

export interface FoundationPack {
  rows: FoundationRow[]
  lessons: LessonEntry[]
}
