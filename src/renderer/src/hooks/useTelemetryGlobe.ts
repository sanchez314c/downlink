import { useEffect, useRef } from 'react'
import type { Viewer } from 'cesium'
import { TelemetryOverlay } from '@/components/globe/TelemetryOverlay'
import { useTelemetryStore } from '@/stores/telemetryStore'
import { useUiStore } from '@/stores/uiStore'

export function useTelemetryGlobe(viewer: Viewer | null): void {
  const overlayRef = useRef<TelemetryOverlay | null>(null)

  const observations = useTelemetryStore(s => s.observations)
  const stations = useTelemetryStore(s => s.stations)
  const selectedObservation = useTelemetryStore(s => s.selectedObservation)
  const activeMode = useUiStore(s => s.activeMode)

  useEffect(() => {
    if (!viewer) return
    const overlay = new TelemetryOverlay(viewer)
    overlayRef.current = overlay
    return () => {
      overlay.destroy()
      overlayRef.current = null
    }
  }, [viewer])

  useEffect(() => {
    overlayRef.current?.setStations(stations)
  }, [stations])

  useEffect(() => {
    overlayRef.current?.setObservations(observations)
  }, [observations])

  useEffect(() => {
    overlayRef.current?.setSelected(selectedObservation?.id ?? null)
  }, [selectedObservation])

  useEffect(() => {
    overlayRef.current?.setVisible((activeMode as string) === 'telemetry')
  }, [activeMode])
}
