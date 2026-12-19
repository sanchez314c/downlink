import type { EarthquakeRecord, SeismicStatsRecord } from '../../../preload/types'

export type Earthquake = EarthquakeRecord
export type SeismicStats = SeismicStatsRecord

export type FeedLevel = 'significant' | 'all' | 'm45' | 'm25' | 'm1'
export type FeedPeriod = 'hour' | 'day' | 'week' | 'month'
export type MagBand = 'M2.5' | 'M4.5' | 'M5' | 'M6' | 'significant'

export interface SeismicFilters {
  minMag: number
  feedLevel: FeedLevel
  feedPeriod: FeedPeriod
}

export const FEED_LEVELS: { id: FeedLevel; label: string }[] = [
  { id: 'significant', label: 'Significant' },
  { id: 'all', label: 'All' },
  { id: 'm45', label: 'M4.5+' },
  { id: 'm25', label: 'M2.5+' },
  { id: 'm1', label: 'M1.0+' }
]

export const FEED_PERIODS: { id: FeedPeriod; label: string }[] = [
  { id: 'hour', label: '1h' },
  { id: 'day', label: '1d' },
  { id: 'week', label: '1w' },
  { id: 'month', label: '1mo' }
]

export const MAG_BANDS: { id: MagBand; label: string; minMag: number; color: string }[] = [
  { id: 'M2.5', label: 'M2.5+', minMag: 2.5, color: '#06b6d4' },
  { id: 'M4.5', label: 'M4.5+', minMag: 4.5, color: '#eab308' },
  { id: 'M5', label: 'M5+', minMag: 5, color: '#f97316' },
  { id: 'M6', label: 'M6+', minMag: 6, color: '#ef4444' },
  { id: 'significant', label: 'Significant', minMag: 0, color: '#a855f7' }
]

export const FEED_PERIOD_MS: Record<FeedPeriod, number> = {
  hour: 60 * 60 * 1000,
  day: 24 * 60 * 60 * 1000,
  week: 7 * 24 * 60 * 60 * 1000,
  month: 30 * 24 * 60 * 60 * 1000
}

export const HOUR_MS = 60 * 60 * 1000
export const DAY_MS = 24 * 60 * 60 * 1000
export const WEEK_MS = 7 * 24 * 60 * 60 * 1000

export function magnitudeColor(mag: number): string {
  if (mag >= 6) return '#ef4444'
  if (mag >= 5) return '#f97316'
  if (mag >= 4.5) return '#eab308'
  return '#06b6d4'
}

export function ageColorHex(ageMs: number): string {
  if (ageMs <= HOUR_MS) return '#ef4444'
  if (ageMs <= DAY_MS) return '#f97316'
  if (ageMs <= WEEK_MS) return '#eab308'
  return '#6b7280'
}

export function relativeTime(ts: number, now: number = Date.now()): string {
  const diff = Math.max(0, now - ts)
  const sec = Math.floor(diff / 1000)
  if (sec < 60) return `${sec}s ago`
  const min = Math.floor(sec / 60)
  if (min < 60) return `${min}m ago`
  const hr = Math.floor(min / 60)
  if (hr < 24) return `${hr}h ago`
  const day = Math.floor(hr / 24)
  if (day < 7) return `${day}d ago`
  const wk = Math.floor(day / 7)
  if (wk < 5) return `${wk}w ago`
  const mo = Math.floor(day / 30)
  if (mo < 12) return `${mo}mo ago`
  return `${Math.floor(day / 365)}y ago`
}

export function utcTime(ts: number): string {
  return new Date(ts).toISOString().replace('T', ' ').replace(/\.\d{3}Z$/, 'Z')
}

export function alertLevelColor(level: string | null): string {
  switch (level) {
    case 'green': return '#10b981'
    case 'yellow': return '#eab308'
    case 'orange': return '#f97316'
    case 'red': return '#ef4444'
    default: return '#6b7280'
  }
}

export function magnitudeTypeLabel(code: string | null): string {
  if (!code) return 'M'
  const map: Record<string, string> = {
    ml: 'Ml',
    mb: 'Mb',
    ms: 'Ms',
    mw: 'Mw',
    mwr: 'Mwr',
    mww: 'Mww',
    mwb: 'Mwb',
    md: 'Md',
    mh: 'Mh',
    mlg: 'Mlg'
  }
  return map[code.toLowerCase()] || code.toUpperCase()
}
