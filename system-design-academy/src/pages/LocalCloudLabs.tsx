import { useCallback, useEffect, useRef, useState } from 'react'
import { CheckCircle2, Code2, ExternalLink, Lightbulb, Play, Square, Terminal } from 'lucide-react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import { LOCAL_CLOUD_LABS } from '../content/local-labs'
import type { LocalCloudLab, LocalIaCPath } from '../content/local-labs/types'
import LocalLabTerminal, { type LabTerminal } from './LocalLabTerminal'

const PROVIDERS = [
  { id: 'aws', label: 'AWS', consolePath: 'aws', port: 4566 },
  { id: 'azure', label: 'Azure', consolePath: 'azure', port: 4577 },
  { id: 'gcp', label: 'Google Cloud', consolePath: 'gcp', port: 4588 },
] as const
const PILOT_LABS = new Set(['aws-s3-local', 'azure-blob-local', 'gcp-pubsub-local'])

function CommandList({ title, commands }: { title: string; commands: string[] }) {
  const [copied, setCopied] = useState(false)
  if (!commands.length) return null
  return (
    <div className="space-y-2">
      <div className="flex items-center justify-between gap-2">
        <h4 className="text-sm font-semibold">{title}</h4>
        <button className="btn btn-ghost !py-1 text-xs" onClick={() => {
          void navigator.clipboard.writeText(commands.join('\n')).then(() => {
            setCopied(true)
            window.setTimeout(() => setCopied(false), 1500)
          })
        }}>{copied ? 'Copied' : 'Copy'}</button>
      </div>
      <pre className="overflow-x-auto rounded-lg border border-line bg-surface-2 p-3 text-xs leading-relaxed"><code>{commands.join('\n')}</code></pre>
    </div>
  )
}

function IaCCard({ label, value }: { label: string; value: LocalIaCPath }) {
  return (
    <section className="rounded-xl border border-line bg-surface-2 p-4 space-y-4">
      <div className="flex flex-wrap items-center gap-2">
        <h3 className="font-semibold">{label}</h3>
        <span className={`chip text-[10px] ${value.status === 'supported' ? 'text-ok' : 'text-warn'}`}>
          {value.status}
        </span>
      </div>
      <p className="text-sm text-muted">{value.summary}</p>
      {value.files.length > 0 && <div className="space-y-1">
        <h4 className="text-xs font-semibold uppercase text-muted">Lab files</h4>
        {value.files.map(file => (
          <a key={file.path} href={file.path} download className="block text-sm text-accent hover:underline">{file.label} ↓</a>
        ))}
      </div>}
      <CommandList title="Initialize" commands={value.initialize} />
      <CommandList title="Apply" commands={value.apply} />
      <CommandList title="Verify" commands={value.verify} />
      <CommandList title="Clean up" commands={value.destroy} />
    </section>
  )
}

type LabSession = { id: string; token: string; challenge: string; files: string[] }
type RunnerResult = { code?: number; output?: string; passed?: boolean; error?: string; path?: string; bytes?: number }
type RuntimeEngine = { id: string; name: string; installed: boolean; running: boolean; note?: string }
type RuntimeStatus = { ready: boolean; engines: RuntimeEngine[] }

const RUNNER = 'http://127.0.0.1:47821'
const RUNTIME_OPTIONS: { name: string; url: string; engine: string; note: string }[] = [
  { name: 'Docker Desktop', url: 'https://www.docker.com/products/docker-desktop/', engine: 'docker', note: 'Recommended on macOS and Windows.' },
  { name: 'Podman Desktop', url: 'https://podman-desktop.io/downloads', engine: 'podman', note: 'Free and open source. Runs a small Linux VM.' },
  { name: 'Rancher Desktop', url: 'https://rancherdesktop.io/', engine: 'docker', note: 'Docker-compatible. Choose the dockerd (moby) engine.' },
  { name: 'Kind', url: 'https://kind.sigs.k8s.io/docs/user/quick-start/', engine: 'kind', note: 'Kubernetes in Docker. Still needs Docker or Podman running.' },
  { name: 'k3s', url: 'https://docs.k3s.io/quick-start', engine: 'k3s', note: 'Linux Kubernetes. Labs cannot run on k3s alone yet.' },
]

function RuntimeSetup({ runtime, helperOnline, onCheck }: { runtime: RuntimeStatus | null; helperOnline: boolean | null; onCheck: () => void }) {
  const helperStatus = helperOnline === null ? 'checking…' : helperOnline ? 'connected' : 'not running'
  return <section className="rounded-xl border border-line bg-surface p-4 space-y-4 text-sm" aria-label="Set up a local container runtime">
    <div className="space-y-1">
      <h4 className="font-semibold">Set up a local container runtime</h4>
      <p className="text-muted">The lab helper checks Podman Desktop or Docker on this computer, then starts the isolated lab containers. Keep the helper running while you use the lab.</p>
    </div>
    <div className="space-y-1">
      <div className="font-semibold">1. Lab helper · {helperStatus}</div>
      {!helperOnline && <p className="text-muted">In the product-ideas repository, open <code>apps/system-design-academy</code> and run <code>npm run lab:runner</code>. Keep that terminal open.</p>}
    </div>
    <div className="space-y-2">
      <div className="font-semibold">2. Install one runtime</div>
      <ul className="space-y-2">
        {RUNTIME_OPTIONS.map(option => {
          const engine = runtime?.engines.find(e => e.id === option.engine)
          const status = !engine ? '' : engine.running ? 'Detected and running' : engine.installed ? 'Installed, not running. Start it.' : 'Not installed'
          return <li key={option.name} className="rounded-lg border border-line bg-surface-2 p-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <a href={option.url} target="_blank" rel="noopener noreferrer" className="font-medium text-accent hover:underline">{option.name}</a>
              {status && <span className={`chip text-[10px] ${engine?.running ? 'text-ok' : ''}`}>{status}</span>}
            </div>
            <p className="text-xs text-muted mt-1">{option.note}</p>
          </li>
        })}
      </ul>
    </div>
    {helperOnline && !runtime?.ready && <p className="text-warn">No supported runtime is running yet. Start Podman Desktop (or Docker Desktop), then check again.</p>}
    <div className="flex flex-wrap items-center gap-3">
      <button className="btn btn-ghost text-sm" onClick={onCheck}>Check again</button>
      <span className="text-xs text-muted">After a runtime is detected, choose Start lab.</span>
    </div>
  </section>
}

function InteractiveLab({ lab }: { lab: LocalCloudLab }) {
  const sessionKey = `sda-local-lab-${lab.id}`
  const navigate = useNavigate()
  const [session, setSession] = useState<LabSession | null>(() => {
    try { return JSON.parse(sessionStorage.getItem(sessionKey) || 'null') } catch { return null }
  })
  const [busy, setBusy] = useState(false)
  const [sessionChecked, setSessionChecked] = useState(false)
  const [runtime, setRuntime] = useState<RuntimeStatus | null>(null)
  const [helperOnline, setHelperOnline] = useState<boolean | null>(null)
  const [wantStart, setWantStart] = useState(false)
  const activeRuntime = runtime?.engines.find(engine => engine.running)
  const checkRuntime = useCallback(async () => {
    try {
      const response = await fetch(`${RUNNER}/runtime`)
      if (!response.ok) throw new Error(`Runner returned ${response.status}`)
      setRuntime(await response.json() as RuntimeStatus)
      setHelperOnline(true)
    } catch {
      setRuntime(null)
      setHelperOnline(false)
    }
  }, [])
  useEffect(() => {
    if (session) return
    void checkRuntime()
    const timer = window.setInterval(() => void checkRuntime(), 4000)
    return () => window.clearInterval(timer)
  }, [session, checkRuntime])
  useEffect(() => {
    if (!session) { setSessionChecked(true); return }
    let cancelled = false
    setSessionChecked(false)
    void fetch(`${RUNNER}/sessions/${session.id}`, { headers: { authorization: `Bearer ${session.token}` } })
      .then(async response => {
        if (response.ok) return
        if (response.status === 401 || response.status === 410) {
          if (cancelled) return
          sessionStorage.removeItem(sessionKey)
          setSession(null)
          setOutput('The previous lab is no longer running. Start it again or return to the lab catalog.')
        }
      })
      .catch(() => {})
      .finally(() => { if (!cancelled) setSessionChecked(true) })
    return () => { cancelled = true }
  }, [session?.id, session?.token, sessionKey])
  useEffect(() => {
    if (wantStart && runtime?.ready && !session && !busy) { setWantStart(false); void start() }
  }, [wantStart, runtime, session, busy])
const TERRAFORM_APPLY = 'terraform init -input=false && terraform plan -out=local.plan && terraform apply -auto-approve local.plan'
const CLI_EXAMPLES: Record<string, string> = {
  'aws-s3-local': `aws s3 mb s3://local-s3-lab 2>/dev/null || true
printf 'Hello from the local S3 lab.' | aws s3 cp - s3://local-s3-lab/hello.txt
aws s3 cp s3://local-s3-lab/hello.txt -`,
  'azure-blob-local': `az group create --name sda-blob-rg --location eastus >/dev/null
az storage account create --name sdabloblab --resource-group sda-blob-rg --location eastus --sku Standard_LRS >/dev/null
az storage container create --name sda-blob --account-name sdabloblab --auth-mode login || true
printf 'Hello from Floci Blob Storage.' > /workspace/hello.txt
az storage blob upload --account-name sdabloblab --container-name sda-blob --name hello.txt --file /workspace/hello.txt --auth-mode login --overwrite
az storage blob download --account-name sdabloblab --container-name sda-blob --name hello.txt --file /workspace/downloaded.txt --auth-mode login --overwrite
cat /workspace/downloaded.txt`,
  'gcp-pubsub-local': `gcloud pubsub topics create local-topic || true
gcloud pubsub subscriptions create local-subscription --topic=local-topic || true
gcloud pubsub topics publish local-topic --message='hello'
gcloud pubsub subscriptions pull local-subscription --auto-ack`,
}
const CLEANUP_COMMANDS: Record<string, string> = {
  'aws-s3-local': `if terraform state list 2>/dev/null | grep -q '^aws_s3_bucket.lab$'; then aws s3 rm s3://local-s3-lab --recursive && terraform destroy -auto-approve -input=false; else aws s3 rb s3://local-s3-lab --force; fi`,
  'azure-blob-local': `if terraform state list 2>/dev/null | grep -q 'azurerm_'; then terraform destroy -auto-approve -input=false; else az storage blob delete-batch --account-name sdabloblab --source sda-blob --auth-mode login || true; az storage container delete --name sda-blob --account-name sdabloblab --auth-mode login || true; az storage account delete --name sdabloblab --resource-group sda-blob-rg --yes || true; az group delete --name sda-blob-rg --yes; fi`,
  'gcp-pubsub-local': `if terraform state list 2>/dev/null | grep -q 'google_pubsub_'; then terraform destroy -auto-approve -input=false; else gcloud pubsub subscriptions delete local-subscription --quiet 2>/dev/null || true; gcloud pubsub topics delete local-topic --quiet; fi`,
}

  const terminal = useRef<LabTerminal>(null)
  const [terraform, setTerraform] = useState(() => typeof window === 'undefined' ? '' : sessionStorage.getItem(`${sessionKey}-terraform`) ?? '')
  const [moduleTerraform, setModuleTerraform] = useState('')
  const [terraformMode, setTerraformMode] = useState<'main' | 'module'>('main')
  const [output, setOutput] = useState('')
  const [activeLabId, setActiveLabId] = useState<string | null>(null)
  const [passed, setPassed] = useState<boolean | null>(null)
  const [panel, setPanel] = useState<'terminal' | 'editor' | 'solution'>('terminal')
  const [solutionVisible, setSolutionVisible] = useState(false)
  const scenario = {
    'aws-s3-local': { title: 'Build an object-storage workflow', steps: ['Create the local-s3-lab bucket.', 'Upload hello.txt containing “Hello from the local S3 lab.”', 'Read the object back and verify its contents.'], hints: ['Think about a globally unique bucket name within the local emulator.', 'An object is identified by a bucket and key; send the requested text as its body.', 'Read using the same bucket/key pair and compare the returned body.'], lens: 'A client writes an object to a bucket and reads it back. Consider bucket naming, object keys, durability, and production access control.' },
    'azure-blob-local': { title: 'Build a blob-storage workflow', steps: ['Create resource group sda-blob-rg and storage account sdabloblab.', 'Create the sda-blob container and upload hello.txt containing “Hello from Floci Blob Storage.”', 'Download the blob and verify its contents.'], hints: ['Azure resources need a resource group and supported region before storage can be provisioned.', 'A blob is stored inside a container; use the local lab identity and exact requested text.', 'Download the same blob to a file and inspect its contents.'], lens: 'A workload stores and retrieves a private blob. Consider account boundaries, identity, container access, and the difference between Azure control and data planes.' },
    'gcp-pubsub-local': { title: 'Build an asynchronous messaging workflow', steps: ['Create topic local-topic.', 'Create subscription local-subscription for that topic.', 'Publish the message hello, then pull and acknowledge it.'], hints: ['Start with the named destination that receives published events.', 'A subscriber reads from a subscription attached to that destination.', 'Publishing adds a message; pulling with acknowledgement removes it from pending delivery.'], lens: 'A producer sends an event to a topic and a subscriber consumes it. Consider delivery, acknowledgement, retries, and dead-letter handling.' },
  }[lab.id]!

  async function request(path: string, method: string, body?: unknown): Promise<RunnerResult> {
    if (!session) throw new Error('Start the lab first.')
    const response = await fetch(`${RUNNER}${path}`, {
      method,
      headers: { authorization: `Bearer ${session.token}`, ...(body ? { 'content-type': 'application/json' } : {}) },
      body: body ? JSON.stringify(body) : undefined,
    })
    const result = await response.json()
    if (!response.ok) {
      if (response.status === 401 || response.status === 410) {
        setSession(null)
        sessionStorage.removeItem(sessionKey)
      }
      throw new Error(result.error || `Local runner returned ${response.status}.`)
    }
    return result
  }

  async function start() {
    setBusy(true); setOutput('Starting local cloud emulator and command toolbox…'); setPassed(null)
    try {
      const response = await fetch(`${RUNNER}/sessions`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ labId: lab.id }) })
      const result = await response.json()
      if (!response.ok) {
        setActiveLabId(result.activeLabId ?? null)
        throw new Error(result.error || `Local runner returned ${response.status}.`)
      }
      setActiveLabId(null)
      setSession({ id: result.id, token: result.token, challenge: result.challenge, files: result.files })
      sessionStorage.setItem(`sda-local-lab-${lab.id}`, JSON.stringify({ id: result.id, token: result.token, challenge: result.challenge, files: result.files }))
      setTerraform(result.starter)
      setModuleTerraform(`module "lab" {
  source = "./modules/lab"
}`)
      sessionStorage.setItem(`${sessionKey}-terraform`, result.starter)
      setOutput('')
    } catch (error) { setOutput(error instanceof TypeError ? 'The lab helper is not running. In apps/system-design-academy, run npm run lab:runner, then try again.' : error instanceof Error ? error.message : String(error)) }
    finally { setBusy(false) }
  }

  function runInTerminal(command: string) {
    setPanel('terminal')
    setPassed(null)
    setOutput(terminal.current?.run(`(cd /workspace && ${command})`) ? '' : 'Return to a fresh Bash prompt before running this action.')
  }

  async function checkWork() {
    setBusy(true); setPassed(null)
    try {
      const result = await request(`/sessions/${session?.id}/verify`, 'POST', {})
      setPassed(Boolean(result.passed)); setOutput(`${result.passed ? 'Lab check passed.' : 'Lab check not passed yet.'}\n${result.output || ''}`)
    } catch (error) { setOutput(error instanceof Error ? error.message : String(error)) }
    finally { setBusy(false) }
  }

  async function applyTerraform() {
    setPanel('terminal')
    setBusy(true); setPassed(null)
    try {
      await request(`/sessions/${session?.id}/file`, 'POST', { path: 'main.tf', content: terraform })
      runInTerminal(TERRAFORM_APPLY)
    } catch (error) { setOutput(error instanceof Error ? error.message : String(error)) }
    finally { setBusy(false) }
  }

  async function cleanLab() {
    setBusy(true)
    setPassed(null)
    try {
      const result = await request(`/sessions/${session?.id}/command`, 'POST', { command: CLEANUP_COMMANDS[lab.id] })
      setOutput(`${result.code === 0 ? 'Lab resources cleaned up.' : 'Cleanup command failed.'}\n${result.output || ''}`)
    } catch (error) { setOutput(error instanceof Error ? error.message : String(error)) }
    finally { setBusy(false) }
  }

  async function stop() {
    if (!session) return
    setBusy(true)
    try {
      await request(`/sessions/${session.id}`, 'DELETE')
      setSession(null)
      sessionStorage.removeItem(sessionKey)
      navigate('/local-cloud-labs', { replace: true })
    } catch (error) { setOutput(error instanceof Error ? error.message : String(error)) }
    finally { setBusy(false) }
  }

  const tab = (id: typeof panel, label: string, Icon: typeof Terminal) => <button type="button" role="tab" aria-selected={panel === id} onClick={() => setPanel(id)} className={`inline-flex items-center gap-2 border-b-2 px-4 py-3 text-sm font-semibold ${panel === id ? 'border-accent text-accent' : 'border-transparent text-muted hover:text-fg'}`}><Icon size={15}/>{label}</button>

  return <section className="grid min-h-[calc(100dvh-9rem)] gap-4 lg:grid-cols-[minmax(17rem,1fr)_minmax(0,2fr)]" aria-label={`${lab.title} interactive local lab`}>
    <aside className="card self-start bg-surface-2 p-5 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div><span className="text-xs font-semibold uppercase tracking-wide text-accent">Guided local scenario · no cloud account</span><h3 className="mt-1 text-lg font-semibold">{scenario.title}</h3><p className="text-sm text-muted">Use standard {lab.provider.toUpperCase()} CLI commands or Terraform in the local sandbox.</p></div>
        {!session ? <div className="flex flex-wrap items-center gap-2">
          {activeRuntime && helperOnline && <span role="status" className="chip text-xs text-ok">{activeRuntime.id === 'podman' ? 'Podman Desktop detected' : 'Docker-compatible runtime detected'}</span>}
          <button className="btn btn-primary" onClick={() => { if (helperOnline === false) setOutput('The lab helper is not connected. Run npm run lab:runner from apps/system-design-academy, then check again.'); else if (runtime?.ready) void start(); else setWantStart(true) }} disabled={busy}><Play size={15} /> {wantStart && !runtime?.ready ? 'Waiting for runtime…' : 'Start lab'}</button>
        </div>
          : <div className="flex flex-wrap gap-2"><a className="btn btn-ghost" href={`http://localhost:4500/console/${lab.provider}`} target="_blank" rel="noopener noreferrer"><ExternalLink size={14}/> Open Floci GUI</a><button className="btn btn-ghost" onClick={() => void checkWork()} disabled={busy || !sessionChecked}><CheckCircle2 size={15} /> Verify task</button><button className="btn btn-ghost" onClick={() => void cleanLab()} disabled={busy || !sessionChecked}>Clean up</button><button className="btn btn-ghost" onClick={() => void stop()} disabled={busy || !sessionChecked}><Square size={15} /> Stop</button></div>}
      </div>
      <div className="grid gap-4">
        <div className="rounded-xl border border-line bg-surface p-4"><div className="flex items-center justify-between"><h4 className="font-semibold">Your task</h4><span className="chip text-[10px]">{passed ? 'Complete' : '0 / 1 verified'}</span></div><p className="mt-2 text-sm text-muted">{lab.summary}</p><ol className="mt-3 space-y-2 text-sm">{scenario.steps.map((step, i) => <li className="flex gap-2" key={step}><span className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-full text-[11px] ${passed ? 'bg-ok/15 text-ok' : 'bg-surface-2 text-muted'}`}>{passed ? '✓' : i + 1}</span>{step}</li>)}</ol><div className="mt-4 h-1.5 overflow-hidden rounded bg-surface-2"><div className={`h-full bg-accent transition-all ${passed ? 'w-full' : 'w-0'}`}/></div></div>
         <div className="rounded-xl border border-line bg-surface p-4"><h4 className="font-semibold">Hints</h4><ol className="mt-2 list-decimal space-y-2 pl-5 text-sm text-muted">{scenario.hints.map((hint, index) => <li key={index}>{hint}</li>)}</ol><h4 className="mt-4 font-semibold">System design lens</h4><p className="mt-2 text-sm text-muted">{scenario.lens}</p><p className="mt-3 text-xs text-muted">{session ? 'Sandbox ready · resources are isolated to this lab.' : 'Start the lab to provision your local sandbox.'}</p></div>
      </div>
      {!session && activeLabId && PILOT_LABS.has(activeLabId)
        ? <p className="text-sm text-warn">An earlier lab session is still active. <Link className="underline" to={`/labs/local-cloud/run/${activeLabId}`}>Return to that lab</Link>, click Start lab to resume it, then Stop before switching providers.</p>
        : !session && !runtime?.ready && <RuntimeSetup runtime={runtime} helperOnline={helperOnline} onCheck={() => void checkRuntime()} />}
      {output && <pre role="status" className="max-h-48 overflow-auto whitespace-pre-wrap break-words text-xs">{output}</pre>}
    </aside>
    <div className="card flex min-w-0 flex-col overflow-hidden">
      <div role="tablist" className="flex flex-wrap border-b border-line">{tab('terminal', 'Terminal', Terminal)}{tab('editor', 'Terraform editor', Code2)}{tab('solution', 'Solution', Lightbulb)}</div>
      <div role="tabpanel" className="flex flex-1 flex-col gap-4 p-4">
        {session ? sessionChecked ? <LocalLabTerminal key={session.id} terminalRef={terminal} visible={panel === 'terminal'}
          url={`${RUNNER.replace(/^http/, 'ws')}/sessions/${session.id}/terminal`} token={session.token} />
          : <p role="status" className="text-sm text-muted">Checking the lab session…</p>
          : panel === 'terminal' && <div aria-label="Bash terminal" className="min-h-64 rounded-lg bg-[#10131a] p-3 text-sm text-slate-300">Start the lab to connect.</div>}
        {panel === 'editor' && (session ? <div className="space-y-3">
          <div role="tablist" aria-label="Terraform layout" className="flex border-b border-line">
            {(['main', 'module'] as const).map(mode => <button key={mode} type="button" role="tab" aria-selected={terraformMode === mode} onClick={() => setTerraformMode(mode)} className={`border-b-2 px-4 py-2 text-sm ${terraformMode === mode ? 'border-accent text-accent' : 'border-transparent text-muted'}`}>{mode === 'main' ? 'main.tf' : 'Terraform module'}</button>)}
          </div>
          <label className="block text-sm font-semibold" htmlFor="lab-tf">{terraformMode === 'main' ? 'main.tf · resource configuration' : 'main.tf · module call'}</label>
          <textarea id="lab-tf" className="w-full min-h-64 rounded-lg border border-line bg-surface-2 p-3 font-mono text-sm" spellCheck={false}
            value={terraformMode === 'main' ? terraform : moduleTerraform}
            onChange={event => terraformMode === 'main' ? (setTerraform(event.target.value), sessionStorage.setItem(`${sessionKey}-terraform`, event.target.value)) : setModuleTerraform(event.target.value)}/>
          <div className="flex flex-wrap gap-2"><button className="btn btn-ghost text-sm" onClick={async () => {
            setBusy(true)
            try {
              if (terraformMode === 'module') {
                await request(`/sessions/${session?.id}/file`, 'POST', { path: 'modules/lab/main.tf', content: terraform })
                await request(`/sessions/${session?.id}/file`, 'POST', { path: 'main.tf', content: moduleTerraform })
              } else await request(`/sessions/${session?.id}/file`, 'POST', { path: 'main.tf', content: terraform })
              setOutput(`Saved ${terraformMode === 'module' ? 'the resource module and module call' : 'main.tf'} to this lab.`)
            } catch (error) { setOutput(error instanceof Error ? error.message : String(error)) }
            finally { setBusy(false) }
          }} disabled={busy || !(terraformMode === 'main' ? terraform : moduleTerraform).trim()}>Save file</button><button className="btn btn-primary text-sm" onClick={async () => {
            if (terraformMode === 'module') {
              setPanel('terminal')
              setBusy(true)
              try {
                await request(`/sessions/${session?.id}/file`, 'POST', { path: 'modules/lab/main.tf', content: terraform })
                await request(`/sessions/${session?.id}/file`, 'POST', { path: 'main.tf', content: moduleTerraform })
                runInTerminal(TERRAFORM_APPLY)
              } catch (error) { setOutput(error instanceof Error ? error.message : String(error)) }
              finally { setBusy(false) }
            } else void applyTerraform()
          }} disabled={busy || !(terraformMode === 'main' ? terraform : moduleTerraform).trim()}>Terraform init · plan · apply</button></div>
        </div> : <p className="text-sm text-muted">Start the lab to open its Terraform workspace.</p>)}
        {panel === 'solution' && (solutionVisible ? <><CommandList title="CLI walkthrough" commands={[CLI_EXAMPLES[lab.id]]} /><IaCCard label="Terraform reference" value={lab.terraform} /></> : <button className="btn btn-ghost self-start" onClick={() => setSolutionVisible(true)}><Lightbulb size={14}/> Show solution</button>)}
      </div>
    </div>
  </section>
}

export function LocalCloudLabWorkspace({ labId }: { labId?: string }) {
  const lab = LOCAL_CLOUD_LABS.find(item => item.id === labId && PILOT_LABS.has(item.id))
  return <main className="min-h-screen p-4 md:p-6 space-y-4">
    <Link to={`/local-cloud-labs${lab ? `?provider=${lab.provider}` : ''}`} className="text-sm text-accent hover:underline">← Back to Local Cloud Labs</Link>
    <h1 className="text-2xl font-bold">{lab?.title ?? 'Lab workspace unavailable'}</h1>
    {lab ? <InteractiveLab key={lab.id} lab={lab} /> : <p className="text-muted">Choose one of the three pilot labs from the catalog.</p>}
  </main>
}

function LabDetails({ lab }: { lab: LocalCloudLab }) {
  return (
    <div className="space-y-5">
      <section className="card p-5 space-y-3">
        <div className="flex flex-wrap items-baseline gap-2">
          <h2 className="text-xl font-semibold">{lab.title}</h2>
          <span className="text-xs text-muted">~{lab.minutes} min</span>
        </div>
        <p className="text-sm text-muted">{lab.summary}</p>
        <div className="flex flex-wrap gap-1.5">{lab.services.map(service => <span className="chip text-[11px]" key={service}>{service}</span>)}</div>
      </section>

      {['aws-s3-local', 'azure-blob-local', 'gcp-pubsub-local'].includes(lab.id) && <InteractiveLab lab={lab} />}

      <section className="card p-5 space-y-3">
        <div className="flex flex-wrap items-center gap-2">
          <h3 className="text-lg font-semibold">GUI path</h3>
          <span className="chip text-[10px]">{lab.gui.status}</span>
        </div>
        <ol className="list-decimal pl-5 space-y-2 text-sm text-muted">{lab.gui.steps.map(step => <li key={step}>{step}</li>)}</ol>
      </section>

      <section className="card p-5 space-y-4">
        <IaCCard label="Terraform" value={lab.terraform} />
      </section>

      {lab.notes.length > 0 && <section className="card p-5 space-y-2">
        <h3 className="font-semibold">Compatibility notes</h3>
        <ul className="list-disc pl-5 space-y-1 text-sm text-muted">{lab.notes.map(note => <li key={note}>{note}</li>)}</ul>
      </section>}
    </div>
  )
}

export default function LocalCloudLabs() {
  const [params] = useSearchParams()
  const provider = PROVIDERS.find(item => item.id === params.get('provider')) ?? PROVIDERS[0]
  const labs = LOCAL_CLOUD_LABS.filter(lab => lab.provider === provider.id)
  const dockerCompose = 'docker compose'
  const podmanCompose = 'uvx --from podman-compose==1.6.0 podman-compose'
  const dockerStart = `${dockerCompose} --profile ${provider.id} --profile console up -d ${provider.id} console`
  const podmanStart = `${podmanCompose} --profile ${provider.id} --profile console up -d ${provider.id} console`
  const stopDocker = `${dockerCompose} --profile ${provider.id} --profile console down`
  const stopPodman = `${podmanCompose} --profile ${provider.id} --profile console down`

  return (
    <main className="max-w-5xl mx-auto px-4 py-8 space-y-5">
      <header className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <span className="chip text-xs">Local · No cloud account</span>
          <h1 className="text-3xl font-bold mt-2">Hands-on Local Cloud Labs</h1>
          <p className="text-sm text-muted mt-1 max-w-3xl">
            Three pilot labs run standard cloud CLI commands or Terraform in an isolated local cloud environment.
          </p>
        </div>
        <Link to="/cloud" className="btn btn-ghost text-sm">Cloud architecture roadmaps</Link>
      </header>

      <nav className="flex flex-wrap gap-2" aria-label="Local cloud providers">
        {PROVIDERS.map(item => (
          <Link key={item.id} to={`?provider=${item.id}`} aria-current={provider.id === item.id ? 'page' : undefined}
            className={`rounded-xl border px-4 py-2 text-sm font-semibold ${provider.id === item.id ? 'border-accent bg-accent/15 text-accent' : 'border-line text-muted hover:text-fg'}`}>
            {item.label}
          </Link>
        ))}
      </nav>

      <section key={provider.id} className="space-y-4" aria-labelledby="provider-labs">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <h2 id="provider-labs" className="text-xl font-semibold">{provider.label} labs</h2>
            <span className="chip text-xs">{labs.length} labs</span>
          </div>
          {!labs.some(lab => PILOT_LABS.has(lab.id)) && <a href={`http://localhost:4500/console/${provider.consolePath}`} target="_blank" rel="noopener noreferrer"
            className="btn btn-ghost text-sm" aria-label={`Open ${provider.label} Floci console (opens in a new tab)`}>
            Open Floci console <ExternalLink size={14} aria-hidden="true" />
          </a>}
        </div>
        {labs.some(lab => !PILOT_LABS.has(lab.id)) && <details className="card px-4 py-3">
          <summary className="cursor-pointer text-sm font-semibold">Set up {provider.label} locally</summary>
          <div className="mt-3 space-y-3 text-sm text-muted">
            <p>For the three guided pilot labs, use <strong>Connect to Lab</strong> below. Start the app’s lab helper with <code>npm run lab:runner</code>; it detects a running Podman or Docker engine and launches the matching emulator, toolbox, and console for you.</p>
            <p>For the manual GUI path, <a href="/labs/local-cloud/compose.yaml" download className="text-accent hover:underline">download compose.yaml</a> into a fresh folder. Start only one provider at a time. With Podman Desktop, confirm the machine is running using <code>podman info</code>; Podman Compose is invoked through <code>uvx</code> and requires <code>uv</code>.</p>
            <CommandList title="Start Floci with Docker Compose" commands={[dockerStart]} />
            <CommandList title="Start Floci with Podman Desktop" commands={[podmanStart]} />
            <p>The {provider.label} emulator listens on <code>127.0.0.1:{provider.port}</code>; the console listens on <code>127.0.0.1:4500</code>. These endpoints are local emulators, not real cloud accounts. Use only the fake credentials provided in each lab.</p>
            {provider.id === 'aws' && <p>The guided toolbox supplies the AWS CLI and fake credentials. The manual Terraform path still requires Terraform and uses the local S3 endpoint; no AWS login is needed.</p>}
            {provider.id === 'azure' && <p>The guided toolbox configures Floci’s local TLS certificate and Azure storage hostname routing. Use the provided toolbox path rather than a host-installed Azure CLI.</p>}
            {provider.id === 'gcp' && <p>The guided toolbox configures the fake project <code>floci-local</code> and Pub/Sub emulator endpoint. No Google Cloud login is needed.</p>}
            <CommandList title="Stop the Docker Compose stack after cleaning up lab resources" commands={[stopDocker]} />
            <CommandList title="Stop the Podman stack after cleaning up lab resources" commands={[stopPodman]} />
          </div>
        </details>}
        {labs.some(lab => lab.gui.status !== 'available' || lab.terraform.status !== 'supported') && (
          <p className="text-sm text-muted"><strong>Draft</strong> means catalog content is available to inspect and test; it is not end-to-end verified. A lab is verified only after both GUI and Terraform paths pass.</p>
        )}
        <ol className="space-y-2">
          {labs.map((lab, index) => (
            <li key={lab.id}>
              <details name="provider-lab" className="card px-4 py-3">
                <summary className="cursor-pointer text-sm font-semibold">
                  {String(index + 1).padStart(2, '0')}. {lab.title}
                  {(lab.gui.status !== 'available' || lab.terraform.status !== 'supported') && <> <span className="chip ml-2 text-[10px]">Draft</span></>}
                </summary>
                <div className="mt-4">{PILOT_LABS.has(lab.id)
                  ? <div className="flex flex-wrap items-center justify-between gap-3"><p className="text-sm text-muted">{lab.summary}</p><Link to={`/labs/local-cloud/run/${lab.id}`} target="_blank" rel="noopener noreferrer" className="btn btn-primary text-sm">Connect to Lab <ExternalLink size={14} aria-label="opens in a new tab" /></Link></div>
                  : <LabDetails lab={lab} />}</div>
              </details>
            </li>
          ))}
        </ol>
      </section>
    </main>
  )
}
