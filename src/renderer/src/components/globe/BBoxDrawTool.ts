import {
  Viewer,
  Entity,
  Cartesian2,
  Cartesian3,
  Cartographic,
  Color,
  PolygonGraphics,
  PolygonHierarchy,
  ColorMaterialProperty,
  ScreenSpaceEventHandler,
  ScreenSpaceEventType,
  Math as CesiumMath,
  CallbackProperty,
} from 'cesium'

export interface BBoxResult {
  west: number
  south: number
  east: number
  north: number
}

export class BBoxDrawTool {
  private viewer: Viewer
  private handler: ScreenSpaceEventHandler | null = null
  private firstCorner: Cartographic | null = null
  private previewEntity: Entity | null = null
  private finalEntity: Entity | null = null
  private currentMouse: Cartographic | null = null
  private active = false
  private onComplete?: (bbox: BBoxResult) => void

  constructor(viewer: Viewer) {
    this.viewer = viewer
  }

  start(onComplete: (bbox: BBoxResult) => void): void {
    this.stop()
    this.clearEntities()
    this.active = true
    this.onComplete = onComplete
    this.firstCorner = null
    this.currentMouse = null

    this.handler = new ScreenSpaceEventHandler(this.viewer.scene.canvas)

    this.handler.setInputAction((move: ScreenSpaceEventHandler.MotionEvent) => {
      if (!this.firstCorner) return
      const cart = this.pickCartographic(move.endPosition)
      if (cart) this.currentMouse = cart
    }, ScreenSpaceEventType.MOUSE_MOVE)

    this.handler.setInputAction((click: ScreenSpaceEventHandler.PositionedEvent) => {
      const cart = this.pickCartographic(click.position)
      if (!cart) return

      if (!this.firstCorner) {
        this.firstCorner = cart
        this.createPreview()
      } else {
        const bbox = this.toBBox(this.firstCorner, cart)
        this.removePreview()
        this.createFinalEntity(bbox)
        this.active = false
        this.destroyHandler()
        this.onComplete?.(bbox)
      }
    }, ScreenSpaceEventType.LEFT_CLICK)

    this.handler.setInputAction(() => {
      this.stop()
    }, ScreenSpaceEventType.RIGHT_CLICK)

    this.viewer.scene.canvas.style.cursor = 'crosshair'
  }

  stop(): void {
    this.active = false
    this.firstCorner = null
    this.currentMouse = null
    this.removePreview()
    this.destroyHandler()
    this.viewer.scene.canvas.style.cursor = ''
  }

  clearEntities(): void {
    this.removePreview()
    if (this.finalEntity) {
      this.viewer.entities.remove(this.finalEntity)
      this.finalEntity = null
    }
  }

  setVisible(visible: boolean): void {
    if (this.finalEntity) this.finalEntity.show = visible
    if (this.previewEntity) this.previewEntity.show = visible
  }

  isActive(): boolean {
    return this.active
  }

  destroy(): void {
    this.stop()
    this.clearEntities()
  }

  private pickCartographic(position: Cartesian2): Cartographic | null {
    const ray = this.viewer.camera.getPickRay(position)
    if (!ray) return null
    const cart3 = this.viewer.scene.globe.pick(ray, this.viewer.scene)
    if (!cart3) return null
    return Cartographic.fromCartesian(cart3)
  }

  private toBBox(a: Cartographic, b: Cartographic): BBoxResult {
    const lonA = CesiumMath.toDegrees(a.longitude)
    const latA = CesiumMath.toDegrees(a.latitude)
    const lonB = CesiumMath.toDegrees(b.longitude)
    const latB = CesiumMath.toDegrees(b.latitude)
    return {
      west: Math.min(lonA, lonB),
      south: Math.min(latA, latB),
      east: Math.max(lonA, lonB),
      north: Math.max(latA, latB),
    }
  }

  private createPreview(): void {
    const first = this.firstCorner!
    this.previewEntity = this.viewer.entities.add({
      polygon: new PolygonGraphics({
        hierarchy: new CallbackProperty(() => {
          const second = this.currentMouse ?? first
          const bbox = this.toBBox(first, second)
          return new PolygonHierarchy([
            Cartesian3.fromDegrees(bbox.west, bbox.south),
            Cartesian3.fromDegrees(bbox.east, bbox.south),
            Cartesian3.fromDegrees(bbox.east, bbox.north),
            Cartesian3.fromDegrees(bbox.west, bbox.north),
          ])
        }, false),
        material: new ColorMaterialProperty(Color.fromCssColorString('rgba(6,182,212,0.15)')),
        outline: true,
        outlineColor: Color.fromCssColorString('rgba(6,182,212,0.6)'),
        outlineWidth: 2,
        height: 0,
      }),
    })
  }

  private createFinalEntity(bbox: BBoxResult): void {
    if (this.finalEntity) {
      this.viewer.entities.remove(this.finalEntity)
    }
    this.finalEntity = this.viewer.entities.add({
      polygon: new PolygonGraphics({
        hierarchy: new PolygonHierarchy([
          Cartesian3.fromDegrees(bbox.west, bbox.south),
          Cartesian3.fromDegrees(bbox.east, bbox.south),
          Cartesian3.fromDegrees(bbox.east, bbox.north),
          Cartesian3.fromDegrees(bbox.west, bbox.north),
        ]),
        material: new ColorMaterialProperty(Color.fromCssColorString('rgba(6,182,212,0.12)')),
        outline: true,
        outlineColor: Color.fromCssColorString('rgba(6,182,212,0.7)'),
        outlineWidth: 2,
        height: 0,
      }),
    })
  }

  private removePreview(): void {
    if (this.previewEntity) {
      this.viewer.entities.remove(this.previewEntity)
      this.previewEntity = null
    }
  }

  private destroyHandler(): void {
    if (this.handler) {
      this.handler.destroy()
      this.handler = null
    }
    this.viewer.scene.canvas.style.cursor = ''
  }
}
