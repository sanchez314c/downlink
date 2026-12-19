import { ipcMain } from 'electron'
import {
  getSatellitesByCategory,
  searchSatellites,
  getSatelliteById,
  toggleFavorite,
  getFavorites,
  getAllCategories
} from '../db/queries.js'
import { initTleManager } from '../services/tle-manager.js'
import { pushSatellitesToWorker } from '../services/propagator-bridge.js'

export function registerTrackingHandlers(): void {
  ipcMain.handle('tracking:loadTLEs', async () => {
    const count = await initTleManager()
    pushSatellitesToWorker()
    return count
  })

  ipcMain.handle('tracking:getSatellites', (_event, category?: string) => {
    return getSatellitesByCategory(category)
  })

  ipcMain.handle('tracking:searchSatellites', (_event, query: string) => {
    if (!query || query.trim().length < 2) return []
    return searchSatellites(query.trim())
  })

  ipcMain.handle('tracking:getSatelliteById', (_event, noradId: number) => {
    return getSatelliteById(noradId)
  })

  ipcMain.handle('tracking:toggleFavorite', (_event, noradId: number) => {
    return toggleFavorite(noradId)
  })

  ipcMain.handle('tracking:getFavorites', () => {
    return getFavorites()
  })

  ipcMain.handle('tracking:getCategories', () => {
    return getAllCategories()
  })
}
