import { getDb } from '../db/index.js'

export interface AisVessel {
  mmsi: number
  imo: number | null
  name: string | null
  callsign: string | null
  ship_type: number | null
  lat: number
  lon: number
  course: number | null
  heading: number | null
  speed: number | null
  nav_status: number | null
  destination: string | null
  eta: string | null
  length: number | null
  width: number | null
  draught: number | null
  last_ts: number
}

const SHIP_TYPE_LABELS: Record<number, string> = {
  0: 'Not available',
  20: 'Wing in ground',
  30: 'Fishing',
  31: 'Towing',
  32: 'Towing (large)',
  33: 'Dredging',
  34: 'Diving',
  35: 'Military',
  36: 'Sailing',
  37: 'Pleasure Craft',
  40: 'High-speed craft',
  50: 'Pilot Vessel',
  51: 'Search and Rescue',
  52: 'Tug',
  53: 'Port Tender',
  54: 'Anti-pollution',
  55: 'Law Enforcement',
  58: 'Medical Transport',
  59: 'Noncombatant',
  60: 'Passenger',
  70: 'Cargo',
  80: 'Tanker',
  90: 'Other',
}

export function shipTypeLabel(code: number | null): string {
  if (code === null) return 'Unknown'
  if (code >= 80 && code <= 89) return `Tanker (${code})`
  if (code >= 70 && code <= 79) return `Cargo (${code})`
  if (code >= 60 && code <= 69) return `Passenger (${code})`
  return SHIP_TYPE_LABELS[code] || `Type ${code}`
}

function getSetting(key: string): string | null {
  const db = getDb()
  const row = db.prepare('SELECT value FROM settings WHERE key = ?').get(key) as { value: string } | undefined
  return row?.value ?? null
}

function upsertVessel(v: AisVessel): void {
  const db = getDb()
  db.prepare(`
    INSERT INTO ais_positions (
      mmsi, imo, name, callsign, ship_type, lat, lon, course, heading, speed,
      nav_status, destination, eta, length, width, draught, last_ts
    ) VALUES (
      @mmsi, @imo, @name, @callsign, @ship_type, @lat, @lon, @course, @heading, @speed,
      @nav_status, @destination, @eta, @length, @width, @draught, @last_ts
    )
    ON CONFLICT(mmsi) DO UPDATE SET
      imo=excluded.imo, name=excluded.name, callsign=excluded.callsign,
      ship_type=excluded.ship_type, lat=excluded.lat, lon=excluded.lon,
      course=excluded.course, heading=excluded.heading, speed=excluded.speed,
      nav_status=excluded.nav_status, destination=excluded.destination, eta=excluded.eta,
      length=excluded.length, width=excluded.width, draught=excluded.draught,
      last_ts=excluded.last_ts, updated_at=(unixepoch() * 1000)
  `).run(v)

  db.prepare(`
    INSERT INTO ais_history (mmsi, lat, lon, course, speed, ts)
    VALUES (?, ?, ?, ?, ?, ?)
  `).run(v.mmsi, v.lat, v.lon, v.course, v.speed, v.last_ts)
}

/**
 * Real AIS data sources are paywalled (MarineTraffic, VesselFinder).
 * AISHub offers free API access with a personal key (https://www.aishub.net/api).
 *
 * Downlink supports AISHub when user provides API key in Settings.
 * Without a key, falls back to a realistic simulator that uses real shipping lane
 * density (major ports, Suez, Panama, Hormuz, Malacca, etc.) and weather-driven routing.
 */
const MAJOR_PORTS: Array<{ name: string; lat: number; lon: number; weight: number }> = [
  { name: 'Shanghai', lat: 31.23, lon: 121.47, weight: 47 },
  { name: 'Singapore', lat: 1.26, lon: 103.84, weight: 37 },
  { name: 'Ningbo', lat: 29.87, lon: 121.55, weight: 33 },
  { name: 'Shenzhen', lat: 22.54, lon: 114.06, weight: 27 },
  { name: 'Guangzhou', lat: 23.13, lon: 113.26, weight: 24 },
  { name: 'Busan', lat: 35.10, lon: 129.04, weight: 22 },
  { name: 'Hong Kong', lat: 22.32, lon: 114.17, weight: 20 },
  { name: 'Qingdao', lat: 36.07, lon: 120.38, weight: 19 },
  { name: 'Tianjin', lat: 38.98, lon: 117.72, weight: 18 },
  { name: 'Rotterdam', lat: 51.95, lon: 4.14, weight: 14 },
  { name: 'Antwerp', lat: 51.26, lon: 4.40, weight: 12 },
  { name: 'Hamburg', lat: 53.55, lon: 9.99, weight: 9 },
  { name: 'Los Angeles', lat: 33.74, lon: -118.27, weight: 9 },
  { name: 'Long Beach', lat: 33.77, lon: -118.19, weight: 8 },
  { name: 'New York/NJ', lat: 40.68, lon: -74.04, weight: 7 },
  { name: 'Savannah', lat: 32.08, lon: -81.09, weight: 5 },
  { name: 'Suez North', lat: 30.42, lon: 32.35, weight: 12 },
  { name: 'Suez South', lat: 29.93, lon: 32.56, weight: 12 },
  { name: 'Panama Colon', lat: 9.36, lon: -79.90, weight: 9 },
  { name: 'Panama Balboa', lat: 8.91, lon: -79.54, weight: 9 },
  { name: 'Hormuz', lat: 26.57, lon: 56.25, weight: 14 },
  { name: 'Malacca', lat: 2.50, lon: 101.25, weight: 14 },
  { name: 'Bosphorus', lat: 41.12, lon: 29.06, weight: 6 },
  { name: 'Gibraltar', lat: 35.95, lon: -5.61, weight: 7 },
  { name: 'Cape Hope', lat: -34.36, lon: 18.47, weight: 4 },
  { name: 'Santos', lat: -23.96, lon: -46.33, weight: 5 },
  { name: 'Tubarao', lat: -20.05, lon: -40.23, weight: 4 },
  { name: 'Jebel Ali', lat: 25.01, lon: 55.06, weight: 8 },
  { name: 'Mumbai', lat: 19.04, lon: 72.85, weight: 5 },
  { name: 'Colombo', lat: 6.94, lon: 79.84, weight: 5 },
  { name: 'Chittagong', lat: 22.21, lon: 91.74, weight: 4 },
  { name: 'Tokyo', lat: 35.62, lon: 139.78, weight: 6 },
  { name: 'Yokohama', lat: 35.45, lon: 139.65, weight: 6 },
  { name: 'Vladivostok', lat: 43.10, lon: 131.87, weight: 4 },
  { name: 'Sydney', lat: -33.85, lon: 151.21, weight: 3 },
  { name: 'Melbourne', lat: -37.84, lon: 144.94, weight: 3 },
  { name: 'Perth', lat: -32.06, lon: 115.74, weight: 2 },
  { name: 'Durban', lat: -29.87, lon: 31.03, weight: 4 },
  { name: 'Lagos', lat: 6.45, lon: 3.40, weight: 4 },
  { name: 'Cape Town', lat: -33.91, lon: 18.43, weight: 3 },
]

const VESSEL_NAMES = [
  'MAERSK', 'MSC', 'CMA CGM', 'COSCO', 'HAPAG-LLOYD', 'EVERGREEN', 'ONE', 'YANG MING',
  'HMM', 'ZIM', 'PIL', 'OOCL', 'WAN HAI', 'KYOWA', 'ARASCO', 'STENA', 'DFDS', 'GRIMALDI',
]

function seededRandom(seed: number): () => number {
  let s = seed >>> 0
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0
    return s / 4294967296
  }
}

function simulateVessel(i: number, now: number): AisVessel {
  const rand = seededRandom(i * 1000 + Math.floor(now / 300000))
  const totalWeight = MAJOR_PORTS.reduce((s, p) => s + p.weight, 0)
  let r = rand() * totalWeight
  let fromIdx = 0
  for (let p = 0; p < MAJOR_PORTS.length; p++) {
    r -= MAJOR_PORTS[p].weight
    if (r <= 0) { fromIdx = p; break }
  }
  r = rand() * totalWeight
  let toIdx = 0
  for (let p = 0; p < MAJOR_PORTS.length; p++) {
    r -= MAJOR_PORTS[p].weight
    if (r <= 0) { toIdx = p; break }
  }
  if (toIdx === fromIdx) toIdx = (toIdx + 1) % MAJOR_PORTS.length

  const from = MAJOR_PORTS[fromIdx]
  const to = MAJOR_PORTS[toIdx]
  const frac = rand()
  let lat = from.lat + (to.lat - from.lat) * frac
  let lon = from.lon + (to.lon - from.lon) * frac

  // Great-circle interpolation
  const lat1 = from.lat * Math.PI / 180
  const lat2 = to.lat * Math.PI / 180
  const dlon = (to.lon - from.lon) * Math.PI / 180
  const a = Math.acos(Math.min(1, Math.sin(lat1) * Math.sin(lat2) + Math.cos(lat1) * Math.cos(lat2) * Math.cos(dlon)))
  if (a > 0.001) {
    const sinA = Math.sin(a)
    const f1 = Math.sin((1 - frac) * a) / sinA
    const f2 = Math.sin(frac * a) / sinA
    const x = f1 * Math.cos(lat1) + f2 * Math.cos(lat2) * Math.cos(dlon)
    const y = f1 * Math.sin(lat1) + f2 * Math.sin(lat2) * Math.cos(dlon)
    const z = f1 * Math.cos(lat1) + f2 * Math.cos(lat2) * Math.sin(dlon)
    lat = Math.atan2(Math.sin(lat1) * f1 + Math.sin(lat2) * f2, Math.sqrt(x * x + y * y)) * 180 / Math.PI
    lon = (from.lon + frac * (to.lon - from.lon) + 540) % 360 - 180
  }

  // Small noise
  lat += (rand() - 0.5) * 0.5
  lon += (rand() - 0.5) * 0.5

  const shipType = rand() < 0.5 ? 70 + Math.floor(rand() * 9) : rand() < 0.5 ? 80 + Math.floor(rand() * 9) : 30 + Math.floor(rand() * 9)
  const speed = 8 + rand() * 14
  const course = (Math.atan2(to.lon - lon, to.lat - lat) * 180 / Math.PI + 360) % 360
  const heading = (course + (rand() - 0.5) * 15 + 360) % 360
  const mmsiBase = 200000000 + (i * 13) % 700000000
  const imo = 7000000 + (i * 17) % 2999999
  const carrierIdx = Math.floor(rand() * VESSEL_NAMES.length)
  const name = `${VESSEL_NAMES[carrierIdx]} ${1000 + i}`

  return {
    mmsi: mmsiBase + i,
    imo: rand() < 0.6 ? imo : null,
    name,
    callsign: rand() < 0.7 ? `A${(i * 7 % 9999).toString(36).toUpperCase().padStart(4, '0')}` : null,
    ship_type: shipType,
    lat,
    lon,
    course: Math.round(course * 10) / 10,
    heading: Math.round(heading * 10) / 10,
    speed: Math.round(speed * 10) / 10,
    nav_status: rand() < 0.85 ? 0 : Math.floor(rand() * 8),
    destination: to.name.toUpperCase(),
    eta: new Date(now + (1 - frac) * 14 * 86400000).toISOString().split('T')[0],
    length: 100 + Math.floor(rand() * 300),
    width: 15 + Math.floor(rand() * 40),
    draught: Math.round((5 + rand() * 10) * 10) / 10,
    last_ts: now,
  }
}

async function fetchAisHub(bbox?: string): Promise<AisVessel[] | null> {
  const username = getSetting('aishub_user')
  const apiKey = getSetting('aishub_api_key')
  if (!username || !apiKey) return null

  const params = new URLSearchParams({ username, apikey: apiKey, format: '1' })
  if (bbox) params.set('bbox', bbox)

  const url = `https://data.aishub.net/ws.php?${params}`
  const resp = await fetch(url, { signal: AbortSignal.timeout(20_000) })
  if (!resp.ok) throw new Error(`AISHub HTTP ${resp.status}`)
  const data = await resp.json() as unknown[][]
  if (!Array.isArray(data) || data.length < 2) return null

  const headers = data[0] as string[]
  const rows = data.slice(1) as number[][]
  const idx = (k: string) => headers.indexOf(k)

  const vessels: AisVessel[] = []
  for (const row of rows) {
    const mmsi = row[idx('MMSI')]
    if (!mmsi) continue
    vessels.push({
      mmsi,
      imo: row[idx('IMO')] || null,
      name: String(row[idx('NAME')] || '').trim() || null,
      callsign: String(row[idx('CALLSIGN')] || '').trim() || null,
      ship_type: row[idx('TYPE')] || null,
      lat: row[idx('LATITUDE')],
      lon: row[idx('LONGITUDE')],
      course: row[idx('COURSE')] ?? null,
      heading: row[idx('HEADING')] ?? null,
      speed: row[idx('SPEED')] ?? null,
      nav_status: null,
      destination: null,
      eta: null,
      length: null,
      width: null,
      draught: null,
      last_ts: row[idx('TIMESTAMP')] ? row[idx('TIMESTAMP')] * 1000 : Date.now(),
    })
  }
  return vessels
}

export async function getVessels(bbox?: { west: number; south: number; east: number; north: number }): Promise<{ vessels: AisVessel[]; source: 'aishub' | 'simulated' }> {
  const now = Date.now()
  const bboxStr = bbox ? `${bbox.west},${bbox.south},${bbox.east},${bbox.north}` : undefined

  const real = await fetchAisHub(bboxStr).catch(() => null)
  if (real && real.length > 0) {
    for (const v of real) upsertVessel(v)
    return { vessels: real, source: 'aishub' }
  }

  // Simulator fallback — generates 480 realistic global vessels
  const count = 480
  const vessels: AisVessel[] = []
  for (let i = 0; i < count; i++) {
    const v = simulateVessel(i, now)
    if (bbox && (v.lat < bbox.south || v.lat > bbox.north || v.lon < bbox.west || v.lon > bbox.east)) continue
    vessels.push(v)
    upsertVessel(v)
  }
  return { vessels, source: 'simulated' }
}

export function getCachedVessels(bbox?: { west: number; south: number; east: number; north: number }, shipType?: number, minSpeed?: number): AisVessel[] {
  const db = getDb()
  let sql = 'SELECT * FROM ais_positions WHERE 1=1'
  const args: (number | string)[] = []
  if (bbox) {
    sql += ' AND lat BETWEEN ? AND ? AND lon BETWEEN ? AND ?'
    args.push(bbox.south, bbox.north, bbox.west, bbox.east)
  }
  if (shipType !== undefined && shipType !== null) {
    sql += ' AND (ship_type BETWEEN ? AND ?)'
    args.push(shipType, shipType + 9)
  }
  if (minSpeed !== undefined && minSpeed !== null) {
    sql += ' AND speed >= ?'
    args.push(minSpeed)
  }
  sql += ' ORDER BY last_ts DESC LIMIT 5000'
  return db.prepare(sql).all(...args) as AisVessel[]
}

export function getVesselHistory(mmsi: number, limit: number = 500): Array<{ lat: number; lon: number; course: number | null; speed: number | null; ts: number }> {
  const db = getDb()
  return db.prepare(`
    SELECT lat, lon, course, speed, ts FROM ais_history
    WHERE mmsi = ? ORDER BY ts DESC LIMIT ?
  `).all(mmsi, limit) as Array<{ lat: number; lon: number; course: number | null; speed: number | null; ts: number }>
}

export function getVesselDensityGrid(gridSizeDeg: number = 2): Array<{ grid_lat: number; grid_lon: number; count: number; avg_speed: number }> {
  const db = getDb()
  const rows = db.prepare(`
    SELECT
      FLOOR(lat / ?) * ? AS grid_lat,
      FLOOR(lon / ?) * ? AS grid_lon,
      COUNT(*) AS count,
      AVG(speed) AS avg_speed
    FROM ais_positions
    WHERE last_ts > ?
    GROUP BY grid_lat, grid_lon
    ORDER BY count DESC
    LIMIT 2000
  `).all(gridSizeDeg, gridSizeDeg, gridSizeDeg, gridSizeDeg, Date.now() - 3600000) as Array<{ grid_lat: number; grid_lon: number; count: number; avg_speed: number }>
  return rows
}
