import {
  twoline2satrec,
  propagate,
  gstime,
  eciToGeodetic,
  ecfToLookAngles,
  eciToEcf,
  degreesLat,
  degreesLong,
  sunPos,
  jday
} from 'satellite.js'

export interface ObserverLocation {
  lat: number  // degrees
  lon: number  // degrees
  alt: number  // km
}

export interface PassData {
  aos: number         // timestamp ms
  los: number         // timestamp ms
  maxElevation: number   // degrees
  azimuthAos: number     // degrees
  azimuthLos: number     // degrees
  duration: number       // seconds
  isVisible: boolean     // satellite sunlit + observer in dark
}

const DEG_TO_RAD = Math.PI / 180
const RAD_TO_DEG = 180 / Math.PI
const MIN_ELEVATION_DEG = 5   // ignore grazing passes below 5 degrees
const STEP_SECONDS = 30       // 30s propagation step

/**
 * Compute solar elevation angle from observer geodetic position.
 * Returns elevation in degrees. Negative = sun below horizon.
 */
function solarElevation(date: Date, observerRad: { latitude: number; longitude: number; height: number }): number {
  const gmst = gstime(date)
  const jd = jday(date)
  const sunResult = sunPos(jd)
  const sunVec = sunResult.rsun
  const sunEcf = eciToEcf(sunVec, gmst)
  const lookAngles = ecfToLookAngles(observerRad, sunEcf)
  return (lookAngles.elevation as number) * RAD_TO_DEG
}

/**
 * Check if satellite is in sunlight by testing if it's outside Earth's shadow cone.
 * Earth radius ~6371 km. Satellite position in ECI km.
 */
function isSatelliteSunlit(satEci: { x: number; y: number; z: number }, date: Date): boolean {
  const jd = jday(date)
  const sunResult = sunPos(jd)
  const sunEci = sunResult.rsun
  const earthRadius = 6371.0  // km

  // Vector from Earth center to satellite
  const satX = satEci.x
  const satY = satEci.y
  const satZ = satEci.z

  // Vector from Earth center to Sun
  const sunX = sunEci.x
  const sunY = sunEci.y
  const sunZ = sunEci.z

  // Project satellite position onto sun direction
  const sunMag = Math.sqrt(sunX ** 2 + sunY ** 2 + sunZ ** 2)
  const sunUnitX = sunX / sunMag
  const sunUnitY = sunY / sunMag
  const sunUnitZ = sunZ / sunMag

  const proj = satX * sunUnitX + satY * sunUnitY + satZ * sunUnitZ

  // If satellite is on same side as sun from Earth, it's lit
  if (proj > 0) return true

  // Distance from satellite to the sun-Earth axis
  const perpX = satX - proj * sunUnitX
  const perpY = satY - proj * sunUnitY
  const perpZ = satZ - proj * sunUnitZ
  const perpDist = Math.sqrt(perpX ** 2 + perpY ** 2 + perpZ ** 2)

  // If perpendicular distance > Earth radius, satellite is outside shadow cylinder
  return perpDist > earthRadius
}

export function predictPasses(
  tleLine1: string,
  tleLine2: string,
  observer: ObserverLocation,
  days: number
): PassData[] {
  const clampedDays = Math.min(Math.max(days, 1), 7)
  const satrec = twoline2satrec(tleLine1, tleLine2)

  const observerRad = {
    latitude: observer.lat * DEG_TO_RAD,
    longitude: observer.lon * DEG_TO_RAD,
    height: observer.alt
  }

  const passes: PassData[] = []
  const startMs = Date.now()
  const endMs = startMs + clampedDays * 24 * 60 * 60 * 1000
  const stepMs = STEP_SECONDS * 1000

  let inPass = false
  let aosMs = 0
  let losMs = 0
  let maxEl = 0
  let azAos = 0
  let azLos = 0
  let satSunlit = false
  let obsDark = false

  for (let t = startMs; t <= endMs; t += stepMs) {
    const date = new Date(t)
    const pv = propagate(satrec, date)

    if (typeof pv.position === 'boolean' || !pv.position) continue

    const gmst = gstime(date)
    const posEcf = eciToEcf(pv.position as { x: number; y: number; z: number }, gmst)
    const lookAngles = ecfToLookAngles(observerRad, posEcf)

    const elevDeg = (lookAngles.elevation as number) * RAD_TO_DEG
    const azDeg = (lookAngles.azimuth as number) * RAD_TO_DEG

    if (elevDeg >= MIN_ELEVATION_DEG) {
      if (!inPass) {
        // AOS detected
        inPass = true
        aosMs = t
        maxEl = elevDeg
        azAos = azDeg
        satSunlit = isSatelliteSunlit(pv.position as { x: number; y: number; z: number }, date)
        obsDark = solarElevation(date, observerRad) < -6
      } else {
        if (elevDeg > maxEl) {
          maxEl = elevDeg
        }
        // Track visibility — if any moment is visible, flag the pass
        if (!satSunlit) {
          satSunlit = isSatelliteSunlit(pv.position as { x: number; y: number; z: number }, date)
        }
        if (!obsDark) {
          obsDark = solarElevation(date, observerRad) < -6
        }
        azLos = azDeg
        losMs = t
      }
    } else {
      if (inPass) {
        // LOS detected
        inPass = false
        const durationSec = (losMs - aosMs) / 1000

        if (maxEl >= MIN_ELEVATION_DEG && durationSec > 30) {
          passes.push({
            aos: aosMs,
            los: losMs,
            maxElevation: Math.round(maxEl * 10) / 10,
            azimuthAos: Math.round(azAos * 10) / 10,
            azimuthLos: Math.round(azLos * 10) / 10,
            duration: Math.round(durationSec),
            isVisible: satSunlit && obsDark
          })
        }

        // Reset state
        maxEl = 0
        azAos = 0
        azLos = 0
        satSunlit = false
        obsDark = false
      }
    }
  }

  // Handle pass still active at end of prediction window
  if (inPass && losMs > 0 && maxEl >= MIN_ELEVATION_DEG) {
    const durationSec = (losMs - aosMs) / 1000
    if (durationSec > 30) {
      passes.push({
        aos: aosMs,
        los: losMs,
        maxElevation: Math.round(maxEl * 10) / 10,
        azimuthAos: Math.round(azAos * 10) / 10,
        azimuthLos: Math.round(azLos * 10) / 10,
        duration: Math.round(durationSec),
        isVisible: satSunlit && obsDark
      })
    }
  }

  return passes.sort((a, b) => a.aos - b.aos)
}
