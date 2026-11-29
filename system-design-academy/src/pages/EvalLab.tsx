import { useMemo, useState } from 'react'
import {
  DEFAULT_EVAL_RUBRIC,
  DEFAULT_RUBRIC,
  EVAL_PRESETS,
  SAMPLE_EVAL_CASES,
  compareEvalRuns,
  computeDrift,
  parseEvalDataset,
  runEvalSuite,
  runEvaluation,
} from '../sim/eval'

const SAMPLE_DRIFT_POINTS = [
  { timestamp: '2026-11-20', score: 92, embeddingDist: 0.05 },
  { timestamp: '2026-11-22', score: 89, embeddingDist: 0.09 },
  { timestamp: '2026-11-25', score: 74, embeddingDist: 0.18 },
]

export default function EvalLab() {
  const [thresholdPct, setThresholdPct] = useState(5)
  const [driftShift, setDriftShift] = useState(0)
  const [presetId, setPresetId] = useState(EVAL_PRESETS[0]?.id ?? '')
  const [customDataset, setCustomDataset] = useState('')
  const [maxLatencyMs, setMaxLatencyMs] = useState(DEFAULT_RUBRIC.maxLatencyMs)
  const [maxCostUsd, setMaxCostUsd] = useState(DEFAULT_RUBRIC.maxCostUsd)
  const [weights, setWeights] = useState<Record<string, number>>(() => ({ ...DEFAULT_RUBRIC.weights }))
  const [evaluation, setEvaluation] = useState<ReturnType<typeof runEvaluation>>()
  const [baselineRun, setBaselineRun] = useState<ReturnType<typeof runEvaluation>>()
  const [parseError, setParseError] = useState<string>()

  const preset = EVAL_PRESETS.find(p => p.id === presetId) ?? EVAL_PRESETS[0]

  const currentDist = [
    Math.max(0.05, 0.25 - driftShift * 0.15),
    0.35,
    0.25,
    0.15 + driftShift * 0.15,
  ]
  const summary = runEvalSuite(SAMPLE_EVAL_CASES, DEFAULT_EVAL_RUBRIC, {
    regressionThresholdPct: thresholdPct,
    currentDist,
  })

  const driftReport = useMemo(() => {
    const simulated = [
      ...SAMPLE_DRIFT_POINTS,
      {
        timestamp: '2026-11-27',
        score: Math.round(90 - driftShift * 35),
        embeddingDist: Number((0.08 + driftShift * 0.45).toFixed(2)),
      },
    ]
    return computeDrift(simulated, 0.2)
  }, [driftShift])

  const activeRubric = { weights, maxLatencyMs, maxCostUsd }

  const handleRunEvaluation = () => {
    let rows = preset?.rows ?? []
    if (customDataset.trim()) {
      const parsed = parseEvalDataset(customDataset)
      if (parsed.error) {
        setParseError(parsed.error)
        return
      }
      setParseError(undefined)
      rows = parsed.rows
    } else {
      setParseError(undefined)
    }
    const nextRun = runEvaluation(rows, activeRubric)
    if (!baselineRun) setBaselineRun(runEvaluation(rows, DEFAULT_RUBRIC))
    setEvaluation(nextRun)
  }

  const comparison = evaluation && baselineRun ? compareEvalRuns(baselineRun, evaluation) : null

  return (
    <div className="max-w-5xl mx-auto px-4 py-8 space-y-6">
      <div>
        <span className="chip text-xs">P1 Interactive Lab</span>
        <h1 className="text-3xl font-bold mt-2">ML &amp; LLM Evaluation Lab</h1>
        <p className="text-sm text-muted mt-1">
          LLM-as-judge rubric scoring, regression gating vs production baseline, and Population Stability Index (PSI) drift detection.
        </p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4 card p-5">
        <label className="space-y-1 text-xs">
          <span className="font-semibold">Regression Gate Threshold: {thresholdPct}%</span>
          <input type="range" min={1} max={20} value={thresholdPct} onChange={e => setThresholdPct(Number(e.target.value))} className="w-full" />
        </label>
        <label className="space-y-1 text-xs">
          <span className="font-semibold">Simulated Production Feature Drift: {Math.round(driftShift * 100)}%</span>
          <input type="range" min={0} max={1} step={0.05} value={driftShift} onChange={e => setDriftShift(Number(e.target.value))} className="w-full" />
        </label>
      </div>

      <section className="card p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="font-semibold">Offline Golden Dataset Evaluation</h2>
          {comparison && (
            <span className={`chip text-xs ${comparison.deltaPct < 0 ? 'text-rose-300' : 'text-emerald-300'}`}>
              vs Baseline: {comparison.deltaPct >= 0 ? `+${comparison.deltaPct}%` : `${comparison.deltaPct}%`}
            </span>
          )}
        </div>
        <label className="block text-xs space-y-1">
          <span>Dataset preset</span>
          <select
            className="block w-full max-w-xl bg-surface-2 border border-line rounded px-3 py-2 text-sm"
            value={presetId}
            onChange={e => {
              setPresetId(e.target.value)
              setEvaluation(undefined)
              setBaselineRun(undefined)
              setParseError(undefined)
            }}
          >
            {EVAL_PRESETS.map(item => <option key={item.id} value={item.id}>{item.name}</option>)}
          </select>
        </label>
        <label className="block text-xs space-y-1">
          <span>Optional custom JSON / NDJSON / CSV dataset (overrides preset when non-empty)</span>
          <textarea
            rows={3}
            value={customDataset}
            onChange={e => setCustomDataset(e.target.value)}
            placeholder='[{"id":"r1","prompt":"Hi","expected":"Hello","output":"Hello","latencyMs":120,"costUsd":0.001}]'
            className="w-full bg-surface-2 border border-line rounded px-3 py-2 text-xs font-mono"
          />
        </label>
        {parseError && <div className="text-xs text-rose-400" role="alert">{parseError}</div>}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
          {Object.entries(weights).map(([dim, val]) => (
            <label key={dim} className="space-y-1">
              <span className="capitalize">{dim} weight</span>
              <input
                type="number"
                step={0.05}
                min={0}
                max={1}
                value={val}
                onChange={e => setWeights(prev => ({ ...prev, [dim]: Number(e.target.value) }))}
                className="w-full bg-surface-2 border border-line rounded px-2 py-1 text-xs"
              />
            </label>
          ))}
        </div>
        <div className="flex flex-wrap gap-3 text-xs">
          <label className="flex items-center gap-2">
            <span>Maximum latency (ms)</span>
            <input
              type="number"
              aria-label="Maximum latency"
              value={maxLatencyMs}
              onChange={e => setMaxLatencyMs(Number(e.target.value))}
              className="w-24 bg-surface-2 border border-line rounded px-2 py-1"
            />
          </label>
          <label className="flex items-center gap-2">
            <span>Maximum cost ($)</span>
            <input
              type="number"
              step={0.005}
              aria-label="Maximum cost"
              value={maxCostUsd}
              onChange={e => setMaxCostUsd(Number(e.target.value))}
              className="w-24 bg-surface-2 border border-line rounded px-2 py-1"
            />
          </label>
        </div>
        <div className="flex flex-wrap gap-2">
          <button type="button" className="btn btn-primary" onClick={handleRunEvaluation}>Run Evaluation</button>
          {evaluation && (
            <button
              type="button"
              className="btn btn-ghost"
              onClick={() => setBaselineRun(evaluation)}
            >
              Pin Current Run as Baseline
            </button>
          )}
        </div>
        {evaluation && (
          <div className="space-y-2 text-sm">
            <div>Pass rate: <b>{evaluation.passRate}%</b> · Average score: <b>{evaluation.avgScore}</b></div>
            {comparison && (comparison.regressed.length > 0 || comparison.improved.length > 0) && (
              <div className="text-xs text-muted">
                Improved: {comparison.improved.join(', ') || 'none'} · Regressed: {comparison.regressed.join(', ') || 'none'}
              </div>
            )}
            <div className="space-y-1">
              {evaluation.results.map(row => (
                <div key={row.id} className="text-xs text-muted flex justify-between border-b border-white/5 py-1">
                  <span>{row.id}: {row.score}/100 ({row.pass ? 'pass' : 'fail'})</span>
                  <span>groundedness {row.criteria.groundedness} · format {row.criteria.format}</span>
                </div>
              ))}
            </div>
          </div>
        )}
      </section>

      <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
        <div className="card p-4">
          <div className="text-xs text-muted">Candidate Avg</div>
          <div className="text-2xl font-bold text-sky-400">{summary.candidateAvg} / 5</div>
        </div>
        <div className="card p-4">
          <div className="text-xs text-muted">Pass Rate</div>
          <div className="text-2xl font-bold text-emerald-400">{summary.passRate}%</div>
        </div>
        <div className="card p-4">
          <div className="text-xs text-muted">CI Release Gate</div>
          <div className={`text-xl font-bold ${summary.gatePassed ? 'text-emerald-400' : 'text-rose-400'}`}>
            {summary.gatePassed ? 'PASS' : 'BLOCKED'}
          </div>
        </div>
        <div className="card p-4">
          <div className="text-xs text-muted">Drift PSI ({summary.driftStatus})</div>
          <div className={`text-2xl font-bold ${summary.driftStatus === 'retrain' ? 'text-rose-400' : summary.driftStatus === 'monitor' ? 'text-amber-400' : 'text-emerald-400'}`}>
            {summary.driftPsi}
          </div>
        </div>
      </div>

      {driftReport.breached && (
        <div className="card p-4 border border-amber-400/30 space-y-1">
          <div className="text-xs font-semibold text-amber-300">Drift Alerts Detected</div>
          {driftReport.alerts.map((alert, idx) => (
            <div key={idx} className="text-xs text-muted">{alert}</div>
          ))}
        </div>
      )}

      <div className="card p-5 space-y-3">
        <h2 className="font-semibold">Golden Dataset Rubric Breakdown</h2>
        <div className="space-y-2">
          {summary.cases.map((c, idx) => (
            <div key={c.caseId} className="p-3 rounded-lg bg-white/5 border border-white/10 text-xs space-y-1">
              <div className="flex items-center justify-between font-semibold">
                <span>{c.caseId}: {SAMPLE_EVAL_CASES[idx]?.prompt}</span>
                <span className={c.passed ? 'text-emerald-400' : 'text-rose-400'}>
                  {c.candidateScore}/5 (baseline {c.baselineScore})
                </span>
              </div>
              <div className="text-muted">{c.rationale}</div>
            </div>
          ))}
        </div>
      </div>
    </div>
  )
}
