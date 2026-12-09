export interface GpuInferenceInput {
  modelParamsB: number      // e.g. 70 for 70B
  precisionBytes: 2 | 1 | 0.5 // FP16=2, FP8=1, INT4=0.5
  contextTokens: number     // e.g. 8192
  batchSize: number         // concurrent sequences per replica
  gpuVramGb: number         // e.g. 80 for H100
  gpuHourlyUsd: number      // e.g. 3.0 per GPU/hr
  targetRps: number         // incoming requests/sec
  outputTokensPerReq: number
  cacheHitRatio: number     // 0..0.95 semantic/prompt cache hit
}

export interface GpuInferenceResult {
  weightsGb: number
  kvCacheGb: number
  totalVramPerReplicaGb: number
  gpusPerReplica: number
  effectiveRps: number
  tokensPerSecPerReplica: number
  replicasNeeded: number
  totalGpusWithHa: number
  ttftMs: number
  tpotMs: number
  costPer1MOutputTokensUsd: number
  interconnect: string
}

export function simulateGpuInference(input: GpuInferenceInput): GpuInferenceResult {
  const weightsGb = input.modelParamsB * input.precisionBytes * 1.1 // +10% activation/runtime overhead
  // Approximate KV cache: ~0.5 MB per token for 70B FP16, scaled by modelParamsB/70 & precision
  const kvMbPerToken = 0.5 * (input.modelParamsB / 70) * (input.precisionBytes / 2)
  const kvCacheGb = (input.contextTokens * input.batchSize * kvMbPerToken) / 1024
  const totalVramPerReplicaGb = weightsGb + kvCacheGb
  const gpusPerReplica = Math.max(1, Math.ceil(totalVramPerReplicaGb / Math.max(16, input.gpuVramGb)))

  const effectiveRps = input.targetRps * (1 - Math.min(0.95, Math.max(0, input.cacheHitRatio)))
  // Larger models & quantized weights affect token generation speed
  const baseTokensPerSec = (1400 / Math.max(7, input.modelParamsB)) * (2 / input.precisionBytes) * Math.min(24, Math.max(1, input.batchSize * 0.6))
  const tokensPerSecPerReplica = Math.max(10, Math.round(baseTokensPerSec * gpusPerReplica * 0.75))
  const rpsPerReplica = Math.max(0.2, tokensPerSecPerReplica / Math.max(1, input.outputTokensPerReq))

  const replicasNeeded = Math.max(1, Math.ceil(effectiveRps / rpsPerReplica))
  const totalGpusWithHa = (replicasNeeded + 1) * gpusPerReplica // N+1 HA replica

  const ttftMs = Math.round(45 + (input.contextTokens / 1024) * 18 * (input.modelParamsB / 70))
  const tpotMs = Math.round(1000 / Math.max(1, tokensPerSecPerReplica / Math.max(1, input.batchSize)))

  const hourlyCost = totalGpusWithHa * input.gpuHourlyUsd
  const totalOutputTokensPerHour = Math.max(1, effectiveRps * input.outputTokensPerReq * 3600)
  const costPer1MOutputTokensUsd = (hourlyCost / totalOutputTokensPerHour) * 1_000_000

  const interconnect = gpusPerReplica <= 8 ? 'Single-node NVLink (TP)' : 'Multi-node InfiniBand / RoCE (TP + PP)'

  return {
    weightsGb: Number(weightsGb.toFixed(1)),
    kvCacheGb: Number(kvCacheGb.toFixed(1)),
    totalVramPerReplicaGb: Number(totalVramPerReplicaGb.toFixed(1)),
    gpusPerReplica,
    effectiveRps: Number(effectiveRps.toFixed(1)),
    tokensPerSecPerReplica,
    replicasNeeded,
    totalGpusWithHa,
    ttftMs,
    tpotMs,
    costPer1MOutputTokensUsd: Number(costPer1MOutputTokensUsd.toFixed(2)),
    interconnect,
  }
}
