import { ipcMain } from 'electron'
import { predictPasses, type ObserverLocation } from '../services/pass-predictor.js'
import { getFavorites, getSatelliteById } from '../db/queries.js'
import { getSetting } from '../db/queries.js'

export function registerPassHandlers(): void {
  ipcMain.handle('passes:predict', async (_event, noradId: number, observer: ObserverLocation, days: number) => {
    const sat = getSatelliteById(noradId)
    if (!sat) {
      throw new Error(`Satellite ${noradId} not found`)
    }
    return predictPasses(sat.tle_line1, sat.tle_line2, observer, days)
  })

  ipcMain.handle('passes:getUpcoming', async (_event, observer: ObserverLocation) => {
    const favoriteIds = getFavorites()
    if (favoriteIds.length === 0) return []

    const results: { noradId: number; name: string; passes: ReturnType<typeof predictPasses> }[] = []

    for (const noradId of favoriteIds) {
      const sat = getSatelliteById(noradId)
      if (!sat) continue
      const passes = predictPasses(sat.tle_line1, sat.tle_line2, observer, 1)
      if (passes.length > 0) {
        results.push({ noradId, name: sat.name, passes })
      }
    }

    // Sort all upcoming passes by AOS time
    return results
      .flatMap(r => r.passes.map(p => ({ ...p, noradId: r.noradId, name: r.name })))
      .sort((a, b) => a.aos - b.aos)
      .slice(0, 50)
  })
}
