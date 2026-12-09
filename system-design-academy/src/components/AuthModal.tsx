import { useEffect, useState, type FormEvent } from 'react'
import { apiClient, setAuthToken, type ApiUser } from '../services/apiClient'
import { useApp } from '../store'

export interface AuthModalProps {
  open: boolean
  onClose: () => void
  initialMode?: 'login' | 'register'
  onAuthenticated?: (user: ApiUser, token: string) => void
}

export function AuthModal({ open, onClose, initialMode = 'login', onAuthenticated }: AuthModalProps) {
  const [mode, setMode] = useState<'login' | 'register'>(initialMode)
  const [handle, setHandle] = useState('')
  const [displayName, setDisplayName] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [providers, setProviders] = useState<{ google: boolean; github: boolean }>({ google: false, github: false })

  useEffect(() => {
    if (!open || typeof window === 'undefined') return
    fetch('/api/auth/providers')
      .then(r => (r.ok ? r.json() : null))
      .then((d: { google?: boolean; github?: boolean } | null) => {
        if (d) setProviders({ google: Boolean(d.google), github: Boolean(d.github) })
      })
      .catch(() => {})
  }, [open])

  useEffect(() => {
    if (!open || typeof window === 'undefined') return
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose()
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [open, onClose])

  if (!open) return null

  const submit = async (e: FormEvent) => {
    e.preventDefault()
    setError(null)
    const cleanHandle = handle.trim()
    if (!cleanHandle || !password) {
      setError('Handle and password are required.')
      return
    }
    if (mode === 'register' && password.length < 12) {
      setError('Password must be at least 12 characters.')
      return
    }

    setBusy(true)
    try {
      const res =
        mode === 'register'
          ? await apiClient.register(cleanHandle, displayName.trim() || cleanHandle, password, email.trim() || undefined)
          : await apiClient.login(cleanHandle, password)
      setAuthToken(res.token)
      useApp.getState().setAuthSession({
        token: res.token,
        user: {
          id: res.user.id,
          handle: res.user.handle,
          email: res.user.email,
          displayName: res.user.displayName,
        },
      })
      onAuthenticated?.(res.user, res.token)
      onClose()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Authentication failed')
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="fixed inset-0 z-50 grid place-items-center bg-black/60 p-4" onClick={onClose}>
      <section
        role="dialog"
        aria-modal="true"
        aria-labelledby="auth-modal-title"
        className="card w-full max-w-md p-6 space-y-4"
        onClick={e => e.stopPropagation()}
      >
        <div className="flex items-center justify-between gap-3">
          <h2 id="auth-modal-title" className="text-lg font-semibold">
            {mode === 'login' ? 'Sign In for Optional Cloud Sync' : 'Create Optional Cloud Account'}
          </h2>
          <button type="button" className="btn btn-ghost text-xs py-1 px-2" onClick={onClose} aria-label="Close dialog">
            Close
          </button>
        </div>

        <p className="text-xs text-muted">
          Anonymous local-first mode (<code>sda-v1</code>) always works without an account. Sign in only if you want cloud sync, community publishing, or classroom rosters.
        </p>

        <div className="flex gap-2">
          <button
            type="button"
            onClick={() => {
              setMode('login')
              setError(null)
            }}
            className={`btn text-xs flex-1 ${mode === 'login' ? 'btn-primary' : 'btn-ghost'}`}
          >
            Sign In
          </button>
          <button
            type="button"
            onClick={() => {
              setMode('register')
              setError(null)
            }}
            className={`btn text-xs flex-1 ${mode === 'register' ? 'btn-primary' : 'btn-ghost'}`}
          >
            Create Account
          </button>
        </div>

        <form onSubmit={submit} className="space-y-3">
          <div>
            <label className="block text-xs text-muted mb-1" htmlFor="auth-handle">Handle</label>
            <input
              id="auth-handle"
              value={handle}
              onChange={e => setHandle(e.target.value)}
              placeholder="alex_arch"
              className="w-full px-3 py-2 rounded bg-surface-2 border border-line text-sm"
              autoComplete="username"
            />
          </div>

          {mode === 'register' && (
            <>
              <div>
                <label className="block text-xs text-muted mb-1" htmlFor="auth-display-name">Display name (optional)</label>
                <input
                  id="auth-display-name"
                  value={displayName}
                  onChange={e => setDisplayName(e.target.value)}
                  placeholder="Alex Rivera"
                  className="w-full px-3 py-2 rounded bg-surface-2 border border-line text-sm"
                />
              </div>
              <div>
                <label className="block text-xs text-muted mb-1" htmlFor="auth-email">Email (optional)</label>
                <input
                  id="auth-email"
                  type="email"
                  value={email}
                  onChange={e => setEmail(e.target.value)}
                  placeholder="alex@example.com"
                  className="w-full px-3 py-2 rounded bg-surface-2 border border-line text-sm"
                  autoComplete="email"
                />
              </div>
            </>
          )}

          <div>
            <label className="block text-xs text-muted mb-1" htmlFor="auth-password">
              Password {mode === 'register' ? '(min 12 chars)' : ''}
            </label>
            <input
              id="auth-password"
              type="password"
              value={password}
              onChange={e => setPassword(e.target.value)}
              placeholder="••••••••••••"
              className="w-full px-3 py-2 rounded bg-surface-2 border border-line text-sm"
              autoComplete={mode === 'register' ? 'new-password' : 'current-password'}
            />
          </div>

          {error && <div className="text-xs text-rose-400" role="alert">{error}</div>}

          <button type="submit" disabled={busy} className="btn btn-primary w-full text-sm">
            {busy ? 'Please wait…' : mode === 'login' ? 'Sign In' : 'Create Account'}
          </button>

          <div className="pt-3 border-t border-line space-y-2">
            <div className="text-[11px] text-muted text-center">Or continue with OAuth</div>
            <div className="grid grid-cols-2 gap-2">
              <a
                href={providers.google ? '/api/auth/oauth/google' : undefined}
                onClick={e => { if (!providers.google) { e.preventDefault(); setError('Set GOOGLE_CLIENT_ID & GOOGLE_CLIENT_SECRET on Cloudflare to enable Google Login.') } }}
                className={`btn btn-ghost text-xs justify-center ${!providers.google ? 'opacity-60' : ''}`}
              >
                Google
              </a>
              <a
                href={providers.github ? '/api/auth/oauth/github' : undefined}
                onClick={e => { if (!providers.github) { e.preventDefault(); setError('Set GITHUB_CLIENT_ID & GITHUB_CLIENT_SECRET on Cloudflare to enable GitHub Login.') } }}
                className={`btn btn-ghost text-xs justify-center ${!providers.github ? 'opacity-60' : ''}`}
              >
                GitHub
              </a>
            </div>
          </div>
        </form>
      </section>
    </div>
  )
}

export default AuthModal
