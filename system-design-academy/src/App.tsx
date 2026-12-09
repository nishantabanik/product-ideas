import { Suspense, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { Link, NavLink, Route, Routes, useMatch, useNavigate } from 'react-router-dom'
import { Boxes, Check, ChevronDown, Contrast, Flame, Menu, Moon, Search, Settings as Gear, Sun, Trophy } from 'lucide-react'
import { useApp, LEVEL, type Accent, type Style } from './store'
import { t } from './i18n'
import { COMPANY_PACKS, GUIDES, PROBLEMS, ROLES } from './content'
import { CONCEPTS, conceptSteps } from './content/concepts'
import Home from './pages/Home'
import Problems from './pages/Problems'
import Roadmaps from './pages/Roadmaps'
import Learning from './pages/Learning'
import Concepts from './pages/Concepts'
import ConceptPage from './pages/ConceptPage'
import GuidePage from './pages/GuidePage'
import ScenarioFix from './pages/ScenarioPractice'
import TrackPage from './pages/TrackPage'
import ProblemPage from './pages/ProblemPage'
import Profile from './pages/Profile'
import Settings from './pages/Settings'
import Flashcards from './pages/Flashcards'
import Sandbox from './pages/Sandbox'
import { applyTheme, THEMES, themeSwatch, type ColorMode } from './themes'
import { apiClient, setAuthToken } from './services/apiClient'

// Imported eagerly (not lazy) so server-side rendering and static export produce
// full markup instead of a Suspense fallback.
import CaseStudies from './pages/CaseStudies'
import CloudProviders from './pages/CloudProviders'
import EvalLab from './pages/EvalLab'
import AgentLab from './pages/AgentLab'
import CloudLab from './pages/CloudLab'
import LocalCloudLabs, { LocalCloudLabWorkspace } from './pages/LocalCloudLabs'
import AdrWriter from './pages/AdrWriter'
import Studio from './pages/Studio'
import Community from './pages/Community'
import Classroom from './pages/Classroom'
import PublicProfile from './pages/PublicProfile'
import WarRoomPage from './features/proof-platform/WarRoomPage'
import DesignDrillsPage from './features/proof-platform/DesignDrillsPage'
import { PROOF_PLATFORM_FLAGS } from './features/proof-platform/config'

const ACCENTS: { id: Accent; name: string; color: string }[] = [
  { id: 'salbei', name: 'Salbei', color: '#16a34a' },
  { id: 'ozean', name: 'Ozean', color: '#2563eb' },
  { id: 'lavendel', name: 'Lavendel', color: '#7c3aed' },
  { id: 'sand', name: 'Sand', color: '#f59e0b' },
  { id: 'rose', name: 'Rose', color: '#e11d48' },
  { id: 'dunkel', name: 'Dunkel', color: '#18181b' },
]
const STYLES: { id: Style; name: string; hint: string }[] = [
  { id: 'clean', name: 'Clean', hint: 'Light, Linear-style' },
  { id: 'neon', name: 'Neon', hint: 'Dark cyber' },
  { id: 'paper', name: 'Paper', hint: 'Warm notebook' },
]

function ThemeMenu() {
  const { style, accent, setStyle, setAccent, colorTheme, colorMode, setColorTheme, setColorMode } = useApp()
  const [open, setOpen] = useState(false)
  const ref = useRef<HTMLDivElement>(null)
  const mode = colorTheme === 'legacy' ? (style === 'neon' ? 'dark' : 'light') : colorMode
  const chooseMode = (next: ColorMode) => {
    setColorMode(next)
    if (colorTheme === 'legacy') setStyle(next === 'dark' ? 'neon' : 'clean')
  }
  useEffect(() => {
    const h = (e: MouseEvent) => { if (!ref.current?.contains(e.target as Node)) setOpen(false) }
    const esc = (e: KeyboardEvent) => { if (e.key === 'Escape') setOpen(false) }
    document.addEventListener('mousedown', h); document.addEventListener('keydown', esc)
    return () => { document.removeEventListener('mousedown', h); document.removeEventListener('keydown', esc) }
  }, [])
  return (
    <div className="relative flex items-center gap-2 shrink-0" ref={ref}>
      <button aria-label={`Switch to ${mode === 'dark' ? 'light' : 'dark'} mode`} title={`Switch to ${mode === 'dark' ? 'light' : 'dark'} mode`} onClick={() => chooseMode(mode === 'dark' ? 'light' : 'dark')} className="grid place-items-center w-9 h-9 rounded-full border border-line hover:bg-surface-2">
        {mode === 'dark' ? <Sun size={17} /> : <Moon size={17} />}
      </button>
      <button aria-label="Change theme" aria-expanded={open} aria-controls="theme-picker" title="Choose a tweakcn theme" onClick={() => setOpen(o => !o)} className="grid place-items-center w-9 h-9 rounded-full border border-line hover:bg-surface-2"><Contrast size={18} /></button>
      {open && (
        <div id="theme-picker" className="card absolute top-full right-0 mt-2 w-72 max-w-[92vw] max-h-[calc(100vh-5rem)] overflow-y-auto p-2 z-50" role="dialog" aria-label="Appearance">
          <div className="flex items-center justify-between px-2 py-1"><span className="text-sm font-semibold">Appearance</span><a href="https://tweakcn.com/" target="_blank" rel="noreferrer" className="text-xs text-muted hover:text-fg">tweakcn ↗</a></div>
          <div className="grid grid-cols-2 gap-1 rounded-lg bg-surface-2 p-1 mb-2" aria-label="Colour mode">
            {(['light', 'dark'] as ColorMode[]).map(m => <button key={m} aria-pressed={mode === m} onClick={() => chooseMode(m)} className={`flex items-center justify-center gap-2 px-3 py-1.5 rounded-md text-sm ${mode === m ? 'bg-accent text-accent-fg' : 'text-muted'}`}>
              {m === 'light' ? <Sun size={14} /> : <Moon size={14} />}{m === 'light' ? 'Light' : 'Dark'}
            </button>)}
          </div>
          <div className="chip border-0 px-2 mb-1">Theme</div>
          {THEMES.map(t => (
            <button key={t.id} aria-pressed={colorTheme === t.id} onClick={() => setColorTheme(t.id)} className={`w-full flex items-center gap-3 text-left px-3 py-2 rounded-md hover:bg-surface-2 ${colorTheme === t.id ? 'bg-surface-2' : ''}`}>
              <span className="flex w-12 h-6 rounded border border-line overflow-hidden shrink-0" aria-hidden>{themeSwatch(t.id, mode).map((c, i) => <span key={i} className="flex-1" style={{ backgroundColor: c }} />)}</span>
              <span className="text-sm flex-1">{t.label}</span>{colorTheme === t.id && <Check size={14} className="text-accent" />}
            </button>
          ))}
          <details className="mt-2 border-t border-line pt-2">
            <summary className="px-2 py-1 text-xs text-muted cursor-pointer">Original styles &amp; accents</summary>
            {STYLES.map(s => <button key={s.id} onClick={() => { setStyle(s.id); setColorTheme('legacy'); setColorMode(s.id === 'neon' ? 'dark' : 'light') }} className={`w-full text-left px-3 py-2 rounded-md hover:bg-surface-2 ${colorTheme === 'legacy' && style === s.id ? 'bg-surface-2' : ''}`}>
              <div className="text-sm font-semibold">{s.name}</div><div className="text-xs text-muted">{s.hint}</div>
            </button>)}
            <div className="grid grid-cols-3 gap-1 px-2 pb-1">
              {ACCENTS.map(a => <button key={a.id} title={a.name} aria-label={`${a.name} original accent`} aria-pressed={colorTheme === 'legacy' && accent === a.id} onClick={() => { setAccent(a.id); setColorTheme('legacy'); setColorMode(style === 'neon' ? 'dark' : 'light') }} className={`flex items-center justify-center p-2 rounded-md hover:bg-surface-2 ${colorTheme === 'legacy' && accent === a.id ? 'ring-1 ring-line' : ''}`}>
                <span className="w-5 h-5 rounded-full border border-line" style={{ backgroundColor: a.color }} />
              </button>)}
            </div>
          </details>
        </div>
      )}
    </div>
  )
}

function CommandK() {
  const [open, setOpen] = useState(false)
  const [q, setQ] = useState('')
  const nav = useNavigate()
  useEffect(() => {
    const h = (e: KeyboardEvent) => { if ((e.metaKey || e.ctrlKey) && e.key === 'k') { e.preventDefault(); setOpen(o => !o) } if (e.key === 'Escape') setOpen(false) }
    window.addEventListener('keydown', h); return () => window.removeEventListener('keydown', h)
  }, [])
  const results = useMemo(() => {
    const s = q.toLowerCase().trim()
    if (!s) return []
    const g = GUIDES.flatMap(g => [
      { label: g.title, sub: 'Guide', to: `/learn/${g.slug}` },
      ...g.chapters.filter(c => c.title.toLowerCase().includes(s)).map(c => ({ label: c.title, sub: `Chapter · ${g.title}`, to: `/learn/${g.slug}#${c.id}` })),
    ])
    const concepts = CONCEPTS.flatMap(concept => [
      { label: concept.title, sub: `${concept.track} · ${concept.level} concept`, to: `/concepts/${concept.slug}` },
      ...conceptSteps(concept).filter(step => step.title.toLowerCase().includes(s)).map(step => ({ label: step.title, sub: `Concept · ${concept.title}`, to: `/concepts/${concept.slug}#${step.id}` })),
    ])
    const p = PROBLEMS.map(p => ({ label: p.title, sub: `${p.buildId} / ${p.fixId} · ${p.section}`, to: `/problems/${p.buildId}` }))
    const roles = ROLES.map(r => ({ label: r.name, sub: `Role Roadmap · ${r.family}`, to: `/roadmaps/role/${r.id}` }))
    const companies = COMPANY_PACKS.map(c => ({ label: `${c.name} Interview Pack`, sub: `Company · ${c.problemIds.length} problems`, to: `/problems?company=${c.id}` }))
    const pages = [
      { label: 'Concepts', sub: 'Foundations · Intermediate · Advanced', to: '/concepts' },
      { label: 'Cloud Providers (AWS, Azure, GCP)', sub: 'Cloud Design · Migration · Landing Zone', to: '/cloud-providers' },
      { label: 'Architecture Case Studies', sub: 'Uber · Netflix · Discord · Stripe', to: '/cases' },
      { label: 'ML / LLM Evaluation Lab', sub: 'Golden Sets & Judge Rubric', to: '/eval-lab' },
      { label: 'Agent Trace Lab', sub: 'Fault Injection & Cost', to: '/agent-lab' },
      { label: 'Cloud Scenario Lab', sub: 'SLO Burn · Rollouts · Drift', to: '/cloud-lab' },
      { label: 'Cloud Labs', sub: 'AWS · Azure · Google Cloud', to: '/local-cloud-labs' },
      { label: 'ADR / Design-Doc Writer', sub: 'Architecture Decisions', to: '/adr' },
      { label: 'Authoring Studio', sub: 'Guides, Problems & AI Roadmaps', to: '/studio' },
      { label: 'Community Solutions', sub: 'Shared Architectures & Leagues', to: '/community' },
      { label: 'Team & Classroom Mode', sub: 'Cohorts & Assignments', to: '/classroom' },
      ...(PROOF_PLATFORM_FLAGS.designDrills ? [{ label: 'Design Drills (L1–L7)', sub: 'Progressive Impromptu Math & Trade-Offs', to: '/drills' }] : []),
      ...(PROOF_PLATFORM_FLAGS.chaosDrills ? [{ label: 'War Room (Chaos Drills)', sub: 'Live Fault Injection & Blast Radius', to: '/war-room' }] : []),
    ]
    return [...roles, ...companies, ...pages, ...concepts, ...g, ...p].filter(x => x.label.toLowerCase().includes(s) || x.sub.toLowerCase().includes(s)).slice(0, 14)
  }, [q])
  return (
    <>
      <button onClick={() => setOpen(true)} className="hidden xl:flex items-center gap-2 text-sm text-muted border border-line rounded-full px-3 py-1.5 hover:bg-surface-2">
        <Search size={14} /> Search <kbd className="text-[10px] border border-line rounded px-1">⌘K</kbd>
      </button>
      {open && (
        <div className="fixed inset-0 z-[60] bg-black/40 grid place-items-start pt-24" onClick={() => setOpen(false)}>
          <div className="card w-[min(640px,92vw)] mx-auto p-2" onClick={e => e.stopPropagation()}>
            <input autoFocus value={q} onChange={e => setQ(e.target.value)} placeholder="Search guides, roles, companies, SSA0001 / FTS0001…" className="w-full bg-transparent px-3 py-3 outline-none text-lg" />
            <div className="max-h-96 overflow-auto">
              {results.map((r, i) => (
                <button key={i} onClick={() => { nav(r.to); setOpen(false); setQ('') }} className="w-full text-left px-3 py-2 rounded-md hover:bg-surface-2">
                  <div className="text-sm font-medium">{r.label}</div><div className="text-xs text-muted">{r.sub}</div>
                </button>
              ))}
              {q && !results.length && <div className="p-3 text-sm text-muted">No matches.</div>}
            </div>
          </div>
        </div>
      )}
    </>
  )
}

type NavMenuItem = { to: string; label: string; hint: string }

function NavDropdown({ label, items, navClass }: { label: string; items: NavMenuItem[]; navClass: ({ isActive }: { isActive: boolean }) => string }) {
  const [open, setOpen] = useState(false)
  const ref = useRef<HTMLDivElement>(null)
  useEffect(() => {
    const h = (e: MouseEvent) => { if (!ref.current?.contains(e.target as Node)) setOpen(false) }
    const esc = (e: KeyboardEvent) => { if (e.key === 'Escape') setOpen(false) }
    document.addEventListener('mousedown', h); document.addEventListener('keydown', esc)
    return () => { document.removeEventListener('mousedown', h); document.removeEventListener('keydown', esc) }
  }, [])
  return (
    <div className="relative" ref={ref}>
      <button type="button" aria-expanded={open} onClick={() => setOpen(o => !o)} className={`${navClass({ isActive: open })} inline-flex items-center gap-1`}>
        {label} <ChevronDown size={14} className={`transition ${open ? 'rotate-180' : ''}`} />
      </button>
      {open && (
        <div className="card absolute top-full left-0 mt-2 w-64 p-1.5 z-50 space-y-0.5" role="menu">
          {items.map(it => (
            <Link key={it.to} to={it.to} onClick={() => setOpen(false)} className="block px-3 py-2 rounded-md hover:bg-surface-2">
              <div className="text-sm font-medium">{it.label}</div>
              <div className="text-xs text-muted">{it.hint}</div>
            </Link>
          ))}
        </div>
      )}
    </div>
  )
}

function Toast() {
  const { toast, clearToast } = useApp()
  useEffect(() => { if (toast) { const t = setTimeout(clearToast, 2600); return () => clearTimeout(t) } }, [toast, clearToast])
  if (!toast) return null
  return <div className="fixed bottom-6 left-1/2 -translate-x-1/2 z-[70] card px-4 py-2 text-sm font-semibold">{toast}</div>
}

export default function App() {
  const workspace = useMatch('/labs/local-cloud/run/:labId')
  const { style, accent, colorTheme, colorMode, xp, streak, locale } = useApp()
  useLayoutEffect(() => {
    document.documentElement.dataset.style = style
    document.documentElement.dataset.accent = accent
    applyTheme(colorTheme, colorTheme === 'legacy' ? (style === 'neon' ? 'dark' : 'light') : colorMode)
  }, [style, accent, colorTheme, colorMode])
  useEffect(() => {
    const m = window.location.hash.match(/oauth_token=([^&]+)/)
    if (!m) return
    const tok = decodeURIComponent(m[1])
    window.history.replaceState(null, '', window.location.pathname + window.location.search)
    setAuthToken(tok)
    apiClient.me().then(res => {
      useApp.getState().setAuthSession({
        token: tok,
        user: { id: res.user.id, handle: res.user.handle, email: res.user.email, displayName: res.user.displayName },
      })
    }).catch(() => {})
  }, [])
  const lv = LEVEL(xp)
  const nav = ({ isActive }: { isActive: boolean }) => `px-3 py-1.5 rounded-md text-sm ${isActive ? 'text-fg bg-surface-2' : 'text-muted hover:text-fg'}`
  if (workspace) return <LocalCloudLabWorkspace labId={workspace.params.labId} />
  const learnItems: NavMenuItem[] = [
    { to: '/concepts', label: 'Concepts', hint: 'Visual first-principles lessons' },
    { to: '/learn', label: t('nav.learn', locale), hint: '555 deep-dive chapters' },
    { to: '/cases', label: t('nav.cases', locale), hint: 'Uber, Netflix, Stripe & Discord' },
    { to: '/flashcards', label: t('nav.review', locale), hint: 'Spaced repetition & mistake review' },
  ]
  const practiceItems: NavMenuItem[] = [
    ...(PROOF_PLATFORM_FLAGS.designDrills ? [{ to: '/drills', label: 'Design Drills (L1–L7)', hint: 'Impromptu math & trade-offs' }] : []),
    { to: '/problems', label: t('nav.problems', locale), hint: 'Build & fix system challenges' },
    { to: '/roadmaps', label: t('nav.design', locale), hint: 'Track & role roadmaps (FDE · AI Infra)' },
  ]
  const labItems: NavMenuItem[] = [
    ...(PROOF_PLATFORM_FLAGS.chaosDrills ? [{ to: '/war-room', label: 'War Room (Chaos Drills)', hint: 'Break & harden architectures' }] : []),
    { to: '/sandbox', label: 'Architecture Sandbox', hint: 'Freeform canvas + AI Architect' },
    { to: '/cloud-providers', label: 'Cloud Providers', hint: 'AWS · Azure · GCP design' },
    { to: '/local-cloud-labs', label: 'Cloud Labs (Local)', hint: 'Hands-on Terraform & Podman' },
    { to: '/cloud-lab', label: 'Cloud Scenario Lab', hint: 'SLO burn, rollouts & drift' },
    { to: '/eval-lab', label: 'AI Eval Lab', hint: 'Golden sets & judge rubric' },
    { to: '/agent-lab', label: 'Agent Trace Lab', hint: 'Fault injection & cost' },
  ]
  return (
    <div className="min-h-full flex flex-col">
      <header className="sticky top-0 z-40 border-b border-line bg-bg/85 backdrop-blur">
        <div className="max-w-[1400px] mx-auto flex items-center gap-2 sm:gap-4 px-4 h-14">
          <Link to="/" className="flex shrink-0 items-center gap-2 font-display font-bold tracking-tight text-sm sm:text-base"><Boxes className="text-accent" size={22} /> <span>SysDesign<span className="hidden sm:inline text-accent">Academy</span></span></Link>
          <nav className="hidden lg:flex items-center gap-1 ml-2">
            <NavDropdown label="Learn" items={learnItems} navClass={nav} />
            <NavDropdown label="Practice" items={practiceItems} navClass={nav} />
            <NavDropdown label="Labs" items={labItems} navClass={nav} />
            <NavLink to="/community" className={nav}>{t('nav.community', locale)}</NavLink>
          </nav>
          <details className="lg:hidden relative shrink-0">
            <summary aria-label="Navigation" className="list-none cursor-pointer grid place-items-center w-9 h-9 rounded-full border border-line hover:bg-surface-2"><Menu size={17} /></summary>
            <nav className="card absolute top-full left-0 mt-2 w-56 p-2 flex flex-col gap-1" aria-label="Mobile navigation">
              {[
                ['/concepts', 'Concepts'], ['/learn', 'Deep Guides'], ['/cases', 'Case Studies'], ['/flashcards', 'Review'],
                ...(PROOF_PLATFORM_FLAGS.designDrills ? [['/drills', 'Design Drills (L1–L7)']] : []),
                ['/problems', 'Problems'], ['/roadmaps', 'Design Roadmaps'],
                ...(PROOF_PLATFORM_FLAGS.chaosDrills ? [['/war-room', 'War Room (Chaos)']] : []),
                ['/sandbox', 'Sandbox'], ['/cloud-providers', 'Cloud Providers'], ['/local-cloud-labs', 'Cloud Labs'],
                ['/community', 'Community'], ['/me', 'Your progress'],
              ].map(([to, label]) => <NavLink key={to} to={to} className={nav} onClick={e => e.currentTarget.closest('details')?.removeAttribute('open')}>{label}</NavLink>)}
            </nav>
          </details>
          <div className="ml-auto flex items-center gap-2 sm:gap-3 shrink-0">
            <CommandK />
            <Link to="/me" className="hidden sm:flex items-center gap-3 text-sm whitespace-nowrap" title="Your progress">
              <span className="flex items-center gap-1 text-warn font-semibold"><Flame size={16} />{streak}</span>
              <span className="flex items-center gap-1"><Trophy size={15} className="text-accent" /> Lv {lv.lvl}</span>
            </Link>
            <Link to="/settings" aria-label="Settings" className="grid place-items-center w-9 h-9 rounded-full border border-line hover:bg-surface-2"><Gear size={17} /></Link>
            <ThemeMenu />
          </div>
        </div>
      </header>
      <main className="flex-1">
        <Suspense fallback={<div className="p-16 text-center text-sm text-muted">Loading…</div>}>
          <Routes>
            <Route path="/" element={<Home />} />
            <Route path="/problems" element={<Problems />} />
            <Route path="/problems/:id" element={<ProblemPage />} />
            <Route path="/concepts" element={<Concepts />} />
            <Route path="/concepts/:slug" element={<ConceptPage />} />
            <Route path="/roadmaps" element={<Roadmaps />} />
            <Route path="/roadmaps/role/:id" element={<TrackPage />} />
            <Route path="/roadmaps/:slug" element={<TrackPage />} />
            <Route path="/learn" element={<Learning />} />
            <Route path="/learn/:slug" element={<GuidePage />} />
            <Route path="/learn/fix/:scenario" element={<ScenarioFix />} />
            <Route path="/sandbox" element={<Sandbox />} />
            <Route path="/flashcards" element={<Flashcards />} />
            <Route path="/me" element={<Profile />} />
            <Route path="/settings" element={<Settings />} />
            <Route path="/cases" element={<CaseStudies />} />
            <Route path="/cases/:id" element={<CaseStudies />} />
            <Route path="/cloud" element={<CloudProviders />} />
            <Route path="/cloud-providers" element={<CloudProviders />} />
            <Route path="/eval-lab" element={<EvalLab />} />
            <Route path="/agent-lab" element={<AgentLab />} />
            <Route path="/cloud-lab" element={<CloudLab />} />
            <Route path="/local-cloud-labs" element={<LocalCloudLabs />} />
            <Route path="/labs/local-cloud" element={<LocalCloudLabs />} />
            <Route path="/adr" element={<AdrWriter />} />
            <Route path="/studio" element={<Studio />} />
            <Route path="/community" element={<Community />} />
            <Route path="/classroom" element={<Classroom />} />
            <Route path="/classroom/:id" element={<Classroom />} />
            <Route path="/u/:handle" element={<PublicProfile />} />
            {PROOF_PLATFORM_FLAGS.designDrills && <Route path="/drills" element={<DesignDrillsPage />} />}
            {PROOF_PLATFORM_FLAGS.chaosDrills && <Route path="/war-room" element={<WarRoomPage />} />}
            <Route path="*" element={<div className="p-16 text-center text-muted">Page not found. <Link className="text-accent" to="/">Go home</Link></div>} />
          </Routes>
        </Suspense>
      </main>
      <Toast />
    </div>
  )
}
