import { useState } from 'react'
import type { Problem } from '../content/types'
import { buildPocBundle, canExportPoc } from '../services/githubPoc'
import type { SimResult } from '../sim/engine'
import type { SavedDesign } from '../store'

export interface GithubPocModalProps {
  open: boolean
  projectName: string
  design: SavedDesign
  simResult?: SimResult
  problem?: Problem
  adrMarkdown?: string
  mode?: 'lab' | 'sandbox'
  score?: number
  onClose: () => void
}

/** Accessible preview and GitHub push modal for locally generated PoC bundles. */
export default function GithubPocModal({
  open,
  projectName,
  design,
  simResult,
  problem,
  adrMarkdown,
  mode,
  score,
  onClose,
}: GithubPocModalProps) {
  const [repoName, setRepoName] = useState(projectName)
  const [token, setToken] = useState('')
  const [selectedFile, setSelectedFile] = useState('README.md')
  const [status, setStatus] = useState<{ kind: 'idle' | 'busy' | 'ok' | 'err'; text?: string; repoUrl?: string }>({ kind: 'idle' })

  if (!open) return null

  const effectiveMode = mode ?? (problem ? 'lab' : 'sandbox')
  const gate = canExportPoc({ mode: effectiveMode, score: score ?? simResult?.score, design })
  const bundle = buildPocBundle({ projectName: repoName.trim() || projectName, design, simResult, problem, adrMarkdown })
  const fileKeys = Object.keys(bundle.files)
  const activeKey = fileKeys.includes(selectedFile) ? selectedFile : 'README.md'

  const handleDownload = () => {
    const blob = new Blob([JSON.stringify(bundle, null, 2)], { type: 'application/json' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = `${bundle.projectName}-poc-bundle.json`
    a.click()
    URL.revokeObjectURL(url)
  }

  const handlePush = async () => {
    if (!gate.allowed) return
    if (!token.trim()) {
      setStatus({ kind: 'err', text: 'Enter a GitHub personal access token (repo scope) or download locally.' })
      return
    }
    setStatus({ kind: 'busy', text: 'Creating GitHub repository and committing PoC files...' })
    try {
      const res = await fetch('/api/github/poc', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({
          token: token.trim(),
          repoName: repoName.trim() || bundle.projectName,
          files: bundle.files,
        }),
      })
      const data = (await res.json().catch(() => ({}))) as {
        repoUrl?: string
        commitSha?: string
        error?: { message?: string } | string
      }
      if (!res.ok) {
        const msg = typeof data.error === 'string' ? data.error : data.error?.message ?? `GitHub push failed (${res.status})`
        setStatus({ kind: 'err', text: msg })
        return
      }
      setStatus({
        kind: 'ok',
        text: `Published PoC${data.commitSha ? ` (${data.commitSha.slice(0, 7)})` : ''}`,
        repoUrl: data.repoUrl,
      })
    } catch (err) {
      setStatus({ kind: 'err', text: err instanceof Error ? err.message : 'Network error pushing PoC' })
    }
  }

  return (
    <div className="fixed inset-0 z-50 grid place-items-center bg-black/60 p-4" onClick={onClose}>
      <section
        role="dialog"
        aria-modal="true"
        aria-labelledby="github-poc-title"
        className="card w-full max-w-2xl max-h-[85vh] overflow-auto p-5 space-y-4"
        onClick={event => event.stopPropagation()}
      >
        <div className="flex items-center justify-between gap-3">
          <h2 id="github-poc-title" className="text-lg font-semibold">Save PoC to GitHub</h2>
          <button type="button" className="btn btn-ghost" onClick={onClose} aria-label="Close dialog">Close</button>
        </div>

        {!gate.allowed && (
          <div className="rounded border border-amber-400/40 bg-amber-400/10 p-3 text-xs text-amber-200" role="alert">
            {gate.reason}
          </div>
        )}

        <p className="text-sm text-muted">Bundle ready: {fileKeys.join(', ')}</p>

        <div className="flex flex-wrap gap-1.5">
          {fileKeys.map(key => (
            <button
              key={key}
              type="button"
              onClick={() => setSelectedFile(key)}
              className={`btn text-xs py-1 px-2.5 ${activeKey === key ? 'btn-primary' : 'btn-ghost'}`}
            >
              {key}
            </button>
          ))}
        </div>

        <pre className="max-h-60 overflow-auto rounded border border-line bg-surface-2 p-3 text-xs">
          {bundle.files[activeKey]}
        </pre>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs">
          <label className="space-y-1">
            <span>Repository name</span>
            <input
              aria-label="Repository name"
              value={repoName}
              onChange={e => setRepoName(e.target.value)}
              className="w-full rounded border border-line bg-surface-2 px-3 py-1.5"
            />
          </label>
          <label className="space-y-1">
            <span>GitHub token</span>
            <input
              type="password"
              aria-label="GitHub token"
              placeholder="ghp_... (repo scope)"
              value={token}
              onChange={e => setToken(e.target.value)}
              className="w-full rounded border border-line bg-surface-2 px-3 py-1.5"
            />
          </label>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2">
          <button type="button" className="btn btn-ghost text-xs" onClick={handleDownload}>
            Download Bundle Offline
          </button>
          <button
            type="button"
            className="btn btn-primary text-xs"
            disabled={!gate.allowed || status.kind === 'busy'}
            onClick={handlePush}
          >
            {status.kind === 'busy' ? 'Pushing...' : 'Push to GitHub'}
          </button>
        </div>

        {status.text && (
          <div className={`text-xs ${status.kind === 'err' ? 'text-rose-400' : 'text-emerald-400'}`}>
            {status.text}{' '}
            {status.repoUrl && (
              <a href={status.repoUrl} target="_blank" rel="noreferrer" className="underline">
                {status.repoUrl}
              </a>
            )}
          </div>
        )}
      </section>
    </div>
  )
}
