import {
  Viewer,
  Entity,
  Cartesian2,
  Cartesian3,
  Color,
  PointGraphics,
  LabelGraphics,
  LabelStyle,
  BillboardGraphics,
  EllipseGraphics,
  ColorMaterialProperty,
  ConstantProperty,
  ScreenSpaceEventHandler,
  ScreenSpaceEventType,
  defined,
  HeightReference
} from 'cesium'

interface NeoPoint {
  id: string
  name: string
  lat: number
  lon: number
  approachTs: number
  hazardous: boolean
}

interface MeteorPoint {
  id: string
  name: string
  ra: number
  dec: number
  zhr: number
}

interface ExoPoint {
  planetName: string
  hostName: string
  ra: number
  dec: number
}

interface AuroraState {
  visibilityLat: number
  ovalLat: number
  kp: number
}

const NORTH_GEO_POLE = { lat: 80.4, lon: -72.5 }
const SOUTH_GEO_POLE = { lat: -80.3, lon: 57.8 }
const METERS_PER_DEGREE = 111_000
const AURORA_COLOR_RGB = [0.133, 0.772, 0.369]
const AURORA_FILL_ALPHA = 0.22
const AURORA_OUTLINE_ALPHA = 0.75

function gmstDegrees(date: Date): number {
  const jd = date.getTime() / 86_400_000 + 2_440_587.5
  const T = (jd - 2_451_545.0) / 36_525.0
  const utHours = date.getUTCHours() + date.getUTCMinutes() / 60 + date.getUTCSeconds() / 3600
  let gmstHours = 6.697374558 + 2400.051336 * T + 0.000025862 * T * T
  gmstHours += 1.0027379093 * utHours
  gmstHours = ((gmstHours % 24) + 24) % 24
  return gmstHours * 15
}

function radecToLonLat(ra: number, dec: number, date: Date): { lat: number; lon: number } {
  const gmst = gmstDegrees(date)
  let lon = ra - gmst
  lon = ((lon + 180) % 360 + 360) % 360 - 180
  return { lat: dec, lon }
}

function encodeSvg(svg: string): string {
  return 'data:image/svg+xml;base64,' + btoa(svg)
}

function triangleIcon(color: string): string {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 20 20"><polygon points="10,2 18,18 2,18" fill="${color}" stroke="rgba(0,0,0,0.85)" stroke-width="1"/></svg>`
  return encodeSvg(svg)
}

function starIcon(color: string): string {
  const cx = 10
  const cy = 10
  const outer = 8
  const inner = 3.4
  const pts: string[] = []
  for (let i = 0; i < 10; i++) {
    const r = i % 2 === 0 ? outer : inner
    const angle = -Math.PI / 2 + (i * Math.PI) / 5
    pts.push(`${(cx + r * Math.cos(angle)).toFixed(2)},${(cy + r * Math.sin(angle)).toFixed(2)}`)
  }
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 20 20"><polygon points="${pts.join(' ')}" fill="${color}" stroke="rgba(0,0,0,0.85)" stroke-width="0.8"/></svg>`
  return encodeSvg(svg)
}

function hazardousColor(hazardous: boolean): string {
  return hazardous ? '#ef4444' : '#f97316'
}

function zhrHexColor(zhr: number): string {
  if (zhr >= 80) return '#ef4444'
  if (zhr >= 40) return '#f97316'
  if (zhr >= 15) return '#eab308'
  return '#22c55e'
}

function auroraFillColor(): Color {
  const [r, g, b] = AURORA_COLOR_RGB
  return new Color(r, g, b, AURORA_FILL_ALPHA)
}

function auroraOutlineColor(): Color {
  const [r, g, b] = AURORA_COLOR_RGB
  return new Color(r, g, b, AURORA_OUTLINE_ALPHA)
}

function formatApproach(ts: number): string {
  const d = new Date(ts)
  if (Number.isNaN(d.getTime())) return '--'
  const pad = (n: number) => n.toString().padStart(2, '0')
  return `${d.getUTCFullYear()}-${pad(d.getUTCMonth() + 1)}-${pad(d.getUTCDate())} ${pad(d.getUTCHours())}:${pad(d.getUTCMinutes())} UTC`
}

export class SkyOverlay {
  private viewer: Viewer
  private neoEntities: Entity[] = []
  private meteorEntities: Entity[] = []
  private exoEntities: Entity[] = []
  private auroraEntities: Entity[] = []
  private handler: ScreenSpaceEventHandler
  private visible = true

  constructor(viewer: Viewer) {
    this.viewer = viewer
    this.handler = new ScreenSpaceEventHandler(viewer.scene.canvas)
    this.bindPickHandler()
  }

  private bindPickHandler(): void {
    this.handler.setInputAction((click: ScreenSpaceEventHandler.PositionedEvent) => {
      const all = [...this.neoEntities, ...this.meteorEntities, ...this.exoEntities]
      for (const ent of all) {
        if (ent.label) ent.label.show = new ConstantProperty(false)
      }
      const picked = this.viewer.scene.pick(click.position)
      if (defined(picked) && picked.id instanceof Entity && all.includes(picked.id)) {
        const entity = picked.id as Entity
        if (entity.label) entity.label.show = new ConstantProperty(true)
      }
    }, ScreenSpaceEventType.LEFT_CLICK)
  }

  setNEOs(neos: NeoPoint[]): void {
    this.removeEntities(this.neoEntities)
    this.neoEntities = []
    for (const neo of neos) {
      const icon = triangleIcon(hazardousColor(neo.hazardous))
      const label = `${neo.name}\n${formatApproach(neo.approachTs)}`
      const entity = this.viewer.entities.add({
        name: neo.name,
        position: Cartesian3.fromDegrees(neo.lon, neo.lat, 1_000_000),
        billboard: new BillboardGraphics({
          image: new ConstantProperty(icon),
          width: new ConstantProperty(16),
          height: new ConstantProperty(16),
          disableDepthTestDistance: new ConstantProperty(Number.POSITIVE_INFINITY),
          heightReference: new ConstantProperty(HeightReference.NONE)
        }),
        label: new LabelGraphics({
          text: new ConstantProperty(label),
          font: new ConstantProperty('11px ui-monospace, monospace'),
          fillColor: new ConstantProperty(Color.fromCssColorString('#e5e7eb')),
          outlineColor: new ConstantProperty(Color.BLACK),
          outlineWidth: new ConstantProperty(2),
          style: new ConstantProperty(LabelStyle.FILL_AND_OUTLINE),
          pixelOffset: new Cartesian2(10, -10),
          showBackground: new ConstantProperty(true),
          backgroundColor: new ConstantProperty(new Color(0.04, 0.05, 0.09, 0.85)),
          backgroundPadding: new Cartesian2(6, 4),
          show: new ConstantProperty(false),
          disableDepthTestDistance: new ConstantProperty(Number.POSITIVE_INFINITY)
        }),
        show: this.visible
      })
      this.neoEntities.push(entity)
    }
  }

  setMeteors(showers: MeteorPoint[]): void {
    this.removeEntities(this.meteorEntities)
    this.meteorEntities = []
    const date = new Date()
    for (const shower of showers) {
      const { lat, lon } = radecToLonLat(shower.ra, shower.dec, date)
      const icon = starIcon(zhrHexColor(shower.zhr))
      const entity = this.viewer.entities.add({
        name: shower.name,
        position: Cartesian3.fromDegrees(lon, lat, 500_000),
        billboard: new BillboardGraphics({
          image: new ConstantProperty(icon),
          width: new ConstantProperty(16),
          height: new ConstantProperty(16),
          disableDepthTestDistance: new ConstantProperty(Number.POSITIVE_INFINITY),
          heightReference: new ConstantProperty(HeightReference.NONE)
        }),
        label: new LabelGraphics({
          text: new ConstantProperty(`${shower.name}\nZHR ${shower.zhr}`),
          font: new ConstantProperty('11px ui-monospace, monospace'),
          fillColor: new ConstantProperty(Color.fromCssColorString('#e5e7eb')),
          outlineColor: new ConstantProperty(Color.BLACK),
          outlineWidth: new ConstantProperty(2),
          style: new ConstantProperty(LabelStyle.FILL_AND_OUTLINE),
          pixelOffset: new Cartesian2(10, -10),
          showBackground: new ConstantProperty(true),
          backgroundColor: new ConstantProperty(new Color(0.04, 0.05, 0.09, 0.85)),
          backgroundPadding: new Cartesian2(6, 4),
          show: new ConstantProperty(false),
          disableDepthTestDistance: new ConstantProperty(Number.POSITIVE_INFINITY)
        }),
        show: this.visible
      })
      this.meteorEntities.push(entity)
    }
  }

  setExoplanets(exos: ExoPoint[]): void {
    this.removeEntities(this.exoEntities)
    this.exoEntities = []
    const date = new Date()
    for (const exo of exos) {
      const { lat, lon } = radecToLonLat(exo.ra, exo.dec, date)
      const entity = this.viewer.entities.add({
        name: exo.planetName,
        position: Cartesian3.fromDegrees(lon, lat, 200_000),
        point: new PointGraphics({
          pixelSize: 7,
          color: Color.fromCssColorString('#8b5cf6'),
          outlineColor: Color.fromCssColorString('rgba(0,0,0,0.8)'),
          outlineWidth: 1,
          disableDepthTestDistance: Number.POSITIVE_INFINITY
        }),
        label: new LabelGraphics({
          text: new ConstantProperty(`${exo.planetName}\n${exo.hostName}`),
          font: new ConstantProperty('10px ui-monospace, monospace'),
          fillColor: new ConstantProperty(Color.fromCssColorString('#9ca3af')),
          outlineColor: new ConstantProperty(Color.BLACK),
          outlineWidth: new ConstantProperty(2),
          style: new ConstantProperty(LabelStyle.FILL_AND_OUTLINE),
          pixelOffset: new Cartesian2(8, -8),
          showBackground: new ConstantProperty(true),
          backgroundColor: new ConstantProperty(new Color(0.04, 0.05, 0.09, 0.85)),
          backgroundPadding: new Cartesian2(4, 3),
          show: new ConstantProperty(false),
          disableDepthTestDistance: new ConstantProperty(Number.POSITIVE_INFINITY)
        }),
        show: this.visible
      })
      this.exoEntities.push(entity)
    }
  }

  setAurora(aurora: AuroraState | null): void {
    this.removeEntities(this.auroraEntities)
    this.auroraEntities = []
    if (!aurora) return
    const radiusDeg = Math.max(8, Math.min(60, 90 - Math.abs(aurora.visibilityLat)))
    const radiusMeters = radiusDeg * METERS_PER_DEGREE
    const poles = [NORTH_GEO_POLE, SOUTH_GEO_POLE]
    for (const pole of poles) {
      const entity = this.viewer.entities.add({
        name: `Aurora Oval (${pole.lat >= 0 ? 'North' : 'South'})`,
        position: Cartesian3.fromDegrees(pole.lon, pole.lat),
        ellipse: new EllipseGraphics({
          semiMajorAxis: new ConstantProperty(radiusMeters),
          semiMinorAxis: new ConstantProperty(radiusMeters),
          material: new ColorMaterialProperty(auroraFillColor()),
          outline: new ConstantProperty(true),
          outlineColor: new ConstantProperty(auroraOutlineColor()),
          height: new ConstantProperty(0)
        }),
        show: this.visible
      })
      this.auroraEntities.push(entity)
    }
  }

  private removeEntities(ents: Entity[]): void {
    for (const ent of ents) {
      this.viewer.entities.remove(ent)
    }
  }

  setVisible(visible: boolean): void {
    this.visible = visible
    const all = [...this.neoEntities, ...this.meteorEntities, ...this.exoEntities, ...this.auroraEntities]
    for (const entity of all) {
      entity.show = visible
    }
  }

  clear(): void {
    this.removeEntities(this.neoEntities)
    this.removeEntities(this.meteorEntities)
    this.removeEntities(this.exoEntities)
    this.removeEntities(this.auroraEntities)
    this.neoEntities = []
    this.meteorEntities = []
    this.exoEntities = []
    this.auroraEntities = []
  }

  destroy(): void {
    this.handler.destroy()
    this.clear()
  }
}
