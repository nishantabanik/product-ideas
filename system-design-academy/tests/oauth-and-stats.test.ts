import { describe, expect, it } from 'vitest'
import { handleProxy } from '../server/proxy'

describe('OAuth providers, CSRF state, and /api/stats', () => {
  it('returns aggregate user counts without exposing PII on /api/stats', async () => {
    const res = await handleProxy(new Request('http://localhost/api/stats'))
    expect(res?.status).toBe(200)
    const body = await res!.json() as { totalUsers: number; leaderboardUsers: number; totalSolutions: number }
    expect(body.totalUsers).toBeGreaterThanOrEqual(2)
    expect(typeof body.leaderboardUsers).toBe('number')
    expect(typeof body.totalSolutions).toBe('number')
  })

  it('reports configured OAuth providers on /api/auth/providers', async () => {
    const off = await handleProxy(new Request('http://localhost/api/auth/providers'))
    expect(await off!.json()).toEqual({ email: true, google: false, github: false })

    const on = await handleProxy(new Request('http://localhost/api/auth/providers'), {
      GOOGLE_CLIENT_ID: 'gid',
      GOOGLE_CLIENT_SECRET: 'gsec',
      GITHUB_CLIENT_ID: 'ghid',
      GITHUB_CLIENT_SECRET: 'ghsec',
    })
    expect(await on!.json()).toEqual({ email: true, google: true, github: true })
  })

  it('redirects to Google with CSRF cookie when configured and blocks callback state mismatch', async () => {
    const unconfigured = await handleProxy(new Request('http://localhost/api/auth/oauth/google'))
    expect(unconfigured?.status).toBe(501)

    const env = { GOOGLE_CLIENT_ID: 'gid', GOOGLE_CLIENT_SECRET: 'gsec' }
    const start = await handleProxy(new Request('https://example.com/api/auth/oauth/google'), env)
    expect(start?.status).toBe(302)
    expect(start?.headers.get('location')).toContain('accounts.google.com/o/oauth2/v2/auth')
    expect(start?.headers.get('set-cookie')).toContain('sda_oauth_state=')

    const badCb = await handleProxy(
      new Request('https://example.com/api/auth/oauth/google/callback?code=abc&state=wrong', {
        headers: { cookie: 'sda_oauth_state=expected' },
      }),
      env,
    )
    expect(badCb?.status).toBe(400)
  })
})
