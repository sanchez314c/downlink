import type {
  AlertSeverity as AlertSeverityPreload,
  AlertSource as AlertSourcePreload,
  AlertRecord,
  AlertRuleRecord,
  AlertStatsRecord
} from '../../../preload/types'

export type AlertSeverity = AlertSeverityPreload
export type AlertSource = AlertSourcePreload
export type Alert = AlertRecord
export type AlertRule = AlertRuleRecord
export type AlertStats = AlertStatsRecord

export type SeverityFilter = AlertSeverity | 'all'
export type SourceFilter = AlertSource | 'all'
export type DetailView = 'alert' | 'rules'

export const SEVERITY_LEVELS: AlertSeverity[] = ['info', 'advisory', 'warning', 'critical']

export const SEVERITY_COLORS: Record<AlertSeverity, string> = {
  info: '#06b6d4',
  advisory: '#f59e0b',
  warning: '#f97316',
  critical: '#ef4444'
}

export const SEVERITY_LABELS: Record<AlertSeverity, string> = {
  info: 'Info',
  advisory: 'Advisory',
  warning: 'Warning',
  critical: 'Critical'
}

export const SOURCE_COLORS: Record<AlertSource, string> = {
  seismic: '#f97316',
  spaceweather: '#a855f7',
  fire: '#ef4444',
  ais: '#06b6d4',
  aircraft: '#3b82f6',
  satellite: '#10b981',
  mission: '#eab308',
  system: '#6b7280'
}

export const SOURCE_LABELS: Record<AlertSource, string> = {
  seismic: 'Seismic',
  spaceweather: 'Space Wx',
  fire: 'Fire',
  ais: 'AIS',
  aircraft: 'Aircraft',
  satellite: 'Satellite',
  mission: 'Mission',
  system: 'System'
}

export const ALL_SOURCES: AlertSource[] = [
  'seismic',
  'spaceweather',
  'fire',
  'ais',
  'aircraft',
  'satellite',
  'mission',
  'system'
]

export function severityRank(s: AlertSeverity): number {
  return SEVERITY_LEVELS.indexOf(s)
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

export interface AlertGeometry {
  type: string
  coordinates: number[] | number[][]
  [k: string]: unknown
}

export function parseGeometry(geom: string | null): AlertGeometry | null {
  if (!geom) return null
  try {
    const parsed = JSON.parse(geom)
    if (parsed && typeof parsed === 'object' && typeof parsed.type === 'string') {
      return parsed as AlertGeometry
    }
    return null
  } catch {
    return null
  }
}

export function geometryCoords(geom: string | null): { lat: number; lon: number } | null {
  const g = parseGeometry(geom)
  if (!g || g.type !== 'Point' || !Array.isArray(g.coordinates) || g.coordinates.length < 2) return null
  const [lon, lat] = g.coordinates
  if (typeof lon !== 'number' || typeof lat !== 'number') return null
  return { lat, lon }
}
