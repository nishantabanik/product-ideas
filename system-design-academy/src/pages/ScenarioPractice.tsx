import { useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { scenarioPractice } from '../content/coverage/chapter-practice'
import { useApp } from '../store'

export default function ScenarioFix() {
  const { scenario = '' } = useParams()
  return <ScenarioPractice key={scenario} id={scenario} />
}

export function ScenarioPractice({ id, review = false }: { id: string; review?: boolean }) {
  const practice = scenarioPractice(id)
  const noteKey = `fix-scenario:${id}`
  const saved = useApp(state => state.notes[noteKey])
  const setNote = useApp(state => state.setNote)
  const [choice, setChoice] = useState<number>()
  const [submitted, setSubmitted] = useState<number>()

  if (!practice) return <div className="p-8">Fix scenario not found. <Link className="text-accent" to="/learn">Back to Learn</Link></div>
  const { scenario, chapter, learnUrl, fixUrl, reviewUrl } = practice
  const passed = submitted === scenario.answer
  const failedChoice = saved ? scenario.options[Number(saved)] : undefined
  return (
    <div className="max-w-2xl mx-auto px-4 py-10 space-y-4">
      <Link to={learnUrl} className="text-sm text-accent">← {chapter.title}</Link>
      <div className="chip">{review ? 'Review My Mistakes' : 'Fix scenario'}</div>
      <h1 className="text-3xl font-bold">{scenario.title}</h1>
      <p>{scenario.setup}</p>
      <p className="text-sm text-muted">{practice.evaluated
        ? 'This repair is checked against a fixed dataset in the app.'
        : 'This scenario checks your choice against the conditions shown here.'}</p>
      {review ? <>
        <section className="card p-5 space-y-3">
          {failedChoice ? <>
            <h2 className="font-semibold">Failed check</h2>
            <p>You chose: {failedChoice.label}</p>
            <p>Scenario evidence: {failedChoice.evidence}</p>
            <details>
              <summary className="cursor-pointer font-semibold">Reveal diagnosis</summary>
              <p className="mt-2">{scenario.options[scenario.answer].label}</p>
              <p>{scenario.options[scenario.answer].evidence}</p>
            </details>
          </> : <p>No failed attempt to review yet. Run the Fix scenario first.</p>}
        </section>
        <Link className="btn btn-primary" to={fixUrl}>{failedChoice ? 'Retry the fix' : 'Try the fix'}</Link>
      </> : <>
        <form className="card p-5 space-y-4" onSubmit={event => {
          event.preventDefault()
          if (choice === undefined) return
          setSubmitted(choice)
          setNote(noteKey, choice === scenario.answer ? '' : String(choice))
        }}>
          <fieldset className="space-y-3">
            <legend className="font-semibold mb-3">Choose a repair</legend>
            {scenario.options.map((option, index) => (
              <label key={option.label} className="flex items-start gap-2">
                <input type="radio" name="repair" className="mt-1" checked={choice === index} onChange={() => {
                  setChoice(index)
                  setSubmitted(undefined)
                }} />
                <span>{option.label}</span>
              </label>
            ))}
          </fieldset>
          <button type="submit" className="btn btn-primary" disabled={choice === undefined}>Check repair</button>
        </form>
        {submitted !== undefined && <div className="card p-5 space-y-3">
          <p role="status">{passed ? 'Check passed.' : 'Check failed.'} {scenario.options[submitted].evidence}</p>
          {passed
            ? <Link className="btn btn-ghost" to={learnUrl}>Back to Learn</Link>
            : <Link className="btn btn-primary" to={reviewUrl}>Review my mistakes</Link>}
        </div>}
      </>}
    </div>
  )
}
