import { useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { CLOUD_PROVIDERS, guideBySlug, problemById } from '../content'
import { COMPONENT_MAP } from '../content/components'
import type { CloudProviderId, CloudStageId } from '../content/types'

const PROVIDER_IDS: CloudProviderId[] = ['aws', 'azure', 'gcp']
const STAGE_IDS: CloudStageId[] = ['architecture', 'migration', 'landing-zone', 'networking', 'identity-security', 'operations']

export default function CloudProviders() {
  // Deep links (/cloud-providers?provider=azure&stage=landing-zone) stay shareable; bad values fall back to AWS.
  const [params, setParams] = useSearchParams()
  const queryKey = `${params.get('provider') ?? ''}|${params.get('stage') ?? ''}`
  const requestedProvider = params.get('provider') as CloudProviderId | null
  const requestedStage = params.get('stage') as CloudStageId | null
  const queryProviderId: CloudProviderId =
    requestedProvider && PROVIDER_IDS.includes(requestedProvider) ? requestedProvider : 'aws'
  const queryStageId: CloudStageId =
    requestedStage && STAGE_IDS.includes(requestedStage) ? requestedStage : 'architecture'
  const [selection, setSelection] = useState<{ query: string; provider: CloudProviderId; stage: CloudStageId } | null>(null)
  const providerId = selection?.query === queryKey ? selection.provider : queryProviderId
  const stageId = selection?.query === queryKey ? selection.stage : queryStageId
  const [pickedDecisions, setPickedDecisions] = useState<Record<string, string>>({})

  const selectProvider = (id: CloudProviderId) => {
    setSelection({ query: `${id}|architecture`, provider: id, stage: 'architecture' })
    setParams({ provider: id, stage: 'architecture' }, { replace: true })
  }

  const selectStage = (id: CloudStageId) => {
    setSelection({ query: `${providerId}|${id}`, provider: providerId, stage: id })
    setParams({ provider: providerId, stage: id }, { replace: true })
  }

  const provider = CLOUD_PROVIDERS.find((p) => p.id === providerId) ?? CLOUD_PROVIDERS[0]
  if (!provider) {
    return (
      <div className="max-w-4xl mx-auto px-4 py-12">
        <div className="card p-8"><h1 className="text-2xl font-bold">Cloud Providers</h1></div>
      </div>
    )
  }

  const activeStage = provider.stages.find((s) => s.id === stageId) ?? provider.stages[0]

  return (
    <div className="max-w-6xl mx-auto px-4 py-8 space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <span className="chip text-xs">Multi-Cloud Architecture</span>
          <h1 className="text-3xl font-bold mt-2">Cloud Design, Migration &amp; Landing Zones</h1>
          <p className="text-sm text-muted mt-1">
            Dedicated, provider-specific tracks and 6-stage architectures for AWS, Microsoft Azure, and Google Cloud.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Link to="/local-cloud-labs" className="btn btn-primary text-sm">Run local labs</Link>
          <Link to="/problems?track=cloud" className="btn btn-ghost text-sm">Design challenges</Link>
        </div>
      </div>

      {/* Provider selector */}
      <div className="flex flex-wrap gap-2">
        {CLOUD_PROVIDERS.map((p) => (
          <button
            key={p.id}
            type="button"
            onClick={() => selectProvider(p.id)}
            className={`px-4 py-2 rounded-xl text-sm font-semibold border transition ${
              p.id === provider.id
                ? 'border-cyan-400 bg-cyan-400/15 text-cyan-300'
                : 'border-white/10 bg-white/5 text-muted hover:border-white/25'
            }`}
          >
            {p.name}
          </button>
        ))}
      </div>

      {/* Core 3 Modules: Design / Migration / Landing Zone */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <div className="card p-5 space-y-3">
          <div className="text-xs font-semibold uppercase tracking-wide text-sky-400">Cloud Design</div>
          <p className="text-[11px] font-mono text-accent">{provider.design.framework}</p>
          {provider.design.summary && <p className="text-sm text-muted">{provider.design.summary}</p>}
          <ul className="list-disc pl-4 text-xs text-muted space-y-1">
            {provider.design.pillars.map((pillar) => (
              <li key={pillar.name}>
                <span className="font-semibold text-fg">{pillar.name}:</span> {pillar.focus}
              </li>
            ))}
          </ul>
          {provider.design.referenceServices && provider.design.referenceServices.length > 0 && (
            <div className="flex flex-wrap gap-1.5 pt-1">
              {provider.design.referenceServices.map((svc) => (
                <span key={svc} className="text-[11px] px-2 py-0.5 rounded bg-white/5">{svc}</span>
              ))}
            </div>
          )}
        </div>

        <div className="card p-5 space-y-3">
          <div className="text-xs font-semibold uppercase tracking-wide text-amber-400">Cloud Migration</div>
          <p className="text-[11px] font-mono text-accent">{provider.migration.methodology}</p>
          {provider.migration.summary && <p className="text-sm text-muted">{provider.migration.summary}</p>}
          <div className="space-y-1">
            <div className="text-xs font-semibold">Phases</div>
            <ul className="list-disc pl-4 text-xs text-muted space-y-1">
              {provider.migration.phases.map((ph) => <li key={ph}>{ph}</li>)}
            </ul>
          </div>
          <div className="space-y-1">
            <div className="text-xs font-semibold">Strategies</div>
            <div className="flex flex-wrap gap-1.5">
              {provider.migration.strategies.map((st) => (
                <span key={st} className="text-[11px] px-2 py-0.5 rounded bg-white/5">{st}</span>
              ))}
            </div>
          </div>
          {provider.migration.tooling && provider.migration.tooling.length > 0 && (
            <div className="flex flex-wrap gap-1.5 pt-1">
              {provider.migration.tooling.map((tool) => (
                <span key={tool} className="text-[11px] px-2 py-0.5 rounded bg-white/5">{tool}</span>
              ))}
            </div>
          )}
        </div>

        <div className="card p-5 space-y-3">
          <div className="text-xs font-semibold uppercase tracking-wide text-emerald-400">Landing Zone</div>
          <p className="text-[11px] font-mono text-accent">{provider.landingZone.framework}</p>
          {provider.landingZone.summary && <p className="text-sm text-muted">{provider.landingZone.summary}</p>}
          <ul className="list-disc pl-4 text-xs text-muted space-y-1">
            {provider.landingZone.hierarchy.map((acc) => <li key={acc}>{acc}</li>)}
          </ul>
          <div className="space-y-1">
            <div className="text-xs font-semibold">Guardrails</div>
            <ul className="list-disc pl-4 text-xs text-muted space-y-1">
              {provider.landingZone.guardrails.map((g) => <li key={g}>{g}</li>)}
            </ul>
          </div>
        </div>
      </div>

      {/* 6 Interactive Provider Stages */}
      <div className="card p-6 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-xl font-bold">{provider.name} — 6 Architecture Stages</h2>
          <span className="text-xs text-muted">{provider.tagline}</span>
        </div>

        <div className="flex flex-wrap gap-2">
          {provider.stages.map((st, idx) => (
            <button
              key={st.id}
              type="button"
              onClick={() => selectStage(st.id)}
              className={`px-3 py-1.5 rounded-lg text-xs font-medium border transition ${
                st.id === activeStage?.id
                  ? 'border-sky-400 bg-sky-400/15 text-sky-300'
                  : 'border-white/10 bg-white/5 text-muted hover:border-white/25'
              }`}
            >
              {idx + 1}. {st.title}
            </button>
          ))}
        </div>

        {activeStage && (
          <div className="p-5 rounded-xl bg-white/5 border border-white/10 space-y-4">
            <div>
              <h3 className="text-lg font-bold">{activeStage.title}</h3>
              <p className="text-sm text-muted mt-1">{activeStage.summary}</p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <div className="text-xs font-semibold uppercase text-emerald-400 mb-2">Stage Checklist</div>
                <ul className="list-disc pl-4 space-y-1 text-sm text-muted">
                  {activeStage.checklist.map((item) => <li key={item}>{item}</li>)}
                </ul>
              </div>
              <div className="space-y-3">
                {activeStage.keyServices && activeStage.keyServices.length > 0 && (
                  <div>
                    <div className="text-xs font-semibold uppercase text-sky-400 mb-2">Key Services</div>
                    <div className="flex flex-wrap gap-1.5">
                      {activeStage.keyServices.map((svc) => (
                        <span key={svc} className="chip text-xs">{svc}</span>
                      ))}
                    </div>
                  </div>
                )}
                <div>
                  <div className="text-xs font-semibold uppercase text-violet-400 mb-2">Palette Building Blocks</div>
                  <div className="flex flex-wrap gap-1.5">
                    {activeStage.services.map((svc) => (
                      <span key={svc} title={svc} className="text-[11px] px-2 py-0.5 rounded bg-white/10 font-mono">
                        {COMPONENT_MAP[svc]?.label ?? svc}
                      </span>
                    ))}
                  </div>
                </div>
              </div>
            </div>

            {activeStage.decisions.map((decision) => {
              const decKey = `${provider.id}:${decision.id}`
              const chosenId = pickedDecisions[decKey]
              const chosenOption = decision.options.find((o) => o.id === chosenId)
              return (
                <div key={decision.id} className="p-4 rounded-xl bg-white/[0.03] border border-white/10 space-y-2">
                  <div className="text-xs font-semibold uppercase text-amber-400">Stage Decision</div>
                  <p className="text-sm font-medium">{decision.prompt}</p>
                  <div className="space-y-1.5">
                    {decision.options.map((option) => {
                      const isPicked = chosenId === option.id
                      return (
                        <button
                          key={option.id}
                          type="button"
                          onClick={() => setPickedDecisions((prev) => ({ ...prev, [decKey]: option.id }))}
                          aria-pressed={isPicked}
                          className={`w-full text-left px-3 py-2 rounded-lg text-sm border transition ${
                            isPicked
                              ? option.correct
                                ? 'border-emerald-400/60 bg-emerald-400/10 text-emerald-200'
                                : 'border-rose-400/60 bg-rose-400/10 text-rose-200'
                              : 'border-white/10 bg-white/[0.02] text-muted hover:border-white/25 hover:text-fg'
                          }`}
                        >
                          {option.label}
                        </button>
                      )
                    })}
                  </div>
                  {chosenOption && (
                    <div className={`text-xs p-3 rounded-lg border ${chosenOption.correct ? 'border-emerald-400/40 bg-emerald-400/5 text-emerald-300' : 'border-rose-400/40 bg-rose-400/5 text-rose-300'}`}>
                      <span className="font-semibold">{chosenOption.correct ? 'Recommended: ' : 'Why this falls short: '}</span>
                      {chosenOption.rationale}
                    </div>
                  )}
                </div>
              )
            })}

            <div className="flex flex-wrap items-center gap-3 pt-2 border-t border-white/10">
              {(activeStage.guideSlugs ?? []).map((slug) => {
                const g = guideBySlug(slug)
                return g ? (
                  <Link key={slug} to={`/learn/${slug}`} className="btn btn-ghost text-xs py-1 px-2.5">
                    Guide: {g.title}
                  </Link>
                ) : null
              })}
              {(activeStage.problemIds ?? []).map((pid) => {
                const prob = problemById(pid)
                return prob ? (
                  <Link key={pid} to={`/problems/${pid}`} className="btn btn-primary text-xs py-1 px-2.5">
                    Lab {pid}: {prob.title}
                  </Link>
                ) : null
              })}
            </div>
          </div>
        )}
      </div>
    </div>
  )
}
