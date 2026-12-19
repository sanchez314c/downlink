import {
  Viewer,
  WebMapTileServiceImageryProvider,
  GeographicTilingScheme,
  type ImageryLayer
} from 'cesium'

interface ActiveLayer {
  layerId: string
  imageryLayer: ImageryLayer
}

export class GibsOverlay {
  private viewer: Viewer
  private activeLayers: Map<string, ActiveLayer> = new Map()

  constructor(viewer: Viewer) {
    this.viewer = viewer
  }

  addLayer(layerId: string, tileMatrixSet: string, format: string, date: string, opacity: number = 0.7): void {
    if (this.activeLayers.has(layerId)) return

    const provider = new WebMapTileServiceImageryProvider({
      url: 'https://gibs.earthdata.nasa.gov/wmts/epsg4326/best/wmts.cgi',
      layer: layerId,
      style: 'default',
      format: `image/${format}`,
      tileMatrixSetID: tileMatrixSet,
      tilingScheme: new GeographicTilingScheme(),
      maximumLevel: 9,
      tileWidth: 256,
      tileHeight: 256,
      parameters: { time: date },
    } as ConstructorParameters<typeof WebMapTileServiceImageryProvider>[0])

    const imageryLayer = this.viewer.imageryLayers.addImageryProvider(provider)
    imageryLayer.alpha = opacity

    this.activeLayers.set(layerId, { layerId, imageryLayer })
  }

  removeLayer(layerId: string): void {
    const active = this.activeLayers.get(layerId)
    if (!active) return
    this.viewer.imageryLayers.remove(active.imageryLayer, true)
    this.activeLayers.delete(layerId)
  }

  setOpacity(layerId: string, opacity: number): void {
    const active = this.activeLayers.get(layerId)
    if (active) {
      active.imageryLayer.alpha = opacity
    }
  }

  updateDate(layerId: string, tileMatrixSet: string, format: string, date: string): void {
    const existing = this.activeLayers.get(layerId)
    const opacity = existing?.imageryLayer.alpha ?? 0.7
    this.removeLayer(layerId)
    this.addLayer(layerId, tileMatrixSet, format, date, opacity)
  }

  clear(): void {
    for (const [, active] of this.activeLayers) {
      this.viewer.imageryLayers.remove(active.imageryLayer, true)
    }
    this.activeLayers.clear()
  }

  hasLayer(layerId: string): boolean {
    return this.activeLayers.has(layerId)
  }

  destroy(): void {
    this.clear()
  }
}
