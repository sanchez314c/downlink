import type { AisVesselRecord, AisDensityRecord } from '../../../preload/types'

export type Vessel = AisVesselRecord
export type DensityCell = AisDensityRecord
export type MaritimeDataSource = 'aishub' | 'simulated'
export type ShipTypeFilter = 'tanker' | 'cargo' | 'passenger' | 'fishing' | 'other'

export interface MaritimeFilters {
  type: ShipTypeFilter | null
  search: string
  minSpeed: number
}

export interface VesselHistoryPoint {
  lat: number
  lon: number
  course: number | null
  speed: number | null
  ts: number
}

export const SHIP_TYPE_COLORS: Record<ShipTypeFilter, string> = {
  tanker: '#ef4444',
  cargo: '#f97316',
  passenger: '#06b6d4',
  fishing: '#eab308',
  other: '#6b7280',
}

export const SHIP_TYPE_RANGES: Record<Exclude<ShipTypeFilter, 'other'>, [number, number]> = {
  tanker: [80, 89],
  cargo: [70, 79],
  passenger: [60, 69],
  fishing: [30, 39],
}

const SHIP_TYPE_KEYS = Object.keys(SHIP_TYPE_RANGES) as Array<Exclude<ShipTypeFilter, 'other'>>

export function shipTypeCategory(code: number | null): ShipTypeFilter {
  if (code === null) return 'other'
  for (const key of SHIP_TYPE_KEYS) {
    const [lo, hi] = SHIP_TYPE_RANGES[key]
    if (code >= lo && code <= hi) return key
  }
  return 'other'
}

export function shipTypeColor(code: number | null): string {
  return SHIP_TYPE_COLORS[shipTypeCategory(code)]
}
