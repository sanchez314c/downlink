import { app, BrowserWindow, session } from 'electron'
import { join } from 'path'
import { Worker } from 'worker_threads'
import { is } from '@electron-toolkit/utils'

// MUST be first — before any app.getPath() call
app.setName('downlink')

// Linux transparency
if (process.platform === 'linux') {
  app.commandLine.appendSwitch('enable-transparent-visuals')
}

// V8 heap
app.commandLine.appendSwitch('js-flags', '--max-old-space-size=8192')

process.on('uncaughtException', (err) => {
  console.error('[Main] Uncaught exception:', err.message)
})
process.on('unhandledRejection', (reason) => {
  console.error('[Main] Unhandled rejection:', reason)
})

import { getDb, closeDb } from './db/index.js'
import { registerAllIpcHandlers } from './ipc/index.js'
import { initTleManager, startTleRefreshSchedule, stopTleRefreshSchedule } from './services/tle-manager.js'
import { setWorkerRef, pushSatellitesToWorker } from './services/propagator-bridge.js'

let mainWindow: BrowserWindow | null = null
let propagatorWorker: Worker | null = null

function createWindow(): BrowserWindow {
  const { screen } = require('electron')
  const primaryDisplay = screen.getPrimaryDisplay()
  const { width, height } = primaryDisplay.workAreaSize

  const win = new BrowserWindow({
    width: Math.round(width * 0.85),
    height: Math.round(height * 0.9),
    x: Math.round(width * 0.075),
    y: Math.round(height * 0.05),
    frame: false,
    transparent: process.platform === 'linux',
    backgroundColor: '#0a0e17',
    show: false,
    webPreferences: {
      preload: join(__dirname, '../preload/index.js'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: false
    }
  })

  win.webContents.on('console-message', (_e, level, message) => {
    if (level >= 2) { // warnings and errors
      const prefix = ['V', 'I', 'W', 'E'][level] || '?'
      console.log(`[R:${prefix}] ${message}`)
    }
  })

  win.once('ready-to-show', () => {
    win.show()
    if (is.dev) {
      win.webContents.openDevTools({ mode: 'detach' })
    }
  })

  return win
}

function setupCspHeaders(): void {
  const connectSrc = is.dev
    ? "'self' ws://localhost:* http://localhost:* https:"
    : "'self' https:"

  session.defaultSession.webRequest.onHeadersReceived((details, callback) => {
    callback({
      responseHeaders: {
        ...details.responseHeaders,
        'Content-Security-Policy': [
          `default-src 'self'; ` +
          `script-src 'self' 'unsafe-inline' 'unsafe-eval' blob:; ` +
          `style-src 'self' 'unsafe-inline'; ` +
          `img-src 'self' data: blob: https:; ` +
          `font-src 'self' data:; ` +
          `connect-src ${connectSrc}; ` +
          `worker-src 'self' blob:;`
        ]
      }
    })
  })
}

function startPropagatorWorker(win: BrowserWindow): void {
  const workerPath = join(__dirname, '../main/workers/propagator.js')

  propagatorWorker = new Worker(workerPath)
  setWorkerRef(propagatorWorker)

  propagatorWorker.on('message', (msg: { type: string; positions: unknown[] }) => {
    if (msg.type === 'positions' && win && !win.isDestroyed()) {
      win.webContents.send('tracking:positionUpdate', msg.positions)
    }
  })

  propagatorWorker.on('error', (err) => {
    console.error('[Main] Propagator worker error:', err)
  })

  propagatorWorker.on('exit', (code) => {
    console.log(`[Main] Propagator worker exited with code ${code}`)
    propagatorWorker = null
  })
}

function stopPropagatorWorker(): void {
  if (propagatorWorker) {
    propagatorWorker.postMessage({ type: 'stop' })
    propagatorWorker.terminate()
    propagatorWorker = null
    setWorkerRef(null)
  }
}

app.whenReady().then(async () => {
  setupCspHeaders()

  mainWindow = createWindow()
  registerAllIpcHandlers(mainWindow)

  // Initialize DB (creates schema if needed)
  getDb()

  // Load renderer
  if (is.dev && process.env['ELECTRON_RENDERER_URL']) {
    mainWindow.loadURL(process.env['ELECTRON_RENDERER_URL'])
  } else {
    mainWindow.loadFile(join(__dirname, '../renderer/index.html'))
  }

  // Start propagator worker
  startPropagatorWorker(mainWindow)

  // Kick off TLE fetch (respects 2h rate limit), then push data to propagator worker
  initTleManager().then((count) => {
    console.log(`[Main] TLE init complete. ${count} new/updated satellites.`)
    pushSatellitesToWorker()
  }).catch((err) => {
    console.error('[Main] TLE init error:', err)
  })

  // Schedule future refreshes
  startTleRefreshSchedule()

  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) {
      mainWindow = createWindow()
    }
  })
})

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') {
    app.quit()
  }
})

app.on('before-quit', () => {
  stopTleRefreshSchedule()
  stopPropagatorWorker()
  closeDb()
})

export { mainWindow }
