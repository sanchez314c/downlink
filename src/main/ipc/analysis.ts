import { ipcMain } from 'electron'

export function registerAnalysisHandlers(): void {
  ipcMain.handle('analysis:computeIndex', async (_e, cogUrl: string, indexId: string) => {
    const { computeIndex } = await import('../services/band-math.js')
    return computeIndex(cogUrl, indexId)
  })

  ipcMain.handle('analysis:computeExpression', async (_e, cogUrl: string, expression: string) => {
    const { computeExpression } = await import('../services/band-math.js')
    return computeExpression(cogUrl, expression)
  })

  ipcMain.handle('analysis:getHistogram', async (_e, cogUrl: string, band: number) => {
    const { getHistogram } = await import('../services/band-math.js')
    return getHistogram(cogUrl, band)
  })

  ipcMain.handle('analysis:getZonalStats', async (_e, cogUrl: string, band: number, geometry: string) => {
    const { getZonalStats } = await import('../services/band-math.js')
    return getZonalStats(cogUrl, band, geometry)
  })

  ipcMain.handle('analysis:listIndices', async () => {
    const { listIndices } = await import('../services/band-math.js')
    return listIndices()
  })

  ipcMain.handle('analysis:saveSession', async (_e, session: unknown) => {
    const { saveSession } = await import('../services/band-math.js')
    return saveSession(session as Parameters<typeof saveSession>[0])
  })

  ipcMain.handle('analysis:getSessions', async () => {
    const { getSessions } = await import('../services/band-math.js')
    return getSessions()
  })

  ipcMain.handle('analysis:exportResult', async (_e, format: string, data: ArrayBuffer, metadata: unknown) => {
    const { exportResult } = await import('../services/analysis-export.js')
    return exportResult(format as 'geotiff' | 'png' | 'csv', data, metadata)
  })
}
