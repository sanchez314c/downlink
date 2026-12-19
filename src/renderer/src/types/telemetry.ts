export type TelemetryStatus = 'good' | 'bad' | 'fail' | 'unknown'

export interface TelemetryObservation {
  id: number
  noradId: number
  satName: string | null
  stationId: number
  stationName: string | null
  stationLat: number | null
  stationLon: number | null
  startTs: number
  endTs: number | null
  status: TelemetryStatus
  vettedStatus: string
  observationText: string | null
  waterfallUrl: string | null
  demodDataUrl: string | null
  payload: string | null
}

export interface TelemetrySatellite {
  noradId: number
  name: string
  names: string
  status: string
  launched: string | null
  deployed: string | null
  decayed: string | null
  telemetries: string[]
}

export interface TelemetryStation {
  id: number
  name: string
  lat: number
  lng: number
  altitude: number
  minHorizon: number
  antenna: string[]
  status: string
  lastSeen: number | null
  owner: string | null
}

export interface TelemetryPacket {
  id: number
  noradId: number
  telemetry: string
  timestamp: number
  station: { id: number; name: string; lat: number; lng: number }
  observationId: number
}

export function normalizeStatus(raw: string | null | undefined): TelemetryStatus {
  const s = (raw ?? '').toLowerCase().trim()
  if (s === 'good') return 'good'
  if (s === 'bad') return 'bad'
  if (s === 'fail' || s === 'failed' || s === 'failure') return 'fail'
  return 'unknown'
}

export function statusColor(status: TelemetryStatus): string {
  switch (status) {
    case 'good': return '#22c55e'
    case 'bad':
    case 'fail': return '#ef4444'
    default: return '#6b7280'
  }
}
