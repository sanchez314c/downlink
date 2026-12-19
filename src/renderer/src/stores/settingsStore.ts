import { create } from 'zustand'
import type { ObserverLocation } from '../../../preload/types.js'

interface SettingsState {
  observerLocation: ObserverLocation | null
  units: 'metric' | 'imperial'
  isLoaded: boolean

  loadSettings: () => Promise<void>
  setObserverLocation: (loc: ObserverLocation) => Promise<void>
  setUnits: (units: 'metric' | 'imperial') => Promise<void>
}

export const useSettingsStore = create<SettingsState>()((set) => ({
  observerLocation: null,
  units: 'metric',
  isLoaded: false,

  loadSettings: async () => {
    try {
      const [loc, units] = await Promise.all([
        window.api.settings.getObserverLocation(),
        window.api.settings.get('units'),
      ])
      set({
        observerLocation: loc,
        units: units === 'imperial' ? 'imperial' : 'metric',
        isLoaded: true,
      })
    } catch (err) {
      console.error('[settingsStore] loadSettings failed:', err)
      set({ isLoaded: true })
    }
  },

  setObserverLocation: async (loc) => {
    await window.api.settings.setObserverLocation(loc)
    set({ observerLocation: loc })
  },

  setUnits: async (units) => {
    await window.api.settings.set('units', units)
    set({ units })
  },
}))
