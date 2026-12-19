export type {
  KpPointRecord as KpPoint,
  SolarFlareRecord as SolarFlare,
  CmeEventRecord as CmeEvent,
  SolarWindRecord as SolarWind,
  SolarRegionRecord as SolarRegion,
  SpaceWeatherEventRecord as SpaceWeatherEvent,
  NeoRecord as Neo,
  MeteorShowerRecord as MeteorShower,
  ExoplanetRecord as Exoplanet,
  AuroraForecastRecord as AuroraForecast
} from '../../../preload/types.js'

import type {
  KpPointRecord,
  SolarFlareRecord,
  CmeEventRecord,
  SolarWindRecord,
  SolarRegionRecord,
  SpaceWeatherEventRecord,
  NeoRecord,
  MeteorShowerRecord,
  ExoplanetRecord,
  AuroraForecastRecord
} from '../../../preload/types.js'

export type SkyTab = 'spaceweather' | 'neo' | 'meteors' | 'exoplanets' | 'aurora'

export type SkySeverity = 'info' | 'advisory' | 'warning' | 'critical'

export type SkySelectionKey =
  | { kind: 'alert'; id: number }
  | { kind: 'flare'; ts: number }
  | { kind: 'cme'; id: string }
  | { kind: 'neo'; id: string }
  | { kind: 'shower'; id: string }
  | { kind: 'exo'; planetName: string }

export interface SkyLoadedTabs {
  spaceweather: boolean
  neo: boolean
  meteors: boolean
  exoplanets: boolean
  aurora: boolean
}

export interface SkyLoadingFlags {
  spaceweather: boolean
  neo: boolean
  meteors: boolean
  exoplanets: boolean
  aurora: boolean
}

export const SEVERITY_COLORS: Record<SkySeverity, string> = {
  info: '#06b6d4',
  advisory: '#f59e0b',
  warning: '#f97316',
  critical: '#ef4444'
}

export function severityFromString(value: string | null | undefined): SkySeverity | null {
  if (!value) return null
  const lower = value.toLowerCase()
  if (lower === 'info' || lower === 'minor') return 'info'
  if (lower === 'advisory' || lower === 'moderate' || lower === 'watch') return 'advisory'
  if (lower === 'warning' || lower === 'strong') return 'warning'
  if (lower === 'critical' || lower === 'extreme' || lower === 'severe') return 'critical'
  return null
}

export function kpColor(kp: number): string {
  if (kp < 4) return '#22c55e'
  if (kp < 5) return '#eab308'
  if (kp < 6) return '#f97316'
  return '#ef4444'
}

export function flareColor(classLevel: string): string {
  const c = classLevel.trim().toUpperCase()
  if (c.startsWith('X')) return '#ef4444'
  if (c.startsWith('M')) return '#f97316'
  if (c.startsWith('C')) return '#eab308'
  if (c.startsWith('B')) return '#06b6d4'
  if (c.startsWith('A')) return '#22c55e'
  return '#9ca3af'
}

export function zhrColor(zhr: number): string {
  if (zhr >= 80) return '#ef4444'
  if (zhr >= 40) return '#f97316'
  if (zhr >= 15) return '#eab308'
  return '#22c55e'
}

export function formatUTC(ts: number | null | undefined): string {
  if (!ts) return '--'
  const d = new Date(ts)
  if (Number.isNaN(d.getTime())) return '--'
  const pad = (n: number) => n.toString().padStart(2, '0')
  return `${d.getUTCFullYear()}-${pad(d.getUTCMonth() + 1)}-${pad(d.getUTCDate())} ${pad(d.getUTCHours())}:${pad(d.getUTCMinutes())} UTC`
}

export function formatRelative(ts: number | null | undefined, now: number = Date.now()): string {
  if (!ts) return '--'
  const diff = ts - now
  const abs = Math.abs(diff)
  const min = 60 * 1000
  const hour = 60 * min
  const day = 24 * hour
  let body: string
  if (abs < hour) body = `${Math.max(1, Math.round(abs / min))}m`
  else if (abs < day) body = `${Math.round(abs / hour)}h`
  else body = `${Math.round(abs / day)}d`
  return diff >= 0 ? `in ${body}` : `${body} ago`
}

export type {
  KpPointRecord,
  SolarFlareRecord,
  CmeEventRecord,
  SolarWindRecord,
  SolarRegionRecord,
  SpaceWeatherEventRecord,
  NeoRecord,
  MeteorShowerRecord,
  ExoplanetRecord,
  AuroraForecastRecord
}
