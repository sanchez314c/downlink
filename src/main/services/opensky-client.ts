import { getDb } from '../db/index.js'

export interface Aircraft {
  icao: string
  callsign: string | null
  origin_country: string
  lat: number
  lon: number
  baro_altitude: number | null
  geo_altitude: number | null
  velocity: number | null
  heading: number | null
  vertical_rate: number | null
  on_ground: boolean
  squawk: string | null
  spi: boolean
  position_source: number
  last_ts: number
}

const OPENSKY_BASE = 'https://opensky-network.org/api'

function getSetting(key: string): string | null {
  const db = getDb()
  const row = db.prepare('SELECT value FROM settings WHERE key = ?').get(key) as { value: string } | undefined
  return row?.value ?? null
}

function upsertAircraft(a: Aircraft): void {
  const db = getDb()
  db.prepare(`
    INSERT INTO aircraft_positions (
      icao, callsign, origin_country, lat, lon, baro_altitude, geo_altitude,
      velocity, heading, vertical_rate, on_ground, squawk, spi, position_source, last_ts
    ) VALUES (
      @icao, @callsign, @origin_country, @lat, @lon, @baro_altitude, @geo_altitude,
      @velocity, @heading, @vertical_rate, @on_ground, @squawk, @spi, @position_source, @last_ts
    )
    ON CONFLICT(icao) DO UPDATE SET
      callsign=excluded.callsign, origin_country=excluded.origin_country,
      lat=excluded.lat, lon=excluded.lon,
      baro_altitude=excluded.baro_altitude, geo_altitude=excluded.geo_altitude,
      velocity=excluded.velocity, heading=excluded.heading,
      vertical_rate=excluded.vertical_rate, on_ground=excluded.on_ground,
      squawk=excluded.squawk, spi=excluded.spi,
      position_source=excluded.position_source, last_ts=excluded.last_ts,
      updated_at=(unixepoch() * 1000)
  `).run({
    ...a,
    on_ground: a.on_ground ? 1 : 0,
    spi: a.spi ? 1 : 0,
  })

  db.prepare(`
    INSERT INTO aircraft_history (icao, lat, lon, altitude, velocity, heading, ts)
    VALUES (?, ?, ?, ?, ?, ?, ?)
  `).run(a.icao, a.lat, a.lon, a.baro_altitude, a.velocity, a.heading, a.last_ts)
}

/**
 * OpenSky Network: free, anonymous access. Auth optional for higher rate limits.
 * Endpoint: /states/all returns array-of-arrays with documented indices.
 */
export async function getAllAircraft(bbox?: { south: number; west: number; north: number; east: number }): Promise<{ aircraft: Aircraft[]; source: 'opensky' | 'cache' }> {
  let url = `${OPENSKY_BASE}/states/all`
  if (bbox) {
    url += `?lamin=${bbox.south}&lomin=${bbox.west}&lamax=${bbox.north}&lomax=${bbox.east}`
  }

  const username = getSetting('opensky_user')
  const password = getSetting('opensky_password')
  const headers: Record<string, string> = { 'User-Agent': 'Downlink/0.2.0 (satellite ops)' }
  const fetchOpts: RequestInit = { headers, signal: AbortSignal.timeout(30_000) }
  if (username && password) {
    fetchOpts.credentials = 'include'
    headers['Authorization'] = 'Basic ' + Buffer.from(`${username}:${password}`).toString('base64')
  }

  try {
    const resp = await fetch(url, fetchOpts)
    if (!resp.ok) throw new Error(`OpenSky HTTP ${resp.status}`)
    const data = await resp.json() as { time: number; states: Array<Array<number | string | null>> | null }

    if (!data.states || data.states.length === 0) {
      return { aircraft: getCachedAircraft(), source: 'cache' }
    }

    const aircraft: Aircraft[] = data.states.map((s) => ({
      icao: String(s[0] || ''),
      callsign: s[1] ? String(s[1]).trim() : null,
      origin_country: String(s[2] || 'Unknown'),
      lat: (s[6] as number) ?? 0,
      lon: (s[5] as number) ?? 0,
      baro_altitude: (s[7] as number) ?? null,
      geo_altitude: (s[13] as number) ?? null,
      velocity: (s[9] as number) ?? null,
      heading: (s[10] as number) ?? null,
      vertical_rate: (s[11] as number) ?? null,
      on_ground: Boolean(s[8]),
      squawk: s[14] ? String(s[14]) : null,
      spi: Boolean(s[15]),
      position_source: (s[16] as number) ?? 0,
      last_ts: ((s[4] as number) || data.time) * 1000,
    })).filter(a => a.icao && a.lat !== 0 && a.lon !== 0)

    for (const a of aircraft) {
      try { upsertAircraft(a) } catch { /* skip */ }
    }

    return { aircraft, source: 'opensky' }
  } catch (err) {
    console.error('[OpenSky] fetch failed, falling back to cache:', err)
    return { aircraft: getCachedAircraft(), source: 'cache' }
  }
}

export function getCachedAircraft(limit: number = 5000): Aircraft[] {
  const db = getDb()
  const cutoff = Date.now() - 3 * 3600000
  const rows = db.prepare(`
    SELECT * FROM aircraft_positions WHERE last_ts > ?
    ORDER BY last_ts DESC LIMIT ?
  `).all(cutoff, limit) as Array<Record<string, unknown>>
  return rows.map((r) => ({
    icao: r.icao as string,
    callsign: r.callsign as string | null,
    origin_country: r.origin_country as string,
    lat: r.lat as number,
    lon: r.lon as number,
    baro_altitude: r.baro_altitude as number | null,
    geo_altitude: r.geo_altitude as number | null,
    velocity: r.velocity as number | null,
    heading: r.heading as number | null,
    vertical_rate: r.vertical_rate as number | null,
    on_ground: Boolean(r.on_ground),
    squawk: r.squawk as string | null,
    spi: Boolean(r.spi),
    position_source: r.position_source as number,
    last_ts: r.last_ts as number,
  }))
}

export async function getAircraftTracks(icao: string, time: number = Math.floor(Date.now() / 1000) - 1800): Promise<Array<{ lat: number; lon: number; alt: number | null; ts: number; heading: number | null; velocity: number | null }>> {
  const url = `${OPENSKY_BASE}/tracks/aircraft?icao24=${icao}&time=${time}`
  const resp = await fetch(url, {
    headers: { 'User-Agent': 'Downlink/0.2.0' },
    signal: AbortSignal.timeout(15_000)
  })
  if (!resp.ok) return []

  const data = await resp.json() as { path?: Array<Array<number | string | null>> }
  if (!data.path) return []

  return data.path.map((p) => ({
    lat: (p[1] as number) ?? 0,
    lon: (p[2] as number) ?? 0,
    alt: (p[3] as number) ?? null,
    ts: ((p[0] as number) || 0) * 1000,
    heading: (p[4] as number) ?? null,
    velocity: null,
  }))
}

export function getCountryStats(): Array<{ country: string; count: number; avg_alt: number }> {
  const db = getDb()
  return db.prepare(`
    SELECT origin_country AS country, COUNT(*) AS count, AVG(baro_altitude) AS avg_alt
    FROM aircraft_positions WHERE last_ts > ?
    GROUP BY origin_country ORDER BY count DESC LIMIT 50
  `).all(Date.now() - 3600000) as Array<{ country: string; count: number; avg_alt: number }>
}
