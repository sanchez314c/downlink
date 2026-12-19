import { useEffect, useMemo, useRef } from 'react'
import type { Viewer } from 'cesium'
import { AlertsOverlay } from '@/components/globe/AlertsOverlay'
import { useAlertsStore } from '@/stores/alertsStore'
import { useUiStore } from '@/stores/uiStore'

export function useAlertsGlobe(viewer: Viewer | null): void {
  const overlayRef = useRef<AlertsOverlay | null>(null)

  const selectAlert = useAlertsStore(s => s.selectAlert)
  const alerts = useAlertsStore(s => s.alerts)
  const selectedAlertId = useAlertsStore(s => s.selectedAlertId)
  const activeMode = useUiStore(s => s.activeMode)

  useEffect(() => {
    if (!viewer) return
    const overlay = new AlertsOverlay(viewer, (id) => selectAlert(id))
    overlayRef.current = overlay
    return () => {
      overlay.destroy()
      overlayRef.current = null
    }
  }, [viewer, selectAlert])

  const withGeometry = useMemo(
    () => alerts.filter(a => a.geometry != null),
    [alerts]
  )

  useEffect(() => {
    overlayRef.current?.setAlerts(withGeometry)
  }, [withGeometry])

  useEffect(() => {
    overlayRef.current?.setSelected(selectedAlertId)
  }, [selectedAlertId])

  useEffect(() => {
    overlayRef.current?.setVisible(activeMode === 'alerts')
  }, [activeMode])
}
