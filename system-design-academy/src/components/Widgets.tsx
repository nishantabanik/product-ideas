import { useState } from 'react'
import { SlidersHorizontal } from 'lucide-react'
import type { WidgetName } from '../content/types'

function Slider({ label, value, set, min, max, step = 1, unit = '' }: { label: string; value: number; set: (n: number) => void; min: number; max: number; step?: number; unit?: string }) {
  return (
    <label className="block text-sm">
      <div className="flex justify-between"><span className="text-muted">{label}</span><span className="font-mono">{value.toLocaleString()}{unit}</span></div>
      <input type="range" min={min} max={max} step={step} value={value} onChange={e => set(+e.target.value)} className="w-full accent-[var(--accent)]" />
    </label>
  )
}
const TONE = { ok: 'text-ok', warn: 'text-warn', bad: 'text-bad' } as const
const Stat = ({ k, v, tone }: { k: string; v: string; tone?: 'ok' | 'warn' | 'bad' }) => (
  <div className="rounded-md bg-surface-2 p-3"><div className="text-[10px] uppercase tracking-wider text-muted">{k}</div><div className={`text-xl font-mono ${tone ? TONE[tone] : 'text-accent'}`}>{v}</div></div>
)
const Bar = ({ parts }: { parts: { w: number; c: string; t: string }[] }) => (
  <div className="flex h-6 rounded overflow-hidden text-[10px] font-mono">{parts.map(p => <div key={p.t} style={{ width: `${Math.max(p.w, 0) * 100}%`, background: p.c }} className="grid place-items-center text-black/80 truncate">{p.w > 0.12 ? p.t : ''}</div>)}</div>
)

function CacheLatency() {
  const [hit, setHit] = useState(92), [h, setH] = useState(1), [m, setM] = useState(45), [rps, setRps] = useState(50000)
  const avg = (hit / 100) * h + (1 - hit / 100) * (h + m)
  const db = rps * (1 - hit / 100)
  return <>
    <Slider label="Hit ratio" value={hit} set={setHit} min={0} max={100} unit="%" />
    <Slider label="Cache read" value={h} set={setH} min={0.2} max={10} step={0.2} unit=" ms" />
    <Slider label="Database query (miss penalty)" value={m} set={setM} min={5} max={300} unit=" ms" />
    <Slider label="Traffic" value={rps} set={setRps} min={1000} max={200000} step={1000} unit=" rps" />
    <div className="grid grid-cols-3 gap-2"><Stat k="Average latency" v={`${avg.toFixed(1)} ms`} /><Stat k="DB load" v={`${Math.round(db).toLocaleString()} rps`} tone={db > 10000 ? 'bad' : db > 4000 ? 'warn' : 'ok'} /><Stat k="If cache dies" v={`${rps.toLocaleString()} rps`} tone="bad" /></div>
    <Bar parts={[{ w: hit / 100, c: '#34d399', t: 'hits' }, { w: 1 - hit / 100, c: '#f87171', t: 'misses → DB' }]} />
    <p className="text-xs text-muted">Drop the hit ratio from 92% to 70% and watch the average latency roughly triple: misses dominate because each one pays the full database cost.</p>
  </>
}

export function cacheStampedeReads(keys: number, missesPerKey: number, jitterWindows: number) {
  const total = keys * missesPerKey
  return [
    { strategy: 'Synchronized expiry', peak: total, total },
    { strategy: 'TTL jitter', peak: Math.ceil(keys / jitterWindows) * missesPerKey, total },
    { strategy: 'Request coalescing', peak: keys, total: keys },
  ]
}

function CacheStampede() {
  const [keys, setKeys] = useState(8)
  const [misses, setMisses] = useState(20)
  const [windows, setWindows] = useState(4)
  const [prediction, setPrediction] = useState('')
  const [revealed, setRevealed] = useState(false)

  return <>
    <p className="text-sm text-muted">Compare three ways to handle one wave of cache expirations. Every expired key gets the same burst of requests before its refill finishes.</p>
    <Slider label="Keys expiring" value={keys} set={setKeys} min={1} max={12} />
    <Slider label="Requests per key before refill" value={misses} set={setMisses} min={2} max={50} />
    <Slider label="Expiry windows with TTL jitter" value={windows} set={setWindows} min={1} max={8} />
    <form className="space-y-2" onSubmit={event => {
      event.preventDefault()
      setRevealed(true)
    }}>
      <label className="block text-sm">
        <span className="block">Predict: Which change reduces total database reads across the whole wave?</span>
        <select className="mt-1 max-w-full rounded-md border border-line bg-surface-2 p-2" required value={prediction} onChange={event => {
          setPrediction(event.target.value)
          setRevealed(false)
        }}>
          <option value="">Choose a prediction</option>
          <option value="jitter">TTL jitter</option>
          <option value="coalescing">Request coalescing</option>
          <option value="neither">Neither</option>
        </select>
      </label>
      <button type="submit" className="btn btn-primary text-sm">Run comparison</button>
    </form>
    <div role="status" className="text-sm">
      {revealed && `${prediction === 'coalescing' ? 'Correct.' : 'Compare the total column.'} Request coalescing cuts total reads: one database read refills each key while the other callers wait.`}
    </div>
    {revealed && <>
      <div className="overflow-x-auto">
        <table className="w-full text-left text-sm">
          <caption className="text-left text-muted">Database reads (updates as you move the sliders)</caption>
          <thead><tr className="border-b border-line">
            <th scope="col" className="p-2">Strategy</th>
            <th scope="col" className="p-2">Peak per window</th>
            <th scope="col" className="p-2">Total</th>
          </tr></thead>
          <tbody>{cacheStampedeReads(keys, misses, windows).map(row => (
            <tr key={row.strategy} className="border-b border-line">
              <th scope="row" className="p-2 font-medium">{row.strategy}</th>
              <td className="p-2 font-mono">{row.peak}</td>
              <td className="p-2 font-mono">{row.total}</td>
            </tr>
          ))}</tbody>
        </table>
      </div>
      <p className="text-xs text-muted">TTL jitter spreads expirations across keys. Try one key: jitter cannot split its burst. Coalescing still helps that key, even though all keys in its row expire together.</p>
      <p className="text-xs text-muted">Model: Expirations are assigned evenly to fixed, non-overlapping refill windows. Real jitter randomizes TTLs; expirations can still overlap. This model counts reads without modeling database queues, latency, or failures.</p>
    </>}
  </>
}

function LittlesLaw() {
  const [rps, setRps] = useState(2000), [lat, setLat] = useState(120), [threads, setThreads] = useState(64), [servers, setServers] = useState(4)
  const inflight = rps * lat / 1000
  const cap = threads * servers
  const util = inflight / cap
  return <>
    <Slider label="Arrival rate (λ)" value={rps} set={setRps} min={100} max={20000} step={100} unit=" req/s" />
    <Slider label="Time in system (W)" value={lat} set={setLat} min={5} max={2000} step={5} unit=" ms" />
    <Slider label="Worker threads per server" value={threads} set={setThreads} min={4} max={512} step={4} />
    <Slider label="Servers" value={servers} set={setServers} min={1} max={40} />
    <div className="grid grid-cols-3 gap-2"><Stat k="In flight (L = λ·W)" v={Math.round(inflight).toLocaleString()} /><Stat k="Concurrency capacity" v={cap.toLocaleString()} /><Stat k="Thread utilisation" v={`${Math.round(util * 100)}%`} tone={util > 1 ? 'bad' : util > 0.8 ? 'warn' : 'ok'} /></div>
    <p className="text-xs text-muted">{util > 1 ? 'Requests queue up: latency will climb until something times out. Add threads/servers or cut W (e.g. a slow dependency).' : 'Healthy headroom. Notice that doubling latency needs exactly as much extra concurrency as doubling traffic.'}</p>
  </>
}

function ReplicaSizing() {
  const [peak, setPeak] = useState(3000), [per, setPer] = useState(500), [target, setTarget] = useState(80), [spare, setSpare] = useState(1), [cost, setCost] = useState(300)
  const n = Math.ceil(peak / (per * target / 100)) + spare
  const util = peak / (n * per)
  const lost = peak / ((n - spare) * per)
  return <>
    <Slider label="Peak traffic" value={peak} set={setPeak} min={100} max={50000} step={100} unit=" rps" />
    <Slider label="Capacity per instance" value={per} set={setPer} min={50} max={5000} step={50} unit=" rps" />
    <Slider label="Target utilisation" value={target} set={setTarget} min={40} max={100} unit="%" />
    <Slider label="Spare instances (N+k)" value={spare} set={setSpare} min={0} max={5} />
    <Slider label="Cost per instance" value={cost} set={setCost} min={20} max={2000} step={10} unit=" $/mo" />
    <div className="grid grid-cols-4 gap-2"><Stat k="Instances" v={String(n)} /><Stat k="Peak utilisation" v={`${Math.round(util * 100)}%`} tone={util > 0.9 ? 'warn' : 'ok'} /><Stat k={`After losing ${spare}`} v={`${Math.round(lost * 100)}%`} tone={lost > 1 ? 'bad' : lost > 0.9 ? 'warn' : 'ok'} /><Stat k="Monthly cost" v={`$${(n * cost).toLocaleString()}`} /></div>
    <p className="text-xs text-muted">replicas = ⌈peak ÷ (capacity × target)⌉ + spares. Lower targets buy headroom for forecast errors and failures, at a linear cost.</p>
  </>
}

function Availability() {
  const [a, setA] = useState(99.9), [n, setN] = useState(2), [chain, setChain] = useState(3)
  const single = a / 100
  const parallel = 1 - (1 - single) ** n
  const serial = parallel ** chain
  const down = (p: number) => { const m = (1 - p) * 525600; return m >= 60 ? `${(m / 60).toFixed(1)} h/yr` : `${m.toFixed(1)} min/yr` }
  return <>
    <Slider label="One instance availability" value={a} set={setA} min={95} max={99.99} step={0.01} unit="%" />
    <Slider label="Redundant copies per tier (parallel)" value={n} set={setN} min={1} max={5} />
    <Slider label="Tiers in the request path (serial)" value={chain} set={setChain} min={1} max={10} />
    <div className="grid grid-cols-3 gap-2"><Stat k="One tier" v={`${(parallel * 100).toFixed(4)}%`} /><Stat k="Whole path" v={`${(serial * 100).toFixed(4)}%`} tone={serial < 0.999 ? 'warn' : 'ok'} /><Stat k="Expected downtime" v={down(serial)} /></div>
    <p className="text-xs text-muted">Parallel copies multiply failure probabilities (1 − (1−a)ⁿ); serial dependencies multiply availabilities (aᵏ). Every extra hop eats into your SLA. This assumes independent failures; correlated failures (same AZ, same bad deploy) break the math.</p>
  </>
}

function TokenCost() {
  const [req, setReq] = useState(100000), [inTok, setIn] = useState(3000), [outTok, setOut] = useState(400), [pin, setPin] = useState(3), [pout, setPout] = useState(15), [cache, setCache] = useState(0)
  const daily = req * ((inTok * (1 - cache / 100) + inTok * (cache / 100) * 0.1) * pin + outTok * pout) / 1e6
  return <>
    <Slider label="Requests per day" value={req} set={setReq} min={1000} max={2000000} step={1000} />
    <Slider label="Prompt tokens (incl. retrieved context)" value={inTok} set={setIn} min={100} max={50000} step={100} />
    <Slider label="Output tokens" value={outTok} set={setOut} min={10} max={4000} step={10} />
    <Slider label="Input price" value={pin} set={setPin} min={0.1} max={15} step={0.1} unit=" $/M tok" />
    <Slider label="Output price" value={pout} set={setPout} min={0.4} max={75} step={0.1} unit=" $/M tok" />
    <Slider label="Prompt-cache hit share (billed at ~10%)" value={cache} set={setCache} min={0} max={95} unit="%" />
    <div className="grid grid-cols-3 gap-2"><Stat k="Per request" v={`$${(daily / req).toFixed(4)}`} /><Stat k="Per day" v={`$${Math.round(daily).toLocaleString()}`} /><Stat k="Per month" v={`$${Math.round(daily * 30).toLocaleString()}`} tone={daily * 30 > 50000 ? 'bad' : 'ok'} /></div>
    <p className="text-xs text-muted">Context size is usually the biggest lever: halving retrieved context or routing easy requests to a cheaper model often beats any infrastructure change.</p>
  </>
}

const TITLES: Record<WidgetName, string> = {
  'cache-latency': 'Play with it: hit ratio vs latency', 'cache-stampede': 'Experiment: cache stampede', 'littles-law': "Play with it: Little's Law", 'replica-sizing': 'Play with it: sizing a fleet',
  availability: 'Play with it: availability math', 'token-cost': 'Play with it: LLM token budget',
}

export default function Widget({ name }: { name: WidgetName }) {
  const W = { 'cache-latency': CacheLatency, 'cache-stampede': CacheStampede, 'littles-law': LittlesLaw, 'replica-sizing': ReplicaSizing, availability: Availability, 'token-cost': TokenCost }[name]
  return (
    <div className="card p-4 space-y-3 border-2 !border-accent/40">
      <div className="flex items-center gap-2 text-sm font-semibold"><SlidersHorizontal size={16} className="text-accent" />{TITLES[name]}</div>
      <W />
    </div>
  )
}
