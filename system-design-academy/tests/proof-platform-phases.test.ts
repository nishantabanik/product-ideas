import { describe, expect, it } from 'vitest'
import { buildAdversarialChallenge, scoreAdversarialDefense } from '../src/features/proof-platform/rubric'
import { simulateGpuInference } from '../src/features/proof-platform/gpu-inference'
import { BROWNFIELD_MIGRATIONS, evaluateSaGate, validateMigrationOrder } from '../src/features/proof-platform/sa-gate'

describe('Phase 2-4: Adversarial Rubric, GPU Inference, SA Gate & Migrations', () => {
  it('generates role-calibrated adversarial challenges and grades numeric/tradeoff/failure signals', () => {
    const ch = buildAdversarialChallenge('deep-dive', 'Inference', 'L7 Principal/Architect')
    expect(ch.question).toContain('L7 Principal Defense')
    const weak = scoreAdversarialDefense('Just add more servers.', 'L7 Principal/Architect')
    expect(weak.passed).toBe(false)
    const strong = scoreAdversarialDefense(
      'We use paged KV-cache with 4x H100 GPUs instead of single GPU because 140GB weights overflow on OOM; failover routes to a smaller replica.',
      'L7 Principal/Architect',
    )
    expect(strong.passed).toBe(true)
    expect(strong.score).toBe(100)
  })

  it('computes VRAM, GPUs/replica, TTFT/TPOT, and $/1M tokens for 70B FP16 inference', () => {
    const res = simulateGpuInference({
      modelParamsB: 70,
      precisionBytes: 2,
      contextTokens: 8192,
      batchSize: 16,
      gpuVramGb: 80,
      gpuHourlyUsd: 3,
      targetRps: 20,
      outputTokensPerReq: 300,
      cacheHitRatio: 0.25,
    })
    expect(res.weightsGb).toBeGreaterThan(140)
    expect(res.gpusPerReplica).toBeGreaterThanOrEqual(3)
    expect(res.costPer1MOutputTokensUsd).toBeGreaterThan(0)
  })

  it('evaluates Senior SA Gate RPO/RTO/egress and validates zero-downtime migration order', () => {
    const passGate = evaluateSaGate({
      replicationMbPerSec: 100,
      egressPricePerGb: 0.02,
      rpoTargetMinutes: 5,
      rtoTargetMinutes: 15,
      multiRegionActive: true,
      monthlyBudgetUsd: 10000,
    })
    expect(passGate.pass).toBe(true)

    const failGate = evaluateSaGate({
      replicationMbPerSec: 500,
      egressPricePerGb: 0.02,
      rpoTargetMinutes: 1,
      rtoTargetMinutes: 5,
      multiRegionActive: false,
      monthlyBudgetUsd: 2000,
    })
    expect(failGate.pass).toBe(false)
    expect(failGate.recommendations.length).toBeGreaterThanOrEqual(2)

    const m = BROWNFIELD_MIGRATIONS[0]
    expect(validateMigrationOrder(m.id, m.correctOrder).pass).toBe(true)
    expect(validateMigrationOrder(m.id, [...m.correctOrder].reverse()).pass).toBe(false)
  })
})
