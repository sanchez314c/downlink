import { ipcMain } from 'electron'
import { getSetting, setSetting, getAllSettings } from '../db/queries.js'

interface ObserverLocation {
  lat: number
  lon: number
  alt: number
}

export function registerSettingsHandlers(): void {
  ipcMain.handle('settings:get', (_event, key: string) => {
    const val = getSetting(key)
    if (val === null) return null
    try {
      return JSON.parse(val)
    } catch {
      return val
    }
  })

  ipcMain.handle('settings:set', (_event, key: string, value: unknown) => {
    const serialized = typeof value === 'string' ? value : JSON.stringify(value)
    setSetting(key, serialized)
  })

  ipcMain.handle('settings:getAll', () => {
    const raw = getAllSettings()
    const parsed: Record<string, unknown> = {}
    for (const [k, v] of Object.entries(raw)) {
      try {
        parsed[k] = JSON.parse(v)
      } catch {
        parsed[k] = v
      }
    }
    return parsed
  })

  ipcMain.handle('settings:getObserverLocation', (): ObserverLocation | null => {
    const raw = getSetting('observer_location')
    if (!raw) return null
    try {
      return JSON.parse(raw) as ObserverLocation
    } catch {
      return null
    }
  })

  ipcMain.handle('settings:setObserverLocation', (_event, loc: ObserverLocation) => {
    setSetting('observer_location', JSON.stringify(loc))
  })
}
