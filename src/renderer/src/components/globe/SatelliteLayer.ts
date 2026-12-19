import {
  Viewer,
  Entity,
  Cartesian2,
  Cartesian3,
  Color,
  LabelStyle,
  PointGraphics,
  LabelGraphics,
  ScreenSpaceEventHandler,
  ScreenSpaceEventType,
  defined,
  ConstantProperty
} from 'cesium'
import type { PositionData } from '../../../../preload/types'
import { categoryColor } from '@/lib/cesium-config'

interface SatMeta {
  name: string
  category: string
}

export class SatelliteLayer {
  private viewer: Viewer
  private entities: Map<number, Entity> = new Map()
  private metaMap: Map<number, SatMeta> = new Map()
  private visibleCategories: Set<string> | null = null
  private selectedId: number | null = null
  private handler: ScreenSpaceEventHandler
  private onSelect?: (noradId: number) => void

  constructor(viewer: Viewer, onSelect?: (noradId: number) => void) {
    this.viewer = viewer
    this.onSelect = onSelect

    // Click handler for satellite selection
    this.handler = new ScreenSpaceEventHandler(viewer.scene.canvas)
    this.handler.setInputAction((click: ScreenSpaceEventHandler.PositionedEvent) => {
      const picked = viewer.scene.pick(click.position)
      if (defined(picked) && picked.id instanceof Entity) {
        const entity = picked.id as Entity
        // Find noradId from entities map
        for (const [noradId, ent] of this.entities) {
          if (ent === entity) {
            this.onSelect?.(noradId)
            break
          }
        }
      }
    }, ScreenSpaceEventType.LEFT_CLICK)
  }

  /**
   * Register satellite metadata (name/category) for display purposes.
   * Called before or alongside updatePositions.
   */
  registerMeta(noradId: number, name: string, category: string): void {
    this.metaMap.set(noradId, { name, category })
  }

  updatePositions(positions: PositionData[]): void {
    for (const pos of positions) {
      const meta = this.metaMap.get(pos.noradId)
      const name = meta?.name ?? `NORAD ${pos.noradId}`
      const category = meta?.category ?? 'unknown'
      const color = categoryColor(category)

      // Compress high-altitude orbits so GPS/GEO sats don't scatter far from globe
      // LEO (<2000km) stays true, above that uses sqrt compression
      const displayAltKm = pos.alt <= 2000
        ? pos.alt
        : 2000 + Math.sqrt(pos.alt - 2000) * 25
      const cartesian = Cartesian3.fromDegrees(pos.lon, pos.lat, displayAltKm * 1000)

      const existing = this.entities.get(pos.noradId)
      if (existing) {
        // Update position in-place
        existing.position = cartesian as unknown as Entity['position']
      } else {
        // Create new entity
        const isSelected = this.selectedId === pos.noradId
        const entity = this.viewer.entities.add({
          position: cartesian,
          point: new PointGraphics({
            pixelSize: isSelected ? 8 : 4,
            color: isSelected ? Color.WHITE : color,
            outlineWidth: 0,
            disableDepthTestDistance: Number.POSITIVE_INFINITY
          }),
          label: new LabelGraphics({
            text: name,
            font: '12px monospace',
            fillColor: Color.WHITE,
            outlineColor: Color.BLACK,
            outlineWidth: 2,
            style: LabelStyle.FILL_AND_OUTLINE,
            pixelOffset: new Cartesian2(10, -10),
            showBackground: true,
            backgroundColor: new Color(0, 0, 0, 0.7),
            show: isSelected
          })
        })
        this.entities.set(pos.noradId, entity)
      }

      // Apply category visibility
      const entity = this.entities.get(pos.noradId)!
      if (this.visibleCategories !== null) {
        entity.show = this.visibleCategories.has(category)
      }
    }
  }

  setVisibleCategories(categories: Set<string>): void {
    this.visibleCategories = categories
    for (const [noradId, entity] of this.entities) {
      const meta = this.metaMap.get(noradId)
      const category = meta?.category ?? 'unknown'
      entity.show = categories.has(category)
    }
  }

  highlightSatellite(noradId: number | null): void {
    // Restore previous selection
    if (this.selectedId !== null) {
      const prev = this.entities.get(this.selectedId)
      if (prev) {
        const meta = this.metaMap.get(this.selectedId)
        const color = categoryColor(meta?.category ?? 'unknown')
        if (prev.point) {
          prev.point.pixelSize = new ConstantProperty(4)
          prev.point.color = new ConstantProperty(color)
        }
        if (prev.label) {
          prev.label.show = new ConstantProperty(false)
        }
      }
    }

    this.selectedId = noradId

    if (noradId !== null) {
      const entity = this.entities.get(noradId)
      if (entity) {
        if (entity.point) {
          entity.point.pixelSize = new ConstantProperty(8)
          entity.point.color = new ConstantProperty(Color.WHITE)
        }
        if (entity.label) {
          entity.label.show = new ConstantProperty(true)
        }
      }
    }
  }

  getEntity(noradId: number): Entity | undefined {
    return this.entities.get(noradId)
  }

  clear(): void {
    for (const entity of this.entities.values()) {
      this.viewer.entities.remove(entity)
    }
    this.entities.clear()
    this.metaMap.clear()
    this.selectedId = null
  }

  destroy(): void {
    this.handler.destroy()
    this.clear()
  }
}
