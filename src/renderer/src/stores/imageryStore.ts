import { create } from 'zustand'
import type { ImageryLayer, DownloadJob, BandConfig, StretchConfig, CogMetadata } from '../types/imagery'

interface ImageryState {
  layers: ImageryLayer[]
  selectedLayerId: string | null
  downloads: DownloadJob[]
  isLoadingCog: boolean

  addLayer: (url: string, name?: string, stacItemId?: string) => Promise<void>
  removeLayer: (layerId: string) => void
  selectLayer: (layerId: string | null) => void
  toggleLayerVisibility: (layerId: string) => void
  setLayerOpacity: (layerId: string, opacity: number) => void
  setLayerBands: (layerId: string, bands: BandConfig) => void
  setLayerStretch: (layerId: string, stretch: StretchConfig) => void
  moveLayer: (layerId: string, direction: 'up' | 'down') => void
  queueDownload: (stacItemId: string, assetKey: string, url: string) => Promise<void>
  cancelDownload: (jobId: number) => Promise<void>
  loadDownloads: () => Promise<void>
  updateDownloadProgress: (job: DownloadJob) => void
  getSelectedLayer: () => ImageryLayer | null
}

let layerCounter = 0

export const useImageryStore = create<ImageryState>()((set, get) => ({
  layers: [],
  selectedLayerId: null,
  downloads: [],
  isLoadingCog: false,

  addLayer: async (url, name, stacItemId) => {
    const id = `layer-${++layerCounter}`
    set({ isLoadingCog: true })
    try {
      const raw = await window.api.imagery.loadCog(url)
      const metadata: CogMetadata = {
        url: raw.url,
        width: raw.width,
        height: raw.height,
        bandCount: raw.bandCount,
        dataType: raw.dataType,
        noDataValue: raw.noDataValue,
        bbox: raw.bbox,
        crs: raw.crs,
        overviewCount: 0
      }
      const layer: ImageryLayer = {
        id,
        name: name || `Layer ${layerCounter}`,
        url,
        metadata,
        bandConfig: { red: 4, green: 3, blue: 2 },
        stretch: { type: 'percentile', percentileLow: 2, percentileHigh: 98 },
        opacity: 1,
        visible: true,
        stacItemId
      }
      set((s) => ({
        layers: [...s.layers, layer],
        selectedLayerId: id,
        isLoadingCog: false
      }))
    } catch (err) {
      console.error('[Imagery] Failed to load COG:', err)
      set({ isLoadingCog: false })
    }
  },

  removeLayer: (layerId) => set((s) => ({
    layers: s.layers.filter(l => l.id !== layerId),
    selectedLayerId: s.selectedLayerId === layerId ? null : s.selectedLayerId
  })),

  selectLayer: (layerId) => set({ selectedLayerId: layerId }),

  toggleLayerVisibility: (layerId) => set((s) => ({
    layers: s.layers.map(l => l.id === layerId ? { ...l, visible: !l.visible } : l)
  })),

  setLayerOpacity: (layerId, opacity) => set((s) => ({
    layers: s.layers.map(l => l.id === layerId ? { ...l, opacity } : l)
  })),

  setLayerBands: (layerId, bands) => set((s) => ({
    layers: s.layers.map(l => l.id === layerId ? { ...l, bandConfig: bands } : l)
  })),

  setLayerStretch: (layerId, stretch) => set((s) => ({
    layers: s.layers.map(l => l.id === layerId ? { ...l, stretch } : l)
  })),

  moveLayer: (layerId, direction) => set((s) => {
    const idx = s.layers.findIndex(l => l.id === layerId)
    if (idx < 0) return s
    const newIdx = direction === 'up' ? idx - 1 : idx + 1
    if (newIdx < 0 || newIdx >= s.layers.length) return s
    const layers = [...s.layers]
    const tmp = layers[idx]
    layers[idx] = layers[newIdx]
    layers[newIdx] = tmp
    return { layers }
  }),

  queueDownload: async (stacItemId, assetKey, url) => {
    try {
      await window.api.imagery.download(stacItemId, assetKey, url)
      get().loadDownloads()
    } catch (err) {
      console.error('[Imagery] Download failed:', err)
    }
  },

  cancelDownload: async (jobId) => {
    try {
      await window.api.imagery.cancelDownload(jobId)
      get().loadDownloads()
    } catch (err) {
      console.error('[Imagery] Cancel download failed:', err)
    }
  },

  loadDownloads: async () => {
    try {
      const raw = await window.api.imagery.getDownloads()
      const downloads: DownloadJob[] = raw.map(d => ({
        id: d.id,
        stacItemId: d.stacItemId,
        assetKey: d.assetKey,
        url: d.url,
        localPath: d.localPath,
        fileSize: d.fileSize,
        status: d.status as DownloadJob['status'],
        progress: d.progress,
        error: d.error,
        createdAt: d.createdAt,
        completedAt: d.completedAt
      }))
      set({ downloads })
    } catch (err) {
      console.error('[Imagery] Failed to load downloads:', err)
    }
  },

  updateDownloadProgress: (job) => set((s) => ({
    downloads: s.downloads.map(d => d.id === job.id ? job : d)
  })),

  getSelectedLayer: () => {
    const { layers, selectedLayerId } = get()
    return layers.find(l => l.id === selectedLayerId) || null
  }
}))
