import { create } from 'zustand'
import type { SatelliteRecord, PositionData, CategoryCount } from '../../../preload/types.js'
import { SATELLITE_CATEGORIES } from '../types/satellite.js'

interface TrackingState {
  satellites: SatelliteRecord[]
  positions: Map<number, PositionData>
  selectedId: number | null
  activeCategories: Set<string>
  searchQuery: string
  favorites: Set<number>
  tleLastUpdated: number | null
  isLoading: boolean
  categories: CategoryCount[]

  // Actions
  loadSatellites: () => Promise<void>
  selectSatellite: (id: number | null) => void
  toggleCategory: (category: string) => void
  setAllCategories: (active: boolean) => void
  setSearch: (query: string) => void
  toggleFavorite: (noradId: number) => Promise<void>
  updatePositions: (positions: PositionData[]) => void
  loadFavorites: () => Promise<void>
  loadCategories: () => Promise<void>

  // Derived helpers (computed in components, but utility here)
  getFilteredSatellites: () => SatelliteRecord[]
}

export const useTrackingStore = create<TrackingState>()((set, get) => ({
  satellites: [],
  positions: new Map<number, PositionData>(),
  selectedId: null,
  activeCategories: new Set<string>(SATELLITE_CATEGORIES.map((c) => c.id)),
  searchQuery: '',
  favorites: new Set<number>(),
  tleLastUpdated: null,
  isLoading: false,
  categories: [],

  loadSatellites: async () => {
    set({ isLoading: true })
    try {
      await window.api.tracking.loadTLEs()
      const [satellites, categories, favorites] = await Promise.all([
        window.api.tracking.getSatellites(),
        window.api.tracking.getCategories(),
        window.api.tracking.getFavorites(),
      ])
      // Seed activeCategories with all categories that exist in data
      const allCatIds = new Set<string>(SATELLITE_CATEGORIES.map((c) => c.id))
      categories.forEach((c) => allCatIds.add(c.category))
      set({
        satellites,
        categories,
        favorites: new Set<number>(favorites),
        activeCategories: allCatIds,
        tleLastUpdated: Date.now(),
        isLoading: false,
      })
    } catch (err) {
      console.error('[trackingStore] loadSatellites failed:', err)
      set({ isLoading: false })
    }
  },

  selectSatellite: (id) => set({ selectedId: id }),

  toggleCategory: (category) => {
    const { activeCategories } = get()
    const next = new Set(activeCategories)
    if (next.has(category)) {
      next.delete(category)
    } else {
      next.add(category)
    }
    set({ activeCategories: next })
  },

  setAllCategories: (active) => {
    if (active) {
      const allIds = new Set<string>(SATELLITE_CATEGORIES.map((c) => c.id))
      get().categories.forEach((c) => allIds.add(c.category))
      set({ activeCategories: allIds })
    } else {
      set({ activeCategories: new Set<string>() })
    }
  },

  setSearch: (query) => set({ searchQuery: query }),

  toggleFavorite: async (noradId) => {
    const isFav = await window.api.tracking.toggleFavorite(noradId)
    const { favorites } = get()
    const next = new Set(favorites)
    if (isFav) {
      next.add(noradId)
    } else {
      next.delete(noradId)
    }
    set({ favorites: next })
  },

  updatePositions: (positions) => {
    const { positions: current } = get()
    const next = new Map(current)
    for (const p of positions) {
      next.set(p.noradId, p)
    }
    set({ positions: next })
  },

  loadFavorites: async () => {
    const favIds = await window.api.tracking.getFavorites()
    set({ favorites: new Set<number>(favIds) })
  },

  loadCategories: async () => {
    const categories = await window.api.tracking.getCategories()
    set({ categories })
  },

  getFilteredSatellites: () => {
    const { satellites, activeCategories, searchQuery } = get()
    const q = searchQuery.toLowerCase()
    return satellites.filter((s) => {
      if (!activeCategories.has(s.category)) return false
      if (q && !s.name.toLowerCase().includes(q) && !String(s.norad_id).includes(q)) return false
      return true
    })
  },
}))
