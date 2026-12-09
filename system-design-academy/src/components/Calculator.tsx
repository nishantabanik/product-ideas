import { useState } from 'react'
import GpuInferencePanel from '../features/proof-platform/GpuInferencePanel'
import { PROOF_PLATFORM_FLAGS } from '../features/proof-platform/config'

const fmt = (n: number) => n >= 1e12 ? `${(n / 1e12).toFixed(1)} T` : n >= 1e9 ? `${(n / 1e9).toFixed(1)} G` : n >= 1e6 ? `${(n / 1e6).toFixed(1)} M` : n >= 1e3 ? `${(n / 1e3).toFixed(1)} K` : n.toFixed(1)

/** Back-of-envelope estimator: QPS, storage, bandwidth, servers, Little's Law. */
export default function Calculator() {
  const [mode, setMode] = useState<'classic' | 'gpu'>('classic')
  const [dau, setDau] = useState(10_000_000)
  const [reqPerUser, setReq] = useState(20)
  const [peak, setPeak] = useState(3)
  const [bytes, setBytes] = useState(2_000)
  const [writePct, setWrite] = useState(10)
  const [years, setYears] = useState(5)
  const [perServer, setPerServer] = useState(500)
  const [latency, setLatency] = useState(120)
  const avg = (dau * reqPerUser) / 86400
  const pk = avg * peak
  const storage = dau * reqPerUser * (writePct / 100) * bytes * 365 * years
  const bw = pk * bytes
  const servers = Math.ceil(pk / (perServer * 0.7))
  const inflight = pk * (latency / 1000)
  const row = (l: string, v: number, set: (n: number) => void) => (
    <label className="flex items-center justify-between gap-2 text-xs"><span className="text-muted">{l}</span>
      <input type="number" value={v} onChange={e => set(+e.target.value || 0)} className="w-32 bg-surface-2 border border-line rounded px-2 py-1 font-mono text-right" /></label>
  )
  return (
    <div className="space-y-3">
      {PROOF_PLATFORM_FLAGS.gpuInferenceSim && (
        <div className="grid grid-cols-2 gap-1 p-1 rounded-md bg-surface-2 text-xs">
          <button type="button" onClick={() => setMode('classic')} className={`py-1 rounded ${mode === 'classic' ? 'bg-accent text-accent-fg font-semibold' : 'text-muted'}`}>
            Back-of-Envelope
          </button>
          <button type="button" onClick={() => setMode('gpu')} className={`py-1 rounded ${mode === 'gpu' ? 'bg-accent text-accent-fg font-semibold' : 'text-muted'}`}>
            AI / GPU Inference
          </button>
        </div>
      )}
      {mode === 'gpu' && PROOF_PLATFORM_FLAGS.gpuInferenceSim ? (
        <GpuInferencePanel />
      ) : (
        <>
          <div className="font-semibold">Back-of-envelope</div>
      {row('Daily active users', dau, setDau)}
      {row('Requests / user / day', reqPerUser, setReq)}
      {row('Peak ÷ average', peak, setPeak)}
      {row('Bytes per request', bytes, setBytes)}
      {row('Write share %', writePct, setWrite)}
      {row('Retention years', years, setYears)}
      {row('RPS per server', perServer, setPerServer)}
      {row('Latency ms', latency, setLatency)}
      <div className="grid grid-cols-2 gap-2 pt-2 font-mono text-xs">
        {[['Avg QPS', fmt(avg)], ['Peak QPS', fmt(pk)], ['Storage', `${fmt(storage)}B`], ['Peak bandwidth', `${fmt(bw)}B/s`], ['Servers @70%', String(servers)], ["In-flight (Little's Law)", fmt(inflight)]].map(([k, v]) => (
          <div key={k} className="card p-2"><div className="text-muted text-[10px] uppercase">{k}</div><div className="text-base text-accent">{v}</div></div>
        ))}
      </div>
        </>
      )}
    </div>
  )
}
