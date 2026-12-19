import { useEffect, useRef } from 'react'
import type { Viewer } from 'cesium'
import { GibsOverlay } from '@/components/globe/GibsOverlay'
import { FireHotspots } from '@/components/globe/FireHotspots'
import { useWeatherStore } from '@/stores/weatherStore'
import { useUiStore } from '@/stores/uiStore'

export function useWeatherGlobe(viewer: Viewer | null): void {
  const gibsRef = useRef<GibsOverlay | null>(null)
  const firesRef = useRef<FireHotspots | null>(null)

  const activeLayers = useWeatherStore(s => s.activeLayers)
  const gibsLayers = useWeatherStore(s => s.gibsLayers)
  const fireHotspots = useWeatherStore(s => s.fireHotspots)
  const activeMode = useUiStore(s => s.activeMode)

  useEffect(() => {
    if (!viewer) return
    gibsRef.current = new GibsOverlay(viewer)
    firesRef.current = new FireHotspots(viewer)
    return () => {
      gibsRef.current?.destroy()
      firesRef.current?.destroy()
      gibsRef.current = null
      firesRef.current = null
    }
  }, [viewer])

  useEffect(() => {
    const gibs = gibsRef.current
    if (!gibs) return

    const gibsLayerMap = new Map(gibsLayers.map(l => [l.id, l]))
    const activeIds = new Set(activeLayers.map(l => l.layerId))

    for (const al of activeLayers) {
      const meta = gibsLayerMap.get(al.layerId)
      if (!meta) continue
      if (gibs.hasLayer(al.layerId)) {
        gibs.setOpacity(al.layerId, al.opacity)
        gibs.updateDate(al.layerId, meta.tileMatrixSet, meta.format, al.date)
      } else {
        gibs.addLayer(al.layerId, meta.tileMatrixSet, meta.format, al.date, al.opacity)
      }
    }

    // Remove layers no longer in active set - iterate copy since we mutate during
    for (const layerId of Array.from(gibsLayerMap.keys())) {
      if (!activeIds.has(layerId) && gibs.hasLayer(layerId)) {
        gibs.removeLayer(layerId)
      }
    }
  }, [activeLayers, gibsLayers])

  useEffect(() => {
    if (!firesRef.current) return
    firesRef.current.setHotspots(fireHotspots)
  }, [fireHotspots])

  useEffect(() => {
    firesRef.current?.setVisible(activeMode === 'weather')
  }, [activeMode])
}
