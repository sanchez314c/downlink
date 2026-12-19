import { useEffect, useRef, useState, useCallback } from 'react'
import type { Viewer } from 'cesium'
import { SatelliteLayer } from '@/components/globe/SatelliteLayer'
import { OrbitPath } from '@/components/globe/OrbitPath'
import { GroundTrack } from '@/components/globe/GroundTrack'
import { Footprint } from '@/components/globe/Footprint'
import { flyToSatellite } from '@/components/globe/CameraControls'
import { categoryColor } from '@/lib/cesium-config'
import { useTrackingStore } from '@/stores/trackingStore'
import type { SatelliteRecord, PositionData } from '../../../preload/types'

interface UseSatelliteReturn {
  selectedId: number | null
  selectSatellite: (noradId: number | null) => void
  satellites: SatelliteRecord[]
}

export function useSatellite(viewer: Viewer | null): UseSatelliteReturn {
  const layerRef = useRef<SatelliteLayer | null>(null)
  const orbitRef = useRef<OrbitPath | null>(null)
  const groundTrackRef = useRef<GroundTrack | null>(null)
  const footprintRef = useRef<Footprint | null>(null)

  const [selectedId, setSelectedId] = useState<number | null>(null)
  const [satellites, setSatellites] = useState<SatelliteRecord[]>([])

  // Latest positions cache for footprint updates
  const latestPositionsRef = useRef<Map<number, PositionData>>(new Map())

  // Watch category visibility from tracking store
  const activeCategories = useTrackingStore(s => s.activeCategories)

  // Keep selectedId accessible inside callbacks without stale closure
  const selectedIdRef = useRef<number | null>(null)
  selectedIdRef.current = selectedId

  const handleSelect = useCallback((noradId: number) => {
    setSelectedId(noradId)
  }, [])

  // Initialize layers when viewer becomes available
  useEffect(() => {
    if (!viewer) return

    const layer = new SatelliteLayer(viewer, handleSelect)
    const orbit = new OrbitPath(viewer)
    const groundTrack = new GroundTrack(viewer)
    const footprint = new Footprint(viewer)

    layerRef.current = layer
    orbitRef.current = orbit
    groundTrackRef.current = groundTrack
    footprintRef.current = footprint

    // Trigger initial TLE fetch
    window.api.tracking.loadTLEs().then((count) => {
      console.log(`[useSatellite] Loaded ${count} TLEs`)
    })

    // Pull initial satellite list to register metadata
    window.api.tracking.getSatellites().then((records) => {
      setSatellites(records)
      for (const rec of records) {
        layer.registerMeta(rec.norad_id, rec.name, rec.category)
      }
    })

    // Subscribe to real-time position updates
    const unsubscribe = window.api.tracking.onPositionUpdate((positions: PositionData[]) => {
      layer.updatePositions(positions)

      // Cache latest positions
      for (const pos of positions) {
        latestPositionsRef.current.set(pos.noradId, pos)
      }

      // Update footprint for selected satellite
      const selId = selectedIdRef.current
      if (selId !== null) {
        const pos = latestPositionsRef.current.get(selId)
        if (pos) {
          window.api.tracking.getSatelliteById(selId).then((rec) => {
            if (rec) {
              const color = categoryColor(rec.category)
              footprintRef.current?.show(pos.lat, pos.lon, pos.alt, color)
            }
          })
        }
      }
    })

    return () => {
      unsubscribe()
      layer.destroy()
      orbit.destroy()
      groundTrack.destroy()
      footprint.destroy()
      layerRef.current = null
      orbitRef.current = null
      groundTrackRef.current = null
      footprintRef.current = null
    }
  }, [viewer, handleSelect])

  // React to selectedId changes
  useEffect(() => {
    const layer = layerRef.current
    const orbit = orbitRef.current
    const groundTrack = groundTrackRef.current
    const footprint = footprintRef.current

    if (!viewer || !layer || !orbit || !groundTrack || !footprint) return

    // Update highlight state on layer
    layer.highlightSatellite(selectedId)

    if (selectedId === null) {
      orbit.hide()
      groundTrack.hide()
      footprint.hide()
      return
    }

    // Fetch full satellite record for TLE and metadata
    window.api.tracking.getSatelliteById(selectedId).then((rec) => {
      if (!rec) return

      // Orbit path
      orbit.showOrbit(rec.tle_line1, rec.tle_line2, rec.norad_id)
      // Ground track
      groundTrack.showTrack(rec.tle_line1, rec.tle_line2)

      // Camera fly-to using latest known position
      const pos = latestPositionsRef.current.get(selectedId)
      if (pos) {
        flyToSatellite(viewer, pos.lat, pos.lon, pos.alt)

        // Footprint
        const color = categoryColor(rec.category)
        footprint.show(pos.lat, pos.lon, pos.alt, color)
      }
    })
  }, [selectedId, viewer])

  // Sync category visibility to globe layer
  useEffect(() => {
    if (layerRef.current) {
      layerRef.current.setVisibleCategories(activeCategories)
    }
  }, [activeCategories])

  const selectSatellite = useCallback((noradId: number | null) => {
    setSelectedId(noradId)
  }, [])

  return { selectedId, selectSatellite, satellites }
}
