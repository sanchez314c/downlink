import { app, BrowserWindow } from 'electron'
import { createWriteStream } from 'fs'
import { mkdir } from 'fs/promises'
import path from 'path'
import { getDb } from '../db/index.js'

const activeDownloads = new Map<number, AbortController>()

export async function queueDownload(stacItemId: string, assetKey: string, url: string, mainWindow: BrowserWindow): Promise<number> {
  const db = getDb()
  const downloadDir = path.join(app.getPath('userData'), 'downloads', stacItemId)
  await mkdir(downloadDir, { recursive: true })
  const localPath = path.join(downloadDir, `${assetKey}.tif`)

  const result = db.prepare(`INSERT INTO imagery_downloads (stac_item_id, asset_key, url, local_path, status) VALUES (?, ?, ?, ?, 'downloading')`).run(stacItemId, assetKey, url, localPath)
  const jobId = result.lastInsertRowid as number

  const controller = new AbortController()
  activeDownloads.set(jobId, controller)

  doDownload(jobId, url, localPath, mainWindow, controller.signal).catch(err => {
    db.prepare(`UPDATE imagery_downloads SET status = 'failed', error = ? WHERE id = ?`).run(err.message, jobId)
    mainWindow.webContents.send('imagery:downloadProgress', getDownloadById(jobId))
  }).finally(() => {
    activeDownloads.delete(jobId)
  })

  return jobId
}

async function doDownload(jobId: number, url: string, localPath: string, mainWindow: BrowserWindow, signal: AbortSignal) {
  const db = getDb()
  const response = await fetch(url, { signal })
  if (!response.ok) throw new Error(`HTTP ${response.status}`)

  const total = parseInt(response.headers.get('content-length') || '0', 10)
  if (total > 0) db.prepare(`UPDATE imagery_downloads SET file_size = ? WHERE id = ?`).run(total, jobId)

  const writer = createWriteStream(localPath)
  const reader = response.body?.getReader()
  if (!reader) throw new Error('No response body')

  let received = 0
  let lastUpdate = 0

  while (true) {
    const { done, value } = await reader.read()
    if (done) break
    writer.write(Buffer.from(value))
    received += value.byteLength
    const now = Date.now()
    if (now - lastUpdate > 500) {
      const progress = total > 0 ? received / total : 0
      db.prepare(`UPDATE imagery_downloads SET progress = ? WHERE id = ?`).run(progress, jobId)
      mainWindow.webContents.send('imagery:downloadProgress', getDownloadById(jobId))
      lastUpdate = now
    }
  }

  writer.end()
  db.prepare(`UPDATE imagery_downloads SET status = 'completed', progress = 1, completed_at = ? WHERE id = ?`).run(Date.now(), jobId)
  mainWindow.webContents.send('imagery:downloadProgress', getDownloadById(jobId))
}

function getDownloadById(jobId: number) {
  const db = getDb()
  return db.prepare('SELECT * FROM imagery_downloads WHERE id = ?').get(jobId)
}

export function getDownloads() {
  const db = getDb()
  return db.prepare('SELECT * FROM imagery_downloads ORDER BY created_at DESC LIMIT 50').all()
}

export function cancelDownload(jobId: number) {
  const controller = activeDownloads.get(jobId)
  if (controller) controller.abort()
  const db = getDb()
  db.prepare(`UPDATE imagery_downloads SET status = 'cancelled' WHERE id = ?`).run(jobId)
}

export async function getLocalFiles(): Promise<string[]> {
  const db = getDb()
  const rows = db.prepare(`SELECT local_path FROM imagery_downloads WHERE status = 'completed' AND local_path IS NOT NULL`).all() as { local_path: string }[]
  return rows.map(r => r.local_path)
}
