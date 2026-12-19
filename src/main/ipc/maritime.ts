import { ipcMain } from 'electron'

export function registerMaritimeHandlers(): void {
  ipcMain.handle('maritime:getVessels', async (_e, bbox?: { west: number; south: number; east: number; north: number }) => {
    const { getVessels } = await import('../services/ais-client.js')
    return getVessels(bbox)
  })

  ipcMain.handle('maritime:getCached', async (_e, bbox?: { west: number; south: number; east: number; north: number }, shipType?: number, minSpeed?: number) => {
    const { getCachedVessels } = await import('../services/ais-client.js')
    return getCachedVessels(bbox, shipType, minSpeed)
  })

  ipcMain.handle('maritime:getHistory', async (_e, mmsi: number, limit?: number) => {
    const { getVesselHistory } = await import('../services/ais-client.js')
    return getVesselHistory(mmsi, limit ?? 500)
  })

  ipcMain.handle('maritime:getDensity', async (_e, gridSize?: number) => {
    const { getVesselDensityGrid } = await import('../services/ais-client.js')
    return getVesselDensityGrid(gridSize ?? 2)
  })

  ipcMain.handle('maritime:shipTypeLabel', async (_e, code: number) => {
    const { shipTypeLabel } = await import('../services/ais-client.js')
    return shipTypeLabel(code)
  })
}
