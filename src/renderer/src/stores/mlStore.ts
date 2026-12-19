import { create } from 'zustand'
import type { InferenceResultRecord } from '../../../preload/types'
import type { SavedInference, MlModelId, ModelCatalogEntry } from '../types/ml'
import { MODEL_CATALOG, getCatalogEntry } from '../types/ml'

export interface CurrentMlJob {
  modelId: MlModelId
  modelName: string
  accent: string
  startedAt: number
}

export type InferenceValues = Record<string, string>

interface MlState {
  models: ModelCatalogEntry[]
  recentInferences: SavedInference[]
  selectedInferenceId: number | null
  running: boolean
  currentJob: CurrentMlJob | null
  error: string | null

  loadRecent: () => Promise<void>
  selectInference: (id: number | null) => void
  runInference: (modelId: MlModelId, values: InferenceValues) => Promise<SavedInference | null>
  deleteInference: (id: number) => Promise<void>
  clearError: () => void
  getSelectedInference: () => SavedInference | null
}

export const useMlStore = create<MlState>()((set, get) => ({
  models: MODEL_CATALOG,
  recentInferences: [],
  selectedInferenceId: null,
  running: false,
  currentJob: null,
  error: null,

  loadRecent: async () => {
    try {
      const rows = await window.api.ml.getRecent(50)
      const sorted = [...rows].sort((a, b) => b.created_at - a.created_at)
      set((s) => ({
        recentInferences: sorted,
        selectedInferenceId:
          s.selectedInferenceId != null && sorted.some(r => r.id === s.selectedInferenceId)
            ? s.selectedInferenceId
            : sorted[0]?.id ?? null
      }))
    } catch (err) {
      console.error('[ML] Failed to load recent inferences:', err)
      set({ error: err instanceof Error ? err.message : String(err) })
    }
  },

  selectInference: (id) => set({ selectedInferenceId: id }),

  runInference: async (modelId, values) => {
    const entry = getCatalogEntry(modelId)
    set({
      running: true,
      error: null,
      currentJob: {
        modelId,
        modelName: entry.name,
        accent: entry.accent,
        startedAt: Date.now()
      }
    })
    try {
      let result: InferenceResultRecord
      if (modelId === 'ship-detector') {
        const url = values.url ?? ''
        const bandStr = values.band
        const band = bandStr !== undefined && bandStr !== '' ? Number(bandStr) : undefined
        result = await window.api.ml.detectShips(url, band)
      } else if (modelId === 'cloud-segment') {
        const url = values.url ?? ''
        result = await window.api.ml.cloudSegment(
          url,
          Number(values.blueBand),
          Number(values.redBand),
          Number(values.nirBand)
        )
      } else if (modelId === 'thermal-anomaly') {
        const url = values.url ?? ''
        result = await window.api.ml.thermalAnomaly(url, Number(values.tirBand))
      } else {
        const urlBefore = values.urlBefore ?? ''
        const urlAfter = values.urlAfter ?? ''
        result = await window.api.ml.changeDetection(urlBefore, urlAfter, Number(values.band))
      }

      await get().loadRecent()
      const fresh = get().recentInferences
      const match = fresh.find(r =>
        r.model_name === result.model_name &&
        r.source_url === result.source_url &&
        r.process_ms === result.process_ms
      )
      const selectedId = match?.id ?? fresh[0]?.id ?? null
      set({ selectedInferenceId: selectedId, running: false, currentJob: null })
      return match ?? fresh[0] ?? null
    } catch (err) {
      console.error('[ML] Inference failed:', err)
      set({
        running: false,
        currentJob: null,
        error: err instanceof Error ? err.message : String(err)
      })
      return null
    }
  },

  deleteInference: async (id) => {
    try {
      await window.api.ml.delete(id)
      set((s) => ({
        recentInferences: s.recentInferences.filter(r => r.id !== id),
        selectedInferenceId: s.selectedInferenceId === id ? null : s.selectedInferenceId
      }))
      await get().loadRecent()
    } catch (err) {
      console.error('[ML] Failed to delete inference:', err)
      set({ error: err instanceof Error ? err.message : String(err) })
    }
  },

  clearError: () => set({ error: null }),

  getSelectedInference: () => {
    const { recentInferences, selectedInferenceId } = get()
    if (selectedInferenceId == null) return null
    return recentInferences.find(r => r.id === selectedInferenceId) ?? null
  }
}))
