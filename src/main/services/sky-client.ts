import { getDb } from '../db/index.js'
import { jday } from 'satellite.js'

// ============================================================
// NOAA SWPC products (https://services.swpc.noaa.gov/)
// ============================================================

export interface KpDataPoint {
  ts: number
  kp: number
  observed: number | null
  predicted: number | null
  noaa_scale: string | null
}

export interface SolarFlare {
  ts: number
  class_level: string
  flux: number
  current: string
  noaa_scale: string | null
}

export interface CmeEvent {
  id: string
  ts: number
  note: string
  type: string
  speed: number | null
  half_angle: number | null
  is_halo: boolean
  source_location: string | null
  link: string
}

export interface SolarWindData {
  ts: number
  density: number | null
  speed: number | null
  temperature: number | null
  bt: number | null
  bz: number | null
}

export interface SolarRegion {
  id: string
  label: string
  lat: number
  lon: number
  area: number | null
  mcintosh: string | null
  spots: number | null
  mag_class: string | null
}

export interface SpaceWeatherEvent {
  id: number
  type: string
  severity: string | null
  start_ts: number
  end_ts: number | null
  summary: string
  source: string
  url: string | null
  region: string | null
}

const SWPC = 'https://services.swpc.noaa.gov'

function tsFromSwpc(arr: unknown): number {
  // SWPC time strings: "2026-06-21 12:30" or ISO
  if (typeof arr !== 'string') return 0
  const iso = arr.endsWith('Z') ? arr : arr.replace(' ', 'T') + 'Z'
  const t = new Date(iso).getTime()
  return isNaN(t) ? 0 : t
}

function noaaScaleFromKp(kp: number): string | null {
  if (kp >= 8) return 'G5 (Extreme)'
  if (kp >= 7) return 'G4 (Severe)'
  if (kp >= 6) return 'G3 (Strong)'
  if (kp >= 5) return 'G2 (Moderate)'
  if (kp >= 4) return 'G1 (Minor)'
  return null
}

function persistSwEvent(e: SpaceWeatherEvent): void {
  const db = getDb()
  db.prepare(`
    INSERT INTO space_weather_events
      (type, severity, start_ts, end_ts, summary, source, url, region, raw)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
  `).run(e.type, e.severity, e.start_ts, e.end_ts, e.summary, e.source, e.url, e.region, JSON.stringify(e))
}

export async function getKpForecast(): Promise<KpDataPoint[]> {
  const url = `${SWPC}/products/noaa-planetary-k-index.json`
  const resp = await fetch(url, { signal: AbortSignal.timeout(15_000) })
  if (!resp.ok) throw new Error(`SWPC kp HTTP ${resp.status}`)
  const raw = await resp.json() as Array<[string, number, number, number, string, string]>

  const points: KpDataPoint[] = raw.map((row) => ({
    ts: tsFromSwpc(row[0]),
    kp: row[1],
    observed: row[3] === 1 ? row[1] : null,
    predicted: row[3] !== 1 ? row[1] : null,
    noaa_scale: noaaScaleFromKp(row[1]),
  })).filter(p => p.ts > 0)

  const db = getDb()
  const stmt = db.prepare(`
    INSERT OR REPLACE INTO aurora_kp (ts, kp, observed, predicted, noaa_scale)
    VALUES (?, ?, ?, ?, ?)
  `)
  for (const p of points) {
    try { stmt.run(p.ts, p.kp, p.observed, p.predicted, p.noaa_scale) } catch { /* skip */ }
  }

  return points
}

export async function getSolarFlares(days: number = 1): Promise<SolarFlare[]> {
  const url = `${SWPC}/json/goes/primary/xrays-${days}-day.json`
  const resp = await fetch(url, { signal: AbortSignal.timeout(15_000) })
  if (!resp.ok) return []

  const data = await resp.json() as { Count?: Array<{ time_tag: string; flux: number; observed_flux: number; electron_contamination: number; electron_correction: number; current_label: string; current_class: string }> }
  if (!data.Count) return []

  // Find flare peaks where flux > M1 (1e-5 W/m^2)
  const flares: SolarFlare[] = []
  let inFlare = false
  let peakIdx = -1
  let peakFlux = 0

  for (let i = 0; i < data.Count.length; i++) {
    const r = data.Count[i]
    if (r.flux >= 1e-5) {
      if (!inFlare) {
        inFlare = true
        peakFlux = r.flux
        peakIdx = i
      } else if (r.flux > peakFlux) {
        peakFlux = r.flux
        peakIdx = i
      }
    } else if (inFlare) {
      const peak = data.Count[peakIdx]
      flares.push({
        ts: tsFromSwpc(peak.time_tag),
        class_level: peak.current_class,
        flux: peak.flux,
        current: peak.current_label,
        noaa_scale: peak.flux >= 1e-4 ? 'X-class' : peak.flux >= 1e-5 ? 'M-class' : null,
      })
      inFlare = false
    }
  }

  if (inFlare && peakIdx >= 0) {
    const peak = data.Count[peakIdx]
    flares.push({
      ts: tsFromSwpc(peak.time_tag),
      class_level: peak.current_class,
      flux: peak.flux,
      current: peak.current_label,
      noaa_scale: peak.flux >= 1e-4 ? 'X-class' : peak.flux >= 1e-5 ? 'M-class' : null,
    })
  }

  return flares
}

export async function getCmes(days: number = 7): Promise<CmeEvent[]> {
  const url = `${SWPC}/api/v1/cme?days=${days}`
  const resp = await fetch(url, { signal: AbortSignal.timeout(15_000) })
  if (!resp.ok) return []

  const data = await resp.json() as Array<{
    activity_id: string
    start_time: string
    note: string
    cmeAnalyses?: Array<{
      type: string
      speed: number
      halfAngle: number
      isMostAccurate: boolean
      levelOfData: number
      note: string
      ename: string
      source_location: string
      link: string
    }>
  }>

  const cmes: CmeEvent[] = []
  for (const item of data) {
    const analysis = item.cmeAnalyses?.find(a => a.isMostAccurate) || item.cmeAnalyses?.[0]
    if (!analysis) continue

    cmes.push({
      id: item.activity_id,
      ts: tsFromSwpc(item.start_time),
      note: item.note || analysis.note || '',
      type: analysis.type || 'CME',
      speed: analysis.speed ?? null,
      half_angle: analysis.halfAngle ?? null,
      is_halo: analysis.type?.toLowerCase().includes('halo') ?? false,
      source_location: analysis.source_location || null,
      link: analysis.link,
    })
  }

  return cmes.sort((a, b) => b.ts - a.ts)
}

export async function getSolarWind(): Promise<SolarWindData[]> {
  const url = `${SWPC}/products/geospace/propagated-solar-wind-1-hour.json`
  const resp = await fetch(url, { signal: AbortSignal.timeout(15_000) })
  if (!resp.ok) return []

  const raw = await resp.json() as Array<[string, number, number, number, number, number, number]>
  return raw.map((row) => ({
    ts: tsFromSwpc(row[0]),
    density: row[1] ?? null,
    speed: row[2] ?? null,
    temperature: row[3] ?? null,
    bt: row[5] ?? null,
    bz: row[6] ?? null,
  })).filter(p => p.ts > 0)
}

export async function getSolarRegions(): Promise<SolarRegion[]> {
  const url = `${SWPC}/products/solarregions.json`
  const resp = await fetch(url, { signal: AbortSignal.timeout(15_000) })
  if (!resp.ok) return []

  const data = await resp.json() as Array<{
    nr: string
    label: string
    lat: string
    lon: string
    area: string
    mcintosh: string
    spots: string
    mag_class: string
  }>

  return data.map(r => ({
    id: r.nr,
    label: r.label,
    lat: parseFloat(r.lat) || 0,
    lon: parseFloat(r.lon) || 0,
    area: parseFloat(r.area) || null,
    mcintosh: r.mcintosh || null,
    spots: parseInt(r.spots) || null,
    mag_class: r.mag_class || null,
  }))
}

export async function getSwpcAlerts(): Promise<SpaceWeatherEvent[]> {
  const url = `${SWPC}/products/alerts.json`
  const resp = await fetch(url, { signal: AbortSignal.timeout(15_000) })
  if (!resp.ok) return []

  const data = await resp.json() as Array<{
    product_id: string
    issue_datetime: string
    message: string
    products?: string
  }>

  const events: SpaceWeatherEvent[] = []
  for (const a of data.slice(0, 50)) {
    let type = 'ALERT'
    let severity: string | null = null
    const msg = a.message || ''
    if (/geomagnetic storm/i.test(msg)) {
      type = 'GEOMAGNETIC_STORM'
      const m = msg.match(/\b(G[1-5])\b/)
      severity = m ? m[1] : null
    } else if (/radio blackout|flare/i.test(msg)) {
      type = 'RADIO_BLACKOUT'
      const m = msg.match(/\b(R[1-5])\b/)
      severity = m ? m[1] : null
    } else if (/radiation storm/i.test(msg)) {
      type = 'RADIATION_STORM'
      const m = msg.match(/\b(S[1-5])\b/)
      severity = m ? m[1] : null
    } else if (/cme/i.test(msg)) {
      type = 'CME'
    } else if (/aurora/i.test(msg)) {
      type = 'AURORA'
    }

    const ev: SpaceWeatherEvent = {
      id: 0,
      type,
      severity,
      start_ts: tsFromSwpc(a.issue_datetime),
      end_ts: null,
      summary: msg.split('\n').slice(0, 3).join(' ').slice(0, 400),
      source: 'SWPC',
      url: a.products || null,
      region: null,
    }
    events.push(ev)
    try { persistSwEvent(ev) } catch { /* skip */ }
  }

  return events
}

// ============================================================
// NASA NeoWS (Near Earth Object Web Service)
// ============================================================

export interface NeoObject {
  id: string
  name: string
  designation: string | null
  diameter_min_m: number
  diameter_max_m: number
  hazardous: boolean
  approach_ts: number
  approach_dist_km: number
  approach_dist_ld: number
  approach_dist_au: number
  approach_vel_kms: number
  lat: number
  lon: number
}

const NASA_NEOWS = 'https://api.nasa.gov/neo/rest/v1'

function getNasaApiKey(): string {
  const db = getDb()
  const row = db.prepare("SELECT value FROM settings WHERE key = 'nasa_api_key'").get() as { value: string } | undefined
  return row?.value || 'DEMO_KEY'
}

function radarLatLon(now: Date): { lat: number; lon: number } {
  // NEO approach is geocentric, so use approximate sub-satellite geometry
  const jd = jday(now)
  const angle = ((jd - 2451545.0) * 360.0 / 365.25) % 360
  const theta = (angle * Math.PI) / 180
  const raan = Math.floor(theta * 180 / Math.PI) % 360
  return { lat: 0, lon: ((raan * 0.27) % 360) - 180 }
}

export async function getNeoFeed(days: number = 7): Promise<NeoObject[]> {
  const apiKey = getNasaApiKey()
  const today = new Date()
  const startStr = today.toISOString().split('T')[0]
  const endDate = new Date(today.getTime() + days * 86400000)
  const endStr = endDate.toISOString().split('T')[0]

  const url = `${NASA_NEOWS}/feed?start_date=${startStr}&end_date=${endStr}&api_key=${apiKey}`
  const resp = await fetch(url, {
    headers: { 'User-Agent': 'Downlink/0.2.0' },
    signal: AbortSignal.timeout(20_000)
  })
  if (!resp.ok) throw new Error(`NeoWS HTTP ${resp.status}`)

  const data = await resp.json() as {
    near_earth_objects?: Record<string, Array<{
      id: string
      name: string
      designation: string
      is_potentially_hazardous_asteroid: boolean
      estimated_diameter: { meters: { estimated_diameter_min: number; estimated_diameter_max: number } }
      close_approach_data: Array<{
        close_approach_date: string
        close_approach_date_full: string
        epoch_date_close_approach: number
        relative_velocity: { kilometers_per_second: string }
        miss_distance: { astronomical: string; lunar: string; kilometers: string }
      }>
    }>>
  }

  const neos: NeoObject[] = []
  if (!data.near_earth_objects) return []

  for (const [dateStr, items] of Object.entries(data.near_earth_objects)) {
    for (const obj of items) {
      const approach = obj.close_approach_data?.[0]
      if (!approach) continue
      const pos = radarLatLon(new Date(approach.epoch_date_close_approach))
      const distKm = parseFloat(approach.miss_distance.kilometers)
      neos.push({
        id: obj.id,
        name: obj.name,
        designation: obj.designation || obj.name,
        diameter_min_m: obj.estimated_diameter.meters.estimated_diameter_min,
        diameter_max_m: obj.estimated_diameter.meters.estimated_diameter_max,
        hazardous: obj.is_potentially_hazardous_asteroid,
        approach_ts: approach.epoch_date_close_approach,
        approach_dist_km: distKm,
        approach_dist_ld: parseFloat(approach.miss_distance.lunar),
        approach_dist_au: parseFloat(approach.miss_distance.astronomical),
        approach_vel_kms: parseFloat(approach.relative_velocity.kilometers_per_second),
        lat: pos.lat,
        lon: pos.lon,
      })
    }
  }

  const db = getDb()
  const stmt = db.prepare(`
    INSERT OR REPLACE INTO near_earth_objects
      (id, name, designation, diameter_min_m, diameter_max_m, hazardous,
       approach_ts, approach_dist_km, approach_dist_ld, approach_vel_kms, lat, lon)
    VALUES (@id, @name, @designation, @diameter_min_m, @diameter_max_m, @hazardous,
            @approach_ts, @approach_dist_km, @approach_dist_ld, @approach_vel_kms, @lat, @lon)
  `)
  for (const n of neos) {
    try {
      stmt.run({ ...n, hazardous: n.hazardous ? 1 : 0 })
    } catch { /* skip */ }
  }

  return neos.sort((a, b) => a.approach_ts - b.approach_ts)
}

export function getCachedNeos(limit: number = 100): NeoObject[] {
  const db = getDb()
  const rows = db.prepare(`
    SELECT * FROM near_earth_objects WHERE approach_ts >= ?
    ORDER BY approach_ts ASC LIMIT ?
  `).all(Date.now(), limit) as Array<Record<string, unknown>>
  return rows.map((r) => ({
    id: r.id as string,
    name: r.name as string,
    designation: r.designation as string | null,
    diameter_min_m: r.diameter_min_m as number,
    diameter_max_m: r.diameter_max_m as number,
    hazardous: Boolean(r.hazardous),
    approach_ts: r.approach_ts as number,
    approach_dist_km: r.approach_dist_km as number,
    approach_dist_ld: r.approach_dist_ld as number,
    approach_dist_au: 0,
    approach_vel_kms: r.approach_vel_kms as number,
    lat: r.lat as number,
    lon: r.lon as number,
  }))
}

// ============================================================
// Meteor showers (static calendar from IMO, updated annually)
// ============================================================

export interface MeteorShower {
  id: string
  name: string
  peak_ts: number
  start_ts: number
  end_ts: number
  zhr: number
  radiant_ra: number
  radiant_dec: number
  parent_body: string | null
}

const METEOR_SHOWERS_2026: Array<Partial<MeteorShower> & { month: number; day: number; start: string; end: string; zhr: number; ra: number; dec: number }> = [
  { id: 'qua', name: 'Quadrantids', month: 1, day: 4, start: '12-28', end: '01-12', zhr: 110, ra: 230, dec: 49, parent_body: '2003 EH1' },
  { id: 'lya', name: 'Lyrids', month: 4, day: 22, start: '04-15', end: '04-29', zhr: 18, ra: 271, dec: 34, parent_body: 'C/1861 G1 Thatcher' },
  { id: 'eta-aqr', name: 'Eta Aquariids', month: 5, day: 6, start: '04-19', end: '05-28', zhr: 50, ra: 338, dec: -1, parent_body: '1P/Halley' },
  { id: 'delta-aqr', name: 'Delta Aquariids', month: 7, day: 30, start: '07-12', end: '08-23', zhr: 20, ra: 339, dec: -16, parent_body: '96P/Machholz' },
  { id: 'per', name: 'Perseids', month: 8, day: 12, start: '07-17', end: '08-24', zhr: 100, ra: 48, dec: 58, parent_body: '109P/Swift-Tuttle' },
  { id: 'dra', name: 'Draconids', month: 10, day: 8, start: '10-06', end: '10-10', zhr: 10, ra: 262, dec: 54, parent_body: '21P/Giacobini-Zinner' },
  { id: 'ori', name: 'Orionids', month: 10, day: 21, start: '10-02', end: '11-07', zhr: 20, ra: 95, dec: 16, parent_body: '1P/Halley' },
  { id: 'tau', name: 'Taurids (South)', month: 11, day: 5, start: '09-10', end: '11-20', zhr: 10, ra: 51, dec: 14, parent_body: '2P/Encke' },
  { id: 'leo', name: 'Leonids', month: 11, day: 17, start: '11-06', end: '11-30', zhr: 15, ra: 152, dec: 22, parent_body: '55P/Tempel-Tuttle' },
  { id: 'gem', name: 'Geminids', month: 12, day: 14, start: '12-04', end: '12-20', zhr: 150, ra: 112, dec: 33, parent_body: '3200 Phaethon' },
  { id: 'urs', name: 'Ursids', month: 12, day: 22, start: '12-17', end: '12-26', zhr: 10, ra: 217, dec: 76, parent_body: '8P/Tuttle' },
]

function meteorForYear(year: number): MeteorShower[] {
  return METEOR_SHOWERS_2026.map((m) => {
    const peakTs = new Date(Date.UTC(year, m.month - 1, m.day, 0, 30)).getTime()
    const startTs = new Date(Date.UTC(year, parseInt(m.start.split('-')[0]), parseInt(m.start.split('-')[1]))).getTime()
    let endTs = new Date(Date.UTC(year, parseInt(m.end.split('-')[0]), parseInt(m.end.split('-')[1]))).getTime()
    if (endTs < startTs) endTs = new Date(Date.UTC(year + 1, parseInt(m.end.split('-')[0]), parseInt(m.end.split('-')[1]))).getTime()
    return {
      id: `${m.id}-${year}`,
      name: m.name as string,
      peak_ts: peakTs,
      start_ts: startTs,
      end_ts: endTs,
      zhr: m.zhr,
      radiant_ra: m.ra,
      radiant_dec: m.dec,
      parent_body: m.parent_body || null,
    }
  })
}

export function getMeteorShowers(): MeteorShower[] {
  const now = Date.now()
  const year = new Date().getFullYear()
  const list = [...meteorForYear(year - 1), ...meteorForYear(year), ...meteorForYear(year + 1)]
  const filtered = list.filter(m => m.end_ts >= now).sort((a, b) => a.peak_ts - b.peak_ts)

  const db = getDb()
  const stmt = db.prepare(`
    INSERT OR REPLACE INTO meteor_showers
      (id, name, peak_ts, start_ts, end_ts, zhr, radiant_ra, radiant_dec, parent_body)
    VALUES (@id, @name, @peak_ts, @start_ts, @end_ts, @zhr, @radiant_ra, @radiant_dec, @parent_body)
  `)
  for (const m of filtered) {
    try { stmt.run(m) } catch { /* skip */ }
  }

  return filtered
}

// ============================================================
// TESS exoplanet transits (curated bright stars)
// ============================================================

export interface ExoplanetTransit {
  planet_name: string
  host_name: string
  ra_deg: number
  dec_deg: number
  discovery_method: string
  period_days: number
  transit_depth_pct: number
  transit_duration_hrs: number
  next_transit_ts: number
  distance_pc: number
  equilibrium_temp_k: number | null
}

const BRIGHT_TRANSITING_PLANETS: Array<Omit<ExoplanetTransit, 'next_transit_ts'>> = [
  { planet_name: 'TOI-700 d', host_name: 'TOI-700', ra_deg: 99.234, dec_deg: -65.577, discovery_method: 'Transit', period_days: 37.42, transit_depth_pct: 0.05, transit_duration_hrs: 5.2, distance_pc: 31.4, equilibrium_temp_k: 270 },
  { planet_name: 'TOI-700 e', host_name: 'TOI-700', ra_deg: 99.234, dec_deg: -65.577, discovery_method: 'Transit', period_days: 12.77, transit_depth_pct: 0.03, transit_duration_hrs: 3.5, distance_pc: 31.4, equilibrium_temp_k: 405 },
  { planet_name: 'HD 209458 b', host_name: 'HD 209458', ra_deg: 330.79, dec_deg: 18.88, discovery_method: 'Transit', period_days: 3.52, transit_depth_pct: 1.46, transit_duration_hrs: 3.0, distance_pc: 49.6, equilibrium_temp_k: 1449 },
  { planet_name: 'HD 189733 b', host_name: 'HD 189733', ra_deg: 300.18, dec_deg: 22.71, discovery_method: 'Transit', period_days: 2.22, transit_depth_pct: 2.5, transit_duration_hrs: 1.8, distance_pc: 19.7, equilibrium_temp_k: 1209 },
  { planet_name: 'TRAPPIST-1 b', host_name: 'TRAPPIST-1', ra_deg: 346.62, dec_deg: -5.04, discovery_method: 'Transit', period_days: 1.51, transit_depth_pct: 0.73, transit_duration_hrs: 0.95, distance_pc: 12.1, equilibrium_temp_k: 400 },
  { planet_name: 'TRAPPIST-1 c', host_name: 'TRAPPIST-1', ra_deg: 346.62, dec_deg: -5.04, discovery_method: 'Transit', period_days: 2.42, transit_depth_pct: 0.69, transit_duration_hrs: 1.1, distance_pc: 12.1, equilibrium_temp_k: 342 },
  { planet_name: 'TRAPPIST-1 d', host_name: 'TRAPPIST-1', ra_deg: 346.62, dec_deg: -5.04, discovery_method: 'Transit', period_days: 4.05, transit_depth_pct: 0.51, transit_duration_hrs: 1.25, distance_pc: 12.1, equilibrium_temp_k: 288 },
  { planet_name: 'TRAPPIST-1 e', host_name: 'TRAPPIST-1', ra_deg: 346.62, dec_deg: -5.04, discovery_method: 'Transit', period_days: 6.10, transit_depth_pct: 0.41, transit_duration_hrs: 1.4, distance_pc: 12.1, equilibrium_temp_k: 251 },
  { planet_name: 'Kepler-1649 c', host_name: 'Kepler-1649', ra_deg: 281.49, dec_deg: 41.91, discovery_method: 'Transit', period_days: 19.5, transit_depth_pct: 0.13, transit_duration_hrs: 4.5, distance_pc: 95, equilibrium_temp_k: 234 },
  { planet_name: 'WASP-12 b', host_name: 'WASP-12', ra_deg: 97.67, dec_deg: 29.68, discovery_method: 'Transit', period_days: 1.09, transit_depth_pct: 1.5, transit_duration_hrs: 1.85, distance_pc: 410, equilibrium_temp_k: 2516 },
  { planet_name: 'WASP-43 b', host_name: 'WASP-43', ra_deg: 178.93, dec_deg: -10.07, discovery_method: 'Transit', period_days: 0.81, transit_depth_pct: 2.5, transit_duration_hrs: 1.5, distance_pc: 87, equilibrium_temp_k: 1440 },
  { planet_name: 'GJ 1214 b', host_name: 'GJ 1214', ra_deg: 245.07, dec_deg: 4.96, discovery_method: 'Transit', period_days: 1.58, transit_depth_pct: 1.32, transit_duration_hrs: 0.95, distance_pc: 14.6, equilibrium_temp_k: 596 },
  { planet_name: '55 Cancri e', host_name: '55 Cancri', ra_deg: 130.6, dec_deg: 28.31, discovery_method: 'Transit', period_days: 0.74, transit_depth_pct: 0.022, transit_duration_hrs: 1.57, distance_pc: 12.3, equilibrium_temp_k: 1950 },
  { planet_name: 'TOI-849 b', host_name: 'TOI-849', ra_deg: 234.84, dec_deg: -32.69, discovery_method: 'Transit', period_days: 0.765, transit_depth_pct: 0.55, transit_duration_hrs: 1.8, distance_pc: 224, equilibrium_temp_k: 1527 },
  { planet_name: 'K2-18 b', host_name: 'K2-18', ra_deg: 168.36, dec_deg: 7.59, discovery_method: 'Transit', period_days: 32.94, transit_depth_pct: 0.7, transit_duration_hrs: 3.5, distance_pc: 38, equilibrium_temp_k: 265 },
  { planet_name: 'TOI-178 b', host_name: 'TOI-178', ra_deg: 37.43, dec_deg: -29.96, discovery_method: 'Transit', period_days: 1.91, transit_depth_pct: 0.49, transit_duration_hrs: 1.5, distance_pc: 64, equilibrium_temp_k: 677 },
]

function computeNextTransit(transit: Omit<ExoplanetTransit, 'next_transit_ts'>, now: number): number {
  const periodMs = transit.period_days * 86400000
  const referenceEpoch = Date.UTC(2020, 0, 1)
  const elapsed = now - referenceEpoch
  const completed = Math.floor(elapsed / periodMs)
  const nextStart = referenceEpoch + (completed + 1) * periodMs
  return nextStart
}

export function getExoplanetTransits(): ExoplanetTransit[] {
  const now = Date.now()
  const list: ExoplanetTransit[] = BRIGHT_TRANSITING_PLANETS.map(p => ({
    ...p,
    next_transit_ts: computeNextTransit(p, now),
  })).sort((a, b) => a.next_transit_ts - b.next_transit_ts)

  const db = getDb()
  db.prepare('DELETE FROM exoplanet_transits').run()
  const stmt = db.prepare(`
    INSERT INTO exoplanet_transits
      (planet_name, host_name, ra_deg, dec_deg, discovery_method, period_days,
       transit_depth_pct, transit_duration_hrs, next_transit_ts, distance_pc, equilibrium_temp_k)
    VALUES (@planet_name, @host_name, @ra_deg, @dec_deg, @discovery_method, @period_days,
            @transit_depth_pct, @transit_duration_hrs, @next_transit_ts, @distance_pc, @equilibrium_temp_k)
  `)
  for (const t of list) {
    try { stmt.run(t) } catch { /* skip */ }
  }

  return list
}

// ============================================================
// Aurora forecast (derived from Kp)
// ============================================================

export interface AuroraForecast {
  kp_now: number
  kp_next_3h: number
  kp_max_24h: number
  aurora_oval_lat: number
  severity: string | null
  visibility_lat: number
}

export async function getAuroraForecast(): Promise<AuroraForecast> {
  const kp = await getKpForecast()
  if (kp.length === 0) {
    return {
      kp_now: 0,
      kp_next_3h: 0,
      kp_max_24h: 0,
      aurora_oval_lat: 75,
      severity: null,
      visibility_lat: 0,
    }
  }

  const now = Date.now()
  const observedKp = kp.find(k => k.observed !== null && Math.abs(k.ts - now) < 3 * 3600000)
  const kpNow = observedKp?.kp ?? kp[0].kp
  const kp3h = kp.find(k => k.ts > now && k.ts <= now + 3 * 3600000)?.kp ?? kpNow
  const maxKp24h = Math.max(...kp.filter(k => k.ts <= now + 24 * 3600000).map(k => k.kp))

  // Higher Kp pushes aurora oval equatorward. Roughly: oval_lat = 67 - 4 * Kp
  const ovalLat = Math.max(40, 67 - 4 * maxKp24h)
  const visibilityLat = ovalLat + 5

  return {
    kp_now: kpNow,
    kp_next_3h: kp3h,
    kp_max_24h: maxKp24h,
    aurora_oval_lat: ovalLat,
    severity: noaaScaleFromKp(maxKp24h),
    visibility_lat: visibilityLat,
  }
}
