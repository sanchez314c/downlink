import type {
  MissionTaskRecord,
  CoverageWindowRecord,
  LinkBudgetRecord,
  SensorFootprintRecord
} from '../../../preload/types.js'

export type MissionTask = MissionTaskRecord
export type CoverageWindow = CoverageWindowRecord
export type LinkBudget = LinkBudgetRecord
export type SensorFootprint = SensorFootprintRecord

export type MissionSubView = 'tasks' | 'coverage' | 'link' | 'footprint'

export type MissionStatus = 'pending' | 'active' | 'done' | 'failed'

export type LinkBand = 'S' | 'X' | 'Ku' | 'Ka'

export interface SavedLinkSummary {
  id: number
  name: string
  norad_id: number | null
  band: string
  margin_db: number
  created_at: number
}

export const STATUS_COLORS: Record<MissionStatus, string> = {
  pending: '#f59e0b',
  active: '#06b6d4',
  done: '#22c55e',
  failed: '#ef4444'
}

export const BAND_TYPICAL_FREQ_GHZ: Record<LinkBand, number> = {
  S: 2.2,
  X: 8.4,
  Ku: 14,
  Ka: 27
}

export const BAND_OPTIONS: LinkBand[] = ['S', 'X', 'Ku', 'Ka']

export interface AOIBBox {
  type: 'bbox'
  west: number
  south: number
  east: number
  north: number
}

export interface AOICircle {
  type: 'circle'
  lat: number
  lon: number
  radius_km: number
}

export type AOI = AOIBBox | AOICircle

export function parseAOI(raw: string | null | undefined): AOI | null {
  if (!raw) return null
  try {
    const obj = JSON.parse(raw) as Record<string, unknown>
    if (
      obj.type === 'bbox' &&
      typeof obj.west === 'number' &&
      typeof obj.south === 'number' &&
      typeof obj.east === 'number' &&
      typeof obj.north === 'number'
    ) {
      return {
        type: 'bbox',
        west: obj.west,
        south: obj.south,
        east: obj.east,
        north: obj.north
      }
    }
    if (
      obj.type === 'circle' &&
      typeof obj.lat === 'number' &&
      typeof obj.lon === 'number' &&
      typeof obj.radius_km === 'number'
    ) {
      return {
        type: 'circle',
        lat: obj.lat,
        lon: obj.lon,
        radius_km: obj.radius_km
      }
    }
    return null
  } catch {
    return null
  }
}

export function serializeAOI(aoi: AOI): string {
  return JSON.stringify(aoi)
}

export function aoiCenter(aoi: AOI): { lat: number; lon: number } {
  if (aoi.type === 'bbox') {
    return { lat: (aoi.south + aoi.north) / 2, lon: (aoi.west + aoi.east) / 2 }
  }
  return { lat: aoi.lat, lon: aoi.lon }
}

export function aoiLabel(aoi: AOI | null): string {
  if (!aoi) return 'no AOI'
  if (aoi.type === 'bbox') {
    return `${aoi.south.toFixed(1)},${aoi.west.toFixed(1)} to ${aoi.north.toFixed(1)},${aoi.east.toFixed(1)}`
  }
  return `${aoi.lat.toFixed(2)},${aoi.lon.toFixed(2)} r${aoi.radius_km.toFixed(0)}km`
}

export function statusFromString(s: string | null | undefined): MissionStatus {
  const v = (s || 'pending').toLowerCase()
  if (v === 'active' || v === 'in_progress' || v === 'running') return 'active'
  if (v === 'done' || v === 'complete' || v === 'completed') return 'done'
  if (v === 'failed' || v === 'error' || v === 'cancelled') return 'failed'
  return 'pending'
}

export function marginColor(marginDb: number): string {
  if (marginDb < 0) return '#ef4444'
  if (marginDb < 3) return '#eab308'
  return '#22c55e'
}

export function elevationColor(el: number): string {
  if (el >= 60) return '#22c55e'
  if (el >= 30) return '#06b6d4'
  if (el >= 10) return '#f59e0b'
  return '#6b7280'
}

export function formatUTC(ts: number | null | undefined): string {
  if (!ts) return '--'
  const d = new Date(ts)
  if (Number.isNaN(d.getTime())) return '--'
  const pad = (n: number) => n.toString().padStart(2, '0')
  return `${d.getUTCFullYear()}-${pad(d.getUTCMonth() + 1)}-${pad(d.getUTCDate())} ${pad(d.getUTCHours())}:${pad(d.getUTCMinutes())} UTC`
}

export function formatTimeShort(ts: number): string {
  const d = new Date(ts)
  if (Number.isNaN(d.getTime())) return '--'
  const pad = (n: number) => n.toString().padStart(2, '0')
  return `${pad(d.getUTCHours())}:${pad(d.getUTCMinutes())}`
}

export function formatDuration(seconds: number): string {
  const m = Math.floor(seconds / 60)
  const s = Math.round(seconds % 60)
  return `${m}m ${s.toString().padStart(2, '0')}s`
}

export function formatDataRate(bps: number): string {
  if (bps >= 1e6) return `${(bps / 1e6).toFixed(2)} Mbps`
  if (bps >= 1e3) return `${(bps / 1e3).toFixed(2)} kbps`
  return `${bps.toFixed(0)} bps`
}
