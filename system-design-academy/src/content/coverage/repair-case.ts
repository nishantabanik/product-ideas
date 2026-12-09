export type RepairCase = readonly [
  setup: string,
  repair: string,
  repairEvidence: string,
  alternative: string,
  alternativeEvidence: string,
]

export type RepairOption = { label: string; evidence: string; pass: boolean }

export type EvaluatedRepair = {
  setup: string
  options: RepairOption[]
}
