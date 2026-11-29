import { app, BrowserWindow, shell } from 'electron'
import { createServer } from 'node:http'
import { readFile, stat } from 'node:fs/promises'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const here = path.dirname(fileURLToPath(import.meta.url))
const appRoot = app.isPackaged ? process.resourcesPath : path.resolve(here, '..')
const distDir = app.isPackaged ? path.join(appRoot, 'app-dist') : path.join(appRoot, 'dist')
const labDir = app.isPackaged ? path.join(appRoot, 'labs', 'local-cloud') : path.join(appRoot, 'public', 'labs', 'local-cloud')
const UI_PORT = 47822
const UI_ORIGIN = `http://127.0.0.1:${UI_PORT}`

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
  process.env.SDA_LAB_ALLOWED_ORIGINS = [UI_ORIGIN, process.env.SDA_LAB_ALLOWED_ORIGINS].filter(Boolean).join(',')
  process.env.SDA_LAB_DIR = labDir
  await import(path.join(appRoot, 'scripts', 'local-lab-runner.mjs'))
}

async function createWindow() {
  const win = new BrowserWindow({
    width: 1400,
    height: 900,
    title: 'System Design Academy',
    webPreferences: { contextIsolation: true, sandbox: true },
  })
  win.webContents.setWindowOpenHandler(({ url }) => { void shell.openExternal(url); return { action: 'deny' } })
  await win.loadURL(`${UI_ORIGIN}/labs/local-cloud`)
}

app.whenReady().then(async () => {
  await serveUi()
  await startLabHelper()
  await createWindow()
  app.on('activate', () => { if (BrowserWindow.getAllWindows().length === 0) void createWindow() })
})

app.on('window-all-closed', () => { app.quit() })
