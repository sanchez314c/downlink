import { ipcMain } from 'electron'

export function registerSeismicHandlers(): void {
  ipcMain.handle('seismic:getFeed', async (_e, level?: string, period?: string) => {
    const { getQuakeFeed } = await import('../services/usgs-client.js')
    return getQuakeFeed((level as 'significant' | 'all' | 'm45' | 'm25' | 'm1') || 'all', (period as 'hour' | 'day' | 'week' | 'month') || 'day')
  })

  ipcMain.handle('seismic:query', async (_e, params: { startTime: string; endTime: string; minMagnitude?: number; maxMagnitude?: number; bbox?: { south: number; west: number; north: number; east: number }; limit?: number }) => {
    const { queryQuakes } = await import('../services/usgs-client.js')
    return queryQuakes(params)
  })

  ipcMain.handle('seismic:getDetail', async (_e, eventId: string) => {
    const { getQuakeDetail } = await import('../services/usgs-client.js')
    return getQuakeDetail(eventId)
  })

  ipcMain.handle('seismic:getCached', async (_e, minMag?: number, since?: number, limit?: number) => {
    const { getCachedQuakes } = await import('../services/usgs-client.js')
    return getCachedQuakes(minMag ?? 0, since ?? 0, limit ?? 500)
  })

  ipcMain.handle('seismic:getStats', async () => {
    const { getQuakeStats } = await import('../services/usgs-client.js')
    return getQuakeStats()
  })

  ipcMain.handle('seismic:getSignificant', async (_e, days?: number, minMag?: number) => {
    const { getSignificantEvents } = await import('../services/usgs-client.js')
    return getSignificantEvents(days ?? 30, minMag ?? 6.0)
  })
}
