import { ipcMain } from 'electron'

export function registerMlHandlers(): void {
  ipcMain.handle('ml:detectShips', async (_e, url: string, band?: number) => {
    const { detectShips } = await import('../services/ml-inference.js')
    return detectShips(url, band ?? 1)
  })

  ipcMain.handle('ml:cloudSegment', async (_e, url: string, blueBand: number, redBand: number, nirBand: number) => {
    const { cloudSegmentation } = await import('../services/ml-inference.js')
    return cloudSegmentation(url, blueBand, redBand, nirBand)
  })

  ipcMain.handle('ml:thermalAnomaly', async (_e, url: string, tirBand: number) => {
    const { thermalAnomaly } = await import('../services/ml-inference.js')
    return thermalAnomaly(url, tirBand)
  })

  ipcMain.handle('ml:changeDetection', async (_e, urlBefore: string, urlAfter: string, band: number) => {
    const { changeDetection } = await import('../services/ml-inference.js')
    return changeDetection(urlBefore, urlAfter, band)
  })

  ipcMain.handle('ml:getRecent', async (_e, limit?: number) => {
    const { getRecentInferences } = await import('../services/ml-inference.js')
    return getRecentInferences(limit ?? 50)
  })

  ipcMain.handle('ml:delete', async (_e, id: number) => {
    const { deleteInference } = await import('../services/ml-inference.js')
    deleteInference(id)
  })
}
