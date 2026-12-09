import { useEffect, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { apiClient, type CertificateRecord, type PublicProfileData } from '../services/apiClient'
import { BADGES, leagueFor, useApp } from '../store'
import DossierPanel from '../features/proof-platform/DossierPanel'
import { PROOF_PLATFORM_FLAGS } from '../features/proof-platform/config'

export default function PublicProfile() {
  const { handle = 'alex_arch' } = useParams()
  const auth = useApp(s => s.auth)
  const localXp = useApp(s => s.xp)
  const localWeekXp = useApp(s => s.weekXp)
  const localBest = useApp(s => s.best)
  const localBadges = useApp(s => s.badges)

  const [remoteProfile, setRemoteProfile] = useState<PublicProfileData | null>(null)
  const [verifiedCert, setVerifiedCert] = useState<CertificateRecord | null>(null)
  const [verifyError, setVerifyError] = useState<string | null>(null)

  useEffect(() => {
    let cancelled = false
    apiClient
      .publicProfile(handle)
      .then(res => {
        if (!cancelled) setRemoteProfile(res)
      })
      .catch(() => {
        if (!cancelled) setRemoteProfile(null)
      })
    return () => {
      cancelled = true
    }
  }, [handle])

  const localSolved = Object.values(localBest).filter(v => v >= 70).length
  const canUseLocalFallback = !remoteProfile && (auth.user?.handle === handle || handle === 'local')
  const profile: PublicProfileData | null = remoteProfile
    ? remoteProfile
    : canUseLocalFallback
      ? {
          handle,
          displayName: auth.user?.displayName || handle,
          xp: localXp,
          weekXp: localWeekXp,
          solvedCount: localSolved,
          badges: localBadges,
          certificates:
            localXp > 0 || localSolved >= 1
              ? [
                  {
                    id: `SDA-CERT-${handle.toUpperCase()}`,
                    handle,
                    displayName: auth.user?.displayName || handle,
                    title: 'System Design Foundations',
                    xp: localXp,
                    solvedCount: localSolved,
                    issuedAt: 'Local preview',
                  },
                ]
              : [],
        }
      : null

  const handleVerify = async (certId: string) => {
    setVerifyError(null)
    try {
      const verified = await apiClient.getCertificate(certId)
      setVerifiedCert(verified)
    } catch (err) {
      setVerifiedCert(null)
      setVerifyError(err instanceof Error ? err.message : 'Unable to verify certificate')
    }
  }

  return (
    <div className="max-w-3xl mx-auto px-4 py-12">
      <div className="card p-8 space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="chip text-xs">Verified Architecture Profile</span>
          {profile && <span className="chip text-xs">{leagueFor(profile.xp)} League</span>}
        </div>

        {profile ? (
          <>
            <div>
              <h1 className="text-3xl font-bold">{profile.displayName}</h1>
              <p className="text-sm text-muted">@{profile.handle}</p>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              <div className="p-3 rounded bg-white/5">
                <div className="text-xs text-muted">Total XP</div>
                <div className="text-xl font-bold text-sky-400">{profile.xp}</div>
              </div>
              <div className="p-3 rounded bg-white/5">
                <div className="text-xs text-muted">Week XP</div>
                <div className="text-xl font-bold text-amber-400">{profile.weekXp ?? 0}</div>
              </div>
              <div className="p-3 rounded bg-white/5">
                <div className="text-xs text-muted">Solved Labs</div>
                <div className="text-xl font-bold text-emerald-400">{profile.solvedCount}</div>
              </div>
              <div className="p-3 rounded bg-white/5">
                <div className="text-xs text-muted">Badges</div>
                <div className="text-xl font-bold">{Object.keys(profile.badges).length}</div>
              </div>
            </div>

            <div className="space-y-2">
              <h2 className="text-sm font-semibold">Earned Badges</h2>
              {Object.keys(profile.badges).length === 0 ? (
                <p className="text-xs text-muted">No synced badges recorded yet.</p>
              ) : (
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                  {Object.entries(profile.badges).map(([badgeId, unlockedDate]) => {
                    const meta = BADGES.find(b => b.id === badgeId)
                    return (
                      <div key={badgeId} className="p-2.5 rounded border border-line text-xs flex items-center gap-2">
                        <span className="text-lg">{meta?.icon ?? '🏅'}</span>
                        <div>
                          <div className="font-semibold">{meta?.name ?? badgeId}</div>
                          <div className="text-[10px] text-muted">{unlockedDate}</div>
                        </div>
                      </div>
                    )
                  })}
                </div>
              )}
            </div>

            <div className="space-y-2">
              <h2 className="text-sm font-semibold">Certificates</h2>
              {profile.certificates.length === 0 ? (
                <p className="text-xs text-muted">Solve a lab or earn XP to unlock a verifiable certificate.</p>
              ) : (
                <div className="space-y-2">
                  {profile.certificates.map(cert => (
                    <div key={cert.id} className="p-3 rounded border border-line flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <div className="text-sm font-semibold">{cert.title}</div>
                        <div className="text-xs font-mono text-muted">{cert.id}</div>
                      </div>
                      <button
                        type="button"
                        onClick={() => handleVerify(cert.id)}
                        className="btn btn-ghost text-xs py-1 px-2.5"
                      >
                        Verify Certificate
                      </button>
                    </div>
                  ))}
                </div>
              )}
              {verifiedCert && (
                <div className="text-xs text-emerald-400">
                  Verified: {verifiedCert.id} issued to @{verifiedCert.handle} ({verifiedCert.title})
                </div>
              )}
              {verifyError && <div className="text-xs text-rose-400">{verifyError}</div>}
            </div>
            {PROOF_PLATFORM_FLAGS.saGateAndDossier && <DossierPanel solvedCount={profile.solvedCount} handle={profile.handle} />}
          </>
        ) : (
          <p className="text-sm text-muted">Profile @{handle} not found or offline.</p>
        )}

        <div className="flex gap-2">
          <Link to="/community" className="btn btn-ghost text-xs">Back to Community</Link>
          <Link to="/me" className="btn btn-ghost text-xs">Your Progress</Link>
        </div>
      </div>
    </div>
  )
}
