import { CONTAINERS_ADVANCED } from './containers-advanced'
import { CONTAINERS_BASIC } from './containers-basic'
import { CONTAINERS_INTERMEDIATE } from './containers-intermediate'
import { LINUX_ADVANCED } from './linux-advanced'
import { LINUX_BASIC } from './linux-basic'
import { LINUX_INTERMEDIATE } from './linux-intermediate'
import { NETWORKING_ADVANCED } from './networking-advanced'
import { NETWORKING_BASIC } from './networking-basic'
import { NETWORKING_INTERMEDIATE } from './networking-intermediate'

export const FOUNDATION_PACKS = [
  LINUX_BASIC, LINUX_INTERMEDIATE, LINUX_ADVANCED,
  CONTAINERS_BASIC, CONTAINERS_INTERMEDIATE, CONTAINERS_ADVANCED,
  NETWORKING_BASIC, NETWORKING_INTERMEDIATE, NETWORKING_ADVANCED,
]
export const FOUNDATION_ROWS = FOUNDATION_PACKS.flatMap(pack => pack.rows)
export const FOUNDATION_LESSONS = FOUNDATION_PACKS.flatMap(pack => pack.lessons)
export { FOUNDATION_SUBJECTS } from './types'
export type { FoundationLevel, FoundationRow, FoundationSubject } from './types'
