import type { AircraftRecord } from '../../../preload/types'

export type AviationDataSource = 'opensky' | 'cache'

export interface CountryStat {
  country: string
  count: number
  avg_alt: number
}

export interface TrackPoint {
  lat: number
  lon: number
  alt: number | null
  ts: number
  heading: number | null
  velocity: number | null
}

export interface AviationFilters {
  country: string | null
  search: string
  altitudeRange: { min: number; max: number }
}

export type AltitudeBand = 'landing' | 'low' | 'mid' | 'high' | 'cruise'

export interface FilteredAircraft extends AircraftRecord {
  _band: AltitudeBand
}

export const ALTITUDE_BANDS: { band: AltitudeBand; label: string; color: string; max: number }[] = [
  { band: 'landing', label: '< 3000m', color: '#ef4444', max: 3000 },
  { band: 'low', label: '3000 - 6000m', color: '#f97316', max: 6000 },
  { band: 'mid', label: '6000 - 9000m', color: '#eab308', max: 9000 },
  { band: 'high', label: '9000 - 12000m', color: '#06b6d4', max: 12000 },
  { band: 'cruise', label: '> 12000m', color: '#22c55e', max: Number.POSITIVE_INFINITY }
]

export function altitudeBand(alt: number | null): AltitudeBand {
  const a = alt ?? 0
  for (const b of ALTITUDE_BANDS) {
    if (a < b.max) return b.band
  }
  return 'cruise'
}

export function bandColor(alt: number | null): string {
  return ALTITUDE_BANDS.find(b => altitudeBand(alt) === b.band)?.color ?? '#06b6d4'
}

export const MS_TO_KNOTS = 1.94384

export function msToKnots(ms: number | null): number | null {
  return ms === null ? null : ms * MS_TO_KNOTS
}
