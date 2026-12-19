import { create } from 'zustand'
import type { EarthquakeRecord, SeismicStatsRecord } from '../../../preload/types'
import type { Earthquake, SeismicStats, SeismicFilters, FeedLevel, FeedPeriod } from '../types/seismic'
import { FEED_PERIOD_MS } from '../types/seismic'

interface SeismicState {
  earthquakes: Earthquake[]
  stats: SeismicStats | null
  lastUpdate: number | null
  filters: SeismicFilters
  selectedId: string | null
  isLoading: boolean
  error: string | null

  loadFeed: () => Promise<void>
  loadStats: () => Promise<void>
  refresh: () => Promise<void>
  setSelected: (id: string | null) => void
  setMinMag: (mag: number) => void
  setFeedLevel: (level: FeedLevel) => void
  setFeedPeriod: (period: FeedPeriod) => void
  setFilters: (patch: Partial<SeismicFilters>) => void
  getFilteredEarthquakes: () => Earthquake[]
}

function periodToDays(period: FeedPeriod): number {
  switch (period) {
    case 'hour': return 1
    case 'day': return 1
    case 'week': return 7
    case 'month': return 30
  }
}

export const useSeismicStore = create<SeismicState>()((set, get) => ({
  earthquakes: [],
  stats: null,
  lastUpdate: null,
  filters: {
    minMag: 2.5,
    feedLevel: 'all',
    feedPeriod: 'day'
  },
  selectedId: null,
  isLoading: false,
  error: null,

  loadFeed: async () => {
    const { filters } = get()
    set({ isLoading: true, error: null })
    try {
      let raw: EarthquakeRecord[]
      if (filters.feedLevel === 'significant') {
        raw = await window.api.seismic.getSignificant(periodToDays(filters.feedPeriod), 4.5)
      } else {
        raw = await window.api.seismic.getFeed(filters.feedLevel, filters.feedPeriod)
      }
      set({
        earthquakes: raw as Earthquake[],
        isLoading: false,
        lastUpdate: Date.now()
      })
    } catch (err) {
      console.error('[Seismic] Failed to load feed:', err)
      set({
        isLoading: false,
        error: err instanceof Error ? err.message : 'Failed to load feed'
      })
    }
  },

  loadStats: async () => {
    try {
      const s: SeismicStatsRecord = await window.api.seismic.getStats()
      set({ stats: s as SeismicStats })
    } catch (err) {
      console.error('[Seismic] Failed to load stats:', err)
    }
  },

  refresh: async () => {
    await Promise.all([get().loadFeed(), get().loadStats()])
  },

  setSelected: (id) => set({ selectedId: id }),

  setMinMag: (mag) => set((s) => ({ filters: { ...s.filters, minMag: mag } })),

  setFeedLevel: (level) => set((s) => ({ filters: { ...s.filters, feedLevel: level } })),

  setFeedPeriod: (period) => set((s) => ({ filters: { ...s.filters, feedPeriod: period } })),

  setFilters: (patch) => set((s) => ({ filters: { ...s.filters, ...patch } })),

  getFilteredEarthquakes: () => {
    const { earthquakes, filters } = get()
    const cutoff = Date.now() - FEED_PERIOD_MS[filters.feedPeriod]
    return earthquakes
      .filter(q => q.magnitude >= filters.minMag)
      .filter(q => q.time >= cutoff)
      .sort((a, b) => b.time - a.time)
  }
}))
