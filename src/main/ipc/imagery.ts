import { ipcMain, BrowserWindow } from 'electron'

export function registerImageryHandlers(mainWindow: BrowserWindow): void {
  ipcMain.handle('imagery:loadCog', async (_e, url: string) => {
    const { loadCog } = await import('../services/cog-reader.js')
    return loadCog(url)
  })

  ipcMain.handle('imagery:readTile', async (_e, url: string, bands: number[], window?: { x: number; y: number; w: number; h: number }) => {
    const { readTile } = await import('../services/cog-reader.js')
    return readTile(url, bands, window)
  })

  ipcMain.handle('imagery:getBandStats', async (_e, url: string, bands: number[]) => {
    const { getBandStats } = await import('../services/cog-reader.js')
    return getBandStats(url, bands)
  })

  ipcMain.handle('imagery:getThumbnail', async (_e, url: string) => {
    const { getThumbnail } = await import('../services/cog-reader.js')
    return getThumbnail(url)
  })

  ipcMain.handle('imagery:download', async (_e, stacItemId: string, assetKey: string, url: string) => {
    const { queueDownload } = await import('../services/download-manager.js')
    return queueDownload(stacItemId, assetKey, url, mainWindow)
  })

  ipcMain.handle('imagery:getDownloads', async () => {
    const { getDownloads } = await import('../services/download-manager.js')
    return getDownloads()
  })

  ipcMain.handle('imagery:cancelDownload', async (_e, jobId: number) => {
    const { cancelDownload } = await import('../services/download-manager.js')
    return cancelDownload(jobId)
  })

  ipcMain.handle('imagery:getLocalFiles', async () => {
    const { getLocalFiles } = await import('../services/download-manager.js')
    return getLocalFiles()
  })
}
