import { useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import type { Problem } from '../content/types'
import type { SimResult } from '../sim/engine'
import { useApp, type SavedDesign } from '../store'
import {
  createInterviewSession,
  evaluateInterviewPhase,
  finalizeInterview,
  INTERVIEW_PHASES,
  type InterviewPhaseEvaluation,
  type InterviewReport,
  type InterviewSessionV2,
} from '../ai/interviewer'
import GithubPocModal from './GithubPocModal'
import { exportAdrMarkdown, exportC4, exportMermaid, exportTerraformHcl } from './exporters'

export interface ProblemExtensionProps {
  problem: Problem
  mode: 'build' | 'fix'
  design?: SavedDesign
  simResult?: SimResult | null
  getDesign?: () => { d: SavedDesign; r: SimResult } | null
  onLoadDesign?: (d: SavedDesign) => void
  interviewMode?: boolean
}

type CodeExportKind = 'c4' | 'mermaid' | 'terraform'

export function ProblemToolbarSlot({
  problem,
  design,
  simResult,
  getDesign,
  interviewMode = false,
}: ProblemExtensionProps) {
  const [sp] = useSearchParams()
  const adrs = useApp(s => s.adrs)
  const urlInterview = interviewMode || sp.get('interview') === '1'
  const [prevUrlInterview, setPrevUrlInterview] = useState(urlInterview)
  const [showInterview, setShowInterview] = useState(urlInterview)
  if (urlInterview !== prevUrlInterview) {
    setPrevUrlInterview(urlInterview)
    setShowInterview(urlInterview)
  }

  const [showGithub, setShowGithub] = useState(false)
  const [modalSnap, setModalSnap] = useState<{ d: SavedDesign; r: SimResult } | null>(null)
  const [exportKind, setExportKind] = useState<CodeExportKind | null>(null)

  const [session, setSession] = useState<InterviewSessionV2>(() => createInterviewSession(problem))
  const [answer, setAnswer] = useState('')
  const [interviewError, setInterviewError] = useState<string | null>(null)
  const [lastEval, setLastEval] = useState<InterviewPhaseEvaluation | null>(null)
  const [report, setReport] = useState<InterviewReport | null>(null)

  const currentDesign = modalSnap?.d ?? design ?? { nodes: [], edges: [] }
  const currentSim = modalSnap?.r ?? simResult ?? undefined

  const linkedAdr = (adrs ?? []).find(
    a =>
      a.linkedTargetId === problem.id ||
      a.problemId === problem.id ||
      a.linkedTargetId === problem.buildId ||
      a.linkedTargetId === problem.fixId,
  )
  const adrMarkdown = linkedAdr ? exportAdrMarkdown(linkedAdr) : undefined

  const activePhase = INTERVIEW_PHASES[session.phaseIndex]

  const handleInterviewSubmit = () => {
    const snap = getDesign?.() ?? null
    const d = snap?.d ?? design
    const r = snap?.r ?? simResult ?? undefined
    const topUtil = r ? Object.values(r.nodes).sort((a, b) => b.util - a.util)[0] : undefined
    const simContext = d
      ? {
          nodes: d.nodes.map(n => ({ id: n.id, type: n.type, replicas: n.replicas })),
          score: r?.score,
          bottleneck: topUtil && topUtil.util > 0.85 ? topUtil.type : undefined,
        }
      : undefined

    const evalRes = evaluateInterviewPhase(session, answer, simContext)
    if (evalRes.error) {
      setInterviewError(evalRes.error)
      return
    }
    setInterviewError(null)
    setSession(evalRes.session)
    setLastEval(evalRes)
    setAnswer('')
    if (evalRes.session.completed) {
      setReport(finalizeInterview(evalRes.session))
    }
  }

  const handleFinalize = () => {
    setReport(finalizeInterview(session))
  }

  const handleRestartInterview = () => {
    setSession(createInterviewSession(problem))
    setAnswer('')
    setInterviewError(null)
    setLastEval(null)
    setReport(null)
  }

  const handleDownloadTranscript = () => {
    if (!report) return
    const blob = new Blob([report.markdownTranscript], { type: 'text/markdown' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = `${problem.slug}-interview-transcript.md`
    a.click()
    URL.revokeObjectURL(url)
  }

  const exportText =
    exportKind === 'c4'
      ? exportC4(problem.title, currentDesign)
      : exportKind === 'mermaid'
        ? exportMermaid(problem.title, currentDesign)
        : exportKind === 'terraform'
          ? exportTerraformHcl(problem.title, currentDesign)
          : null

  return (
    <div className="flex flex-wrap items-center gap-2">
      <button
        type="button"
        onClick={() => setShowInterview(v => !v)}
        className="btn btn-ghost text-xs py-1 px-2.5"
      >
        AI Mock Interview
      </button>
      <button
        type="button"
        onClick={() => {
          setModalSnap(getDesign?.() ?? null)
          setShowGithub(true)
        }}
        className="btn btn-primary text-xs py-1 px-2.5"
      >
        Save PoC to GitHub
      </button>
      <button
        type="button"
        onClick={() => {
          setModalSnap(getDesign?.() ?? null)
          setExportKind(prev => (prev ? null : 'c4'))
        }}
        className="btn btn-ghost text-xs py-1 px-2.5"
      >
        Export C4/Mermaid
      </button>

      <GithubPocModal
        open={showGithub}
        mode="lab"
        score={currentSim?.score}
        design={currentDesign}
        simResult={currentSim}
        problem={problem}
        projectName={problem.slug}
        adrMarkdown={adrMarkdown}
        onClose={() => setShowGithub(false)}
      />

      {showInterview && (
        <div className="w-full mt-2 card p-4 space-y-3 border border-sky-400/30">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="text-sm font-semibold">Structured AI Mock Interviewer ({problem.id})</div>
            <div className="flex items-center gap-2 text-xs text-muted">
              <span>
                {session.completed
                  ? `Final Score: ${report?.overallScore ?? finalizeInterview(session).overallScore}/100`
                  : `Phase ${session.phaseIndex + 1}/${INTERVIEW_PHASES.length}`}
              </span>
              {!session.completed && session.transcript.length > 0 && (
                <button type="button" onClick={handleFinalize} className="btn btn-ghost text-xs py-0.5 px-2">
                  Finish &amp; Scorecard
                </button>
              )}
              <button type="button" onClick={handleRestartInterview} className="btn btn-ghost text-xs py-0.5 px-2">
                Restart
              </button>
            </div>
          </div>

          {!session.completed && activePhase && (
            <div className="space-y-1">
              <div className="text-xs font-semibold text-sky-300">{activePhase.title}</div>
              <p className="text-xs text-muted">{activePhase.prompt}</p>
              <div className="flex flex-wrap gap-1.5 pt-1">
                {activePhase.criteria.map(c => (
                  <span key={c} className="chip text-[11px]">{c}</span>
                ))}
              </div>
            </div>
          )}

          {session.transcript.length > 0 && (
            <div className="max-h-48 overflow-y-auto space-y-2 text-xs">
              {session.transcript.map((entry, i) => (
                <div key={i} className="p-2 rounded bg-white/5 space-y-1">
                  <div className="flex items-center justify-between font-semibold">
                    <span>{INTERVIEW_PHASES.find(p => p.id === entry.phase)?.title ?? entry.phase}</span>
                    <span>{entry.score}/100</span>
                  </div>
                  <p className="text-fg/90">{entry.answer}</p>
                  <p className="text-muted">{entry.feedback}</p>
                  {entry.followUp && <p className="text-sky-300">Follow-up: {entry.followUp}</p>}
                </div>
              ))}
            </div>
          )}

          {lastEval && lastEval.rubricBreakdown.length > 0 && (
            <div className="rounded border border-white/10 bg-black/20 p-2.5 space-y-1.5 text-xs">
              <div className="font-semibold">Latest Phase Rubric ({lastEval.score}/100)</div>
              {lastEval.rubricBreakdown.map(item => (
                <div key={item.criterion} className="flex items-center justify-between gap-2">
                  <span>{item.criterion} — <span className="text-muted">{item.note}</span></span>
                  <span className="font-mono">{item.score}/100</span>
                </div>
              ))}
              <div className="text-sky-300 pt-1">Follow-up: {lastEval.followUp}</div>
            </div>
          )}

          {interviewError && (
            <div role="alert" className="rounded border border-rose-400/40 bg-rose-500/10 px-3 py-1.5 text-xs text-rose-300">
              {interviewError}
            </div>
          )}

          {!session.completed && (
            <div className="flex gap-2">
              <input
                value={answer}
                onChange={e => setAnswer(e.target.value)}
                onKeyDown={e => {
                  if (e.key === 'Enter') {
                    e.preventDefault()
                    handleInterviewSubmit()
                  }
                }}
                placeholder="Explain your requirements, trade-offs, or scaling plan..."
                className="flex-1 px-3 py-1.5 rounded bg-black/30 border border-white/15 text-xs"
              />
              <button type="button" onClick={handleInterviewSubmit} className="btn btn-primary text-xs">
                Submit
              </button>
            </div>
          )}

          {report && (
            <div className="rounded border border-emerald-400/30 bg-emerald-500/5 p-3 space-y-2 text-xs">
              <div className="flex items-center justify-between gap-2">
                <div className="font-semibold">Interview Scorecard — {report.overallScore}/100</div>
                <button type="button" onClick={handleDownloadTranscript} className="btn btn-ghost text-xs py-1 px-2">
                  Download Transcript (.md)
                </button>
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-1.5 font-mono">
                {report.phaseScores.map(ps => (
                  <div key={ps.phase} className="rounded bg-black/30 px-2 py-1 flex justify-between">
                    <span>{ps.phase}</span>
                    <span>{ps.score}</span>
                  </div>
                ))}
              </div>
              <pre className="max-h-48 overflow-auto rounded bg-black/40 border border-white/10 p-2 text-[11px] whitespace-pre-wrap">
                {report.markdownTranscript}
              </pre>
            </div>
          )}
        </div>
      )}

      {exportKind && exportText !== null && (
        <div className="w-full mt-2 card p-3 space-y-2 border border-white/10">
          <div className="flex items-center gap-1.5">
            {(['c4', 'mermaid', 'terraform'] as CodeExportKind[]).map(kind => (
              <button
                key={kind}
                type="button"
                onClick={() => setExportKind(kind)}
                className={`btn text-xs py-1 px-2 ${exportKind === kind ? 'btn-primary' : 'btn-ghost'}`}
              >
                {kind === 'c4' ? 'C4 Structurizr' : kind === 'mermaid' ? 'Mermaid' : 'Terraform HCL'}
              </button>
            ))}
            <button type="button" onClick={() => setExportKind(null)} className="btn btn-ghost text-xs py-1 px-2 ml-auto">
              Close
            </button>
          </div>
          <pre className="w-full p-3 rounded bg-black/40 border border-white/10 text-[11px] overflow-x-auto">
            {exportText}
          </pre>
        </div>
      )}
    </div>
  )
}

export function ProblemResultsSlot({ problem, simResult }: ProblemExtensionProps) {
  if (!simResult) return null
  const failed = simResult.checks.filter(c => !c.pass)
  if (failed.length === 0) {
    return (
      <div className="mt-2 p-2.5 rounded-lg bg-emerald-500/10 border border-emerald-500/30 text-xs text-emerald-300">
        All checks passed for {problem.id}! Use <strong>Save PoC to GitHub</strong> in the toolbar to publish your architecture + README.
      </div>
    )
  }
  return (
    <div className="mt-2 p-2.5 rounded-lg bg-amber-500/10 border border-amber-500/30 text-xs text-amber-300">
      {failed.length} failed check{failed.length > 1 ? 's' : ''} automatically queued into your SRS flashcards for review.
    </div>
  )
}

export function ProblemFooterSlot(_props: ProblemExtensionProps) {
  return null
}
