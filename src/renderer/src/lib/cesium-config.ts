import {
  Viewer,
  Color,
  ImageryLayer,
  TileMapServiceImageryProvider,
  UrlTemplateImageryProvider,
  buildModuleUrl,
} from 'cesium'

export const CATEGORY_COLORS: Record<string, string> = {
  'Space Stations': '#f59e0b',
  Weather: '#06b6d4',
  'Earth Observation': '#10b981',
  Communications: '#8b5cf6',
  Navigation: '#3b82f6',
  Science: '#ec4899',
  Amateur: '#f97316',
  Starlink: '#6366f1',
  unknown: '#6b7280'
}

export function createViewer(container: HTMLElement): Viewer {
  const viewer = new Viewer(container, {
    baseLayer: false,
    timeline: false,
    animation: false,
    fullscreenButton: false,
    vrButton: false,
    geocoder: false,
    homeButton: false,
    sceneModePicker: false,
    baseLayerPicker: false,
    navigationHelpButton: false,
    infoBox: false,
    selectionIndicator: false,
    creditContainer: document.createElement('div'),
  })

  // Load NaturalEarthII base tiles (bundled with Cesium, zero network needed)
  TileMapServiceImageryProvider.fromUrl(
    buildModuleUrl('Assets/Textures/NaturalEarthII')
  ).then(provider => {
    const layer = viewer.imageryLayers.addImageryProvider(provider)
    layer.brightness = 0.55
    layer.saturation = 0.15
    layer.contrast = 1.4
    console.log('[Cesium] NaturalEarthII base layer loaded')
  }).catch(err => {
    console.error('[Cesium] Failed to load NaturalEarthII:', err)
  })

  // Dark theme
  viewer.scene.globe.showGroundAtmosphere = false
  if (viewer.scene.skyAtmosphere) viewer.scene.skyAtmosphere.show = false
  if (viewer.scene.skyBox) viewer.scene.skyBox.show = false
  if (viewer.scene.sun) viewer.scene.sun.show = false
  if (viewer.scene.moon) viewer.scene.moon.show = false

  const bgColor = Color.fromCssColorString('#0a0e17')
  viewer.scene.backgroundColor = bgColor
  viewer.scene.globe.baseColor = Color.fromCssColorString('#1e3a5f')

  viewer.clock.shouldAnimate = true
  viewer.clock.multiplier = 1

  return viewer
}

export function categoryColor(category: string): Color {
  const hex = CATEGORY_COLORS[category] ?? CATEGORY_COLORS['unknown']
  return Color.fromCssColorString(hex)
}
