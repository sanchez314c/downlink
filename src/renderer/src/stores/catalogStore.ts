import { create } from 'zustand'
import type { StacItem, StacSearchParams, StacCollection, StacProvider, BBox } from '../types/catalog'

interface CatalogState {
  providers: StacProvider[]
  activeProvider: string
  collections: StacCollection[]
  searchParams: Partial<StacSearchParams>
  results: StacItem[]
  selectedItem: StacItem | null
  totalMatched: number | null
  nextToken: string | null
  isLoading: boolean
  isLoadingCollections: boolean
  searchHistory: unknown[]
  drawnBbox: BBox | null
  isDrawing: boolean

  setActiveProvider: (provider: string) => void
  setSearchParams: (params: Partial<StacSearchParams>) => void
  setDrawnBbox: (bbox: BBox | null) => void
  setIsDrawing: (drawing: boolean) => void
  selectItem: (item: StacItem | null) => void
  loadProviders: () => Promise<void>
  loadCollections: (provider: string) => Promise<void>
  search: () => Promise<void>
  loadMore: () => Promise<void>
  loadSearchHistory: () => Promise<void>
  clearResults: () => void
}

export const useCatalogStore = create<CatalogState>()((set, get) => ({
  providers: [],
  activeProvider: 'earth-search',
  collections: [],
  searchParams: { maxCloudCover: 20, limit: 20 },
  results: [],
  selectedItem: null,
  totalMatched: null,
  nextToken: null,
  isLoading: false,
  isLoadingCollections: false,
  searchHistory: [],
  drawnBbox: null,
  isDrawing: false,

  setActiveProvider: (provider) => {
    set({ activeProvider: provider, collections: [], results: [], selectedItem: null })
    get().loadCollections(provider)
  },

  setSearchParams: (params) => set((s) => ({
    searchParams: { ...s.searchParams, ...params }
  })),

  setDrawnBbox: (bbox) => set({ drawnBbox: bbox }),
  setIsDrawing: (drawing) => set({ isDrawing: drawing }),

  selectItem: (item) => set({ selectedItem: item }),

  loadProviders: async () => {
    try {
      const raw = await window.api.catalog.getProviders()
      const providers: StacProvider[] = raw.map(p => ({
        id: p.id, name: p.name, url: p.url, status: p.status
      }))
      set({ providers })
    } catch (err) {
      console.error('[Catalog] Failed to load providers:', err)
    }
  },

  loadCollections: async (provider) => {
    set({ isLoadingCollections: true })
    try {
      const raw = await window.api.catalog.getCollections(provider)
      const collections: StacCollection[] = raw.map(c => ({
        id: c.id,
        title: c.title,
        description: c.description,
        provider: c.provider,
        extent: { spatial: { bbox: [] }, temporal: { interval: [] } }
      }))
      set({ collections, isLoadingCollections: false })
    } catch (err) {
      console.error('[Catalog] Failed to load collections:', err)
      set({ isLoadingCollections: false })
    }
  },

  search: async () => {
    const { activeProvider, searchParams, drawnBbox } = get()
    set({ isLoading: true, results: [], nextToken: null, totalMatched: null })
    try {
      const params = {
        ...searchParams,
        provider: activeProvider,
        bbox: drawnBbox || undefined
      } as StacSearchParams
      const result = await window.api.catalog.search(params)
      const items: StacItem[] = result.items.map(r => ({
        id: r.id,
        collection: r.collection,
        provider: r.provider,
        geometry: JSON.parse(r.geometry),
        bbox: r.bbox ? JSON.parse(r.bbox) : [],
        properties: JSON.parse(r.properties),
        assets: JSON.parse(r.assets)
      }))
      set({
        results: items,
        totalMatched: result.totalMatched ?? null,
        nextToken: result.nextToken ?? null,
        isLoading: false
      })
    } catch (err) {
      console.error('[Catalog] Search failed:', err)
      set({ isLoading: false })
    }
  },

  loadMore: async () => {
    const { activeProvider, searchParams, drawnBbox, nextToken, results } = get()
    if (!nextToken) return
    set({ isLoading: true })
    try {
      const params = {
        ...searchParams,
        provider: activeProvider,
        bbox: drawnBbox || undefined,
        nextToken
      } as StacSearchParams
      const result = await window.api.catalog.search(params)
      const items: StacItem[] = result.items.map(r => ({
        id: r.id,
        collection: r.collection,
        provider: r.provider,
        geometry: JSON.parse(r.geometry),
        bbox: r.bbox ? JSON.parse(r.bbox) : [],
        properties: JSON.parse(r.properties),
        assets: JSON.parse(r.assets)
      }))
      set({
        results: [...results, ...items],
        nextToken: result.nextToken ?? null,
        isLoading: false
      })
    } catch (err) {
      console.error('[Catalog] Load more failed:', err)
      set({ isLoading: false })
    }
  },

  loadSearchHistory: async () => {
    try {
      const history = await window.api.catalog.getSearchHistory()
      set({ searchHistory: history })
    } catch (err) {
      console.error('[Catalog] Failed to load search history:', err)
    }
  },

  clearResults: () => set({ results: [], selectedItem: null, nextToken: null, totalMatched: null })
}))
