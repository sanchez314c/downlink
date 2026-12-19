import { create } from 'zustand'
import type { TimeRange, TimeSeriesPoint, TimeSeriesResult, MetricMeta, CorrelationResult } from '../types/analytics'

const RANGE_MS: Record<TimeRange, number> = {
  '1h': 3_600_000,
  '6h': 21_600_000,
  '24h': 86_400_000,
  '7d': 604_800_000,
  '30d': 2_592_000_000
}

export function rangeToBounds(range: TimeRange): { start_ts: number; end_ts: number } {
  const end_ts = Date.now()
  return { start_ts: end_ts - RANGE_MS[range], end_ts }
}

export function intervalForRange(range: TimeRange): number | undefined {
  switch (range) {
    case '1h':
    case '6h':
    case '24h':
      return undefined
    case '7d':
      return 300
    case '30d':
      return 900
  }
}

function randNormal(mean: number, std: number): number {
  let u = 0
  let v = 0
  while (u === 0) u = Math.random()
  while (v === 0) v = Math.random()
  return mean + std * Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v)
}

export function buildDemoPoints(): TimeSeriesPoint[] {
  const points: TimeSeriesPoint[] = []
  const now = Date.now()
  const minuteMs = 60_000
  for (let i = 0; i < 1440; i++) {
    const t = i
    const ts = now - (1439 - i) * minuteMs
    points.push({ metric: 'sat.altitude.iss', ts, value: 408 + Math.sin(t / 60) * 2 })
    points.push({ metric: 'sat.velocity.iss', ts, value: 7.66 + Math.sin(t / 60) * 0.01 })
    points.push({ metric: 'kp.index', ts, value: Math.max(0, Math.min(9, randNormal(3, 1.5))) })
    points.push({ metric: 'quake.count.hourly', ts, value: Math.floor(Math.random() * 6) })
  }
  return points
}

const DEMO_METRICS = ['sat.altitude.iss', 'sat.velocity.iss', 'kp.index', 'quake.count.hourly']

interface AnalyticsState {
  metrics: MetricMeta[]
  selectedMetric: string | null
  queryResult: TimeSeriesResult | null
  timeRange: TimeRange
  correlationResult: CorrelationResult | null
  suggestedPair: { a: string; b: string } | null
  isLoadingMetrics: boolean
  isQuerying: boolean
  isSeeding: boolean
  isCorrelating: boolean
  error: string | null

  loadMetrics: () => Promise<void>
  selectMetric: (metric: string) => Promise<void>
  setTimeRange: (range: TimeRange) => Promise<void>
  querySelected: () => Promise<void>
  seedDemoData: () => Promise<number>
  computeCorrelation: (metricA: string, metricB: string, windowSec: number) => Promise<void>
  suggestCorrelationPair: (a: string, b: string) => void
  clearSelection: () => void
  clearError: () => void
}

export const useAnalyticsStore = create<AnalyticsState>()((set, get) => ({
  metrics: [],
  selectedMetric: null,
  queryResult: null,
  timeRange: '24h',
  correlationResult: null,
  suggestedPair: null,
  isLoadingMetrics: false,
  isQuerying: false,
  isSeeding: false,
  isCorrelating: false,
  error: null,

  loadMetrics: async () => {
    set({ isLoadingMetrics: true, error: null })
    try {
      const raw = await window.api.analytics.listMetrics()
      set({ metrics: raw, isLoadingMetrics: false })
    } catch (err) {
      console.error('[Analytics] listMetrics failed:', err)
      set({ isLoadingMetrics: false, error: err instanceof Error ? err.message : 'Failed to load metrics' })
    }
  },

  selectMetric: async (metric) => {
    set({ selectedMetric: metric })
    await get().querySelected()
  },

  setTimeRange: async (range) => {
    set({ timeRange: range })
    if (get().selectedMetric) {
      await get().querySelected()
    }
  },

  querySelected: async () => {
    const { selectedMetric, timeRange } = get()
    if (!selectedMetric) return
    const { start_ts, end_ts } = rangeToBounds(timeRange)
    const interval_sec = intervalForRange(timeRange)
    set({ isQuerying: true, error: null })
    try {
      type Q = Parameters<typeof window.api.analytics.query>[0]
      const q: Q = { metric: selectedMetric, start_ts, end_ts }
      if (interval_sec !== undefined) {
        q.interval_sec = interval_sec
        q.agg = 'avg'
      }
      const result = await window.api.analytics.query(q)
      set({ queryResult: result, isQuerying: false })
    } catch (err) {
      console.error('[Analytics] query failed:', err)
      set({ isQuerying: false, error: err instanceof Error ? err.message : 'Query failed' })
    }
  },

  seedDemoData: async () => {
    set({ isSeeding: true, error: null })
    let total = 0
    try {
      const points = buildDemoPoints()
      for (const name of DEMO_METRICS) {
        const batch = points.filter((p) => p.metric === name)
        const n = await window.api.analytics.ingest(batch)
        total += n
      }
      set({ isSeeding: false })
      await get().loadMetrics()
    } catch (err) {
      console.error('[Analytics] seed failed:', err)
      set({ isSeeding: false, error: err instanceof Error ? err.message : 'Seed failed' })
    }
    return total
  },

  computeCorrelation: async (metricA, metricB, windowSec) => {
    if (!metricA || !metricB || metricA === metricB) return
    const { start_ts, end_ts } = rangeToBounds(get().timeRange)
    set({ isCorrelating: true, error: null })
    try {
      const result = await window.api.analytics.correlate(metricA, metricB, start_ts, end_ts, windowSec * 1000)
      set({ correlationResult: result, isCorrelating: false })
    } catch (err) {
      console.error('[Analytics] correlate failed:', err)
      set({ isCorrelating: false, error: err instanceof Error ? err.message : 'Correlation failed' })
    }
  },

  suggestCorrelationPair: (a, b) => set({ suggestedPair: { a, b } }),

  clearSelection: () => set({ selectedMetric: null, queryResult: null }),

  clearError: () => set({ error: null })
}))
