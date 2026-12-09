import { useState } from 'react'
import { simulateGpuInference, type GpuInferenceInput } from './gpu-inference'

export default function GpuInferencePanel() {
  const [cfg, setCfg] = useState<GpuInferenceInput>({
    modelParamsB: 70,
    precisionBytes: 2,
    contextTokens: 8192,
    batchSize: 16,
    gpuVramGb: 80,
    gpuHourlyUsd: 3.0,
    targetRps: 25,
    outputTokensPerReq: 300,
    cacheHitRatio: 0.25,
  })

  const res = simulateGpuInference(cfg)

  const numRow = (label: string, value: number, onChange: (n: number) => void, step = 1) => (
    <label className="flex items-center justify-between gap-2 text-xs">
      <span className="text-muted">{label}</span>
      <input
        type="number"
        step={step}
        value={value}
        onChange={e => onChange(Number(e.target.value) || 0)}
        className="w-28 bg-surface-2 border border-line rounded px-2 py-1 font-mono text-right"
      />
    </label>
  )

  return (
    <div className="space-y-3">
      <div className="font-semibold text-sm">AI / GPU Inference &amp; Token-Economics</div>
      {numRow('Model size (B params)', cfg.modelParamsB, v => setCfg(c => ({ ...c, modelParamsB: Math.max(1, v) })))}
      <label className="flex items-center justify-between gap-2 text-xs">
        <span className="text-muted">Precision</span>
        <select
          value={cfg.precisionBytes}
          onChange={e => setCfg(c => ({ ...c, precisionBytes: Number(e.target.value) as 2 | 1 | 0.5 }))}
          className="w-28 bg-surface-2 border border-line rounded px-2 py-1 font-mono"
        >
          <option value={2}>FP16 (2B)</option>
          <option value={1}>FP8 (1B)</option>
          <option value={0.5}>INT4 (0.5B)</option>
        </select>
      </label>
      {numRow('Context tokens', cfg.contextTokens, v => setCfg(c => ({ ...c, contextTokens: Math.max(128, v) })), 512)}
      {numRow('Batch size (conc.)', cfg.batchSize, v => setCfg(c => ({ ...c, batchSize: Math.max(1, v) })))}
      {numRow('GPU VRAM (GB)', cfg.gpuVramGb, v => setCfg(c => ({ ...c, gpuVramGb: Math.max(16, v) })))}
      {numRow('Target RPS', cfg.targetRps, v => setCfg(c => ({ ...c, targetRps: Math.max(0.1, v) })))}
      {numRow('Output tokens / req', cfg.outputTokensPerReq, v => setCfg(c => ({ ...c, outputTokensPerReq: Math.max(10, v) })))}
      {numRow('Prompt cache hit (0-0.95)', cfg.cacheHitRatio, v => setCfg(c => ({ ...c, cacheHitRatio: Math.min(0.95, Math.max(0, v)) })), 0.05)}

      <div className="grid grid-cols-2 gap-2 pt-2 font-mono text-xs">
        {[
          ['Weights / KV-Cache', `${res.weightsGb} / ${res.kvCacheGb} GB`],
          ['GPUs / Replica', `${res.gpusPerReplica} (${res.totalVramPerReplicaGb} GB)`],
          ['Total GPUs (N+1 HA)', String(res.totalGpusWithHa)],
          ['TTFT / TPOT', `${res.ttftMs} ms / ${res.tpotMs} ms`],
          ['$/1M Output Tokens', `$${res.costPer1MOutputTokensUsd}`],
          ['Topology', res.interconnect.split(' ')[0]],
        ].map(([k, v]) => (
          <div key={k} className="card p-2">
            <div className="text-muted text-[10px] uppercase">{k}</div>
            <div className="text-sm text-accent">{v}</div>
          </div>
        ))}
      </div>
    </div>
  )
}
