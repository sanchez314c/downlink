import {
  Viewer,
  Entity,
  Cartesian3,
  Color,
  PolylineGlowMaterialProperty,
  PolylineGraphics
} from 'cesium'
import {
  twoline2satrec,
  propagate,
  gstime,
  eciToGeodetic,
  degreesLat,
  degreesLong
} from 'satellite.js'

const TWO_PI = Math.PI * 2

function normalizeLon(deg: number): number {
  while (deg > 180) deg -= 360
  while (deg < -180) deg += 360
  return deg
}

/**
 * Propagate a TLE forward from now, returning segments split at antimeridian crossings.
 * stepSec: seconds between points
 * durationMin: total propagation window in minutes
 * altitudeMeters: if >0, use this altitude for all points (for ground track = 0)
 */
function propagateSegments(
  tleLine1: string,
  tleLine2: string,
  stepSec: number,
  durationMin: number,
  altitudeOverride: number | null = null
): Cartesian3[][] {
  const satrec = twoline2satrec(tleLine1, tleLine2)
  const now = new Date()

  const totalPoints = Math.floor((durationMin * 60) / stepSec) + 1
  const allPoints: { lon: number; lat: number; altM: number }[] = []

  for (let i = 0; i < totalPoints; i++) {
    const t = new Date(now.getTime() + i * stepSec * 1000)
    const result = propagate(satrec, t)
    if (!result.position || typeof result.position === 'boolean') continue

    const gmst = gstime(t)
    const geo = eciToGeodetic(result.position, gmst)
    const lon = normalizeLon(degreesLong(geo.longitude))
    const lat = degreesLat(geo.latitude)
    const altM = altitudeOverride !== null ? altitudeOverride : geo.height * 1000

    allPoints.push({ lon, lat, altM })
  }

  // Split into segments at antimeridian crossings (>170° lon jump)
  const segments: Cartesian3[][] = []
  let currentSegment: Cartesian3[] = []

  for (let i = 0; i < allPoints.length; i++) {
    const pt = allPoints[i]
    if (i > 0) {
      const prev = allPoints[i - 1]
      if (Math.abs(pt.lon - prev.lon) > 170) {
        // Antimeridian crossing — start new segment
        if (currentSegment.length > 1) {
          segments.push(currentSegment)
        }
        currentSegment = []
      }
    }
    currentSegment.push(Cartesian3.fromDegrees(pt.lon, pt.lat, pt.altM))
  }
  if (currentSegment.length > 1) {
    segments.push(currentSegment)
  }

  return segments
}

export class OrbitPath {
  private viewer: Viewer
  private pathEntities: Entity[] = []

  constructor(viewer: Viewer) {
    this.viewer = viewer
  }

  showOrbit(tleLine1: string, tleLine2: string, _noradId: number): void {
    this.hide()

    // 90 minutes, 30-second steps — ~180 points covering one full orbit
    const segments = propagateSegments(tleLine1, tleLine2, 30, 90, null)

    for (const positions of segments) {
      const entity = this.viewer.entities.add({
        polyline: new PolylineGraphics({
          positions,
          width: 1.5,
          material: new PolylineGlowMaterialProperty({
            glowPower: 0.2,
            color: Color.CYAN.withAlpha(0.8)
          }),
          clampToGround: false
        })
      })
      this.pathEntities.push(entity)
    }
  }

  hide(): void {
    for (const entity of this.pathEntities) {
      this.viewer.entities.remove(entity)
    }
    this.pathEntities = []
  }

  destroy(): void {
    this.hide()
  }
}
