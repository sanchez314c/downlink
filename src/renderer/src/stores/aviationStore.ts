import { create } from 'zustand'
import type { AircraftRecord } from '../../../preload/types'
import type { AviationDataSource, AviationFilters, CountryStat } from '../types/aviation'

interface AviationState {
  aircraft: AircraftRecord[]
  countryStats: CountryStat[]
  dataSource: AviationDataSource
  lastUpdate: number | null
  isLoading: boolean
  error: string | null
  filters: AviationFilters
  selectedIcao: string | null

  loadAll: () => Promise<void>
  loadCountryStats: () => Promise<void>
  refresh: () => Promise<void>
  setFilters: (patch: Partial<AviationFilters>) => void
  resetFilters: () => void
  select: (icao: string | null) => void
  getFilteredAircraft: () => AircraftRecord[]
  getSelected: () => AircraftRecord | null
}

const DEFAULT_FILTERS: AviationFilters = {
  country: null,
  search: '',
  altitudeRange: { min: 0, max: 13000 }
}

export const useAviationStore = create<AviationState>()((set, get) => ({
  aircraft: [],
  countryStats: [],
  dataSource: 'cache',
  lastUpdate: null,
  isLoading: false,
  error: null,
  filters: DEFAULT_FILTERS,
  selectedIcao: null,

  loadAll: async () => {
    set({ isLoading: true, error: null })
    try {
      const result = await window.api.aviation.getAll()
      set({
        aircraft: result.aircraft,
        dataSource: result.source,
        lastUpdate: Date.now(),
        isLoading: false
      })
    } catch (err) {
      console.error('[Aviation] getAll failed:', err)
      set({ isLoading: false, error: err instanceof Error ? err.message : String(err) })
    }
  },

  loadCountryStats: async () => {
    try {
      const stats = await window.api.aviation.getCountryStats()
      set({ countryStats: stats })
    } catch (err) {
      console.error('[Aviation] getCountryStats failed:', err)
    }
  },

  refresh: async () => {
    await Promise.all([get().loadAll(), get().loadCountryStats()])
  },

  setFilters: (patch) => set((s) => ({ filters: { ...s.filters, ...patch } })),

  resetFilters: () => set({ filters: DEFAULT_FILTERS }),

  select: (icao) => set({ selectedIcao: icao }),

  getFilteredAircraft: () => {
    const { aircraft, filters } = get()
    const search = filters.search.trim().toUpperCase()
    const { min, max } = filters.altitudeRange
    return aircraft.filter(a => {
      if (filters.country && a.origin_country !== filters.country) return false
      const alt = a.baro_altitude ?? a.geo_altitude ?? 0
      if (alt < min || alt > max) return false
      if (search) {
        const callsign = (a.callsign ?? '').toUpperCase()
        if (!callsign.includes(search) && !a.icao.toUpperCase().includes(search)) return false
      }
      return true
    })
  },

  getSelected: () => {
    const { aircraft, selectedIcao } = get()
    if (!selectedIcao) return null
    return aircraft.find(a => a.icao === selectedIcao) ?? null
  }
}))
