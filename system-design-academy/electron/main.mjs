import { app, BrowserWindow, dialog, shell } from 'electron'
import { createServer } from 'node:http'
import { readFile, stat } from 'node:fs/promises'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { isNewerVersion } from './update-version.mjs'
import { isLabProtocolUrl } from './lab-protocol.mjs'

const here = path.dirname(fileURLToPath(import.meta.url))
const appRoot = app.isPackaged ? process.resourcesPath : path.resolve(here, '..')
const distDir = app.isPackaged ? path.join(appRoot, 'app-dist') : path.join(appRoot, 'dist')
const labDir = app.isPackaged ? path.join(appRoot, 'labs', 'local-cloud') : path.join(appRoot, 'public', 'labs', 'local-cloud')
const UI_PORT = 47822
const UI_ORIGIN = `http://127.0.0.1:${UI_PORT}`
const RELEASES_API = 'https://api.github.com/repos/nishantabanik/system-design-academy/releases/latest'
const RELEASES_PAGE = 'https://github.com/nishantabanik/system-design-academy/releases/latest'

const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png', '.ico': 'image/x-icon', '.woff2': 'font/woff2', '.woff': 'font/woff', '.webmanifest': 'application/manifest+json', '.txt': 'text/plain' }

async function serveUi() {
  const server = createServer(async (req, res) => {
    const pathname = decodeURIComponent(new URL(req.url, UI_ORIGIN).pathname)
    let file = path.join(distDir, pathname)
    if (!file.startsWith(distDir)) { res.writeHead(403).end(); return }
    const info = await stat(file).catch(() => null)
    if (!info?.isFile()) file = path.join(distDir, 'index.html')
    try {
      const body = await readFile(file)
      res.writeHead(200, { 'content-type': MIME[path.extname(file)] || 'application/octet-stream' })
      res.end(body)
    } catch {
      res.writeHead(404).end()
    }
  })
  await new Promise((resolve, reject) => {
    server.once('error', reject)
    server.listen(UI_PORT, '127.0.0.1', resolve)
  })
  return server
}

async function startLabHelper() {
  try {
    const response = await fetch('http://127.0.0.1:47821/health', {
      headers: { origin: UI_ORIGIN }, signal: AbortSignal.timeout(1500),
    })
    if (response.ok && (await response.json()).runtimeSetup) return
  } catch {
    // No existing helper; start the bundled one below.
  }
  process.env.SDA_LAB_ALLOWED_ORIGINS = [UI_ORIGIN, process.env.SDA_LAB_ALLOWED_ORIGINS].filter(Boolean).join(',')
  process.env.SDA_LAB_DIR = labDir
  await import(new URL('../scripts/local-lab-runner.mjs', import.meta.url))
}

async function createWindow(startUrl = `${UI_ORIGIN}/labs/local-cloud`) {
  const win = new BrowserWindow({
    width: 1400,
    height: 900,
    title: 'System Design Academy',
    webPreferences: { contextIsolation: true, sandbox: true },
  })
  win.webContents.setWindowOpenHandler(({ url }) => {
    const target = new URL(url)
    if (target.origin === UI_ORIGIN && /^\/labs\/local-cloud\/run\/[a-z0-9-]+$/.test(target.pathname)) {
      void createWindow(url).catch(error => console.error('Could not open the lab workspace:', error))
    } else {
      void shell.openExternal(url)
    }
    return { action: 'deny' }
  })
  await win.loadURL(startUrl)
}

async function checkForMacUpdate() {
  try {
    const response = await fetch(RELEASES_API, {
      headers: { accept: 'application/vnd.github+json' },
      signal: AbortSignal.timeout(8000),
    })
    if (!response.ok) return
    const release = await response.json()
    const version = release.tag_name
    if (!isNewerVersion(version, app.getVersion())) return
    const result = await dialog.showMessageBox({
      type: 'info',
      title: 'System Design Academy update available',
      message: `Version ${version.slice(1)} is available.`,
      detail: 'Download the new DMG and install it to update. macOS builds are currently unsigned.',
      buttons: ['Download update', 'Later'],
      defaultId: 0,
      cancelId: 1,
    })
    if (result.response === 0) await shell.openExternal(RELEASES_PAGE)
  } catch (error) {
    console.warn('Could not check for macOS app updates:', error.message)
  }
}

async function checkForWindowsOrLinuxUpdate() {
  const { default: updater } = await import('electron-updater')
  const { autoUpdater } = updater
  autoUpdater.autoDownload = false
  autoUpdater.autoInstallOnAppQuit = false
  autoUpdater.on('error', (error) => console.warn('App update check failed:', error.message))
  const update = await autoUpdater.checkForUpdates()
  if (!update?.isUpdateAvailable) return
  const { version } = update.updateInfo
  const download = await dialog.showMessageBox({
    type: 'info',
    title: 'System Design Academy update available',
    message: `Version ${version} is available.`,
    detail: 'Download and install it now? The app will ask before restarting.',
    buttons: ['Download update', 'Later'],
    defaultId: 0,
    cancelId: 1,
  })
  if (download.response !== 0) return
  await autoUpdater.downloadUpdate()
  const install = await dialog.showMessageBox({
    type: 'info',
    title: 'Update ready to install',
    message: `Version ${version} has been downloaded.`,
    buttons: ['Restart & Install', 'Later'],
    defaultId: 0,
    cancelId: 1,
  })
  if (install.response === 0) autoUpdater.quitAndInstall()
}

function focusAcademy() {
  const win = BrowserWindow.getAllWindows()[0]
  if (win) {
    if (win.isMinimized()) win.restore()
    win.show()
    win.focus()
  } else if (app.isReady()) {
    void createWindow().catch(error => dialog.showErrorBox('Could not open Academy', error.message))
  }
}

if (!app.requestSingleInstanceLock()) {
  app.quit()
} else {
  app.on('second-instance', () => focusAcademy())
  app.on('open-url', (event, url) => {
    event.preventDefault()
    if (isLabProtocolUrl(url)) focusAcademy()
  })
  app.whenReady().then(async () => {
    if (app.isPackaged) app.setAsDefaultProtocolClient('sysdesignacademy')
    await serveUi()
    await startLabHelper()
    await createWindow()
    if (app.isPackaged) {
      if (process.platform === 'darwin') void checkForMacUpdate()
      else if (process.platform === 'win32' || process.env.APPIMAGE) {
        void checkForWindowsOrLinuxUpdate().catch((error) => console.warn('App update failed:', error.message))
      }
    }
    app.on('activate', () => focusAcademy())
  }).catch(error => {
    dialog.showErrorBox('Academy could not start', `The local lab helper could not start. Close any older Academy app or helper, then reopen the app.\n\n${error.message}`)
    app.quit()
  })
}

app.on('window-all-closed', () => { app.quit() })
