export type { DesignDrill, DrillLevel } from './drill-helpers'
import { L1_L2_DRILLS } from './drills-l1-l2'
import { L3_L4_DRILLS } from './drills-l3-l4'
import { L5_L6_DRILLS } from './drills-l5-l6'
import { L7_DRILLS } from './drills-l7'

export const DESIGN_DRILLS = [
  ...L1_L2_DRILLS,
  ...L3_L4_DRILLS,
  ...L5_L6_DRILLS,
  ...L7_DRILLS,
]
