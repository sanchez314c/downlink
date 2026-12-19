import {
  Viewer,
  Entity,
  Cartesian2,
  Cartesian3,
  Color,
  EllipseGraphics,
  BillboardGraphics,
  LabelGraphics,
  LabelStyle,
  CallbackProperty,
  ConstantProperty,
  ScreenSpaceEventHandler,
  ScreenSpaceEventType,
  defined
} from 'cesium'
import type { Earthquake } from '@/types/seismic'
import { HOUR_MS, DAY_MS, WEEK_MS } from '@/types/seismic'

const PULSE_PERIOD_MS = 2200
const PULSE_GROWTH = 1.6

function ageColor(ageMs: number): Color {
  if (ageMs <= HOUR_MS) return Color.fromCssColorString('#ef4444')
  if (ageMs <= DAY_MS) return Color.fromCssColorString('#f97316')
  if (ageMs <= WEEK_MS) return Color.fromCssColorString('#eab308')
  return Color.fromCssColorString('#6b7280')
}

function magnitudeRadius(mag: number): number {
  return Math.pow(2, mag) * 1500
}

interface QuakeEntry {
  quake: Earthquake
  baseEntity: Entity
  pulseEntity?: Entity
  tsunamiEntity?: Entity
  labelEntity?: Entity
}

export class SeismicOverlay {
  private viewer: Viewer
  private entries: Map<string, QuakeEntry> = new Map()
  private handler: ScreenSpaceEventHandler
  private triangleTexture: HTMLCanvasElement
  private visible = true
  private selectedId: string | null = null
  private onSelect?: (id: string) => void

  constructor(viewer: Viewer, onSelect?: (id: string) => void) {
    this.viewer = viewer
    this.onSelect = onSelect
    this.triangleTexture = SeismicOverlay.buildTriangleTexture()
    this.handler = new ScreenSpaceEventHandler(viewer.scene.canvas)

    this.handler.setInputAction((click: ScreenSpaceEventHandler.PositionedEvent) => {
      const picked = this.viewer.scene.pick(click.position)
      if (!defined(picked) || !(picked.id instanceof Entity)) return
      const entity = picked.id as Entity
      for (const [id, entry] of this.entries) {
        if (
          entry.baseEntity === entity ||
          entry.pulseEntity === entity ||
          entry.tsunamiEntity === entity ||
          entry.labelEntity === entity
        ) {
          this.onSelect?.(id)
          return
        }
      }
    }, ScreenSpaceEventType.LEFT_CLICK)
  }

  setEarthquakes(quakes: Earthquake[]): void {
    this.clear()
    const now = Date.now()
    for (const q of quakes) {
      const ageMs = Math.max(0, now - q.time)
      const color = ageColor(ageMs)
      const radius = magnitudeRadius(q.magnitude)
      const position = Cartesian3.fromDegrees(q.lon, q.lat, 0)

      const baseEntity = this.viewer.entities.add({
        position,
        ellipse: new EllipseGraphics({
          semiMajorAxis: new ConstantProperty(radius),
          semiMinorAxis: new ConstantProperty(radius),
          material: color.withAlpha(0.35),
          outline: true,
          outlineColor: color.withAlpha(0.85),
          outlineWidth: 1,
          height: 0
        }),
        show: this.visible
      })

      let pulseEntity: Entity | undefined
      if (q.magnitude >= 6) {
        const pulseStart = Date.now()
        const phase = () => {
          const elapsed = Date.now() - pulseStart
          const t = ((elapsed % PULSE_PERIOD_MS) + PULSE_PERIOD_MS) % PULSE_PERIOD_MS
          return t / PULSE_PERIOD_MS
        }
        pulseEntity = this.viewer.entities.add({
          position,
          ellipse: new EllipseGraphics({
            semiMajorAxis: new CallbackProperty(() => radius * (1 + phase() * PULSE_GROWTH), false),
            semiMinorAxis: new CallbackProperty(() => radius * (1 + phase() * PULSE_GROWTH), false),
            material: Color.TRANSPARENT,
            outline: true,
            outlineColor: new CallbackProperty(() => color.withAlpha(0.6 * (1 - phase())), false),
            outlineWidth: 2,
            height: 0
          }),
          show: this.visible
        })
      }

      let tsunamiEntity: Entity | undefined
      if (q.tsunami) {
        tsunamiEntity = this.viewer.entities.add({
          position: Cartesian3.fromDegrees(q.lon, q.lat, 0),
          billboard: new BillboardGraphics({
            image: this.triangleTexture as unknown as BillboardGraphics['image'],
            scale: 0.9,
            color: Color.fromCssColorString('#ef4444').withAlpha(0.95),
            pixelOffset: new Cartesian2(0, -10),
            disableDepthTestDistance: Number.POSITIVE_INFINITY
          }),
          show: this.visible
        })
      }

      this.entries.set(q.id, {
        quake: q,
        baseEntity,
        pulseEntity,
        tsunamiEntity
      })
    }

    if (this.selectedId) {
      this.attachLabel(this.selectedId)
    }
  }

  setVisible(visible: boolean): void {
    this.visible = visible
    for (const [, entry] of this.entries) {
      entry.baseEntity.show = visible
      if (entry.pulseEntity) entry.pulseEntity.show = visible
      if (entry.tsunamiEntity) entry.tsunamiEntity.show = visible
      if (entry.labelEntity) entry.labelEntity.show = visible
    }
  }

  setSelected(id: string | null): void {
    if (this.selectedId === id) return
    const prevId = this.selectedId
    this.selectedId = id

    if (prevId) {
      const entry = this.entries.get(prevId)
      if (entry?.labelEntity) {
        this.viewer.entities.remove(entry.labelEntity)
        entry.labelEntity = undefined
      }
    }
    if (id) {
      this.attachLabel(id)
    }
  }

  private attachLabel(id: string): void {
    const entry = this.entries.get(id)
    if (!entry || entry.labelEntity) return
    const q = entry.quake
    entry.labelEntity = this.viewer.entities.add({
      position: Cartesian3.fromDegrees(q.lon, q.lat, 0),
      label: new LabelGraphics({
        text: `M${q.magnitude.toFixed(1)} ${q.place || ''}`.trim(),
        font: '11px ui-monospace, monospace',
        fillColor: Color.fromCssColorString('#e5e7eb'),
        outlineColor: Color.BLACK,
        outlineWidth: 2,
        style: LabelStyle.FILL_AND_OUTLINE,
        pixelOffset: new Cartesian2(0, -24),
        showBackground: true,
        backgroundColor: new Color(0.04, 0.05, 0.09, 0.85),
        backgroundPadding: new Cartesian2(6, 4),
        disableDepthTestDistance: Number.POSITIVE_INFINITY
      }),
      show: this.visible
    })
  }

  clear(): void {
    for (const [, entry] of this.entries) {
      this.viewer.entities.remove(entry.baseEntity)
      if (entry.pulseEntity) this.viewer.entities.remove(entry.pulseEntity)
      if (entry.tsunamiEntity) this.viewer.entities.remove(entry.tsunamiEntity)
      if (entry.labelEntity) this.viewer.entities.remove(entry.labelEntity)
    }
    this.entries.clear()
  }

  destroy(): void {
    this.handler.destroy()
    this.clear()
  }

  private static buildTriangleTexture(): HTMLCanvasElement {
    const size = 24
    const canvas = document.createElement('canvas')
    canvas.width = size
    canvas.height = size
    const ctx = canvas.getContext('2d')!
    ctx.clearRect(0, 0, size, size)
    ctx.fillStyle = '#ffffff'
    ctx.strokeStyle = '#0a0e17'
    ctx.lineWidth = 1
    ctx.beginPath()
    ctx.moveTo(size / 2, 3)
    ctx.lineTo(size - 3, size - 4)
    ctx.lineTo(3, size - 4)
    ctx.closePath()
    ctx.fill()
    ctx.stroke()
    return canvas
  }
}
