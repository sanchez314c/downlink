import { create } from 'zustand'
import type {
  KpPoint,
  SolarFlare,
  CmeEvent,
  SolarWind,
  SolarRegion,
  SpaceWeatherEvent,
  Neo,
  MeteorShower,
  Exoplanet,
  AuroraForecast,
  SkyTab,
  SkyLoadedTabs,
  SkyLoadingFlags
} from '../types/sky'

interface SkyState {
  kpPoints: KpPoint[]
  flares: SolarFlare[]
  cmes: CmeEvent[]
  solarWind: SolarWind[]
  regions: SolarRegion[]
  swAlerts: SpaceWeatherEvent[]
  neos: Neo[]
  meteorShowers: MeteorShower[]
  exoplanets: Exoplanet[]
  aurora: AuroraForecast | null

  loading: SkyLoadingFlags
  loadedTabs: SkyLoadedTabs
  lastFetched: Partial<Record<SkyTab, number>>

  selectedTab: SkyTab
  selectedAlertId: number | null
  selectedFlareTs: number | null
  selectedCmeId: string | null
  selectedNeoId: string | null
  selectedShowerId: string | null
  selectedExoName: string | null

  error: string | null

  setTab: (tab: SkyTab) => void
  selectAlert: (id: number | null) => void
  selectFlare: (ts: number | null) => void
  selectCme: (id: string | null) => void
  selectNeo: (id: string | null) => void
  selectShower: (id: string | null) => void
  selectExo: (planetName: string | null) => void

  loadSpaceWeather: () => Promise<void>
  loadNeo: (days?: number) => Promise<void>
  loadMeteors: () => Promise<void>
  loadExoplanets: () => Promise<void>
  loadAurora: () => Promise<void>
  ensureTabLoaded: (tab: SkyTab) => Promise<void>
  refreshTab: (tab: SkyTab) => Promise<void>
  clearError: () => void
}

function emptyLoadedTabs(): SkyLoadedTabs {
  return { spaceweather: false, neo: false, meteors: false, exoplanets: false, aurora: false }
}

function emptyLoadingFlags(): SkyLoadingFlags {
  return { spaceweather: false, neo: false, meteors: false, exoplanets: false, aurora: false }
}

function markLoaded(prev: SkyLoadedTabs, tab: SkyTab): SkyLoadedTabs {
  return { ...prev, [tab]: true }
}

function setLoading(prev: SkyLoadingFlags, tab: SkyTab, value: boolean): SkyLoadingFlags {
  return { ...prev, [tab]: value }
}

export const useSkyStore = create<SkyState>()((set, get) => ({
  kpPoints: [],
  flares: [],
  cmes: [],
  solarWind: [],
  regions: [],
  swAlerts: [],
  neos: [],
  meteorShowers: [],
  exoplanets: [],
  aurora: null,

  loading: emptyLoadingFlags(),
  loadedTabs: emptyLoadedTabs(),
  lastFetched: {},

  selectedTab: 'spaceweather',
  selectedAlertId: null,
  selectedFlareTs: null,
  selectedCmeId: null,
  selectedNeoId: null,
  selectedShowerId: null,
  selectedExoName: null,

  error: null,

  setTab: (tab) => {
    set({ selectedTab: tab })
    void get().ensureTabLoaded(tab)
  },

  selectAlert: (id) => set({ selectedAlertId: id }),
  selectFlare: (ts) => set({ selectedFlareTs: ts }),
  selectCme: (id) => set({ selectedCmeId: id }),
  selectNeo: (id) => set({ selectedNeoId: id }),
  selectShower: (id) => set({ selectedShowerId: id }),
  selectExo: (planetName) => set({ selectedExoName: planetName }),

  loadSpaceWeather: async () => {
    set((s) => ({ loading: setLoading(s.loading, 'spaceweather', true), error: null }))
    try {
      const [alerts, kp, flares, cmes, aurora] = await Promise.all([
        window.api.sky.getAlerts(),
        window.api.sky.getKp(),
        window.api.sky.getFlares(),
        window.api.sky.getCmes(),
        window.api.sky.getAurora()
      ])
      set((s) => ({
        swAlerts: alerts,
        kpPoints: kp,
        flares,
        cmes,
        aurora,
        loading: setLoading(s.loading, 'spaceweather', false),
        loadedTabs: markLoaded(s.loadedTabs, 'spaceweather'),
        lastFetched: { ...s.lastFetched, spaceweather: Date.now() }
      }))
    } catch (err) {
      console.error('[Sky] Failed to load space weather:', err)
      set((s) => ({
        loading: setLoading(s.loading, 'spaceweather', false),
        error: err instanceof Error ? err.message : 'Failed to load space weather'
      }))
    }
  },

  loadNeo: async (days = 7) => {
    set((s) => ({ loading: setLoading(s.loading, 'neo', true), error: null }))
    try {
      let neos: Neo[] = []
      try {
        neos = await window.api.sky.getNEOs(days)
      } catch {
        neos = await window.api.sky.getCachedNEOs()
      }
      set((s) => ({
        neos,
        loading: setLoading(s.loading, 'neo', false),
        loadedTabs: markLoaded(s.loadedTabs, 'neo'),
        lastFetched: { ...s.lastFetched, neo: Date.now() }
      }))
    } catch (err) {
      console.error('[Sky] Failed to load NEOs:', err)
      set((s) => ({
        loading: setLoading(s.loading, 'neo', false),
        error: err instanceof Error ? err.message : 'Failed to load NEOs'
      }))
    }
  },

  loadMeteors: async () => {
    set((s) => ({ loading: setLoading(s.loading, 'meteors', true), error: null }))
    try {
      const meteorShowers = await window.api.sky.getMeteorShowers()
      set((s) => ({
        meteorShowers,
        loading: setLoading(s.loading, 'meteors', false),
        loadedTabs: markLoaded(s.loadedTabs, 'meteors'),
        lastFetched: { ...s.lastFetched, meteors: Date.now() }
      }))
    } catch (err) {
      console.error('[Sky] Failed to load meteor showers:', err)
      set((s) => ({
        loading: setLoading(s.loading, 'meteors', false),
        error: err instanceof Error ? err.message : 'Failed to load meteor showers'
      }))
    }
  },

  loadExoplanets: async () => {
    set((s) => ({ loading: setLoading(s.loading, 'exoplanets', true), error: null }))
    try {
      const exoplanets = await window.api.sky.getExoplanets()
      set((s) => ({
        exoplanets,
        loading: setLoading(s.loading, 'exoplanets', false),
        loadedTabs: markLoaded(s.loadedTabs, 'exoplanets'),
        lastFetched: { ...s.lastFetched, exoplanets: Date.now() }
      }))
    } catch (err) {
      console.error('[Sky] Failed to load exoplanets:', err)
      set((s) => ({
        loading: setLoading(s.loading, 'exoplanets', false),
        error: err instanceof Error ? err.message : 'Failed to load exoplanets'
      }))
    }
  },

  loadAurora: async () => {
    set((s) => ({ loading: setLoading(s.loading, 'aurora', true), error: null }))
    try {
      const [aurora, kp] = await Promise.all([
        window.api.sky.getAurora(),
        window.api.sky.getKp()
      ])
      set((s) => ({
        aurora,
        kpPoints: kp.length > 0 ? kp : s.kpPoints,
        loading: setLoading(s.loading, 'aurora', false),
        loadedTabs: markLoaded(s.loadedTabs, 'aurora'),
        lastFetched: { ...s.lastFetched, aurora: Date.now() }
      }))
    } catch (err) {
      console.error('[Sky] Failed to load aurora forecast:', err)
      set((s) => ({
        loading: setLoading(s.loading, 'aurora', false),
        error: err instanceof Error ? err.message : 'Failed to load aurora forecast'
      }))
    }
  },

  ensureTabLoaded: async (tab) => {
    const state = get()
    if (state.loadedTabs[tab]) return
    switch (tab) {
      case 'spaceweather':
        await state.loadSpaceWeather()
        break
      case 'neo':
        await state.loadNeo()
        break
      case 'meteors':
        await state.loadMeteors()
        break
      case 'exoplanets':
        await state.loadExoplanets()
        break
      case 'aurora':
        await state.loadAurora()
        break
    }
  },

  refreshTab: async (tab) => {
    const state = get()
    switch (tab) {
      case 'spaceweather':
        await state.loadSpaceWeather()
        break
      case 'neo':
        await state.loadNeo()
        break
      case 'meteors':
        await state.loadMeteors()
        break
      case 'exoplanets':
        await state.loadExoplanets()
        break
      case 'aurora':
        await state.loadAurora()
        break
    }
  },

  clearError: () => set({ error: null })
}))
