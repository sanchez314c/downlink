import {
  Viewer,
  Entity,
  Cartesian3,
  Color,
  PolygonGraphics,
  PolygonHierarchy,
  PolylineGraphics,
  ColorMaterialProperty,
  ArcType
} from 'cesium'

const STATUS_RGB: Record<string, [number, number, number]> = {
  pending: [0.961, 0.620, 0.043],
  active: [0.024, 0.714, 0.831],
  done: [0.133, 0.772, 0.369],
  failed: [0.937, 0.267, 0.267]
}

const CYAN_RGB: [number, number, number] = [0.024, 0.714, 0.831]

function statusColor(status: string, alpha: number): Color {
  const rgb = STATUS_RGB[status] || STATUS_RGB.pending
  return new Color(rgb[0], rgb[1], rgb[2], alpha)
}

function cyanColor(alpha: number): Color {
  return new Color(CYAN_RGB[0], CYAN_RGB[1], CYAN_RGB[2], alpha)
}

function marginRGB(marginDb: number): [number, number, number] {
  if (marginDb < 0) return [0.937, 0.267, 0.267]
  if (marginDb < 3) return [0.918, 0.702, 0.031]
  return [0.133, 0.772, 0.369]
}

function marginColor(marginDb: number, alpha: number): Color {
  const [r, g, b] = marginRGB(marginDb)
  return new Color(r, g, b, alpha)
}

function circleToPolygon(lat: number, lon: number, radiusKm: number, segments = 48): Cartesian3[] {
  const pts: Cartesian3[] = []
  const radiusDeg = radiusKm / 111.0
  const cosLat = Math.cos((lat * Math.PI) / 180) || 1e-6
  for (let i = 0; i < segments; i++) {
    const angle = (i / segments) * Math.PI * 2
    const dLat = Math.cos(angle) * radiusDeg
    const dLon = (Math.sin(angle) * radiusDeg) / cosLat
    pts.push(Cartesian3.fromDegrees(lon + dLon, lat + dLat, 0))
  }
  return pts
}

export interface AOIRectSpec {
  id: number | string
  status: string
  west: number
  south: number
  east: number
  north: number
  label: string
  selected: boolean
}

export interface AOICircleSpec {
  id: number | string
  status: string
  lat: number
  lon: number
  radius_km: number
  label: string
  selected: boolean
}

export interface ConeSpec {
  satLat: number
  satLon: number
  satAltKm: number
  targetLat: number
  targetLon: number
}

export interface FootprintSpec {
  key: string
  points: Array<{ lat: number; lon: number }>
  selected: boolean
}

export interface LinkLineSpec {
  id: number
  groundLat: number
  groundLon: number
  satLat: number
  satLon: number
  satAltKm: number
  marginDb: number
  selected: boolean
}

export class MissionOverlay {
  private viewer: Viewer
  private aoiEntities: Entity[] = []
  private coneEntities: Entity[] = []
  private footprintEntities: Entity[] = []
  private linkEntities: Entity[] = []
  private visible = true

  constructor(viewer: Viewer) {
    this.viewer = viewer
  }

  setAOIs(rects: AOIRectSpec[], circles: AOICircleSpec[]): void {
    this.removeEntities(this.aoiEntities)
    this.aoiEntities = []

    for (const r of rects) {
      const fill = statusColor(r.status, r.selected ? 0.35 : 0.18)
      const outline = statusColor(r.status, 0.9)
      const entity = this.viewer.entities.add({
        name: r.label,
        polygon: new PolygonGraphics({
          hierarchy: new PolygonHierarchy([
            Cartesian3.fromDegrees(r.west, r.south),
            Cartesian3.fromDegrees(r.east, r.south),
            Cartesian3.fromDegrees(r.east, r.north),
            Cartesian3.fromDegrees(r.west, r.north)
          ]),
          material: new ColorMaterialProperty(fill),
          outline: true,
          outlineColor: outline,
          outlineWidth: r.selected ? 2 : 1,
          height: 0
        }),
        show: this.visible
      })
      this.aoiEntities.push(entity)
    }

    for (const c of circles) {
      const fill = statusColor(c.status, c.selected ? 0.35 : 0.18)
      const outline = statusColor(c.status, 0.9)
      const poly = circleToPolygon(c.lat, c.lon, c.radius_km)
      const entity = this.viewer.entities.add({
        name: c.label,
        polygon: new PolygonGraphics({
          hierarchy: new PolygonHierarchy(poly),
          material: new ColorMaterialProperty(fill),
          outline: true,
          outlineColor: outline,
          outlineWidth: c.selected ? 2 : 1,
          height: 0
        }),
        show: this.visible
      })
      this.aoiEntities.push(entity)
    }
  }

  setCone(cone: ConeSpec | null): void {
    this.removeEntities(this.coneEntities)
    this.coneEntities = []
    if (!cone) return
    const satPos = Cartesian3.fromDegrees(cone.satLon, cone.satLat, Math.max(0, cone.satAltKm) * 1000)
    const targetPos = Cartesian3.fromDegrees(cone.targetLon, cone.targetLat, 0)
    const color = cyanColor(0.75)
    const entity = this.viewer.entities.add({
      name: 'Coverage cone',
      polyline: new PolylineGraphics({
        positions: [satPos, targetPos],
        width: 2,
        material: new ColorMaterialProperty(color),
        arcType: ArcType.NONE
      }),
      show: this.visible
    })
    this.coneEntities.push(entity)
  }

  setFootprints(footprints: FootprintSpec[]): void {
    this.removeEntities(this.footprintEntities)
    this.footprintEntities = []
    for (const fp of footprints) {
      if (fp.points.length < 3) continue
      const positions = fp.points.map((p) => Cartesian3.fromDegrees(p.lon, p.lat, 0))
      const fillAlpha = fp.selected ? 0.4 : 0.2
      const outlineAlpha = fp.selected ? 0.95 : 0.7
      const entity = this.viewer.entities.add({
        name: 'Sensor footprint',
        polygon: new PolygonGraphics({
          hierarchy: new PolygonHierarchy(positions),
          material: new ColorMaterialProperty(cyanColor(fillAlpha)),
          outline: true,
          outlineColor: cyanColor(outlineAlpha),
          outlineWidth: fp.selected ? 2 : 1,
          height: 0
        }),
        show: this.visible
      })
      this.footprintEntities.push(entity)
    }
  }

  setLinkLines(lines: LinkLineSpec[]): void {
    this.removeEntities(this.linkEntities)
    this.linkEntities = []
    for (const line of lines) {
      const groundPos = Cartesian3.fromDegrees(line.groundLon, line.groundLat, 0)
      const satPos = Cartesian3.fromDegrees(line.satLon, line.satLat, Math.max(0, line.satAltKm) * 1000)
      const color = marginColor(line.marginDb, line.selected ? 1.0 : 0.75)
      const entity = this.viewer.entities.add({
        name: `Link ${line.id}`,
        polyline: new PolylineGraphics({
          positions: [groundPos, satPos],
          width: line.selected ? 3 : 2,
          material: new ColorMaterialProperty(color),
          arcType: ArcType.NONE
        }),
        show: this.visible
      })
      this.linkEntities.push(entity)
    }
  }

  private removeEntities(ents: Entity[]): void {
    for (const e of ents) this.viewer.entities.remove(e)
  }

  setVisible(visible: boolean): void {
    this.visible = visible
    const all = [...this.aoiEntities, ...this.coneEntities, ...this.footprintEntities, ...this.linkEntities]
    for (const entity of all) entity.show = visible
  }

  clear(): void {
    this.removeEntities(this.aoiEntities)
    this.removeEntities(this.coneEntities)
    this.removeEntities(this.footprintEntities)
    this.removeEntities(this.linkEntities)
    this.aoiEntities = []
    this.coneEntities = []
    this.footprintEntities = []
    this.linkEntities = []
  }

  destroy(): void {
    this.clear()
  }
}
