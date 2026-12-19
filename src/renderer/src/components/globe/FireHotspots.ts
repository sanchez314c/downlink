import {
  Viewer,
  Entity,
  Cartesian2,
  Cartesian3,
  Color,
  PointGraphics,
  LabelGraphics,
  LabelStyle,
  ScreenSpaceEventHandler,
  ScreenSpaceEventType,
  defined
} from 'cesium'

interface FirePoint {
  latitude: number
  longitude: number
  brightness: number
  confidence: string
  frp: number
  acq_date: string
  acq_time: string
  satellite: string
}

export class FireHotspots {
  private viewer: Viewer
  private entities: Entity[] = []
  private handler: ScreenSpaceEventHandler
  private visible = true

  constructor(viewer: Viewer) {
    this.viewer = viewer
    this.handler = new ScreenSpaceEventHandler(viewer.scene.canvas)
  }

  setHotspots(fires: FirePoint[]): void {
    this.clear()
    for (const fire of fires) {
      const confidence = fire.confidence?.toLowerCase() || 'nominal'
      let color: Color
      let size: number
      if (confidence === 'high' || confidence === 'h') {
        color = Color.fromCssColorString('#ef4444')
        size = 6
      } else if (confidence === 'nominal' || confidence === 'n') {
        color = Color.fromCssColorString('#f97316')
        size = 4
      } else {
        color = Color.fromCssColorString('#eab308')
        size = 3
      }

      const frpScale = Math.min(2, Math.max(0.5, (fire.frp || 10) / 50))
      size = Math.round(size * frpScale)

      const entity = this.viewer.entities.add({
        position: Cartesian3.fromDegrees(fire.longitude, fire.latitude),
        point: new PointGraphics({
          pixelSize: size,
          color,
          outlineWidth: 1,
          outlineColor: Color.fromCssColorString('rgba(0,0,0,0.5)'),
          disableDepthTestDistance: Number.POSITIVE_INFINITY,
        }),
        label: new LabelGraphics({
          text: `${fire.brightness.toFixed(0)}K | FRP ${fire.frp.toFixed(1)}\n${fire.satellite} ${fire.acq_date} ${fire.acq_time}`,
          font: '10px monospace',
          fillColor: Color.WHITE,
          outlineColor: Color.BLACK,
          outlineWidth: 2,
          style: LabelStyle.FILL_AND_OUTLINE,
          pixelOffset: new Cartesian2(10, -10),
          showBackground: true,
          backgroundColor: new Color(0.1, 0, 0, 0.85),
          show: false,
          disableDepthTestDistance: Number.POSITIVE_INFINITY,
        }),
        show: this.visible,
      })
      this.entities.push(entity)
    }

    this.handler.setInputAction((click: ScreenSpaceEventHandler.PositionedEvent) => {
      for (const ent of this.entities) {
        if (ent.label) ent.label.show = false as unknown as typeof ent.label.show
      }
      const picked = this.viewer.scene.pick(click.position)
      if (defined(picked) && picked.id instanceof Entity && this.entities.includes(picked.id)) {
        const entity = picked.id as Entity
        if (entity.label) entity.label.show = true as unknown as typeof entity.label.show
      }
    }, ScreenSpaceEventType.LEFT_CLICK)
  }

  setVisible(visible: boolean): void {
    this.visible = visible
    for (const entity of this.entities) {
      entity.show = visible
    }
  }

  clear(): void {
    for (const entity of this.entities) {
      this.viewer.entities.remove(entity)
    }
    this.entities = []
  }

  destroy(): void {
    this.handler.destroy()
    this.clear()
  }
}
