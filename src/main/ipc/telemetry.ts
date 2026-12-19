import { ipcMain } from 'electron'

export function registerTelemetryHandlers(): void {
  ipcMain.handle('telemetry:getRecentObservations', async (_e, limit?: number, noradId?: number) => {
    const { getRecentObservations } = await import('../services/satnogs-client.js')
    return getRecentObservations(limit ?? 50, noradId)
  })

  ipcMain.handle('telemetry:getObservationDetail', async (_e, obsId: number) => {
    const { getObservationDetail } = await import('../services/satnogs-client.js')
    return getObservationDetail(obsId)
  })

  ipcMain.handle('telemetry:getObservableSatellites', async () => {
    const { getObservableSatellites } = await import('../services/satnogs-client.js')
    return getObservableSatellites()
  })

  ipcMain.handle('telemetry:getStations', async (_e, known?: boolean) => {
    const { getGroundStations } = await import('../services/satnogs-client.js')
    return getGroundStations(known ?? true)
  })

  ipcMain.handle('telemetry:getTelemetry', async (_e, noradId: number, limit?: number) => {
    const { getTelemetry } = await import('../services/satnogs-client.js')
    return getTelemetry(noradId, limit ?? 50)
  })

  ipcMain.handle('telemetry:getCached', async (_e, noradId?: number, limit?: number) => {
    const { getCachedObservations } = await import('../services/satnogs-client.js')
    return getCachedObservations(noradId, limit ?? 100)
  })
}
