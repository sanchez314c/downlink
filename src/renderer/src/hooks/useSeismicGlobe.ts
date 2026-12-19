import { useEffect, useMemo, useRef } from 'react'
import type { Viewer } from 'cesium'
import { SeismicOverlay } from '@/components/globe/SeismicOverlay'
import { useSeismicStore } from '@/stores/seismicStore'
import { useUiStore } from '@/stores/uiStore'
import { FEED_PERIOD_MS } from '@/types/seismic'

export function useSeismicGlobe(viewer: Viewer | null): void {
  const overlayRef = useRef<SeismicOverlay | null>(null)

  const setSelected = useSeismicStore(s => s.setSelected)
  const earthquakes = useSeismicStore(s => s.earthquakes)
  const minMag = useSeismicStore(s => s.filters.minMag)
  const feedPeriod = useSeismicStore(s => s.filters.feedPeriod)
  const selectedId = useSeismicStore(s => s.selectedId)
  const activeMode = useUiStore(s => s.activeMode) as string

  useEffect(() => {
    if (!viewer) return
    const overlay = new SeismicOverlay(viewer, (id) => setSelected(id))
    overlayRef.current = overlay
    return () => {
      overlay.destroy()
      overlayRef.current = null
    }
  }, [viewer, setSelected])

  const filtered = useMemo(() => {
    const now = Date.now()
    const cutoff = now - FEED_PERIOD_MS[feedPeriod]
    return earthquakes
      .filter(q => q.magnitude >= minMag && q.time >= cutoff)
      .sort((a, b) => b.time - a.time)
  }, [earthquakes, minMag, feedPeriod])

  useEffect(() => {
    overlayRef.current?.setEarthquakes(filtered)
  }, [filtered])

  useEffect(() => {
    overlayRef.current?.setSelected(selectedId)
  }, [selectedId])

  useEffect(() => {
    overlayRef.current?.setVisible(activeMode === 'seismic')
  }, [activeMode])
}
