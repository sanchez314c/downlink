import {
  Viewer,
  Entity,
  Cartesian2,
  Cartesian3,
  Color,
  BillboardGraphics,
  BillboardCollection,
  LabelGraphics,
  LabelStyle,
  PolylineGraphics,
  ScreenSpaceEventHandler,
  ScreenSpaceEventType,
  defined,
  Math as CesiumMath,
  ConstantProperty
} from 'cesium'
import type { AircraftRecord } from '../../../../preload/types'
import { bandColor } from '@/types/aviation'

interface AircraftEntry {
  entity: Entity
  vector?: Entity
  aircraft: AircraftRecord
}

const MARKER_SCALE = 0.6
const SELECTED_SCALE = 0.9
const VECTOR_MIN_SPEED = 50
const VECTOR_LOOKAHEAD_SEC = 60
const EARTH_RADIUS_M = 6371000

function headingToCartesianOffset(headingDeg: number, distanceM: number): { dE: number; dN: number } {
  const rad = CesiumMath.toRadians(headingDeg)
  return {
    dE: Math.sin(rad) * distanceM,
    dN: Math.cos(rad) * distanceM
  }
}

function displaceLatLon(lat: number, lon: number, dN: number, dE: number): Cartesian3 {
  const latRad = CesiumMath.toRadians(lat)
  const dLat = dN / EARTH_RADIUS_M
  const dLon = dN === 0 && dE === 0 ? 0 : dE / (EARTH_RADIUS_M * Math.cos(latRad))
  return Cartesian3.fromDegrees(
    lon + CesiumMath.toDegrees(dLon),
    lat + CesiumMath.toDegrees(dLat)
  )
}

export class AviationOverlay {
  private viewer: Viewer
  private entries: Map<string, AircraftEntry> = new Map()
  private billboards: BillboardCollection
  private markerTexture: HTMLCanvasElement
  private handler: ScreenSpaceEventHandler
  private visible = true
  private selectedIcao: string | null = null
  private onSelect?: (icao: string) => void

  constructor(viewer: Viewer, onSelect?: (icao: string) => void) {
    this.viewer = viewer
    this.onSelect = onSelect
    this.markerTexture = this.buildTriangleTexture()
    this.billboards = new BillboardCollection()
    viewer.scene.primitives.add(this.billboards)

    this.handler = new ScreenSpaceEventHandler(viewer.scene.canvas)
    this.handler.setInputAction((click: ScreenSpaceEventHandler.PositionedEvent) => {
      const picked = viewer.scene.pick(click.position)
      if (defined(picked) && picked.id instanceof Entity) {
        const entity = picked.id as Entity
        for (const [icao, entry] of this.entries) {
          if (entry.entity === entity) {
            this.onSelect?.(icao)
            return
          }
        }
      }
    }, ScreenSpaceEventType.LEFT_CLICK)
  }

  private buildTriangleTexture(): HTMLCanvasElement {
    const size = 32
    const canvas = document.createElement('canvas')
    canvas.width = size
    canvas.height = size
    const ctx = canvas.getContext('2d')!
    ctx.clearRect(0, 0, size, size)
    ctx.fillStyle = '#ffffff'
    ctx.beginPath()
    ctx.moveTo(size / 2, 2)
    ctx.lineTo(size - 4, size - 4)
    ctx.lineTo(size / 2, size - 9)
    ctx.lineTo(4, size - 4)
    ctx.closePath()
    ctx.fill()
    ctx.strokeStyle = 'rgba(0,0,0,0.7)'
    ctx.lineWidth = 1
    ctx.stroke()
    return canvas
  }

  setAircraft(aircraft: AircraftRecord[]): void {
    const seen = new Set<string>()

    for (const ac of aircraft) {
      seen.add(ac.icao)
      const alt = ac.baro_altitude ?? ac.geo_altitude ?? 0
      const colorHex = bandColor(alt)
      const baseColor = Color.fromCssColorString(colorHex)
      const cartesian = Cartesian3.fromDegrees(ac.lon, ac.lat, Math.max(0, alt))

      const existing = this.entries.get(ac.icao)
      if (existing) {
        existing.aircraft = ac
        existing.entity.position = cartesian as unknown as Entity['position']
        if (existing.entity.billboard) {
          (existing.entity.billboard as unknown as { color: { setValue: (c: Color) => void } }).color.setValue(baseColor)
          const heading = ac.heading ?? 0
          existing.entity.billboard.rotation = new ConstantProperty(-CesiumMath.toRadians(heading))
        }
      } else {
        const isSelected = this.selectedIcao === ac.icao
        const billboard = new BillboardGraphics({
          image: this.markerTexture as unknown as string | HTMLCanvasElement | HTMLImageElement,
          scale: isSelected ? SELECTED_SCALE : MARKER_SCALE,
          color: baseColor,
          rotation: -CesiumMath.toRadians(ac.heading ?? 0),
          disableDepthTestDistance: Number.POSITIVE_INFINITY,
          heightReference: 0
        })
        const entity = this.viewer.entities.add({
          position: cartesian,
          billboard,
          label: new LabelGraphics({
            text: ac.callsign?.trim() || ac.icao,
            font: '11px ui-monospace, monospace',
            fillColor: Color.WHITE,
            outlineColor: Color.BLACK,
            outlineWidth: 2,
            style: LabelStyle.FILL_AND_OUTLINE,
            pixelOffset: new Cartesian2(10, -8),
            showBackground: true,
            backgroundColor: new Color(0.04, 0.05, 0.09, 0.85),
            backgroundPadding: new Cartesian2(4, 2),
            show: isSelected,
            disableDepthTestDistance: Number.POSITIVE_INFINITY
          }),
          show: this.visible
        })
        this.entries.set(ac.icao, { entity, aircraft: ac })
      }

      const entry = this.entries.get(ac.icao)!
      if ((ac.velocity ?? 0) > VECTOR_MIN_SPEED && ac.heading !== null) {
        const head = ac.heading
        const { dE, dN } = headingToCartesianOffset(head, (ac.velocity ?? 0) * VECTOR_LOOKAHEAD_SEC)
        const end = displaceLatLon(ac.lat, ac.lon, dN, dE)
        const polylineColor = baseColor.withAlpha(0.7)
        if (entry.vector) {
          (entry.vector.polyline as unknown as { positions: { setValue: (p: Cartesian3[]) => void } }).positions.setValue([cartesian, end])
        } else {
          entry.vector = this.viewer.entities.add({
            polyline: new PolylineGraphics({
              positions: [cartesian, end],
              width: 1,
              material: polylineColor as unknown as PolylineGraphics['material'],
              arcType: 0
            }),
            show: this.visible
          })
        }
      } else if (entry.vector) {
        this.viewer.entities.remove(entry.vector)
        entry.vector = undefined
      }
    }

    for (const [icao, entry] of this.entries) {
      if (!seen.has(icao)) {
        this.viewer.entities.remove(entry.entity)
        if (entry.vector) this.viewer.entities.remove(entry.vector)
        this.entries.delete(icao)
      }
    }
  }

  setSelected(icao: string | null): void {
    if (this.selectedIcao && this.selectedIcao !== icao) {
      const prev = this.entries.get(this.selectedIcao)
      if (prev) {
        if (prev.entity.billboard) prev.entity.billboard.scale = new ConstantProperty(MARKER_SCALE)
        if (prev.entity.label) prev.entity.label.show = new ConstantProperty(false)
      }
    }
    this.selectedIcao = icao
    if (icao) {
      const entry = this.entries.get(icao)
      if (entry) {
        if (entry.entity.billboard) entry.entity.billboard.scale = new ConstantProperty(SELECTED_SCALE)
        if (entry.entity.label) entry.entity.label.show = new ConstantProperty(true)
      }
    }
  }

  setVisible(visible: boolean): void {
    this.visible = visible
    for (const entry of this.entries.values()) {
      entry.entity.show = visible
      if (entry.vector) entry.vector.show = visible
    }
  }

  clear(): void {
    for (const entry of this.entries.values()) {
      this.viewer.entities.remove(entry.entity)
      if (entry.vector) this.viewer.entities.remove(entry.vector)
    }
    this.entries.clear()
    this.selectedIcao = null
  }

  destroy(): void {
    this.handler.destroy()
    this.clear()
    this.viewer.scene.primitives.remove(this.billboards)
  }
}
