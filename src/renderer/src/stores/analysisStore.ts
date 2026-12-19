import { create } from 'zustand'
import type { SpectralIndex, AnalysisResult, HistogramData, ZonalStats, AnalysisSession, ColormapName } from '../types/analysis'
import { SPECTRAL_INDICES } from '../types/analysis'

interface AnalysisState {
  indices: SpectralIndex[]
  selectedIndexId: string | null
  customExpression: string
  colormap: ColormapName
  valueRange: [number, number]
  sourceCogUrl: string | null
  sourceStacItemId: string | null

  result: AnalysisResult | null
  histogram: HistogramData | null
  zonalStats: ZonalStats | null
  sessions: AnalysisSession[]

  isComputing: boolean
  isLoadingHistory: boolean

  setSelectedIndex: (indexId: string | null) => void
  setCustomExpression: (expr: string) => void
  setColormap: (cmap: ColormapName) => void
  setValueRange: (range: [number, number]) => void
  setSource: (cogUrl: string, stacItemId?: string) => void

  computeIndex: () => Promise<void>
  computeExpression: () => Promise<void>
  loadHistogram: (band: number) => Promise<void>
  computeZonalStats: (band: number, geometry: string) => Promise<void>

  saveSession: (name: string) => Promise<void>
  loadSessions: () => Promise<void>
  clearResult: () => void
}

export const useAnalysisStore = create<AnalysisState>()((set, get) => ({
  indices: SPECTRAL_INDICES,
  selectedIndexId: 'ndvi',
  customExpression: '',
  colormap: 'viridis',
  valueRange: [-1, 1],
  sourceCogUrl: null,
  sourceStacItemId: null,

  result: null,
  histogram: null,
  zonalStats: null,
  sessions: [],

  isComputing: false,
  isLoadingHistory: false,

  setSelectedIndex: (indexId) => {
    const idx = SPECTRAL_INDICES.find(i => i.id === indexId)
    set({
      selectedIndexId: indexId,
      valueRange: idx ? idx.valueRange : [-1, 1]
    })
  },

  setCustomExpression: (expr) => set({ customExpression: expr, selectedIndexId: null }),
  setColormap: (cmap) => set({ colormap: cmap }),
  setValueRange: (range) => set({ valueRange: range }),

  setSource: (cogUrl, stacItemId) => set({
    sourceCogUrl: cogUrl,
    sourceStacItemId: stacItemId || null,
    result: null,
    histogram: null,
    zonalStats: null
  }),

  computeIndex: async () => {
    const { sourceCogUrl, selectedIndexId } = get()
    if (!sourceCogUrl || !selectedIndexId) return
    set({ isComputing: true, result: null })
    try {
      const raw = await window.api.analysis.computeIndex(sourceCogUrl, selectedIndexId)
      const result: AnalysisResult = {
        width: raw.width,
        height: raw.height,
        data: new Float32Array(raw.data),
        bbox: raw.bbox,
        stats: raw.stats,
        noDataValue: raw.noDataValue
      }
      set({ result, isComputing: false, valueRange: [result.stats.min, result.stats.max] })
    } catch (err) {
      console.error('[Analysis] Compute index failed:', err)
      set({ isComputing: false })
    }
  },

  computeExpression: async () => {
    const { sourceCogUrl, customExpression } = get()
    if (!sourceCogUrl || !customExpression) return
    set({ isComputing: true, result: null })
    try {
      const raw = await window.api.analysis.computeExpression(sourceCogUrl, customExpression)
      const result: AnalysisResult = {
        width: raw.width,
        height: raw.height,
        data: new Float32Array(raw.data),
        bbox: raw.bbox,
        stats: raw.stats,
        noDataValue: raw.noDataValue
      }
      set({ result, isComputing: false, valueRange: [result.stats.min, result.stats.max] })
    } catch (err) {
      console.error('[Analysis] Compute expression failed:', err)
      set({ isComputing: false })
    }
  },

  loadHistogram: async (band) => {
    const { sourceCogUrl } = get()
    if (!sourceCogUrl) return
    try {
      const raw = await window.api.analysis.getHistogram(sourceCogUrl, band)
      set({ histogram: raw })
    } catch (err) {
      console.error('[Analysis] Histogram failed:', err)
    }
  },

  computeZonalStats: async (band, geometry) => {
    const { sourceCogUrl } = get()
    if (!sourceCogUrl) return
    try {
      const raw = await window.api.analysis.getZonalStats(sourceCogUrl, band, geometry)
      set({ zonalStats: raw })
    } catch (err) {
      console.error('[Analysis] Zonal stats failed:', err)
    }
  },

  saveSession: async (name) => {
    const { sourceStacItemId, sourceCogUrl, selectedIndexId, customExpression, colormap, result } = get()
    try {
      await window.api.analysis.saveSession({
        name,
        stacItemId: sourceStacItemId,
        sourcePath: sourceCogUrl,
        indexType: selectedIndexId,
        bandExpression: customExpression || null,
        colormap,
        resultStats: result ? JSON.stringify(result.stats) : null
      })
      get().loadSessions()
    } catch (err) {
      console.error('[Analysis] Save session failed:', err)
    }
  },

  loadSessions: async () => {
    set({ isLoadingHistory: true })
    try {
      const sessions = await window.api.analysis.getSessions()
      set({ sessions, isLoadingHistory: false })
    } catch (err) {
      console.error('[Analysis] Load sessions failed:', err)
      set({ isLoadingHistory: false })
    }
  },

  clearResult: () => set({ result: null, histogram: null, zonalStats: null })
}))
