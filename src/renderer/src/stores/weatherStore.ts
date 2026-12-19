import { create } from 'zustand'
import type { GibsLayer, GibsCategory, FireHotspot, FireAlertZone, WeatherLayerState } from '../types/weather'

interface WeatherState {
  gibsLayers: GibsLayer[]
  activeLayers: WeatherLayerState[]
  favorites: GibsLayer[]
  fireHotspots: FireHotspot[]
  alertZones: FireAlertZone[]
  selectedLayerId: string | null
  selectedDate: string
  isLoadingLayers: boolean
  isLoadingFires: boolean
  fireTimeFilter: '1d' | '2d' | '7d'
  categoryFilter: GibsCategory | null

  loadGibsLayers: () => Promise<void>
  loadFavorites: () => Promise<void>
  toggleLayer: (layer: GibsLayer) => void
  removeActiveLayer: (layerId: string) => void
  setLayerOpacity: (layerId: string, opacity: number) => void
  setSelectedDate: (date: string) => void
  selectLayer: (layerId: string | null) => void
  setCategoryFilter: (cat: GibsCategory | null) => void
  toggleFavorite: (layer: GibsLayer) => Promise<void>
  loadFireHotspots: (bbox: string) => Promise<void>
  setFireTimeFilter: (filter: '1d' | '2d' | '7d') => void
  loadAlertZones: () => Promise<void>
  addAlertZone: (name: string, bbox: string) => Promise<void>
  removeAlertZone: (zoneId: number) => Promise<void>
  getFilteredLayers: () => GibsLayer[]
}

function todayString(): string {
  return new Date().toISOString().split('T')[0]
}

export const useWeatherStore = create<WeatherState>()((set, get) => ({
  gibsLayers: [],
  activeLayers: [],
  favorites: [],
  fireHotspots: [],
  alertZones: [],
  selectedLayerId: null,
  selectedDate: todayString(),
  isLoadingLayers: false,
  isLoadingFires: false,
  fireTimeFilter: '1d',
  categoryFilter: null,

  loadGibsLayers: async () => {
    set({ isLoadingLayers: true })
    try {
      const raw = await window.api.weather.getGibsLayers()
      const layers: GibsLayer[] = raw.map(l => ({
        id: l.id,
        title: l.title,
        category: l.category as GibsCategory,
        startDate: l.startDate,
        endDate: l.endDate,
        format: l.format as 'png' | 'jpeg',
        tileMatrixSet: l.tileMatrixSet,
        resolution: l.resolution,
        description: l.description
      }))
      set({ gibsLayers: layers, isLoadingLayers: false })
    } catch (err) {
      console.error('[Weather] Failed to load GIBS layers:', err)
      set({ isLoadingLayers: false })
    }
  },

  loadFavorites: async () => {
    try {
      const raw = await window.api.weather.getFavorites()
      const favorites: GibsLayer[] = raw.map(l => ({
        id: l.id,
        title: l.title,
        category: l.category as GibsCategory,
        format: l.format as 'png' | 'jpeg',
        tileMatrixSet: l.tileMatrixSet,
        resolution: l.resolution,
        description: l.description
      }))
      set({ favorites })
    } catch (err) {
      console.error('[Weather] Failed to load favorites:', err)
    }
  },

  toggleLayer: (layer) => set((s) => {
    const exists = s.activeLayers.find(l => l.layerId === layer.id)
    if (exists) {
      return { activeLayers: s.activeLayers.filter(l => l.layerId !== layer.id) }
    }
    return {
      activeLayers: [...s.activeLayers, {
        layerId: layer.id,
        opacity: 0.7,
        visible: true,
        date: s.selectedDate
      }]
    }
  }),

  removeActiveLayer: (layerId) => set((s) => ({
    activeLayers: s.activeLayers.filter(l => l.layerId !== layerId)
  })),

  setLayerOpacity: (layerId, opacity) => set((s) => ({
    activeLayers: s.activeLayers.map(l =>
      l.layerId === layerId ? { ...l, opacity } : l
    )
  })),

  setSelectedDate: (date) => set((s) => ({
    selectedDate: date,
    activeLayers: s.activeLayers.map(l => ({ ...l, date }))
  })),

  selectLayer: (layerId) => set({ selectedLayerId: layerId }),

  setCategoryFilter: (cat) => set({ categoryFilter: cat }),

  toggleFavorite: async (layer) => {
    try {
      await window.api.weather.toggleFavoriteLayer(layer.id, layer.title)
      get().loadFavorites()
    } catch (err) {
      console.error('[Weather] Toggle favorite failed:', err)
    }
  },

  loadFireHotspots: async (bbox) => {
    const { fireTimeFilter } = get()
    const days = fireTimeFilter === '1d' ? 1 : fireTimeFilter === '2d' ? 2 : 7
    set({ isLoadingFires: true })
    try {
      const raw = await window.api.weather.getFireHotspots(bbox, days)
      const hotspots: FireHotspot[] = raw.map(h => ({
        latitude: h.latitude,
        longitude: h.longitude,
        brightness: h.brightness,
        scan: h.scan,
        track: h.track,
        acq_date: h.acq_date,
        acq_time: h.acq_time,
        satellite: h.satellite,
        instrument: h.instrument,
        confidence: h.confidence as 'low' | 'nominal' | 'high',
        frp: h.frp
      }))
      set({ fireHotspots: hotspots, isLoadingFires: false })
    } catch (err) {
      console.error('[Weather] Failed to load fire hotspots:', err)
      set({ isLoadingFires: false })
    }
  },

  setFireTimeFilter: (filter) => set({ fireTimeFilter: filter }),

  loadAlertZones: async () => {
    try {
      const zones = await window.api.weather.getAlertZones()
      set({
        alertZones: zones.map(z => ({
          id: z.id,
          name: z.name,
          bbox: z.bbox,
          active: z.active,
          lastChecked: z.lastChecked,
          createdAt: z.createdAt
        }))
      })
    } catch (err) {
      console.error('[Weather] Failed to load alert zones:', err)
    }
  },

  addAlertZone: async (name, bbox) => {
    try {
      await window.api.weather.addAlertZone(name, bbox)
      get().loadAlertZones()
    } catch (err) {
      console.error('[Weather] Failed to add alert zone:', err)
    }
  },

  removeAlertZone: async (zoneId) => {
    try {
      await window.api.weather.removeAlertZone(zoneId)
      get().loadAlertZones()
    } catch (err) {
      console.error('[Weather] Failed to remove alert zone:', err)
    }
  },

  getFilteredLayers: () => {
    const { gibsLayers, categoryFilter } = get()
    if (!categoryFilter) return gibsLayers
    return gibsLayers.filter(l => l.category === categoryFilter)
  }
}))
