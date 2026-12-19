import {
  Viewer,
  Entity,
  Cartesian3,
  Color,
  PolylineDashMaterialProperty,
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

function normalizeLon(deg: number): number {
  while (deg > 180) deg -= 360
  while (deg < -180) deg += 360
  return deg
}

function propagateGroundSegments(
  tleLine1: string,
  tleLine2: string,
  stepSec: number,
  durationMin: number
): Cartesian3[][] {
  const satrec = twoline2satrec(tleLine1, tleLine2)
  const now = new Date()

  const totalPoints = Math.floor((durationMin * 60) / stepSec) + 1
  const allPoints: { lon: number; lat: number }[] = []

  for (let i = 0; i < totalPoints; i++) {
    const t = new Date(now.getTime() + i * stepSec * 1000)
    const result = propagate(satrec, t)
    if (!result.position || typeof result.position === 'boolean') continue

    const gmst = gstime(t)
    const geo = eciToGeodetic(result.position, gmst)
    const lon = normalizeLon(degreesLong(geo.longitude))
    const lat = degreesLat(geo.latitude)
    allPoints.push({ lon, lat })
  }

  const segments: Cartesian3[][] = []
  let currentSegment: Cartesian3[] = []

  for (let i = 0; i < allPoints.length; i++) {
    const pt = allPoints[i]
    if (i > 0) {
      const prev = allPoints[i - 1]
      if (Math.abs(pt.lon - prev.lon) > 170) {
        if (currentSegment.length > 1) {
          segments.push(currentSegment)
        }
        currentSegment = []
      }
    }
    currentSegment.push(Cartesian3.fromDegrees(pt.lon, pt.lat, 0))
  }
  if (currentSegment.length > 1) {
    segments.push(currentSegment)
  }

  return segments
}

export class GroundTrack {
  private viewer: Viewer
  private trackEntities: Entity[] = []

  constructor(viewer: Viewer) {
    this.viewer = viewer
  }

  showTrack(tleLine1: string, tleLine2: string): void {
    this.hide()

    // 90 minutes, 30-second steps at altitude 0 (ground projection)
    const segments = propagateGroundSegments(tleLine1, tleLine2, 30, 90)

    for (const positions of segments) {
      const entity = this.viewer.entities.add({
        polyline: new PolylineGraphics({
          positions,
          width: 1,
          material: new PolylineDashMaterialProperty({
            color: Color.CYAN.withAlpha(0.3),
            dashLength: 8
          }),
          clampToGround: true
        })
      })
      this.trackEntities.push(entity)
    }
  }

  hide(): void {
    for (const entity of this.trackEntities) {
      this.viewer.entities.remove(entity)
    }
    this.trackEntities = []
  }

  destroy(): void {
    this.hide()
  }
}
