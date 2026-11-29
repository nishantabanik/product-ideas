import { useState } from 'react'
import type { SavedDesign } from '../store'
import { simulate } from '../sim/engine'
import { buildGitHubPocBundle, pushPocToGitHub } from '../services/githubPoc'
import { exportAsC4PlantUml, importKubernetesYaml, importTerraformHcl } from '../tools/infraImporters'

export interface SandboxExtensionProps {
  title: string
  trafficRps: number
  readRatio: number
  getDesign: () => SavedDesign | undefined
  onLoadDesign: (d: SavedDesign) => void
}

export function SandboxToolbarSlot({ title, trafficRps, readRatio, getDesign, onLoadDesign }: SandboxExtensionProps) {
  const [panel, setPanel] = useState<'none' | 'import' | 'github' | 'c4'>('none')
  const [manifestText, setManifestText] = useState('')
  const [token, setToken] = useState('')
  const [repoName, setRepoName] = useState('')
  const [status, setStatus] = useState<string | null>(null)

  const handleImport = () => {
    const isK8s = /apiVersion:|kind:/i.test(manifestText)
    const parsed = isK8s ? importKubernetesYaml(manifestText) : importTerraformHcl(manifestText)
    onLoadDesign({
      nodes: parsed.nodes.map(n => ({ ...n, replicas: n.replicas ?? 1 })),
      edges: parsed.edges,
    })
    setPanel('none')
  }

  const handleGithubSave = async () => {
    const d = getDesign()
    if (!d) return
    const sim = simulate(d.nodes, d.edges.map(([source, target]) => ({ source, target })), { trafficRps, readRatio })
    const bundle = buildGitHubPocBundle(d, sim, undefined, title)
    setStatus('Saving architecture + README to GitHub...')
    const res = await pushPocToGitHub({
      token,
      repoName: repoName.trim() || bundle.repoSlug,
      bundle,
    })
    setStatus(res.ok ? `Saved: ${res.repoUrl}` : `Error: ${res.error}`)
  }

  const current = getDesign()

  return (
    <div className="flex flex-wrap items-center gap-2">
      <button type="button" onClick={() => setPanel(p => p === 'import' ? 'none' : 'import')} className="btn btn-ghost text-xs py-1 px-2.5">
        Import TF/K8s
      </button>
      <button type="button" onClick={() => setPanel(p => p === 'c4' ? 'none' : 'c4')} className="btn btn-ghost text-xs py-1 px-2.5">
        Export C4
      </button>
      <button type="button" onClick={() => setPanel(p => p === 'github' ? 'none' : 'github')} className="btn btn-primary text-xs py-1 px-2.5">
        Save PoC to GitHub
      </button>

      {panel === 'import' && (
        <div className="w-full mt-2 card p-4 space-y-2 border border-white/15">
          <div className="text-xs font-semibold">Paste Terraform HCL or Kubernetes YAML</div>
          <textarea
            rows={4}
            value={manifestText}
            onChange={e => setManifestText(e.target.value)}
            placeholder='resource "aws_lb" "main" {}'
            className="w-full p-2 rounded bg-black/30 border border-white/15 text-xs font-mono"
          />
          <button type="button" onClick={handleImport} className="btn btn-primary text-xs">
            Import onto Canvas
          </button>
        </div>
      )}

      {panel === 'c4' && current && (
        <pre className="w-full mt-2 p-3 rounded bg-black/40 border border-white/10 text-[11px] overflow-x-auto">
          {exportAsC4PlantUml(current, title)}
        </pre>
      )}

      {panel === 'github' && (
        <div className="w-full mt-2 card p-4 space-y-2 border border-emerald-400/30">
          <div className="text-xs font-semibold">Save Sandbox Architecture + README.md to GitHub</div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            <input
              value={repoName}
              onChange={e => setRepoName(e.target.value)}
              placeholder="Repository name (e.g. my-arch-poc)"
              className="px-3 py-1.5 rounded bg-black/30 border border-white/15 text-xs"
            />
            <input
              type="password"
              value={token}
              onChange={e => setToken(e.target.value)}
              placeholder="GitHub token"
              className="px-3 py-1.5 rounded bg-black/30 border border-white/15 text-xs"
            />
          </div>
          <div className="flex items-center gap-2">
            <button type="button" onClick={handleGithubSave} className="btn btn-primary text-xs">Push to GitHub</button>
            {status && <span className="text-xs text-muted">{status}</span>}
          </div>
        </div>
      )}
    </div>
  )
}
