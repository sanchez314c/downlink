import { create } from 'zustand'
import type {
  AlertRecord,
  AlertRuleRecord,
  AlertStatsRecord
} from '../../../preload/types'
import type {
  AlertSeverity,
  AlertSource,
  DetailView,
  SeverityFilter,
  SourceFilter
} from '../types/alerts'

interface AlertsState {
  alerts: AlertRecord[]
  rules: AlertRuleRecord[]
  stats: AlertStatsRecord | null
  unackCount: number
  flashKey: number

  filters: {
    severity: SeverityFilter
    source: SourceFilter
    unackOnly: boolean
  }

  selectedAlertId: number | null
  selectedRuleId: number | null
  detailView: DetailView

  isLoading: boolean
  isEvaluating: boolean
  error: string | null

  init: () => Promise<void>
  loadAlerts: () => Promise<void>
  loadRules: () => Promise<void>
  loadStats: () => Promise<void>
  refresh: () => Promise<void>

  setSeverityFilter: (s: SeverityFilter) => void
  setSourceFilter: (s: SourceFilter) => void
  setUnackOnly: (v: boolean) => void

  selectAlert: (id: number | null) => void
  selectRule: (id: number | null) => void
  setDetailView: (v: DetailView) => void

  ackAlert: (id: number) => Promise<void>
  ackAll: () => Promise<void>
  evaluateNow: () => Promise<void>
  clearAlerts: (beforeTs?: number) => Promise<void>

  createRule: (input: Omit<AlertRuleRecord, 'id' | 'created_at' | 'last_fired'>) => Promise<void>
  updateRule: (id: number, patch: Partial<AlertRuleRecord>) => Promise<void>
  deleteRule: (id: number) => Promise<void>
  toggleRule: (id: number, enabled: boolean) => Promise<void>

  onNewAlerts: () => void
  getFilteredAlerts: () => AlertRecord[]
}

const emptyStats: AlertStatsRecord = {
  total: 0,
  unack: 0,
  by_severity: { info: 0, advisory: 0, warning: 0, critical: 0 },
  by_source: {
    seismic: 0,
    spaceweather: 0,
    fire: 0,
    ais: 0,
    aircraft: 0,
    satellite: 0,
    mission: 0,
    system: 0
  },
  last24h: 0
}

export const useAlertsStore = create<AlertsState>()((set, get) => ({
  alerts: [],
  rules: [],
  stats: null,
  unackCount: 0,
  flashKey: 0,

  filters: {
    severity: 'all',
    source: 'all',
    unackOnly: false
  },

  selectedAlertId: null,
  selectedRuleId: null,
  detailView: 'rules',

  isLoading: false,
  isEvaluating: false,
  error: null,

  init: async () => {
    set({ isLoading: true, error: null })
    try {
      await window.api.alerts.ensureDefaults()
      await get().refresh()
    } catch (err) {
      console.error('[Alerts] init failed:', err)
      set({
        error: err instanceof Error ? err.message : 'init failed',
        isLoading: false
      })
    }
  },

  loadAlerts: async () => {
    try {
      const alerts = await window.api.alerts.get(500)
      set({
        alerts,
        unackCount: alerts.filter(a => !a.acknowledged).length
      })
    } catch (err) {
      console.error('[Alerts] loadAlerts failed:', err)
      set({ error: err instanceof Error ? err.message : 'load failed' })
    }
  },

  loadRules: async () => {
    try {
      const rules = await window.api.alerts.getRules()
      set({ rules })
    } catch (err) {
      console.error('[Alerts] loadRules failed:', err)
    }
  },

  loadStats: async () => {
    try {
      const stats = await window.api.alerts.stats()
      set({ stats })
    } catch (err) {
      console.error('[Alerts] loadStats failed:', err)
    }
  },

  refresh: async () => {
    set({ isLoading: true })
    try {
      await Promise.all([
        get().loadAlerts(),
        get().loadRules(),
        get().loadStats()
      ])
    } finally {
      set({ isLoading: false })
    }
  },

  setSeverityFilter: (s) => set((st) => ({ filters: { ...st.filters, severity: s } })),
  setSourceFilter: (s) => set((st) => ({ filters: { ...st.filters, source: s } })),
  setUnackOnly: (v) => set((st) => ({ filters: { ...st.filters, unackOnly: v } })),

  selectAlert: (id) => {
    if (id == null) {
      set({ selectedAlertId: null })
      return
    }
    set({ selectedAlertId: id, detailView: 'alert' })
  },

  selectRule: (id) => set({ selectedRuleId: id, detailView: 'rules' }),

  setDetailView: (v) => set({ detailView: v }),

  ackAlert: async (id) => {
    set((s) => ({
      alerts: s.alerts.map(a => (a.id === id ? { ...a, acknowledged: true } : a)),
      unackCount: Math.max(0, s.unackCount - 1),
      stats: s.stats
        ? { ...s.stats, unack: Math.max(0, s.stats.unack - 1) }
        : s.stats
    }))
    try {
      await window.api.alerts.ack(id)
    } catch (err) {
      console.error('[Alerts] ack failed:', err)
      void get().loadAlerts()
      void get().loadStats()
    }
  },

  ackAll: async () => {
    set((s) => ({
      alerts: s.alerts.map(a => ({ ...a, acknowledged: true })),
      unackCount: 0,
      stats: s.stats ? { ...s.stats, unack: 0 } : s.stats
    }))
    try {
      await window.api.alerts.ackAll()
    } catch (err) {
      console.error('[Alerts] ackAll failed:', err)
      void get().refresh()
    }
  },

  evaluateNow: async () => {
    set({ isEvaluating: true, error: null })
    try {
      await window.api.alerts.evaluate()
      await get().refresh()
    } catch (err) {
      console.error('[Alerts] evaluate failed:', err)
      set({
        error: err instanceof Error ? err.message : 'evaluate failed'
      })
    } finally {
      set({ isEvaluating: false })
    }
  },

  clearAlerts: async (beforeTs) => {
    try {
      await window.api.alerts.clear(beforeTs)
      await get().refresh()
    } catch (err) {
      console.error('[Alerts] clear failed:', err)
    }
  },

  createRule: async (input) => {
    try {
      await window.api.alerts.createRule(input)
      await get().loadRules()
    } catch (err) {
      console.error('[Alerts] createRule failed:', err)
      set({
        error: err instanceof Error ? err.message : 'createRule failed'
      })
    }
  },

  updateRule: async (id, patch) => {
    set((s) => ({
      rules: s.rules.map(r => (r.id === id ? { ...r, ...patch } : r))
    }))
    try {
      await window.api.alerts.updateRule(id, patch)
      await get().loadRules()
    } catch (err) {
      console.error('[Alerts] updateRule failed:', err)
      void get().loadRules()
    }
  },

  deleteRule: async (id) => {
    const prev = get().rules
    set((s) => ({
      rules: s.rules.filter(r => r.id !== id),
      selectedRuleId: s.selectedRuleId === id ? null : s.selectedRuleId
    }))
    try {
      await window.api.alerts.deleteRule(id)
    } catch (err) {
      console.error('[Alerts] deleteRule failed:', err)
      set({ rules: prev })
    }
  },

  toggleRule: async (id, enabled) => {
    await get().updateRule(id, { enabled })
  },

  onNewAlerts: () => {
    set((s) => ({ flashKey: s.flashKey + 1 }))
    void get().refresh()
  },

  getFilteredAlerts: () => {
    const { alerts, filters } = get()
    return alerts
      .filter(a => filters.severity === 'all' || a.severity === filters.severity)
      .filter(a => filters.source === 'all' || a.source === filters.source)
      .filter(a => !filters.unackOnly || !a.acknowledged)
      .slice()
      .sort((a, b) => b.ts - a.ts)
  }
}))

export function severityCount(
  stats: AlertStatsRecord | null,
  sev: AlertSeverity
): number {
  return stats?.by_severity[sev] ?? 0
}

export function sourceCount(
  stats: AlertStatsRecord | null,
  src: AlertSource
): number {
  return stats?.by_source[src] ?? 0
}

export { emptyStats }
