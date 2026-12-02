import { describe, expect, it } from 'vitest'
import { runtimeEnvironment, composeEnvironment } from '../scripts/lab-runtime-environment.mjs'

describe('desktop lab runtime environment', () => {
  it('finds Docker Desktop and user-installed CLIs from a minimal macOS GUI PATH', () => {
    const env = runtimeEnvironment({ PATH: '/usr/bin:/bin' }, 'darwin', '/Users/learner')
    expect(env.PATH.split(':')).toEqual(expect.arrayContaining([
      '/usr/bin', '/bin', '/Applications/Docker.app/Contents/Resources/bin',
      '/opt/homebrew/bin', '/opt/podman/bin', '/Users/learner/.docker/bin',
    ]))
    expect(env.PATH.startsWith('/usr/bin:/bin')).toBe(true)
  })

  it('uses the existing Windows Path key and does not create a competing PATH key', () => {
    const env = runtimeEnvironment({ Path: 'C:\\Windows\\System32', ProgramFiles: 'D:\\Programs', LOCALAPPDATA: 'C:\\Users\\learner\\AppData\\Local' }, 'win32', 'C:\\Users\\learner')
    expect(env).not.toHaveProperty('PATH')
    expect(env.Path.split(';')).toContain('D:\\Programs\\Docker\\Docker\\resources\\bin')
    expect(env.Path.startsWith('C:\\Windows\\System32;')).toBe(true)
  })

  it('preserves the Docker configuration and context used during runtime detection', () => {
    const env = { PATH: '/bin', DOCKER_CONFIG: '/home/learner/.docker', DOCKER_CONTEXT: 'desktop-linux' }
    expect(composeEnvironment(env, 'docker', '/scratch/docker-config')).toEqual(env)
    expect(composeEnvironment(env, 'uvx', '/scratch/docker-config').DOCKER_CONFIG).toBe('/scratch/docker-config')
  })
})
