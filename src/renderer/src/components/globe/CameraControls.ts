import { Viewer, Cartesian3, Entity } from 'cesium'

/**
 * Fly camera to look at a satellite's position.
 * Offsets camera altitude so the satellite is visible in frame (not inside it).
 */
export function flyToSatellite(
  viewer: Viewer,
  lat: number,
  lon: number,
  altKm: number
): void {
  // Camera offset: stay 500km above the satellite
  const cameraAlt = altKm * 1000 + 500_000
  viewer.camera.flyTo({
    destination: Cartesian3.fromDegrees(lon, lat, cameraAlt),
    duration: 1.5
  })
}

/**
 * Fly camera to a ground location (or specific altitude if provided).
 */
export function flyToLocation(
  viewer: Viewer,
  lat: number,
  lon: number,
  altKm?: number
): void {
  const altitude = altKm !== undefined ? altKm * 1000 : 2_000_000
  viewer.camera.flyTo({
    destination: Cartesian3.fromDegrees(lon, lat, altitude),
    duration: 1.5
  })
}

/**
 * Reset camera to default Earth overview.
 */
export function resetView(viewer: Viewer): void {
  viewer.camera.flyHome(1.0)
}

/**
 * Lock camera to track a specific entity (Cesium handles the follow).
 */
export function trackSatellite(viewer: Viewer, entity: Entity): void {
  viewer.trackedEntity = entity
}

/**
 * Stop tracking — return camera control to user.
 */
export function stopTracking(viewer: Viewer): void {
  viewer.trackedEntity = undefined
}
