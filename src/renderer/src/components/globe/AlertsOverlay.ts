import {
  Viewer,
  Entity,
  Cartesian2,
  Cartesian3,
  Color,
  EllipseGraphics,
  PointGraphics,
  LabelGraphics,
  LabelStyle,
  CallbackProperty,
  ConstantProperty,
  ScreenSpaceEventHandler,
  ScreenSpaceEventType,
  defined
} from 'cesium'
import type { Alert, AlertSeverity } from '@/types/alerts'
import { SEVERITY_COLORS, geometryCoords } from '@/types/alerts'

const PULSE_PERIOD_MS = 1800
const PULSE_GROWTH = 1.8

const SEVERITY_RADIUS: Record<AlertSeverity, number> = {
  info: 12000,
  advisory: 20000,
  warning: 30000,
  critical: 45000
}

const SEVERITY_POINT_SIZE: Record<AlertSeverity, number> = {
  info: 5,
  advisory: 7,
  warning: 9,
  critical: 12
}

interface AlertEntry {
  alert: Alert
  baseEntity: Entity
  pulseEntity?: Entity
  labelEntity?: Entity
}

export class AlertsOverlay {
  private viewer: Viewer
  private entries: Map<number, AlertEntry> = new Map()
  private handler: ScreenSpaceEventHandler
  private visible = true
  private selectedId: number | null = null
  private onSelect?: (id: number) => void

  constructor(viewer: Viewer, onSelect?: (id: number) => void) {
    this.viewer = viewer
    this.onSelect = onSelect
    this.handler = new ScreenSpaceEventHandler(viewer.scene.canvas)

    this.handler.setInputAction(
      (click: ScreenSpaceEventHandler.PositionedEvent) => {
        const picked = this.viewer.scene.pick(click.position)
        if (!defined(picked) || !(picked.id instanceof Entity)) return
        const entity = picked.id as Entity
        for (const [id, entry] of this.entries) {
          if (
            entry.baseEntity === entity ||
            entry.pulseEntity === entity ||
            entry.labelEntity === entity
          ) {
            this.onSelect?.(id)
            return
          }
        }
      },
      ScreenSpaceEventType.LEFT_CLICK
    )
  }

  setAlerts(alerts: Alert[]): void {
    this.clear()
    for (const alert of alerts) {
      const coords = geometryCoords(alert.geometry)
      if (!coords) continue

      const colorHex = SEVERITY_COLORS[alert.severity]
      const color = Color.fromCssColorString(colorHex)
      const radius = SEVERITY_RADIUS[alert.severity]
      const pointSize = SEVERITY_POINT_SIZE[alert.severity]
      const baseAlpha = alert.acknowledged ? 0.3 : 0.9
      const fillAlpha = alert.acknowledged ? 0.1 : 0.28
      const position = Cartesian3.fromDegrees(coords.lon, coords.lat, 0)

      const baseEntity = this.viewer.entities.add({
        position,
        point: new PointGraphics({
          pixelSize: pointSize,
          color: color.withAlpha(baseAlpha),
          outlineWidth: 1.5,
          outlineColor: color.withAlpha(baseAlpha),
          disableDepthTestDistance: Number.POSITIVE_INFINITY
        }),
        ellipse: new EllipseGraphics({
          semiMajorAxis: new ConstantProperty(radius),
          semiMinorAxis: new ConstantProperty(radius),
          material: color.withAlpha(fillAlpha),
          outline: true,
          outlineColor: color.withAlpha(baseAlpha),
          outlineWidth: 1,
          height: 0
        }),
        show: this.visible
      })

      let pulseEntity: Entity | undefined
      if (alert.severity === 'critical' && !alert.acknowledged) {
        const pulseStart = Date.now()
        const phase = () => {
          const elapsed = Date.now() - pulseStart
          const t =
            ((elapsed % PULSE_PERIOD_MS) + PULSE_PERIOD_MS) % PULSE_PERIOD_MS
          return t / PULSE_PERIOD_MS
        }
        pulseEntity = this.viewer.entities.add({
          position,
          ellipse: new EllipseGraphics({
            semiMajorAxis: new CallbackProperty(
              () => radius * (1 + phase() * PULSE_GROWTH),
              false
            ),
            semiMinorAxis: new CallbackProperty(
              () => radius * (1 + phase() * PULSE_GROWTH),
              false
            ),
            material: Color.TRANSPARENT,
            outline: true,
            outlineColor: new CallbackProperty(
              () => color.withAlpha(0.7 * (1 - phase())),
              false
            ),
            outlineWidth: 2,
            height: 0
          }),
          show: this.visible
        })
      }

      this.entries.set(alert.id, { alert, baseEntity, pulseEntity })
    }

    if (this.selectedId != null) {
      this.attachLabel(this.selectedId)
    }
  }

  setVisible(visible: boolean): void {
    this.visible = visible
    for (const [, entry] of this.entries) {
      entry.baseEntity.show = visible
      if (entry.pulseEntity) entry.pulseEntity.show = visible
      if (entry.labelEntity) entry.labelEntity.show = visible
    }
  }

  setSelected(id: number | null): void {
    if (this.selectedId === id) return
    const prevId = this.selectedId
    this.selectedId = id

    if (prevId != null) {
      const entry = this.entries.get(prevId)
      if (entry?.labelEntity) {
        this.viewer.entities.remove(entry.labelEntity)
        entry.labelEntity = undefined
      }
    }
    if (id != null) {
      this.attachLabel(id)
    }
  }

  private attachLabel(id: number): void {
    const entry = this.entries.get(id)
    if (!entry || entry.labelEntity) return
    const a = entry.alert
    const coords = geometryCoords(a.geometry)
    if (!coords) return
    const latHem = coords.lat >= 0 ? 'N' : 'S'
    const lonHem = coords.lon >= 0 ? 'E' : 'W'
    const text = `${a.title}\n${Math.abs(coords.lat).toFixed(2)}\u00B0${latHem}, ${Math.abs(coords.lon).toFixed(2)}\u00B0${lonHem}`
    entry.labelEntity = this.viewer.entities.add({
      position: Cartesian3.fromDegrees(coords.lon, coords.lat, 0),
      label: new LabelGraphics({
        text,
        font: '11px ui-monospace, monospace',
        fillColor: Color.fromCssColorString('#e5e7eb'),
        outlineColor: Color.BLACK,
        outlineWidth: 2,
        style: LabelStyle.FILL_AND_OUTLINE,
        pixelOffset: new Cartesian2(0, -22),
        showBackground: true,
        backgroundColor: new Color(0.04, 0.05, 0.09, 0.9),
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
      if (entry.labelEntity) this.viewer.entities.remove(entry.labelEntity)
    }
    this.entries.clear()
  }

  destroy(): void {
    this.handler.destroy()
    this.clear()
  }
}
