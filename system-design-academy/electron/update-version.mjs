export function isNewerVersion(candidate, current) {
  const parse = (version) => version.match(/^v?(\d+)\.(\d+)\.(\d+)$/)?.slice(1).map(Number)
  const next = parse(candidate)
  const installed = parse(current)
  if (!next || !installed) return false
  for (let i = 0; i < 3; i++) {
    if (next[i] !== installed[i]) return next[i] > installed[i]
  }
  return false
}
