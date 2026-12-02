import path from 'node:path'

// GUI apps do not inherit the user's shell PATH, especially on macOS.
export function runtimeEnvironment(env, platform, home) {
  const windows = platform === 'win32'
  const join = windows ? path.win32.join : path.posix.join
  const key = windows ? Object.keys(env).find(key => key.toLowerCase() === 'path') ?? 'Path' : 'PATH'
  const extra = windows ? [
    join(env.ProgramFiles || 'C:\\Program Files', 'Docker', 'Docker', 'resources', 'bin'),
    join(env.ProgramFiles || 'C:\\Program Files', 'RedHat', 'Podman'),
    join(env.LOCALAPPDATA || join(home, 'AppData', 'Local'), 'Programs', 'DockerDesktop', 'resources', 'bin'),
    join(home, '.local', 'bin'),
  ] : [
    '/usr/local/bin', '/opt/homebrew/bin', '/opt/podman/bin',
    '/Applications/Docker.app/Contents/Resources/bin',
    join(home, '.docker', 'bin'), join(home, '.local', 'bin'),
  ]
  const delimiter = windows ? ';' : ':'
  return { ...env, [key]: [...new Set([...(env[key] || '').split(delimiter).filter(Boolean), ...extra])].join(delimiter) }
}

export function composeEnvironment(env, bin, isolatedConfig) {
  // Docker's config also selects the engine/context; replacing it can disconnect Docker Desktop.
  return bin === 'docker' ? { ...env } : { ...env, DOCKER_CONFIG: isolatedConfig }
}
