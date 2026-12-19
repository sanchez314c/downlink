import {
  Viewer,
  Entity,
  Cartesian2,
  Cartesian3,
  Color,
  PointGraphics,
  LabelGraphics,
  LabelStyle,
  PolylineGraphics,
  ArcType,
  ColorMaterialProperty,
} from 'cesium'
import type { TelemetryStation, TelemetryObservation } from '@/types/telemetry'

const COLOR_ONLINE = Color.fromCssColorString('#22c55e')
const COLOR_OFFLINE = Color.fromCssColorString('#6b7280')
const COLOR_STATION_LABEL = Color.fromCssColorString('#e5e7eb')
const COLOR_STATION_LABEL_BG = new Color(0.04, 0.05, 0.09, 0.8)
const COLOR_OUTLINE = Color.fromCssColorString('rgba(0,0,0,0.6)')
const COLOR_SAT_OUTLINE = Color.WHITE.withAlpha(0.6)

const SAT_ALTITUDE_M = 600000

function linkColor(status: string): Color {
  switch (status) {
    case 'good': return Color.fromCssColorString('#06b6d4')
    case 'bad':
    case 'fail': return Color.fromCssColorString('#ef4444')
    default: return Color.fromCssColorString('#6b7280')
  }
}

export class TelemetryOverlay {
  private viewer: Viewer
  private visible = true
  private stationEntities: Entity[] = []
  private linkEntities: Entity[] = []
  private satEntities: Entity[] = []
  private observations: TelemetryObservation[] = []
  private selectedId: number | null = null

  constructor(viewer: Viewer) {
    this.viewer = viewer
  }

  setStations(stations: TelemetryStation[]): void {
    for (const ent of this.stationEntities) {
      this.viewer.entities.remove(ent)
    }
    this.stationEntities = []

    for (const st of stations) {
      const isOnline = (st.status ?? '').toLowerCase() === 'online'
      const color = isOnline ? COLOR_ONLINE : COLOR_OFFLINE
      const entity = this.viewer.entities.add({
        name: st.name,
        position: Cartesian3.fromDegrees(st.lng, st.lat, st.altitude || 0),
        point: new PointGraphics({
          pixelSize: 7,
          color,
          outlineWidth: 1.5,
          outlineColor: COLOR_OUTLINE,
          disableDepthTestDistance: Number.POSITIVE_INFINITY,
        }),
        label: new LabelGraphics({
          text: st.name,
          font: '10px ui-monospace, monospace',
          fillColor: COLOR_STATION_LABEL,
          outlineColor: Color.BLACK,
          outlineWidth: 2,
          style: LabelStyle.FILL_AND_OUTLINE,
          pixelOffset: new Cartesian2(8, -6),
          showBackground: true,
          backgroundColor: COLOR_STATION_LABEL_BG,
          disableDepthTestDistance: Number.POSITIVE_INFINITY,
        }),
        show: this.visible,
      })
      this.stationEntities.push(entity)
    }
  }

  setObservations(observations: TelemetryObservation[]): void {
    this.observations = observations
    this.renderObservations()
  }

  setSelected(id: number | null): void {
    if (this.selectedId === id) return
    this.selectedId = id
    this.renderObservations()
  }

  private renderObservations(): void {
    for (const ent of this.linkEntities) this.viewer.entities.remove(ent)
    for (const ent of this.satEntities) this.viewer.entities.remove(ent)
    this.linkEntities = []
    this.satEntities = []

    for (const obs of this.observations) {
      if (obs.stationLat == null || obs.stationLon == null) continue
      const baseColor = linkColor(obs.status)
      const isSelected = this.selectedId === obs.id
      const linkColorAlpha = isSelected ? baseColor.withAlpha(1.0) : baseColor.withAlpha(0.65)
      const stationPos = Cartesian3.fromDegrees(obs.stationLon, obs.stationLat, 0)
      const satPos = Cartesian3.fromDegrees(obs.stationLon, obs.stationLat, SAT_ALTITUDE_M)

      const link = this.viewer.entities.add({
        name: `Obs #${obs.id}`,
        polyline: new PolylineGraphics({
          positions: [stationPos, satPos],
          width: isSelected ? 2.5 : 1.2,
          material: new ColorMaterialProperty(linkColorAlpha),
          arcType: ArcType.NONE,
        }),
        show: this.visible,
      })
      this.linkEntities.push(link)

      const sat = this.viewer.entities.add({
        name: obs.satName ?? `Sat ${obs.noradId}`,
        position: satPos,
        point: new PointGraphics({
          pixelSize: isSelected ? 7 : 5,
          color: baseColor,
          outlineWidth: 1,
          outlineColor: COLOR_SAT_OUTLINE,
          disableDepthTestDistance: Number.POSITIVE_INFINITY,
        }),
        show: this.visible,
      })
      this.satEntities.push(sat)
    }
  }

  setVisible(visible: boolean): void {
    this.visible = visible
    const all = [...this.stationEntities, ...this.linkEntities, ...this.satEntities]
    for (const ent of all) {
      ent.show = visible
    }
  }

  clear(): void {
    const all = [...this.stationEntities, ...this.linkEntities, ...this.satEntities]
    for (const ent of all) {
      this.viewer.entities.remove(ent)
    }
    this.stationEntities = []
    this.linkEntities = []
    this.satEntities = []
    this.observations = []
    this.selectedId = null
  }

  destroy(): void {
    this.clear()
  }
}
