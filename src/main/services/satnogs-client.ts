import { getDb } from '../db/index.js'

export interface SatnogsObservation {
  id: number
  norad_id: number
  sat_name: string | null
  station_id: number
  station_name: string | null
  station_lat: number | null
  station_lon: number | null
  start_ts: number
  end_ts: number | null
  status: string
  vetted_status: string
  observation_text: string | null
  waterfall_url: string | null
  demod_data_url: string | null
  payload: string | null
}

export interface SatnogsSatellite {
  norad_id: number
  name: string
  names: string
  status: string
  launched: string | null
  deployed: string | null
  decayed: string | null
  telemetries: string[]
}

export interface SatnogsStation {
  id: number
  name: string
  lat: number
  lng: number
  altitude: number
  min_horizon: number
  antenna: string[]
  status: string
  last_seen: number | null
  owner: string | null
}

export interface SatnogsTelemetry {
  id: number
  norad_id: number
  telemetry: string
  timestamp: number
  station: { id: number; name: string; lat: number; lng: number }
  observation_id: number
}

const SATNOGS_API = 'https://db.satnogs.org/api'

function tsFromIso(iso: string | null): number {
  if (!iso) return 0
  const t = new Date(iso + (iso.endsWith('Z') ? '' : 'Z')).getTime()
  return isNaN(t) ? 0 : t
}

function upsertObservation(o: SatnogsObservation): void {
  const db = getDb()
  db.prepare(`
    INSERT INTO telemetry_observations
      (id, norad_id, sat_name, station_id, station_name, station_lat, station_lon,
       start_ts, end_ts, status, vetted_status, observation_text, waterfall_url,
       demod_data_url, payload)
    VALUES (@id, @norad_id, @sat_name, @station_id, @station_name, @station_lat, @station_lon,
            @start_ts, @end_ts, @status, @vetted_status, @observation_text, @waterfall_url,
            @demod_data_url, @payload)
    ON CONFLICT(id) DO UPDATE SET
      norad_id=excluded.norad_id, sat_name=excluded.sat_name,
      station_id=excluded.station_id, station_name=excluded.station_name,
      station_lat=excluded.station_lat, station_lon=excluded.station_lon,
      start_ts=excluded.start_ts, end_ts=excluded.end_ts,
      status=excluded.status, vetted_status=excluded.vetted_status,
      observation_text=excluded.observation_text, waterfall_url=excluded.waterfall_url,
      demod_data_url=excluded.demod_data_url, payload=excluded.payload
  `).run(o)
}

export async function getRecentObservations(limit: number = 50, noradId?: number): Promise<SatnogsObservation[]> {
  const params = new URLSearchParams({ format: 'json' })
  if (noradId) params.set('norad', String(noradId))

  const url = `${SATNOGS_API}/observations/?${params}`
  const resp = await fetch(url, {
    headers: { 'User-Agent': 'Downlink/0.2.0' },
    signal: AbortSignal.timeout(30_000)
  })
  if (!resp.ok) throw new Error(`SatNOGS observations HTTP ${resp.status}`)

  const raw = await resp.json() as Array<Record<string, unknown>>
  const obs: SatnogsObservation[] = raw.slice(0, limit).map((r) => {
    const sat = (r.satellite || {}) as Record<string, unknown>
    const station = (r.station || {}) as Record<string, unknown>
    return {
      id: r.id as number,
      norad_id: sat.norad_cat_id as number,
      sat_name: (sat.name as string) || null,
      station_id: station.id as number,
      station_name: (station.name as string) || null,
      station_lat: (station.lat as number) ?? null,
      station_lon: (station.lng as number) ?? null,
      start_ts: tsFromIso(r.start as string),
      end_ts: tsFromIso(r.end as string) || null,
      status: (r.status as string) || 'unknown',
      vetted_status: (r.vetted_status as string) || 'unknown',
      observation_text: null,
      waterfall_url: null,
      demod_data_url: null,
      payload: null,
    }
  })

  // Persist
  for (const o of obs) {
    try { upsertObservation(o) } catch { /* skip */ }
  }

  return obs
}

export async function getObservationDetail(obsId: number): Promise<SatnogsObservation | null> {
  const url = `${SATNOGS_API}/observations/${obsId}/?format=json`
  const resp = await fetch(url, {
    headers: { 'User-Agent': 'Downlink/0.2.0' },
    signal: AbortSignal.timeout(15_000)
  })
  if (!resp.ok) return null

  const r = await resp.json() as Record<string, unknown>
  const sat = (r.satellite || {}) as Record<string, unknown>
  const station = (r.station || {}) as Record<string, unknown>
  return {
    id: r.id as number,
    norad_id: sat.norad_cat_id as number,
    sat_name: (sat.name as string) || null,
    station_id: station.id as number,
    station_name: (station.name as string) || null,
    station_lat: (station.lat as number) ?? null,
    station_lon: (station.lng as number) ?? null,
    start_ts: tsFromIso(r.start as string),
    end_ts: tsFromIso(r.end as string) || null,
    status: (r.status as string) || 'unknown',
    vetted_status: (r.vetted_status as string) || 'unknown',
    observation_text: null,
    waterfall_url: null,
    demod_data_url: null,
    payload: null,
  }
}

export async function getObservableSatellites(): Promise<SatnogsSatellite[]> {
  const url = `${SATNOGS_API}/satellites/?format=json&status=active`
  const resp = await fetch(url, {
    headers: { 'User-Agent': 'Downlink/0.2.0' },
    signal: AbortSignal.timeout(30_000)
  })
  if (!resp.ok) throw new Error(`SatNOGS satellites HTTP ${resp.status}`)

  const raw = await resp.json() as Array<Record<string, unknown>>
  return raw.map((r) => ({
    norad_id: r.norad_cat_id as number,
    name: (r.name as string) || 'unknown',
    names: (r.names as string) || '',
    status: (r.status as string) || 'unknown',
    launched: (r.launch as string) || null,
    deployed: (r.deployed as string) || null,
    decayed: (r.decayed as string) || null,
    telemetries: Array.isArray(r.telemetries) ? (r.telemetries as string[]) : [],
  }))
}

export async function getGroundStations(known: boolean = true): Promise<SatnogsStation[]> {
  const url = `${SATNOGS_API}/stations/?format=json${known ? '&known' : ''}`
  const resp = await fetch(url, {
    headers: { 'User-Agent': 'Downlink/0.2.0' },
    signal: AbortSignal.timeout(30_000)
  })
  if (!resp.ok) throw new Error(`SatNOGS stations HTTP ${resp.status}`)

  const raw = await resp.json() as Array<Record<string, unknown>>
  return raw
    .filter(s => s.status === 'Online' || s.status === 'Offline' || s.status === 'Testing')
    .map((s) => ({
      id: s.id as number,
      name: (s.name as string) || `Station ${s.id}`,
      lat: s.lat as number,
      lng: s.lng as number,
      altitude: (s.altitude as number) || 0,
      min_horizon: (s.min_horizon as number) || 0,
      antenna: Array.isArray(s.antenna) ? (s.antenna as string[]) : [],
      status: (s.status as string) || 'unknown',
      last_seen: tsFromIso(s.last_seen as string) || null,
      owner: (s.owner as string) || null,
    }))
}

export async function getTelemetry(noradId: number, limit: number = 50): Promise<SatnogsTelemetry[]> {
  const url = `${SATNOGS_API}/telemetry/?satellite=${noradId}&format=json`
  const resp = await fetch(url, {
    headers: { 'User-Agent': 'Downlink/0.2.0' },
    signal: AbortSignal.timeout(20_000)
  })
  if (!resp.ok) return []

  const raw = await resp.json() as Array<Record<string, unknown>>
  const items = raw.slice(0, limit).map((r) => {
    const station = (r.station as Record<string, unknown>) || {}
    const item: SatnogsTelemetry = {
      id: r.id as number,
      norad_id: noradId,
      telemetry: JSON.stringify(r.telemetry || {}),
      timestamp: tsFromIso(r.timestamp as string),
      station: {
        id: station.id as number,
        name: (station.name as string) || '',
        lat: station.lat as number,
        lng: station.lng as number,
      },
      observation_id: r.observation as number,
    }
    return item
  })

  const db = getDb()
  const stmt = db.prepare(`
    INSERT INTO telemetry_packets (norad_id, source, frame, decoded, received_at)
    VALUES (?, ?, ?, ?, ?)
  `)
  for (const t of items) {
    try {
      stmt.run(t.norad_id, 'satnogs', t.telemetry, t.telemetry, t.timestamp)
    } catch { /* skip */ }
  }

  return items
}

export function getCachedObservations(noradId?: number, limit: number = 100): SatnogsObservation[] {
  const db = getDb()
  if (noradId) {
    return db.prepare(`
      SELECT * FROM telemetry_observations WHERE norad_id = ?
      ORDER BY start_ts DESC LIMIT ?
    `).all(noradId, limit) as SatnogsObservation[]
  }
  return db.prepare(`
    SELECT * FROM telemetry_observations ORDER BY start_ts DESC LIMIT ?
  `).all(limit) as SatnogsObservation[]
}

export function getCachedTelemetry(noradId: number, limit: number = 100): SatnogsTelemetry[] {
  const db = getDb()
  const rows = db.prepare(`
    SELECT norad_id, frame AS telemetry, decoded, received_at AS timestamp
    FROM telemetry_packets WHERE norad_id = ?
    ORDER BY received_at DESC LIMIT ?
  `).all(noradId, limit) as Array<{ norad_id: number; telemetry: string; decoded: string; timestamp: number }>
  return rows.map(r => ({
    id: 0,
    norad_id: r.norad_id,
    telemetry: r.telemetry,
    timestamp: r.timestamp,
    station: { id: 0, name: '', lat: 0, lng: 0 },
    observation_id: 0,
  }))
}
