export function isLabProtocolUrl(value) {
  try {
    const url = new URL(value)
    return url.protocol === 'sysdesignacademy:' && url.hostname === 'labs' &&
      (!url.pathname || url.pathname === '/') && !url.username && !url.password && !url.port && !url.search && !url.hash
  } catch { return false }
}
