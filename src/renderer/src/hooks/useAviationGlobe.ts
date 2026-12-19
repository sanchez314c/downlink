import { useEffect, useRef } from 'react'
import type { Viewer } from 'cesium'
import { AviationOverlay } from '@/components/globe/AviationOverlay'
import { useAviationStore } from '@/stores/aviationStore'
import { useUiStore } from '@/stores/uiStore'

export function useAviationGlobe(viewer: Viewer | null): void {
  const overlayRef = useRef<AviationOverlay | null>(null)

  const aircraft = useAviationStore(s => s.aircraft)
  const selectedIcao = useAviationStore(s => s.selectedIcao)
  const activeMode = useUiStore(s => s.activeMode)

  useEffect(() => {
    if (!viewer) return
    overlayRef.current = new AviationOverlay(viewer, (icao) => {
      useAviationStore.getState().select(icao)
    })
    return () => {
      overlayRef.current?.destroy()
      overlayRef.current = null
    }
  }, [viewer])

  useEffect(() => {
    overlayRef.current?.setAircraft(aircraft)
  }, [aircraft])

  useEffect(() => {
    overlayRef.current?.setSelected(selectedIcao)
  }, [selectedIcao])

  useEffect(() => {
    overlayRef.current?.setVisible((activeMode as string) === 'aviation')
  }, [activeMode])
}
