import { create } from 'zustand'
import type {
  MissionTaskRecord,
  CoverageWindowRecord,
  LinkBudgetRecord,
  SensorFootprintRecord
} from '../../../preload/types.js'
import type { MissionSubView, SavedLinkSummary } from '../types/mission'

interface MissionState {
  subView: MissionSubView

  tasks: MissionTaskRecord[]
  coverageWindows: CoverageWindowRecord[]
  linkResult: LinkBudgetRecord | null
  savedLinks: SavedLinkSummary[]
  footprints: SensorFootprintRecord[]

  selectedTaskId: number | null
  selectedCoverageId: number | null
  selectedLinkId: number | null
  selectedFootprintKey: string | null

  loadingTasks: boolean
  loadingCoverage: boolean
  loadingLink: boolean
  loadingFootprint: boolean
  error: string | null

  setSubView: (v: MissionSubView) => void
  selectTask: (id: number | null) => void
  selectCoverage: (id: number | null) => void
  selectLink: (id: number | null) => void
  selectFootprint: (key: string | null) => void

  loadTasks: (status?: string) => Promise<void>
  createTask: (input: Omit<MissionTaskRecord, 'id' | 'created_at'>) => Promise<MissionTaskRecord>
  updateTask: (id: number, patch: Partial<MissionTaskRecord>) => Promise<void>
  deleteTask: (id: number) => Promise<void>
  computeCoverage: (args: {
    tleLine1: string
    tleLine2: string
    noradId: number
    observer: { lat: number; lon: number; alt: number }
    days: number
    minElevation: number
    sensor?: string
    aoiLabel?: string
  }) => Promise<CoverageWindowRecord[]>
  loadCoverage: (noradId?: number, future?: boolean) => Promise<void>
  computeLink: (params: {
    name: string
    norad_id?: number
    band: string
    frequency_ghz: number
    tx_power_dbw: number
    tx_gain_dbi: number
    rx_gain_dbi: number
    bandwidth_hz: number
    system_temp_k: number
    range_km: number
    data_rate_bps: number
    required_eb_no_db?: number
    notes?: string
  }) => Promise<LinkBudgetRecord>
  saveLink: (result: LinkBudgetRecord) => Promise<number>
  loadSavedLinks: () => Promise<void>
  computeFootprint: (params: {
    norad_id: number
    tleLine1: string
    tleLine2: string
    halfAngleDeg: number
    altitudeOffsetKm: number
  }) => Promise<SensorFootprintRecord>
  removeFootprint: (key: string) => void
  clearFootprints: () => void
  clearError: () => void
}

export const useMissionStore = create<MissionState>()((set, get) => ({
  subView: 'tasks',

  tasks: [],
  coverageWindows: [],
  linkResult: null,
  savedLinks: [],
  footprints: [],

  selectedTaskId: null,
  selectedCoverageId: null,
  selectedLinkId: null,
  selectedFootprintKey: null,

  loadingTasks: false,
  loadingCoverage: false,
  loadingLink: false,
  loadingFootprint: false,
  error: null,

  setSubView: (v) => set({ subView: v }),
  selectTask: (id) => set({ selectedTaskId: id }),
  selectCoverage: (id) => set({ selectedCoverageId: id }),
  selectLink: (id) => set({ selectedLinkId: id }),
  selectFootprint: (key) => set({ selectedFootprintKey: key }),

  loadTasks: async (status) => {
    set({ loadingTasks: true, error: null })
    try {
      const tasks = await window.api.mission.getTasks(status)
      set({ tasks, loadingTasks: false })
    } catch (err) {
      console.error('[Mission] loadTasks failed:', err)
      set({
        loadingTasks: false,
        error: err instanceof Error ? err.message : 'Failed to load tasks'
      })
    }
  },

  createTask: async (input) => {
    const task = await window.api.mission.createTask(input)
    set((s) => ({ tasks: [...s.tasks, task] }))
    return task
  },

  updateTask: async (id, patch) => {
    await window.api.mission.updateTask(id, patch)
    set((s) => ({
      tasks: s.tasks.map((t) => (t.id === id ? ({ ...t, ...patch } as MissionTaskRecord) : t))
    }))
  },

  deleteTask: async (id) => {
    await window.api.mission.deleteTask(id)
    set((s) => ({
      tasks: s.tasks.filter((t) => t.id !== id),
      selectedTaskId: s.selectedTaskId === id ? null : s.selectedTaskId
    }))
  },

  computeCoverage: async (args) => {
    set({ loadingCoverage: true, error: null })
    try {
      const windows = await window.api.mission.computeCoverage(args)
      set({ coverageWindows: windows, loadingCoverage: false })
      return windows
    } catch (err) {
      console.error('[Mission] computeCoverage failed:', err)
      set({
        loadingCoverage: false,
        error: err instanceof Error ? err.message : 'Coverage compute failed'
      })
      return []
    }
  },

  loadCoverage: async (noradId, future) => {
    set({ loadingCoverage: true, error: null })
    try {
      const windows = await window.api.mission.getCoverage(noradId, future)
      set({ coverageWindows: windows, loadingCoverage: false })
    } catch (err) {
      console.error('[Mission] loadCoverage failed:', err)
      set({
        loadingCoverage: false,
        error: err instanceof Error ? err.message : 'Failed to load coverage'
      })
    }
  },

  computeLink: async (params) => {
    set({ loadingLink: true, error: null })
    try {
      const result = await window.api.mission.computeLink(params)
      set({ linkResult: result, loadingLink: false })
      return result
    } catch (err) {
      console.error('[Mission] computeLink failed:', err)
      set({
        loadingLink: false,
        error: err instanceof Error ? err.message : 'Link compute failed'
      })
      throw err
    }
  },

  saveLink: async (result) => {
    const id = await window.api.mission.saveLink(result)
    await get().loadSavedLinks()
    return id
  },

  loadSavedLinks: async () => {
    try {
      const links = await window.api.mission.getSavedLinks()
      set({ savedLinks: links as SavedLinkSummary[] })
    } catch (err) {
      console.error('[Mission] loadSavedLinks failed:', err)
    }
  },

  computeFootprint: async (params) => {
    set({ loadingFootprint: true, error: null })
    try {
      const fp = await window.api.mission.computeFootprint(params)
      const key = `${fp.norad_id}:${fp.ts}`
      set((s) => ({
        footprints: [...s.footprints.filter((f) => `${f.norad_id}:${f.ts}` !== key), fp],
        selectedFootprintKey: key,
        loadingFootprint: false
      }))
      return fp
    } catch (err) {
      console.error('[Mission] computeFootprint failed:', err)
      set({
        loadingFootprint: false,
        error: err instanceof Error ? err.message : 'Footprint compute failed'
      })
      throw err
    }
  },

  removeFootprint: (key) =>
    set((s) => ({
      footprints: s.footprints.filter((f) => `${f.norad_id}:${f.ts}` !== key),
      selectedFootprintKey: s.selectedFootprintKey === key ? null : s.selectedFootprintKey
    })),

  clearFootprints: () => set({ footprints: [], selectedFootprintKey: null }),

  clearError: () => set({ error: null })
}))
