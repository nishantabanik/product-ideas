import { useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { TRACKS } from '../content'
import type { TrackId } from '../content/types'

/** Update the visible track immediately and keep the query string shareable. */
export function useTrackSelection(): [TrackId, (track: TrackId) => void] {
  const [params, setParams] = useSearchParams()
  const raw = params.get('track') ?? 'software'
  const queryTrack = TRACKS.some(t => t.id === raw) ? raw as TrackId : 'software'
  const [selection, setSelection] = useState<{ query: string; track: TrackId } | null>(null)
  const track = selection?.query === raw ? selection.track : queryTrack
  const selectTrack = (next: TrackId) => {
    setSelection({ query: next, track: next })
    setParams({ track: next })
  }
  return [track, selectTrack]
}
