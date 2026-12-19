import {
  Viewer,
  Entity,
  Cartesian3,
  Color,
  EllipseGraphics
} from 'cesium'

const R_EARTH_KM = 6371

export class Footprint {
  private viewer: Viewer
  private footprintEntity: Entity | null = null

  constructor(viewer: Viewer) {
    this.viewer = viewer
  }

  show(lat: number, lon: number, altKm: number, color: Color): void {
    this.hide()

    // Compute the angular radius of the footprint (horizon circle)
    // horizonAngle = arccos(R / (R + h))
    const horizonAngle = Math.acos(R_EARTH_KM / (R_EARTH_KM + altKm))
    // Arc length on surface: R * angle
    const footprintRadiusKm = R_EARTH_KM * horizonAngle
    const footprintRadiusM = footprintRadiusKm * 1000

    const center = Cartesian3.fromDegrees(lon, lat, 0)

    this.footprintEntity = this.viewer.entities.add({
      position: center,
      ellipse: new EllipseGraphics({
        semiMajorAxis: footprintRadiusM,
        semiMinorAxis: footprintRadiusM,
        material: color.withAlpha(0.1),
        outline: true,
        outlineColor: color.withAlpha(0.4),
        outlineWidth: 1,
        height: 0
      })
    })
  }

  hide(): void {
    if (this.footprintEntity) {
      this.viewer.entities.remove(this.footprintEntity)
      this.footprintEntity = null
    }
  }

  destroy(): void {
    this.hide()
  }
}
