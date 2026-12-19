import { useEffect, useRef } from 'react'
import type { Viewer } from 'cesium'
import { MaritimeOverlay } from '@/components/globe/MaritimeOverlay'
import { useMaritimeStore } from '@/stores/maritimeStore'
import { useUiStore } from '@/stores/uiStore'

export function useMaritimeGlobe(viewer: Viewer | null): void {
  const overlayRef = useRef<MaritimeOverlay | null>(null)

  const vessels = useMaritimeStore((s) => s.vessels)
  const densityGrid = useMaritimeStore((s) => s.densityGrid)
  const densityMode = useMaritimeStore((s) => s.densityMode)
  const selectedMmsi = useMaritimeStore((s) => s.selectedMmsi)
  const setSelectedMmsi = useMaritimeStore((s) => s.setSelectedMmsi)
  const activeMode = useUiStore((s) => s.activeMode)

  useEffect(() => {
    if (!viewer) return
    const overlay = new MaritimeOverlay(viewer, (mmsi) => setSelectedMmsi(mmsi))
    overlay.setVisible((activeMode as string) === 'maritime')
    overlayRef.current = overlay
    return () => {
      overlay.destroy()
      overlayRef.current = null
    }
  }, [viewer, setSelectedMmsi]) // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    overlayRef.current?.syncVessels(vessels)
  }, [vessels])

  useEffect(() => {
    overlayRef.current?.syncDensity(densityGrid)
  }, [densityGrid])

  useEffect(() => {
    overlayRef.current?.setDensityMode(densityMode)
  }, [densityMode])

  useEffect(() => {
    overlayRef.current?.highlightVessel(selectedMmsi)
  }, [selectedMmsi])

  useEffect(() => {
    overlayRef.current?.setVisible((activeMode as string) === 'maritime')
  }, [activeMode])
}
