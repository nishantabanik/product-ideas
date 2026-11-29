import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { apiClient, getAuthToken, setAuthToken, type ApiUser } from '../services/apiClient'
import { useApp } from '../store'
import AuthModal from './AuthModal'

export interface ProfileExtensionProps {
  xp: number
  streak: number
  solved: number
}

export function ProfileTopSlot(_props: ProfileExtensionProps) {
  const auth = useApp(s => s.auth)
  const setAuthSession = useApp(s => s.setAuthSession)
  const logoutStore = useApp(s => s.logout)
  const exportSnapshot = useApp(s => s.exportSnapshot)
  const mergeCloudSnapshot = useApp(s => s.mergeCloudSnapshot)

  const [authOpen, setAuthOpen] = useState(false)
  const [authMode, setAuthMode] = useState<'login' | 'register'>('login')
  const [optIn, setOptIn] = useState(false)
  const [status, setStatus] = useState<string | null>(null)

  const token = auth.token ?? getAuthToken()
  const signedInHandle = auth.user?.handle ?? null

  useEffect(() => {
    const storedToken = getAuthToken()
    if (!storedToken) return
    let cancelled = false
    apiClient
      .me()
      .then(res => {
        if (cancelled) return
        setOptIn(Boolean(res.user.leaderboardOptIn))
        setAuthSession({
          token: storedToken,
          user: {
            id: res.user.id,
            handle: res.user.handle,
            email: res.user.email,
            displayName: res.user.displayName,
          },
        })
      })
      .catch(() => {
        if (cancelled) return
        setAuthToken(null)
        logoutStore()
      })
    return () => {
      cancelled = true
    }
  }, [logoutStore, setAuthSession])

  const handleAuthenticated = async (user: ApiUser) => {
    setOptIn(Boolean(user.leaderboardOptIn))
    setStatus(`Signed in as @${user.handle}`)
    try {
      const pulled = await apiClient.pullSync()
      if (pulled.snapshot) mergeCloudSnapshot(pulled.snapshot)
    } catch {
      // Keep local progress if offline or initial sync empty
    }
  }

  const handleOptInToggle = async (next: boolean) => {
    setOptIn(next)
    try {
      await apiClient.setLeaderboardOptIn(next)
      setStatus(next ? 'Opted in to weekly leaderboard.' : 'Hidden from public weekly leaderboard.')
    } catch (err) {
      setStatus(err instanceof Error ? err.message : 'Failed to update leaderboard preference')
    }
  }

  const handleSync = async () => {
    try {
      const pulled = await apiClient.pullSync()
      if (pulled.snapshot) mergeCloudSnapshot(pulled.snapshot)
      await apiClient.pushSync(exportSnapshot(), optIn)
      setStatus('Cloud progress synced!')
    } catch (err) {
      setStatus(err instanceof Error ? err.message : 'Sync failed')
    }
  }

  const handleSignOut = async () => {
    await apiClient.logout()
    logoutStore()
    setStatus('Signed out (anonymous local-first mode active)')
  }

  return (
    <div className="card p-5 space-y-3 border border-sky-400/20">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h3 className="font-semibold text-sm">Optional Cloud Sync &amp; Public Profile</h3>
          <p className="text-xs text-muted">
            Anonymous local-first mode (<code>sda-v1</code>) is always active. Sign in optionally to sync across devices.
          </p>
        </div>
        {signedInHandle && (
          <div className="flex items-center gap-2">
            <span className="chip text-xs">@{signedInHandle}</span>
            <Link to={`/u/${signedInHandle}`} className="btn btn-ghost text-xs py-1 px-2.5">
              Public Profile &amp; Certificate
            </Link>
          </div>
        )}
      </div>

      {!token ? (
        <div className="flex flex-wrap gap-2 items-center">
          <button
            type="button"
            onClick={() => {
              setAuthMode('login')
              setAuthOpen(true)
            }}
            className="btn btn-primary text-xs py-1.5 px-3"
          >
            Sign In
          </button>
          <button
            type="button"
            onClick={() => {
              setAuthMode('register')
              setAuthOpen(true)
            }}
            className="btn btn-ghost text-xs py-1.5 px-3"
          >
            Create Account
          </button>
        </div>
      ) : (
        <div className="flex flex-wrap gap-3 items-center text-xs">
          <label className="flex items-center gap-1.5 cursor-pointer">
            <input type="checkbox" checked={optIn} onChange={e => handleOptInToggle(e.target.checked)} />
            <span>Opt-in to Weekly Leaderboard</span>
          </label>
          <button type="button" onClick={handleSync} className="btn btn-primary text-xs py-1 px-3">
            Sync Now
          </button>
          <button type="button" onClick={handleSignOut} className="btn btn-ghost text-xs py-1 px-3">
            Sign Out
          </button>
        </div>
      )}

      {status && <div className="text-xs text-sky-400">{status}</div>}

      <AuthModal
        open={authOpen}
        initialMode={authMode}
        onClose={() => setAuthOpen(false)}
        onAuthenticated={handleAuthenticated}
      />
    </div>
  )
}

export function ProfileBottomSlot(_props: ProfileExtensionProps) {
  return null
}
