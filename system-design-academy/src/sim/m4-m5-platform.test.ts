import { beforeEach, describe, expect, it, vi } from 'vitest'
import { DEFAULT_EVAL_RUBRIC, SAMPLE_EVAL_CASES, computePsi, runEvalSuite } from './eval'
import { simulateAgentTrace } from './agentTrace'
import { runCloudScenario } from './cloudScenarios'
import { advanceInterviewSession, overallInterviewScore, startInterviewSession } from '../ai/interviewer'
import { buildGitHubPocBundle, pushPocToGitHub } from '../services/githubPoc'
import { exportAsAdrMarkdown, exportAsC4PlantUml, importKubernetesYaml, importTerraformHcl } from '../tools/infraImporters'
import { ariaLabelForNode, buildOfflinePack, generateAiRoadmap, t, validateAuthoringGuide } from '../tools/platformHelpers'
import { problemById } from '../content'
import { simulate } from './engine'
import { handleProxy } from '../../server/proxy'
import { resetDbForTests } from '../../server/db'

describe('M4 interactive labs, AI interviewer, GitHub PoC, and P2 tooling', () => {
  it('runs ML/LLM eval suite and computes drift PSI', () => {
    const res = runEvalSuite(SAMPLE_EVAL_CASES, DEFAULT_EVAL_RUBRIC)
    expect(res.cases).toHaveLength(4)
    expect(res.candidateAvg).toBeGreaterThan(0)
    expect(computePsi([0.25, 0.25, 0.25, 0.25], [0.7, 0.1, 0.1, 0.1])).toBeGreaterThan(0.2)
  })

  it('simulates agent traces with loop, timeout, and context-overflow injections', () => {
    const normal = simulateAgentTrace('Design MCP gateway')
    expect(normal.terminatedBy).toBe('final_answer')
    expect(normal.totalCostUsd).toBeGreaterThan(0)

    expect(simulateAgentTrace('Loop test', { injection: 'loop' }).terminatedBy).toBe('loop_breaker')
    expect(simulateAgentTrace('Timeout test', { injection: 'timeout' }).terminatedBy).toBe('timeout')
    expect(simulateAgentTrace('Overflow test', { injection: 'context-overflow' }).terminatedBy).toBe('context_compacted')
  })

  it('simulates cloud rollout, node-loss, slo-burn, and terraform-drift scenarios', () => {
    expect(runCloudScenario('rollout', { hasAutoRollback: true }).autoMitigated).toBe(true)
    expect(runCloudScenario('node-loss', { replicas: 1, hasPdb: false }).autoMitigated).toBe(false)
    expect(runCloudScenario('slo-burn').timeline.length).toBeGreaterThan(0)
    expect(runCloudScenario('terraform-drift').errorBudgetBurnedPct).toBe(0)
  })

  it('runs structured 6-phase AI mock interviewer and scores responses', () => {
    const prob = problemById('SSA0001')!
    let s = startInterviewSession(prob)
    for (const ans of [
      'Target 10k RPS, 99.9% availability SLO, <50ms p95 latency, read heavy 90/10.',
      'Client -> load balancer -> stateless app server -> redis cache -> postgres database.',
      'Use Redis TTL + consistent hashing shard key; trade eventual consistency for latency.',
      'Replicate across AZs with read replicas, health checks, and SLO burn rate alerts.',
      'Failure modes include cache timeout and database overload; use circuit breakers and retries.',
      'Trade cost against latency, monitor SLOs and error budget, then review capacity after launch.',
    ]) {
      s = advanceInterviewSession(s, ans)
    }
    expect(s.completed).toBe(true)
    expect(overallInterviewScore(s)).toBeGreaterThan(50)
  })

  it('builds a full GitHub PoC bundle + README.md and pushes cleanly', async () => {
    const prob = problemById('SSA0001')!
    const sol = prob.solution!
    const sim = simulate(sol.nodes.map(n => ({ ...n, replicas: n.replicas ?? 1 })), sol.edges.map(([source, target]) => ({ source, target })), prob)
    const bundle = buildGitHubPocBundle(
      { nodes: sol.nodes.map(n => ({ ...n, replicas: n.replicas ?? 1 })), edges: sol.edges },
      sim,
      prob,
    )
    expect(bundle.readmeMd).toContain(prob.title)
    expect(bundle.files['README.md'].length).toBeGreaterThan(50)
    expect(bundle.files['diagram.mmd']).toContain('flowchart LR')
    expect(bundle.files['infra/main.tf']).toContain('terraform')

    const mockFetch = vi.fn(async (url: string) => {
      if (String(url).endsWith('/user/repos')) {
        return new Response(JSON.stringify({ full_name: 'user/poc-repo', html_url: 'https://github.com/user/poc-repo' }), { status: 201 })
      }
      return new Response(JSON.stringify({ content: { path: 'ok' } }), { status: 201 })
    }) as unknown as typeof fetch

    const pushRes = await pushPocToGitHub({ token: 'ghp_test', repoName: 'poc-repo', bundle }, mockFetch)
    expect(pushRes.ok).toBe(true)
    expect(pushRes.repoUrl).toBe('https://github.com/user/poc-repo')
  })

  it('supports TF/K8s import, C4/ADR export, AI roadmap, authoring validator, offline packs, i18n/a11y', () => {
    const tf = importTerraformHcl('resource "aws_lb" "edge" {}\nresource "aws_rds_cluster" "main" {}')
    expect(tf.nodes.length).toBe(3)
    const k8s = importKubernetesYaml('kind: Ingress\nmetadata:\n  name: web\n---\nkind: Deployment\nmetadata:\n  name: api')
    expect(k8s.nodes.length).toBe(3)

    const c4 = exportAsC4PlantUml({ nodes: tf.nodes.map(n => ({ ...n, replicas: n.replicas ?? 1 })), edges: tf.edges }, 'Test')
    expect(c4).toContain('@startuml')
    expect(exportAsAdrMarkdown({ id: 'ADR-001', title: 'Test', status: 'Accepted', context: 'C', decision: 'D', consequences: 'Q' })).toContain('# ADR-001')

    expect(generateAiRoadmap('Learn Agentic AI and MCP').targetTrack).toBe('agentic')
    expect(validateAuthoringGuide({ slug: 'g1', title: 'G1', track: 'cloud', chapters: [{ id: 'c', tag: 't', title: 'T', summary: 's', blocks: [] }] }).valid).toBe(true)
    expect(buildOfflinePack('cloud').guideCount).toBeGreaterThanOrEqual(12)
    expect(t('saveGithub', 'es')).toBe('Guardar PoC en GitHub')
    expect(ariaLabelForNode('app-server', 'API', 3)).toBe('API, 3 replicas')
  })
})

describe('M5 backend API routes', () => {
  beforeEach(() => resetDbForTests())

  it('supports auth, cloud sync, community solutions, leaderboard, public profile, and classroom', async () => {
    const reg = await handleProxy(new Request('http://localhost/api/auth/register', {
      method: 'POST',
      body: JSON.stringify({ handle: 'tester_one', displayName: 'Tester One', password: 'StrongPassword123!' }),
    }))
    expect(reg?.status).toBe(201)
    const { token } = (await reg!.json()) as { token: string }

    const syncRes = await handleProxy(new Request('http://localhost/api/sync', {
      method: 'POST',
      headers: { authorization: `Bearer ${token}` },
      body: JSON.stringify({ snapshot: { xp: 500, best: { SSA0001: 100 } }, leaderboardOptIn: true }),
    }))
    expect(syncRes?.status).toBe(200)

    const lbRes = await handleProxy(new Request('http://localhost/api/leaderboard'))
    const lb = (await lbRes!.json()) as { leaders: { handle: string }[] }
    expect(lb.leaders.some(l => l.handle === 'tester_one')).toBe(true)

    const profRes = await handleProxy(new Request('http://localhost/api/profile/tester_one'))
    expect(profRes?.status).toBe(200)

    const clsRes = await handleProxy(new Request('http://localhost/api/classroom', {
      method: 'POST',
      headers: { authorization: `Bearer ${token}` },
      body: JSON.stringify({ name: 'Cohort A', assignedProblemIds: ['SSA0001'] }),
    }))
    expect(clsRes?.status).toBe(201)

    const pocRes = await handleProxy(new Request('http://localhost/api/github/poc', {
      method: 'POST',
      body: JSON.stringify({ repoName: 'my-poc', files: { 'README.md': '# PoC' } }),
    }))
    // Export is a user-authorized GitHub write; never create a repo without an explicit token.
    expect(pocRes?.status).toBe(401)
  })
})
