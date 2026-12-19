import { getDb } from '../db/index.js'
import { twoline2satrec, propagate, gstime, eciToGeodetic, degreesLat, degreesLong, jday, sunPos } from 'satellite.js'

// ============================================================
// Mission Ops — tasking planner, link budget, coverage, footprints
// ============================================================

export interface MissionTask {
  id: number
  name: string
  norad_id: number | null
  aoi: string
  start_ts: number | null
  end_ts: number | null
  status: string
  priority: number
  constraints: string | null
  notes: string | null
  created_at: number
}

export interface CoverageWindow {
  id: number
  norad_id: number
  sensor: string
  aoi: string
  aos_ts: number
  los_ts: number
  max_elevation: number
  off_nadir: number
  sun_elevation: number
  created_at: number
}

export interface LinkBudgetResult {
  name: string
  norad_id: number | null
  band: string
  frequency_ghz: number
  tx_power_dbw: number
  tx_gain_dbi: number
  rx_gain_dbi: number
  bandwidth_hz: number
  system_temp_k: number
  range_km: number
  eirp_dbw: number
  fspl_db: number
  cno_dbhz: number
  cn0_required_dbhz: number
  margin_db: number
  data_rate_bps: number
  notes: string | null
}

export interface SensorFootprintParams {
  norad_id: number
  tleLine1: string
  tleLine2: string
  halfAngleDeg: number
  altitudeOffsetKm: number
}

export interface SensorFootprint {
  norad_id: number
  ts: number
  lat: number
  lon: number
  alt_km: number
  swath_km: number
  footprint_points: Array<{ lat: number; lon: number }>
}

const EARTH_RADIUS_KM = 6371.0
const SPEED_OF_LIGHT = 299792458
const BOLTZMANN = 1.38064852e-23

export function getTasks(status?: string): MissionTask[] {
  const db = getDb()
  if (status) {
    return db.prepare('SELECT * FROM mission_tasks WHERE status = ? ORDER BY priority ASC, created_at DESC').all(status) as MissionTask[]
  }
  return db.prepare('SELECT * FROM mission_tasks ORDER BY priority ASC, created_at DESC').all() as MissionTask[]
}

export function createTask(input: Omit<MissionTask, 'id' | 'created_at'>): MissionTask {
  const db = getDb()
  const result = db.prepare(`
    INSERT INTO mission_tasks (name, norad_id, aoi, start_ts, end_ts, status, priority, constraints, notes)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
  `).run(input.name, input.norad_id, input.aoi, input.start_ts, input.end_ts, input.status, input.priority, input.constraints, input.notes)
  return { ...input, id: Number(result.lastInsertRowid), created_at: Date.now() }
}

export function updateTask(id: number, patch: Partial<MissionTask>): void {
  const db = getDb()
  const current = db.prepare('SELECT * FROM mission_tasks WHERE id = ?').get(id) as MissionTask | undefined
  if (!current) return
  const next = { ...current, ...patch, id }
  db.prepare(`
    UPDATE mission_tasks SET name=?, norad_id=?, aoi=?, start_ts=?, end_ts=?, status=?, priority=?, constraints=?, notes=?
    WHERE id=?
  `).run(next.name, next.norad_id, next.aoi, next.start_ts, next.end_ts, next.status, next.priority, next.constraints, next.notes, id)
}

export function deleteTask(id: number): void {
  const db = getDb()
  db.prepare('DELETE FROM mission_tasks WHERE id = ?').run(id)
}

function isInShadow(satEci: { x: number; y: number; z: number }, date: Date): boolean {
  const jd = jday(date)
  const sunResult = sunPos(jd)
  const sunEci = sunResult.rsun
  const sunMag = Math.sqrt(sunEci.x ** 2 + sunEci.y ** 2 + sunEci.z ** 2)
  if (sunMag === 0) return false
  const ux = sunEci.x / sunMag
  const uy = sunEci.y / sunMag
  const uz = sunEci.z / sunMag
  const proj = satEci.x * ux + satEci.y * uy + satEci.z * uz
  if (proj > 0) return false
  const perpX = satEci.x - proj * ux
  const perpY = satEci.y - proj * uy
  const perpZ = satEci.z - proj * uz
  const perpDist = Math.sqrt(perpX ** 2 + perpY ** 2 + perpZ ** 2)
  return perpDist < EARTH_RADIUS_KM
}

/**
 * Compute coverage windows (visibility opportunities) for a satellite
 * over an AOI centroid. Uses SGP4 propagation in 30s steps.
 */
export function computeCoverage(
  tleLine1: string,
  tleLine2: string,
  noradId: number,
  observer: { lat: number; lon: number; alt: number },
  days: number,
  minElevationDeg: number,
  sensor: string = 'EO',
  aoiLabel: string = ''
): CoverageWindow[] {
  const satrec = twoline2satrec(tleLine1, tleLine2)
  const observerRad = {
    latitude: observer.lat * Math.PI / 180,
    longitude: observer.lon * Math.PI / 180,
    height: observer.alt,
  }
  const windows: CoverageWindow[] = []
  const now = Date.now()
  const horizonMs = days * 86400000
  const stepMs = 30_000

  let inWindow = false
  let aos = 0
  let maxEl = 0
  let sunElev = 0

  for (let t = now; t <= now + horizonMs; t += stepMs) {
    const date = new Date(t)
    const pv = propagate(satrec, date)
    if (typeof pv.position === 'boolean' || !pv.position) continue

    const gmst = gstime(date)
    const posEci = pv.position as { x: number; y: number; z: number }
    const geo = eciToGeodetic(posEci, gmst)
    const satLat = degreesLat(geo.latitude)
    const satLon = degreesLong(geo.longitude)
    const satAlt = geo.height

    // Distance satellite to observer
    const dLat = (satLat - observer.lat) * Math.PI / 180
    const dLon = (satLon - observer.lon) * Math.PI / 180
    const a = Math.sin(dLat / 2) ** 2 + Math.cos(observer.lat * Math.PI / 180) * Math.cos(satLat * Math.PI / 180) * Math.sin(dLon / 2) ** 2
    const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a))
    const surfaceDist = EARTH_RADIUS_KM * c
    const slantRange = Math.sqrt(surfaceDist ** 2 + satAlt ** 2)

    // Off-nadir angle (observer as seen from satellite)
    const earthSubtended = Math.acos(EARTH_RADIUS_KM / (EARTH_RADIUS_KM + satAlt))
    const lookAngle = Math.acos((EARTH_RADIUS_KM + satAlt) / (slantRange / 1000 + EARTH_RADIUS_KM) * Math.sin(earthSubtended))
    const elevDeg = (earthSubtended - lookAngle) * 180 / Math.PI

    if (elevDeg >= minElevationDeg) {
      if (!inWindow) {
        inWindow = true
        aos = t
        maxEl = elevDeg
        sunElev = isInShadow(posEci, date) ? -10 : 5
      } else if (elevDeg > maxEl) {
        maxEl = elevDeg
      }
    } else if (inWindow) {
      inWindow = false
      if (maxEl >= minElevationDeg && t - aos > 30000) {
        windows.push({
          id: 0,
          norad_id: noradId,
          sensor,
          aoi: aoiLabel || `${observer.lat.toFixed(2)},${observer.lon.toFixed(2)}`,
          aos_ts: aos,
          los_ts: t,
          max_elevation: Math.round(maxEl * 10) / 10,
          off_nadir: Math.round((90 - maxEl) * 10) / 10,
          sun_elevation: sunElev,
          created_at: Date.now(),
        })
      }
    }
  }

  // Persist
  const db = getDb()
  const stmt = db.prepare(`
    INSERT INTO coverage_windows (norad_id, sensor, aoi, aos_ts, los_ts, max_elevation, off_nadir, sun_elevation)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?)
  `)
  for (const w of windows) {
    stmt.run(w.norad_id, w.sensor, w.aoi, w.aos_ts, w.los_ts, w.max_elevation, w.off_nadir, w.sun_elevation)
  }

  return windows
}

export function getCoverageWindows(noradId?: number, future: boolean = true): CoverageWindow[] {
  const db = getDb()
  if (noradId) {
    if (future) {
      return db.prepare('SELECT * FROM coverage_windows WHERE norad_id = ? AND aos_ts >= ? ORDER BY aos_ts ASC').all(noradId, Date.now()) as CoverageWindow[]
    }
    return db.prepare('SELECT * FROM coverage_windows WHERE norad_id = ? ORDER BY aos_ts DESC').all(noradId) as CoverageWindow[]
  }
  return db.prepare('SELECT * FROM coverage_windows WHERE aos_ts >= ? ORDER BY aos_ts ASC').all(Date.now()) as CoverageWindow[]
}

/**
 * ITU-R link budget calculation
 * Returns C/N0, FSPL, EIRP, and margin
 */
export function computeLinkBudget(params: {
  name: string
  norad_id?: number
  band: string
  frequency_ghz: number
  tx_power_dbw: number
  tx_gain_dbi: number
  rx_gain_dbi: number
  bandwidth_hz: number
  system_temp_k: number
  range_km: number
  data_rate_bps: number
  required_eb_no_db?: number
  notes?: string
}): LinkBudgetResult {
  const freqHz = params.frequency_ghz * 1e9
  const rangeM = params.range_km * 1000
  const wavelength = SPEED_OF_LIGHT / freqHz

  // FSPL = (4*pi*d/lambda)^2 = 20*log10(4*pi*d*f/c)
  const fsplDb = 20 * Math.log10((4 * Math.PI * rangeM * freqHz) / SPEED_OF_LIGHT)
  const eirpDbw = params.tx_power_dbw + params.tx_gain_dbi
  // C/N0 = EIRP + G/T - FSPL - k (where k in dBW/K/Hz = -228.6)
  const gtDb = params.rx_gain_dbi - 10 * Math.log10(params.system_temp_k)
  const cn0DbHz = eirpDbw + gtDb - fsplDb + 228.6

  // Required Eb/N0 for typical modulation (assume 10 dB for BPSK/QPSK at BER 1e-6)
  const requiredEbNo = params.required_eb_no_db ?? 10
  const cn0RequiredDbHz = requiredEbNo + 10 * Math.log10(params.data_rate_bps)

  const marginDb = cn0DbHz - cn0RequiredDbHz

  const result: LinkBudgetResult = {
    name: params.name,
    norad_id: params.norad_id ?? null,
    band: params.band,
    frequency_ghz: params.frequency_ghz,
    tx_power_dbw: params.tx_power_dbw,
    tx_gain_dbi: params.tx_gain_dbi,
    rx_gain_dbi: params.rx_gain_dbi,
    bandwidth_hz: params.bandwidth_hz,
    system_temp_k: params.system_temp_k,
    range_km: params.range_km,
    eirp_dbw: Math.round(eirpDbw * 100) / 100,
    fspl_db: Math.round(fsplDb * 100) / 100,
    cno_dbhz: Math.round(cn0DbHz * 100) / 100,
    cn0_required_dbhz: Math.round(cn0RequiredDbHz * 100) / 100,
    margin_db: Math.round(marginDb * 100) / 100,
    data_rate_bps: params.data_rate_bps,
    notes: params.notes ?? null,
  }

  return result
}

export function saveLinkBudget(result: LinkBudgetResult): number {
  const db = getDb()
  const r = db.prepare(`
    INSERT INTO link_budgets
      (name, norad_id, band, frequency_ghz, tx_power_dbw, tx_gain_dbi, rx_gain_dbi,
       bandwidth_hz, system_temp_k, range_km, eirp_dbw, cno_dbhz, margin_db, data_rate_bps, notes)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `).run(
    result.name, result.norad_id, result.band, result.frequency_ghz,
    result.tx_power_dbw, result.tx_gain_dbi, result.rx_gain_dbi,
    result.bandwidth_hz, result.system_temp_k, result.range_km,
    result.eirp_dbw, result.cno_dbhz, result.margin_db, result.data_rate_bps, result.notes
  )
  return Number(r.lastInsertRowid)
}

export function getSavedLinkBudgets(): Array<{ id: number; name: string; norad_id: number | null; band: string; margin_db: number; created_at: number }> {
  const db = getDb()
  return db.prepare('SELECT id, name, norad_id, band, margin_db, created_at FROM link_budgets ORDER BY created_at DESC LIMIT 50').all() as Array<{ id: number; name: string; norad_id: number | null; band: string; margin_db: number; created_at: number }>
}

/**
 * Compute sensor footprint as a polygon on the ground
 */
export function computeSensorFootprint(params: SensorFootprintParams, maxPoints: number = 36): SensorFootprint {
  const satrec = twoline2satrec(params.tleLine1, params.tleLine2)
  const now = new Date()
  const pv = propagate(satrec, now)
  if (typeof pv.position === 'boolean' || !pv.position) throw new Error('propagation failed')

  const gmst = gstime(now)
  const posEci = pv.position as { x: number; y: number; z: number }
  const geo = eciToGeodetic(posEci, gmst)
  const satLat = degreesLat(geo.latitude) * Math.PI / 180
  const satLon = degreesLong(geo.longitude) * Math.PI / 180
  const satAlt = geo.height

  const satRadius = EARTH_RADIUS_KM + satAlt
  // Angular radius of footprint on Earth surface
  const rho = Math.acos(EARTH_RADIUS_KM / satRadius)
  // Angular swath radius
  const halfAngleRad = params.halfAngleDeg * Math.PI / 180
  const swathAngularRadius = Math.atan(Math.sin(halfAngleRad) * Math.sin(rho) / (1 - Math.cos(halfAngleRad) * (1 - Math.cos(halfAngleRad))))
  // Edge case: when sat very low, swath is constrained by horizon not sensor FOV
  const effectiveRadius = Math.min(rho, swathAngularRadius)

  // Approximate swath diameter in km (1 degree lat ~111.32 km)
  const swathKm = 2 * effectiveRadius * EARTH_RADIUS_KM

  const points: Array<{ lat: number; lon: number }> = []
  for (let i = 0; i < maxPoints; i++) {
    const bearing = (i / maxPoints) * 2 * Math.PI
    const lat2 = Math.asin(
      Math.sin(satLat) * Math.cos(effectiveRadius) +
      Math.cos(satLat) * Math.sin(effectiveRadius) * Math.cos(bearing)
    )
    const lon2 = satLon + Math.atan2(
      Math.sin(bearing) * Math.sin(effectiveRadius) * Math.cos(satLat),
      Math.cos(effectiveRadius) - Math.sin(satLat) * Math.sin(lat2)
    )
    points.push({
      lat: lat2 * 180 / Math.PI,
      lon: ((lon2 * 180 / Math.PI + 540) % 360) - 180,
    })
  }

  return {
    norad_id: params.norad_id,
    ts: now.getTime(),
    lat: satLat * 180 / Math.PI,
    lon: ((satLon * 180 / Math.PI + 540) % 360) - 180,
    alt_km: Math.round(satAlt * 10) / 10,
    swath_km: Math.round(swathKm),
    footprint_points: points,
  }
}
