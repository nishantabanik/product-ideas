import { DEFAULT_RUBRIC, compareEvalRuns, computePsi, runEvaluation } from '../../sim/eval'
import type { EvalRow } from '../../sim/eval'
import type { EvaluatedRepair } from './repair-case'

const customerRows = [
  { id: 'A', age: 34 },
  { id: 'B', age: null },
  { id: 'C', age: 0 },
  { id: 'D', age: 43 },
]
const invalidAges = customerRows.filter(row => row.age === null || row.age < 18)
const invalidRate = invalidAges.length / customerRows.length

const driftBaseline = [0.5, 0.3, 0.2]
const driftWindows = [
  { name: 'Monday', distribution: [0.48, 0.32, 0.2] },
  { name: 'Tuesday', distribution: [0.2, 0.3, 0.5] },
]
const driftThreshold = 0.2
const alertedWindows = driftWindows.flatMap(window => {
  const psi = computePsi(driftBaseline, window.distribution)
  return psi > driftThreshold ? [`${window.name} (${psi})`] : []
})
const driftEvidence = `${driftWindows.map(window => `${window.name}: ${computePsi(driftBaseline, window.distribution)}`).join('; ')}. Alert above ${driftThreshold}.`

const relevantPassages = new Set(['P2', 'P4'])
function retrievalOption(label: string, passages: string[]) {
  const hits = [...new Set(passages)].filter(passage => relevantPassages.has(passage)).length
  const recall = hits / relevantPassages.size
  return { label, evidence: `Top 3: ${passages.join(', ')}. Found ${hits} of ${relevantPassages.size} relevant passages (recall@3 ${(recall * 100).toFixed(0)}%).`, pass: recall === 1 }
}

const regressionBaseline: EvalRow[] = [
  { id: 'returns', prompt: 'What is the return window?', expected: 'Returns are accepted within thirty days', output: 'Returns are accepted within thirty days' },
  { id: 'exchange', prompt: 'What is the exchange window?', expected: 'Exchanges are accepted within seven days', output: 'Exchanges are accepted within seven days' },
  { id: 'shipping', prompt: 'When do orders ship?', expected: 'Orders ship within two business days', output: 'Orders ship within two business days' },
]
const baseline = runEvaluation(regressionBaseline, DEFAULT_RUBRIC)
function regressionOption(label: string, returnAnswer: string) {
  const rows = regressionBaseline.map(row => row.id === 'returns' ? { ...row, output: returnAnswer } : row)
  const candidate = runEvaluation(rows, DEFAULT_RUBRIC)
  const comparison = compareEvalRuns(baseline, candidate)
  return {
    label,
    evidence: `Fixed gold set using the app’s token-overlap scorer: ${candidate.avgScore}/100 vs ${baseline.avgScore}/100 baseline. Regressed rows: ${comparison.regressed.join(', ') || 'none'}. This is not an LLM judge or a live-model run.`,
    pass: comparison.regressed.length === 0,
  }
}

export const evaluationRepairs: Record<string, EvaluatedRepair> = {
  'data-pipelines/validation': {
    setup: 'A feature job publishes an adult-customer snapshot after checking only row count. The current age values are A=34, B=null, C=0, D=43. Adult age must be numeric and at least 18. Block publication if invalid ages exceed 25%. Which validation rule repairs the gate?',
    options: [
      { label: 'Count both null and under-18 values as invalid', evidence: `Rows ${invalidAges.map(row => row.id).join(' and ')} fail: ${invalidRate * 100}% invalid. The policy blocks the snapshot.`, pass: invalidRate > 0.25 },
      { label: 'Count null only; any numeric age is valid', evidence: `Counts one null (${customerRows.filter(row => row.age === null).length / customerRows.length * 100}%) and publishes. Row C breaks the age contract.`, pass: false },
    ],
  },
  'ml-monitoring-drift-detection/drift-detection': {
    setup: 'The monitor checks the median but misses shifts between three feature buckets. Training shares are [50%, 30%, 20%], Monday [48%, 32%, 20%], Tuesday [20%, 30%, 50%]. Replace the monitor with PSI against the training distribution. Alert above 0.2. Which alert should fire?',
    options: [
      { label: 'Alert on Tuesday only', evidence: `${driftEvidence} Breach: ${alertedWindows.join(', ')}.`, pass: alertedWindows.length === 1 && alertedWindows[0].startsWith('Tuesday') },
      { label: 'Alert on Monday and Tuesday', evidence: `${driftEvidence} Monday stays below the threshold.`, pass: alertedWindows.length === 2 },
    ],
  },
  'rag-advanced-patterns/rag-query-rewrite': {
    setup: 'The retriever treats “Can I return it outside the US?” as a keyword-only domestic returns query. The labeled evidence is P2 (international return eligibility) and P4 (international return procedure). The existing top 3 are P1, P5, P2. Ship a rewrite only if it retrieves both relevant passages in the top 3.',
    options: [
      retrievalOption('Resolve “it” from context and preserve the international constraint', ['P2', 'P4', 'P5']),
      retrievalOption('Expand return synonyms without the location constraint', ['P1', 'P2', 'P3']),
    ],
  },
  'llm-evaluation-evals-lab/eval-regression': {
    setup: 'A prompt update reports a sixty-day return window. The policy and baseline say thirty days. Keep the candidate only if no row regresses on a fixed set covering return, exchange and shipping windows. Which change passes the same gate?',
    options: [
      regressionOption('Ground the return answer in the active thirty-day policy', 'Returns are accepted within thirty days'),
      regressionOption('Reformat the sixty-day claims and preserve the new value', 'Returns are accepted within sixty days'),
    ],
  },
}
