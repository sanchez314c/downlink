import { useEffect, useRef } from 'react'
import type { Viewer } from 'cesium'
import { OplogOverlay } from '@/components/globe/OplogOverlay'
import { useOplogStore } from '@/stores/oplogStore'
import { useUiStore } from '@/stores/uiStore'

export function useOplogGlobe(viewer: Viewer | null): void {
  const overlayRef = useRef<OplogOverlay | null>(null)

  const entries = useOplogStore(s => s.entries)
  const selectedEntryId = useOplogStore(s => s.selectedEntryId)
  const selectEntry = useOplogStore(s => s.selectEntry)
  const activeMode = useUiStore(s => s.activeMode)

  useEffect(() => {
    if (!viewer) return
    overlayRef.current = new OplogOverlay(viewer, id => {
      const num = Number(id)
      if (!Number.isNaN(num)) selectEntry(num)
    })
    return () => {
      overlayRef.current?.destroy()
      overlayRef.current = null
    }
  }, [viewer, selectEntry])

  useEffect(() => {
    overlayRef.current?.setEntries(entries)
  }, [entries])

  useEffect(() => {
    overlayRef.current?.setSelected(selectedEntryId != null ? String(selectedEntryId) : null)
  }, [selectedEntryId])

  useEffect(() => {
    overlayRef.current?.setVisible(activeMode === 'oplog')
  }, [activeMode])
}
