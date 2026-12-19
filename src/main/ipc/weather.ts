import { ipcMain } from 'electron'

export function registerWeatherHandlers(): void {
  ipcMain.handle('weather:getGibsLayers', async () => {
    const { getGibsLayers } = await import('../services/gibs-client.js')
    return getGibsLayers()
  })

  ipcMain.handle('weather:getGibsLayerUrl', async (_e, layerId: string, date: string) => {
    const { getGibsLayerUrl } = await import('../services/gibs-client.js')
    return getGibsLayerUrl(layerId, date)
  })

  ipcMain.handle('weather:getFireHotspots', async (_e, bbox: string, days: number, source?: string) => {
    const { getFireHotspots } = await import('../services/firms-client.js')
    return getFireHotspots(bbox, days, source)
  })

  ipcMain.handle('weather:getAlertZones', async () => {
    const { getAlertZones } = await import('../services/firms-client.js')
    return getAlertZones()
  })

  ipcMain.handle('weather:addAlertZone', async (_e, name: string, bbox: string) => {
    const { addAlertZone } = await import('../services/firms-client.js')
    return addAlertZone(name, bbox)
  })

  ipcMain.handle('weather:removeAlertZone', async (_e, zoneId: number) => {
    const { removeAlertZone } = await import('../services/firms-client.js')
    return removeAlertZone(zoneId)
  })

  ipcMain.handle('weather:toggleFavoriteLayer', async (_e, layerId: string, title: string) => {
    const { toggleFavoriteLayer } = await import('../services/gibs-client.js')
    return toggleFavoriteLayer(layerId, title)
  })

  ipcMain.handle('weather:getFavorites', async () => {
    const { getFavoriteGibsLayers } = await import('../services/gibs-client.js')
    return getFavoriteGibsLayers()
  })
}
