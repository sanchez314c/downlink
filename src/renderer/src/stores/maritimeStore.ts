import { create } from 'zustand'
import type { AisVesselRecord, AisDensityRecord } from '../../../preload/types'
import type { MaritimeDataSource, MaritimeFilters, ShipTypeFilter } from '../types/maritime'
import { shipTypeCategory } from '../types/maritime'

interface MaritimeState {
  vessels: AisVesselRecord[]
  densityGrid: AisDensityRecord[]
  dataSource: MaritimeDataSource
  lastUpdate: number | null
  filters: MaritimeFilters
  selectedMmsi: number | null
  isLoading: boolean
  densityMode: boolean

  loadVessels: () => Promise<void>
  refresh: () => Promise<void>
  loadDensity: () => Promise<void>
  setTypeFilter: (type: ShipTypeFilter | null) => void
  setSearch: (q: string) => void
  setMinSpeed: (knots: number) => void
  setSelectedMmsi: (mmsi: number | null) => void
  setDensityMode: (on: boolean) => void
  clearSelection: () => void
  getFilteredVessels: () => AisVesselRecord[]
}

export const useMaritimeStore = create<MaritimeState>()((set, get) => ({
  vessels: [],
  densityGrid: [],
  dataSource: 'simulated',
  lastUpdate: null,
  filters: { type: null, search: '', minSpeed: 0 },
  selectedMmsi: null,
  isLoading: false,
  densityMode: false,

  loadVessels: async () => {
    set({ isLoading: true })
    try {
      const result = await window.api.maritime.getVessels()
      set({
        vessels: result.vessels,
        dataSource: result.source,
        lastUpdate: Date.now(),
        isLoading: false,
      })
    } catch (err) {
      console.error('[Maritime] Failed to load vessels:', err)
      set({ isLoading: false })
    }
  },

  refresh: async () => {
    await get().loadVessels()
  },

  loadDensity: async () => {
    try {
      const cells = await window.api.maritime.getDensity()
      set({ densityGrid: cells })
    } catch (err) {
      console.error('[Maritime] Failed to load density:', err)
    }
  },

  setTypeFilter: (type) => set((s) => ({ filters: { ...s.filters, type } })),
  setSearch: (q) => set((s) => ({ filters: { ...s.filters, search: q } })),
  setMinSpeed: (knots) => set((s) => ({ filters: { ...s.filters, minSpeed: knots } })),
  setSelectedMmsi: (mmsi) => set({ selectedMmsi: mmsi }),
  setDensityMode: (on) => set({ densityMode: on }),
  clearSelection: () => set({ selectedMmsi: null }),

  getFilteredVessels: () => {
    const { vessels, filters } = get()
    const q = filters.search.trim().toLowerCase()
    return vessels
      .filter((v) => {
        if (filters.type !== null && shipTypeCategory(v.ship_type) !== filters.type) return false
        if (filters.minSpeed > 0 && (v.speed ?? 0) < filters.minSpeed) return false
        if (q) {
          const mmsi = String(v.mmsi)
          const name = (v.name ?? '').toLowerCase()
          const callsign = (v.callsign ?? '').toLowerCase()
          if (!mmsi.includes(q) && !name.includes(q) && !callsign.includes(q)) return false
        }
        return true
      })
      .sort((a, b) => b.last_ts - a.last_ts)
  },
}))
