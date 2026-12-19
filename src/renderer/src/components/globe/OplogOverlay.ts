import {
  Viewer,
  Entity,
  Cartesian2,
  Cartesian3,
  Color,
  PointGraphics,
  PolygonGraphics,
  PolygonHierarchy,
  LabelGraphics,
  LabelStyle,
  CallbackProperty,
  ConstantProperty,
  ScreenSpaceEventHandler,
  ScreenSpaceEventType,
  defined
} from 'cesium'
import type { OperatorEntryRecord } from '../../../../preload/types'
import { parseGeometry, severityMeta } from '@/types/oplog'

const PULSE_PERIOD_MS = 1600
const PULSE_GROWTH = 18

function severityColor(sev: string): Color {
  const hex = severityMeta(sev).color
  return Color.fromCssColorString(hex)
}

interface OverlayEntry {
  record: OperatorEntryRecord
  baseEntity: Entity
  pulseEntity?: Entity
  labelEntity?: Entity
}

export class OplogOverlay {
  private viewer: Viewer
  private entries: Map<string, OverlayEntry> = new Map()
  private handler: ScreenSpaceEventHandler
  private visible = true
  private selectedId: string | null = null
  private onSelect?: (id: string) => void

  constructor(viewer: Viewer, onSelect?: (id: string) => void) {
    this.viewer = viewer
    this.onSelect = onSelect
    this.handler = new ScreenSpaceEventHandler(viewer.scene.canvas)

    this.handler.setInputAction((click: ScreenSpaceEventHandler.PositionedEvent) => {
      const picked = this.viewer.scene.pick(click.position)
      if (!defined(picked) || !(picked.id instanceof Entity)) return
      const entity = picked.id as Entity
      for (const [id, entry] of this.entries) {
        if (entry.baseEntity === entity || entry.pulseEntity === entity || entry.labelEntity === entity) {
          this.onSelect?.(id)
          return
        }
      }
    }, ScreenSpaceEventType.LEFT_CLICK)
  }

  setEntries(records: OperatorEntryRecord[]): void {
    this.clear()
    for (const rec of records) {
      const geom = parseGeometry(rec.geometry)
      if (!geom) continue
      const id = String(rec.id)
      const color = severityColor(rec.severity)

      if (geom.type === 'Point') {
        const position = Cartesian3.fromDegrees(geom.lon, geom.lat, 0)
        const baseEntity = this.viewer.entities.add({
          position,
          point: new PointGraphics({
            pixelSize: rec.severity === 'critical' ? 9 : 7,
            color,
            outlineWidth: 1.5,
            outlineColor: Color.WHITE.withAlpha(0.85),
            disableDepthTestDistance: Number.POSITIVE_INFINITY,
          }),
          show: this.visible,
        })

        let pulseEntity: Entity | undefined
        if (rec.severity === 'critical') {
          const start = Date.now()
          const phase = () => {
            const elapsed = Date.now() - start
            const t = ((elapsed % PULSE_PERIOD_MS) + PULSE_PERIOD_MS) % PULSE_PERIOD_MS
            return t / PULSE_PERIOD_MS
          }
          pulseEntity = this.viewer.entities.add({
            position,
            point: new PointGraphics({
              pixelSize: new CallbackProperty(() => 9 + phase() * PULSE_GROWTH, false),
              color: new CallbackProperty(() => color.withAlpha(0.55 * (1 - phase())), false),
              disableDepthTestDistance: Number.POSITIVE_INFINITY,
            }),
            show: this.visible,
          })
        }

        this.entries.set(id, { record: rec, baseEntity, pulseEntity })
      } else if (geom.type === 'Polygon' && geom.rings.length > 0) {
        const rings = geom.rings.map(ring =>
          Cartesian3.fromDegreesArray(ring.flatMap(p => [p.lon, p.lat]))
        )
        if (rings.length === 0 || rings[0].length < 3) continue
        const hierarchy =
          rings.length > 1
            ? new PolygonHierarchy(rings[0], rings.slice(1).map(r => new PolygonHierarchy(r)))
            : new PolygonHierarchy(rings[0])
        const baseEntity = this.viewer.entities.add({
          polygon: new PolygonGraphics({
            hierarchy: new ConstantProperty(hierarchy),
            material: color.withAlpha(0.18),
            outline: true,
            outlineColor: color.withAlpha(0.9),
            outlineWidth: 1.5,
          }),
          show: this.visible,
        })
        this.entries.set(id, { record: rec, baseEntity })
      }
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
    const rec = entry.record
    const geom = parseGeometry(rec.geometry)
    if (!geom || geom.type !== 'Point') return

    const sev = severityMeta(rec.severity)
    const catColor = sev.color
    entry.labelEntity = this.viewer.entities.add({
      position: Cartesian3.fromDegrees(geom.lon, geom.lat, 0),
      label: new LabelGraphics({
        text: rec.title,
        font: '11px ui-monospace, monospace',
        fillColor: Color.fromCssColorString('#e5e7eb'),
        outlineColor: Color.BLACK,
        outlineWidth: 2,
        style: LabelStyle.FILL_AND_OUTLINE,
        pixelOffset: new Cartesian2(0, -18),
        showBackground: true,
        backgroundColor: new Color(0.04, 0.05, 0.09, 0.88),
        backgroundPadding: new Cartesian2(6, 4),
        disableDepthTestDistance: Number.POSITIVE_INFINITY,
      }),
      show: this.visible,
    })
    void catColor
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
