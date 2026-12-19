import {
  Viewer,
  Entity,
  Cartesian2,
  Cartesian3,
  Color,
  ConstantProperty,
  PointGraphics,
  LabelGraphics,
  LabelStyle,
  PolylineGraphics,
  EllipseGraphics,
  PolylineArrowMaterialProperty,
  ScreenSpaceEventHandler,
  ScreenSpaceEventType,
  defined,
} from 'cesium'
import type { AisVesselRecord, AisDensityRecord } from '../../../../preload/types'
import { shipTypeColor } from '@/types/maritime'

const DENSITY_THRESHOLD = 500
const VELOCITY_MIN_SPEED = 1
const VELOCITY_LOOKAHEAD_MIN = 30
const POLYLINE_ALT_M = 100

interface VesselEntry {
  entity: Entity
  vessel: AisVesselRecord
}

export class MaritimeOverlay {
  private viewer: Viewer
  private vesselData: Map<number, VesselEntry> = new Map()
  private entityToMmsi: WeakMap<Entity, number> = new WeakMap()
  private densityEntities: Entity[] = []
  private lastDensity: AisDensityRecord[] = []
  private lastVesselCount = 0
  private visible = true
  private densityMode = false
  private densityActive = false
  private selectedMmsi: number | null = null
  private handler: ScreenSpaceEventHandler
  private onSelect: (mmsi: number) => void

  constructor(viewer: Viewer, onSelect: (mmsi: number) => void) {
    this.viewer = viewer
    this.onSelect = onSelect
    this.handler = new ScreenSpaceEventHandler(viewer.scene.canvas)
    this.handler.setInputAction((click: ScreenSpaceEventHandler.PositionedEvent) => {
      const picked = this.viewer.scene.pick(click.position)
      if (!defined(picked)) return
      const id = (picked as { id?: unknown }).id
      if (!(id instanceof Entity)) return
      const mmsi = this.entityToMmsi.get(id)
      if (mmsi !== undefined) this.onSelect(mmsi)
    }, ScreenSpaceEventType.LEFT_CLICK)
  }

  private computeVelocityEnd(lat: number, lon: number, courseDeg: number, speedKn: number): Cartesian3 {
    const distance = Math.max(speedKn, 1) * (VELOCITY_LOOKAHEAD_MIN / 60)
    const bearingRad = (courseDeg * Math.PI) / 180
    const cosLat = Math.cos((lat * Math.PI) / 180) || 1e-6
    const dLat = (distance * Math.cos(bearingRad)) / 60
    const dLon = (distance * Math.sin(bearingRad)) / 60 / cosLat
    return Cartesian3.fromDegrees(lon + dLon, lat + dLat, POLYLINE_ALT_M)
  }

  private buildEntity(v: AisVesselRecord): Entity {
    const pos = Cartesian3.fromDegrees(v.lon, v.lat)
    const startPos = Cartesian3.fromDegrees(v.lon, v.lat, POLYLINE_ALT_M)
    const color = Color.fromCssColorString(shipTypeColor(v.ship_type))
    const isSel = this.selectedMmsi === v.mmsi
    const hasVector = v.speed !== null && v.speed > VELOCITY_MIN_SPEED && v.course !== null
    const endPos = hasVector
      ? this.computeVelocityEnd(v.lat, v.lon, v.course as number, v.speed as number)
      : startPos

    return this.viewer.entities.add({
      position: pos,
      point: new PointGraphics({
        pixelSize: isSel ? 7 : 5,
        color: isSel ? Color.WHITE : color,
        outlineColor: Color.fromCssColorString('rgba(0,0,0,0.75)'),
        outlineWidth: 1,
        disableDepthTestDistance: Number.POSITIVE_INFINITY,
      }),
      label: new LabelGraphics({
        text: v.name || `MMSI ${v.mmsi}`,
        font: '11px monospace',
        fillColor: Color.WHITE,
        outlineColor: Color.BLACK,
        outlineWidth: 2,
        style: LabelStyle.FILL_AND_OUTLINE,
        pixelOffset: new Cartesian2(8, -8),
        showBackground: true,
        backgroundColor: new Color(0.04, 0.05, 0.09, 0.85),
        show: isSel,
        disableDepthTestDistance: Number.POSITIVE_INFINITY,
      }),
      polyline: new PolylineGraphics({
        positions: [startPos, endPos],
        width: 2,
        material: new PolylineArrowMaterialProperty(color),
        show: hasVector,
      }),
      show: this.visible && !this.densityActive,
    })
  }

  private clearVessels(): void {
    for (const { entity } of this.vesselData.values()) {
      this.viewer.entities.remove(entity)
    }
    this.vesselData.clear()
  }

  private clearDensity(): void {
    for (const ent of this.densityEntities) {
      this.viewer.entities.remove(ent)
    }
    this.densityEntities = []
  }

  private renderDensity(cells: AisDensityRecord[]): void {
    this.clearDensity()
    if (!this.densityActive) return
    const maxCount = cells.reduce((m, c) => Math.max(m, c.count), 1)
    const base = Color.fromCssColorString('#06b6d4')
    for (const cell of cells) {
      const ratio = cell.count / maxCount
      const radius = 30000 + ratio * 130000
      const fill = base.withAlpha(0.15 + ratio * 0.5)
      const outline = base.withAlpha(0.5 + ratio * 0.3)
      const entity = this.viewer.entities.add({
        position: Cartesian3.fromDegrees(cell.grid_lon, cell.grid_lat),
        ellipse: new EllipseGraphics({
          semiMajorAxis: radius,
          semiMinorAxis: radius,
          material: fill,
          height: 0,
          outline: true,
          outlineColor: outline,
        }),
        show: this.visible,
      })
      this.densityEntities.push(entity)
    }
  }

  private applyVisibility(): void {
    const showVessels = this.visible && !this.densityActive
    for (const { entity } of this.vesselData.values()) {
      entity.show = showVessels
    }
    for (const ent of this.densityEntities) {
      ent.show = this.visible && this.densityActive
    }
  }

  private recomputeDensityActive(): boolean {
    return this.densityMode || this.lastVesselCount > DENSITY_THRESHOLD
  }

  syncVessels(vessels: AisVesselRecord[]): void {
    this.lastVesselCount = vessels.length
    const newActive = this.recomputeDensityActive()
    const flipped = newActive !== this.densityActive
    this.densityActive = newActive

    this.clearVessels()
    if (!this.densityActive) {
      for (const v of vessels) {
        const entity = this.buildEntity(v)
        this.vesselData.set(v.mmsi, { entity, vessel: v })
        this.entityToMmsi.set(entity, v.mmsi)
      }
    }
    if (flipped) {
      this.renderDensity(this.lastDensity)
    }
    this.applyVisibility()
  }

  syncDensity(cells: AisDensityRecord[]): void {
    this.lastDensity = cells
    this.renderDensity(cells)
    this.applyVisibility()
  }

  setDensityMode(on: boolean): void {
    if (this.densityMode === on) return
    this.densityMode = on
    this.densityActive = this.recomputeDensityActive()
    this.renderDensity(this.lastDensity)
    this.applyVisibility()
  }

  highlightVessel(mmsi: number | null): void {
    const prev = this.selectedMmsi
    this.selectedMmsi = mmsi
    if (prev !== null) {
      const entry = this.vesselData.get(prev)
      if (entry) {
        const color = Color.fromCssColorString(shipTypeColor(entry.vessel.ship_type))
        if (entry.entity.point) {
          entry.entity.point.pixelSize = new ConstantProperty(5)
          entry.entity.point.color = new ConstantProperty(color)
        }
        if (entry.entity.label) {
          entry.entity.label.show = new ConstantProperty(false)
        }
      }
    }
    if (mmsi !== null) {
      const entry = this.vesselData.get(mmsi)
      if (entry) {
        if (entry.entity.point) {
          entry.entity.point.pixelSize = new ConstantProperty(7)
          entry.entity.point.color = new ConstantProperty(Color.WHITE)
        }
        if (entry.entity.label) {
          entry.entity.label.show = new ConstantProperty(true)
        }
      }
    }
  }

  setVisible(visible: boolean): void {
    this.visible = visible
    this.applyVisibility()
  }

  clear(): void {
    this.clearVessels()
    this.clearDensity()
    this.lastDensity = []
    this.lastVesselCount = 0
    this.selectedMmsi = null
  }

  destroy(): void {
    this.handler.destroy()
    this.clear()
  }
}
