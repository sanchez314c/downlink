import { ipcMain } from 'electron'

export function registerSkyHandlers(): void {
  ipcMain.handle('sky:getKp', async () => {
    const { getKpForecast } = await import('../services/sky-client.js')
    return getKpForecast()
  })

  ipcMain.handle('sky:getFlares', async (_e, days?: number) => {
    const { getSolarFlares } = await import('../services/sky-client.js')
    return getSolarFlares(days ?? 1)
  })

  ipcMain.handle('sky:getCmes', async (_e, days?: number) => {
    const { getCmes } = await import('../services/sky-client.js')
    return getCmes(days ?? 7)
  })

  ipcMain.handle('sky:getSolarWind', async () => {
    const { getSolarWind } = await import('../services/sky-client.js')
    return getSolarWind()
  })

  ipcMain.handle('sky:getRegions', async () => {
    const { getSolarRegions } = await import('../services/sky-client.js')
    return getSolarRegions()
  })

  ipcMain.handle('sky:getAlerts', async () => {
    const { getSwpcAlerts } = await import('../services/sky-client.js')
    return getSwpcAlerts()
  })

  ipcMain.handle('sky:getNEOs', async (_e, days?: number) => {
    const { getNeoFeed } = await import('../services/sky-client.js')
    return getNeoFeed(days ?? 7)
  })

  ipcMain.handle('sky:getCachedNEOs', async () => {
    const { getCachedNeos } = await import('../services/sky-client.js')
    return getCachedNeos()
  })

  ipcMain.handle('sky:getMeteorShowers', async () => {
    const { getMeteorShowers } = await import('../services/sky-client.js')
    return getMeteorShowers()
  })

  ipcMain.handle('sky:getExoplanets', async () => {
    const { getExoplanetTransits } = await import('../services/sky-client.js')
    return getExoplanetTransits()
  })

  ipcMain.handle('sky:getAurora', async () => {
    const { getAuroraForecast } = await import('../services/sky-client.js')
    return getAuroraForecast()
  })
}
