import { describe, expect, it } from 'vitest'
import { renderToStaticMarkup } from 'react-dom/server'
import { RuntimeSetup } from '../src/pages/LocalCloudLabs'

describe('cloud lab setup guidance', () => {
  it('explains the missing helper instead of telling Docker users to reinstall Docker', () => {
    const html = renderToStaticMarkup(<RuntimeSetup runtime={null} helperOnline={false} onCheck={() => {}} />)
    expect(html).toContain('Open Academy desktop app')
    expect(html).toContain('sysdesignacademy://labs')
    expect(html).toContain('Docker Desktop alone does not connect this website')
    expect(html).toContain('local network')
    expect(html).not.toContain('a customer installer for the helper is not available')
  })

  it('distinguishes an installed but stopped runtime from a missing helper', () => {
    const html = renderToStaticMarkup(<RuntimeSetup helperOnline={true} runtime={{ ready: false, engines: [{ id: 'docker', name: 'Docker', installed: true, running: false, error: 'Cannot connect to the Docker daemon' }] }} onCheck={() => {}} />)
    expect(html).toContain('Installed, not running. Start it.')
    expect(html).toContain('Cannot connect to the Docker daemon')
    expect(html).not.toContain('Docker Desktop alone does not connect this website')
  })
})
