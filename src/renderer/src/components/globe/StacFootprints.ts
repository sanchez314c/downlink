import {
  Viewer,
  Entity,
  Cartesian3,
  Color,
  PolygonGraphics,
  PolygonHierarchy,
  ColorMaterialProperty,
  ScreenSpaceEventHandler,
  ScreenSpaceEventType,
  defined
} from 'cesium'

export class StacFootprints {
  private viewer: Viewer
  private entities: Map<string, Entity> = new Map()
  private selectedItemId: string | null = null
  private handler: ScreenSpaceEventHandler
  private onSelect?: (itemId: string) => void
  private visible = true

  constructor(viewer: Viewer, onSelect?: (itemId: string) => void) {
    this.viewer = viewer
    this.onSelect = onSelect

    this.handler = new ScreenSpaceEventHandler(viewer.scene.canvas)
    this.handler.setInputAction((click: ScreenSpaceEventHandler.PositionedEvent) => {
      const picked = viewer.scene.pick(click.position)
      if (defined(picked) && picked.id instanceof Entity) {
        for (const [itemId, ent] of this.entities) {
          if (ent === picked.id) {
            this.onSelect?.(itemId)
            break
          }
        }
      }
    }, ScreenSpaceEventType.LEFT_CLICK)
  }

  setFootprints(items: Array<{ id: string; geometry: string; cloud_cover?: number | null }>): void {
    this.clear()
    for (const item of items) {
      try {
        const geom = JSON.parse(item.geometry)
        let coords: number[][] = []
        if (geom.type === 'Polygon') {
          coords = geom.coordinates[0]
        } else if (geom.type === 'MultiPolygon') {
          coords = geom.coordinates[0][0]
        }
        if (coords.length < 3) continue

        const positions = coords.map(c => Cartesian3.fromDegrees(c[0], c[1]))
        const cc = item.cloud_cover ?? 50
        const t = Math.min(1, cc / 100)
        const fillColor = Color.fromCssColorString(`rgba(${Math.round(34 + t * 200)}, ${Math.round(197 - t * 150)}, ${Math.round(94 - t * 50)}, 0.2)`)
        const outlineColor = Color.fromCssColorString(`rgba(${Math.round(34 + t * 200)}, ${Math.round(197 - t * 150)}, ${Math.round(94 - t * 50)}, 0.8)`)

        const entity = this.viewer.entities.add({
          polygon: new PolygonGraphics({
            hierarchy: new PolygonHierarchy(positions),
            material: new ColorMaterialProperty(fillColor),
            outline: true,
            outlineColor,
            outlineWidth: 2,
            height: 0,
          }),
          show: this.visible,
        })
        this.entities.set(item.id, entity)
      } catch {
        // skip malformed geometry
      }
    }
  }

  highlightItem(itemId: string | null): void {
    if (this.selectedItemId) {
      const prev = this.entities.get(this.selectedItemId)
      if (prev?.polygon) {
        prev.polygon.material = new ColorMaterialProperty(Color.fromCssColorString('rgba(34,197,94,0.2)'))
      }
    }
    this.selectedItemId = itemId
    if (itemId) {
      const entity = this.entities.get(itemId)
      if (entity?.polygon) {
        entity.polygon.material = new ColorMaterialProperty(Color.fromCssColorString('rgba(6,182,212,0.35)'))
      }
    }
  }

  setVisible(visible: boolean): void {
    this.visible = visible
    for (const entity of this.entities.values()) {
      entity.show = visible
    }
  }

  clear(): void {
    for (const entity of this.entities.values()) {
      this.viewer.entities.remove(entity)
    }
    this.entities.clear()
    this.selectedItemId = null
  }

  destroy(): void {
    this.handler.destroy()
    this.clear()
  }
}
