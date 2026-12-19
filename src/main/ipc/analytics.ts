import { ipcMain } from 'electron'

export function registerAnalyticsHandlers(): void {
  ipcMain.handle('analytics:ingest', async (_e, points: Parameters<typeof import('../services/timeseries.js')['ingest']>[0]) => {
    const { ingest } = await import('../services/timeseries.js')
    return ingest(points)
  })

  ipcMain.handle('analytics:query', async (_e, q: Parameters<typeof import('../services/timeseries.js')['query']>[0]) => {
    const { query } = await import('../services/timeseries.js')
    return query(q)
  })

  ipcMain.handle('analytics:listMetrics', async () => {
    const { listMetrics } = await import('../services/timeseries.js')
    return listMetrics()
  })

  ipcMain.handle('analytics:correlate', async (_e, metricA: string, metricB: string, startTs: number, endTs: number, windowMs?: number) => {
    const { correlate } = await import('../services/timeseries.js')
    return correlate(metricA, metricB, startTs, endTs, windowMs ?? 60000)
  })

  ipcMain.handle('analytics:deleteMetric', async (_e, metric: string) => {
    const { deleteMetric } = await import('../services/timeseries.js')
    deleteMetric(metric)
  })

  ipcMain.handle('analytics:prune', async (_e, maxAgeMs: number) => {
    const { pruneOld } = await import('../services/timeseries.js')
    return pruneOld(maxAgeMs)
  })
}
