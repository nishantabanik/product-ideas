import { Link } from 'react-router-dom'
import { BookOpen } from 'lucide-react'
import { TRACKS, groupsFor, labsFor } from '../content'
import { guideDiagram } from '../content/diagrams'
import { useApp } from '../store'
import { TrackTabs } from '../components/Shared'
import { useTrackSelection } from '../hooks/useTrackSelection'
import { DiagramStrip } from '../components/ConceptDiagram'

export default function Learning() {
  const [track, selectTrack] = useTrackSelection()
  const { chaptersRead } = useApp()
  const groups = groupsFor(track)
  return (
    <div className="max-w-6xl mx-auto px-4 py-8">
      <TrackTabs value={track} onChange={selectTrack} />
      <div className="mt-8 space-y-8">
        {groups.length === 0 ? (
          <div className="card p-8 text-center space-y-3">
            <div className="chip w-fit mx-auto">Coming soon</div>
            <h2 className="text-xl font-semibold">{TRACKS.find(t => t.id === track)?.name} curriculum</h2>
            <p className="text-sm text-muted max-w-lg mx-auto">
              This track scaffold is live. Dedicated guides, interactive diagrams, and simulated labs ship in the upcoming curriculum batch.
            </p>
            <div className="flex justify-center gap-3 pt-2">
              <Link to="/roadmaps?view=role" className="btn btn-primary text-sm">Browse role roadmaps</Link>
              <Link to="/sandbox" className="btn btn-ghost text-sm">Open sandbox</Link>
            </div>
          </div>
        ) : groups.map(g => (
          <div key={`${g.tier}:${g.group}`}>
            <div className="flex items-baseline gap-3 mb-3"><h2 className="text-xl font-semibold">{g.group}</h2><span className="chip">{g.tier}</span></div>
            <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-3">
              {g.guides.map(guide => {
                const read = guide.chapters.filter(c => chaptersRead[`${guide.slug}/${c.id}`]).length
                return (
                  <Link key={guide.slug} to={`/learn/${guide.slug}`} className="card p-5 hover:border-accent">
                    <div className="flex items-center gap-2 text-xs text-muted"><BookOpen size={14} className="text-accent" />{guide.section}</div>
                    <div className="font-semibold text-lg mt-2">{guide.title}</div>
                    <div className="text-sm text-muted mt-1 line-clamp-2">{guide.intro}</div>
                    {guideDiagram(guide.slug) && <DiagramStrip diagram={guideDiagram(guide.slug)!} />}
                    <div className="text-xs text-muted mt-3">{guide.chapters.length} chapters · {labsFor(guide).length} labs · {read}/{guide.chapters.length} read</div>
                    <div className="h-1 bg-line rounded mt-2"><div className="h-full bg-accent rounded" style={{ width: `${(read / guide.chapters.length) * 100}%` }} /></div>
                  </Link>)
              })}
            </div>
          </div>
        ))}
      </div>
    </div>
  )
}
