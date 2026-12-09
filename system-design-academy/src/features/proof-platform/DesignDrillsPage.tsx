import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { ArrowRight, Boxes, CheckCircle2, ChevronRight, Compass, Flame, Hammer, HelpCircle, XCircle } from 'lucide-react'
import { useApp } from '../../store'
import { DESIGN_DRILLS, type DrillLevel } from './drills'

const LEVELS: DrillLevel[] = [1, 2, 3, 4, 5, 6, 7]

export default function DesignDrillsPage() {
  const { saveDesign } = useApp()
  const nav = useNavigate()
  const [selectedLevel, setSelectedLevel] = useState<DrillLevel>(1)
  const [selectedDrillId, setSelectedDrillId] = useState<string>(DESIGN_DRILLS[0].id)
  const [mathInput, setMathInput] = useState('')
  const [mathChecked, setMathChecked] = useState(false)
  const [showHint, setShowHint] = useState(false)
  const [pickedOption, setPickedOption] = useState<number | null>(null)
  const [solvedIds, setSolvedIds] = useState<Record<string, boolean>>({})

  const levelDrills = DESIGN_DRILLS.filter(d => d.level === selectedLevel)
  const drill = levelDrills.find(d => d.id === selectedDrillId) ?? levelDrills[0]

  const resetInputs = () => {
    setMathInput('')
    setMathChecked(false)
    setShowHint(false)
    setPickedOption(null)
  }

  const selectLevel = (lvl: DrillLevel) => {
    setSelectedLevel(lvl)
    const first = DESIGN_DRILLS.find(d => d.level === lvl)
    if (first) setSelectedDrillId(first.id)
    resetInputs()
  }

  const selectDrill = (id: string) => {
    setSelectedDrillId(id)
    resetInputs()
  }

  const parsedNum = Number(mathInput.replace(/,/g, '').trim())
  const mathPass =
    mathChecked &&
    Number.isFinite(parsedNum) &&
    Math.abs(parsedNum - drill.expectedAnswer) <= drill.expectedAnswer * drill.tolerancePct

  const checkMath = () => {
    setMathChecked(true)
    const ok =
      Number.isFinite(parsedNum) &&
      Math.abs(parsedNum - drill.expectedAnswer) <= drill.expectedAnswer * drill.tolerancePct
    if (ok && pickedOption !== null && drill.tradeoffOptions[pickedOption]?.correct) {
      setSolvedIds(prev => ({ ...prev, [drill.id]: true }))
    }
  }

  const pickOption = (idx: number) => {
    setPickedOption(idx)
    if (mathPass && drill.tradeoffOptions[idx]?.correct) {
      setSolvedIds(prev => ({ ...prev, [drill.id]: true }))
    }
  }

  const currentIdx = DESIGN_DRILLS.findIndex(d => d.id === drill.id)
  const nextDrill = DESIGN_DRILLS[(currentIdx + 1) % DESIGN_DRILLS.length]

  const loadInSandbox = () => {
    saveDesign('sandbox', drill.starterDesign)
    nav('/sandbox')
  }

  const solvedCount = Object.keys(solvedIds).length

  return (
    <div className="max-w-[1360px] mx-auto p-4 sm:p-6 space-y-5">
      <div className="flex flex-wrap items-center gap-3 border-b border-line pb-4">
        <Compass className="text-accent" size={22} />
        <div>
          <h1 className="font-display font-bold text-xl">Design Drills (L1 → L7 · {DESIGN_DRILLS.length} Scenarios)</h1>
          <p className="text-sm text-muted">
            Progressive impromptu system design: pick an expertise level on the left, solve the math &amp; trade-offs, then test in Sandbox or War Room.
          </p>
        </div>
        <div className="ml-auto flex items-center gap-2">
          <span className="chip font-mono text-xs">{solvedCount}/{DESIGN_DRILLS.length} solved</span>
          <Link to="/roadmaps?view=role" className="btn btn-ghost text-xs">Role Roadmaps</Link>
        </div>
      </div>

      <div className="grid lg:grid-cols-[320px_1fr] gap-6 items-start">
        <aside className="card p-2.5 space-y-1.5 lg:sticky lg:top-20" aria-label="Expertise levels and drills">
          {LEVELS.map(lvl => {
            const items = DESIGN_DRILLS.filter(d => d.level === lvl)
            const sample = items[0]
            const isOpen = lvl === selectedLevel
            const doneInLevel = items.filter(i => solvedIds[i.id]).length
            return (
              <div key={lvl} className={`rounded-lg border transition ${isOpen ? 'border-accent/60 bg-surface-2/40' : 'border-transparent'}`}>
                <button
                  type="button"
                  onClick={() => selectLevel(lvl)}
                  className="w-full text-left px-3 py-2.5 flex items-start gap-2.5 rounded-lg hover:bg-surface-2/60"
                >
                  <span className={`font-mono text-xs font-bold px-1.5 py-0.5 rounded ${isOpen ? 'bg-accent text-accent-fg' : 'bg-surface-2 text-accent'}`}>
                    L{lvl}
                  </span>
                  <div className="flex-1 min-w-0">
                    <div className="text-sm font-semibold leading-snug">{sample.levelLabel.replace(/^L\d\s*·\s*/, '')}</div>
                    <div className="text-[11px] text-muted mt-0.5">{sample.tier}</div>
                  </div>
                  <div className="flex items-center gap-1 text-[11px] font-mono text-muted shrink-0 pt-0.5">
                    <span>{doneInLevel}/{items.length}</span>
                    <ChevronRight size={14} className={`transition ${isOpen ? 'rotate-90 text-accent' : ''}`} />
                  </div>
                </button>

                {isOpen && (
                  <div className="px-2 pb-2 pt-1 space-y-1 border-t border-line/60">
                    {items.map((d, i) => {
                      const active = d.id === drill.id
                      const done = Boolean(solvedIds[d.id])
                      return (
                        <button
                          key={d.id}
                          type="button"
                          onClick={() => selectDrill(d.id)}
                          className={`w-full text-left px-2.5 py-2 rounded-md text-xs transition flex items-start gap-2 ${
                            active ? 'bg-accent/15 text-fg border border-accent/40' : 'text-muted hover:text-fg hover:bg-surface-2'
                          }`}
                        >
                          <span className="font-mono text-[10px] opacity-75 pt-0.5">{i + 1}.</span>
                          <span className="flex-1 font-medium leading-snug">{d.title}</span>
                          {done && <CheckCircle2 size={13} className="text-good shrink-0 mt-0.5" />}
                        </button>
                      )
                    })}
                  </div>
                )}
              </div>
            )
          })}
        </aside>

        <section className="card p-5 sm:p-6 space-y-5">
          <div className="flex flex-wrap items-start justify-between gap-4 border-b border-line pb-4">
            <div className="space-y-1.5 max-w-2xl">
              <div className="flex flex-wrap items-center gap-2">
                <span className="chip">{drill.levelLabel}</span>
                <span className="text-xs text-muted">{drill.tier}</span>
              </div>
              <h2 className="text-xl sm:text-2xl font-bold">{drill.title}</h2>
              <p className="text-sm text-muted leading-relaxed">{drill.prompt}</p>
            </div>
            <div className="flex flex-wrap gap-1.5 max-w-xs">
              {drill.buildingBlocks.map(b => (
                <span key={b} className="text-[11px] px-2 py-0.5 rounded bg-surface-2 border border-line">{b}</span>
              ))}
            </div>
          </div>

          <div className="flex flex-wrap gap-2">
            {drill.constraints.map(c => (
              <span key={c} className="text-xs font-mono px-2.5 py-1 rounded-md bg-surface-2">{c}</span>
            ))}
          </div>

          <div className="grid md:grid-cols-2 gap-4">
            <div className="card p-4 space-y-3 bg-surface-2/40">
              <div className="text-xs font-semibold uppercase tracking-wider text-accent">Step 1 · Back-of-the-Envelope Math</div>
              <p className="text-sm font-medium">{drill.mathQuestion}</p>
              <div className="flex items-center gap-2">
                <input
                  type="text"
                  value={mathInput}
                  onChange={e => { setMathInput(e.target.value); setMathChecked(false) }}
                  placeholder={`Enter ${drill.mathUnit}…`}
                  className="w-40 bg-bg border border-line rounded px-3 py-1.5 font-mono text-sm"
                />
                <span className="text-xs text-muted">{drill.mathUnit}</span>
                <button type="button" onClick={checkMath} className="btn btn-primary !py-1.5 text-xs ml-auto">
                  Check Math
                </button>
              </div>
              {mathChecked && (
                <div className={`flex items-center gap-2 text-xs ${mathPass ? 'text-good' : 'text-bad'}`}>
                  {mathPass ? <CheckCircle2 size={15} /> : <XCircle size={15} />}
                  <span>
                    {mathPass
                      ? `Spot on! Target is ${drill.expectedAnswer} ${drill.mathUnit}.`
                      : `Not quite (expected ~${drill.expectedAnswer} ${drill.mathUnit}).`}
                  </span>
                </div>
              )}
              <button type="button" onClick={() => setShowHint(h => !h)} className="inline-flex items-center gap-1 text-xs text-muted hover:text-fg">
                <HelpCircle size={13} /> {showHint ? 'Hide calculation hint' : 'Show calculation hint'}
              </button>
              {showHint && <p className="text-xs text-muted bg-bg p-2.5 rounded border border-line">{drill.mathHint}</p>}
            </div>

            <div className="card p-4 space-y-3 bg-surface-2/40">
              <div className="text-xs font-semibold uppercase tracking-wider text-accent">Step 2 · Adversarial Trade-Off Defense</div>
              <p className="text-sm font-medium">{drill.tradeoffQuestion}</p>
              <div className="space-y-2">
                {drill.tradeoffOptions.map((opt, idx) => {
                  const picked = pickedOption === idx
                  return (
                    <button
                      key={opt.label}
                      type="button"
                      onClick={() => pickOption(idx)}
                      className={`w-full text-left p-2.5 rounded-md border text-xs transition ${
                        picked
                          ? opt.correct
                            ? 'border-good bg-good/10'
                            : 'border-bad bg-bad/10'
                          : 'border-line hover:bg-surface-2'
                      }`}
                    >
                      <div className="font-medium">{opt.label}</div>
                      {picked && <div className="mt-1 text-muted">{opt.explanation}</div>}
                    </button>
                  )
                })}
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-3 pt-2 border-t border-line">
            <span className="text-xs font-semibold uppercase tracking-wider text-muted">Step 3 · Build &amp; Break It:</span>
            <button type="button" onClick={loadInSandbox} className="btn btn-primary !py-1.5 text-xs">
              <Boxes size={14} /> Load Starter Into Sandbox
            </button>
            <Link to={`/war-room?drill=${drill.chaosDrillId}&preset=${drill.warRoomPreset}`} className="btn btn-ghost !py-1.5 text-xs">
              <Flame size={14} className="text-bad" /> Break It in War Room
            </Link>
            {drill.problemId && (
              <Link to={`/problems/${drill.problemId}`} className="btn btn-ghost !py-1.5 text-xs">
                <Hammer size={14} /> Full Problem ({drill.problemId})
              </Link>
            )}
            <button
              type="button"
              onClick={() => { setSelectedLevel(nextDrill.level); setSelectedDrillId(nextDrill.id); resetInputs() }}
              className="btn btn-ghost !py-1.5 text-xs ml-auto"
            >
              Next Drill (L{nextDrill.level}) <ArrowRight size={14} />
            </button>
          </div>
        </section>
      </div>
    </div>
  )
}
