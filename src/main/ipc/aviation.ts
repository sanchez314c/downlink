import { ipcMain } from 'electron'

export function registerAviationHandlers(): void {
  ipcMain.handle('aviation:getAll', async (_e, bbox?: { south: number; west: number; north: number; east: number }) => {
    const { getAllAircraft } = await import('../services/opensky-client.js')
    return getAllAircraft(bbox)
  })

  ipcMain.handle('aviation:getCached', async () => {
    const { getCachedAircraft } = await import('../services/opensky-client.js')
    return getCachedAircraft()
  })

  ipcMain.handle('aviation:getTrack', async (_e, icao: string, time?: number) => {
    const { getAircraftTracks } = await import('../services/opensky-client.js')
    return getAircraftTracks(icao, time)
  })

  ipcMain.handle('aviation:getCountryStats', async () => {
    const { getCountryStats } = await import('../services/opensky-client.js')
    return getCountryStats()
  })
}
