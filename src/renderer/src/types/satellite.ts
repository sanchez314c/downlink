export type {
  SatelliteRecord,
  PositionData,
  PassRecord,
  ObserverLocation,
  CategoryCount,
  UpcomingPass,
} from '../../../preload/types.js'

import type { SatelliteRecord, PositionData } from '../../../preload/types.js'

export const SATELLITE_CATEGORIES = [
  { id: 'Space Stations', label: 'Space Stations', color: '#f59e0b' },
  { id: 'Weather', label: 'Weather', color: '#06b6d4' },
  { id: 'Earth Observation', label: 'Earth Observation', color: '#10b981' },
  { id: 'Communications', label: 'Communications', color: '#8b5cf6' },
  { id: 'Navigation', label: 'Navigation', color: '#3b82f6' },
  { id: 'Science', label: 'Science', color: '#ec4899' },
  { id: 'Amateur', label: 'Amateur', color: '#f97316' },
  { id: 'Starlink', label: 'Starlink', color: '#6366f1' },
] as const

export type SatelliteCategory = (typeof SATELLITE_CATEGORIES)[number]['id']

export interface SatelliteWithPosition extends SatelliteRecord {
  position?: PositionData
}

export function getCategoryColor(category: string): string {
  const found = SATELLITE_CATEGORIES.find((c) => c.id === category)
  return found?.color ?? '#6b7280'
}
