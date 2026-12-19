import { useEffect, useRef } from 'react'
import type { Viewer } from 'cesium'
import { MissionOverlay, type AOIRectSpec, type AOICircleSpec } from '@/components/globe/MissionOverlay'
import { useMissionStore } from '@/stores/missionStore'
import { useTrackingStore } from '@/stores/trackingStore'
import { useSettingsStore } from '@/stores/settingsStore'
import { useUiStore } from '@/stores/uiStore'
import { parseAOI, aoiCenter, statusFromString } from '@/types/mission'

export function useMissionGlobe(viewer: Viewer | null): void {
  const overlayRef = useRef<MissionOverlay | null>(null)

  const tasks = useMissionStore((s) => s.tasks)
  const selectedTaskId = useMissionStore((s) => s.selectedTaskId)
  const footprints = useMissionStore((s) => s.footprints)
  const selectedFootprintKey = useMissionStore((s) => s.selectedFootprintKey)
  const savedLinks = useMissionStore((s) => s.savedLinks)
  const selectedLinkId = useMissionStore((s) => s.selectedLinkId)

  const positions = useTrackingStore((s) => s.positions)
  const observerLocation = useSettingsStore((s) => s.observerLocation)
  const activeMode = useUiStore((s) => s.activeMode)

  useEffect(() => {
    if (!viewer) return
    overlayRef.current = new MissionOverlay(viewer)
    return () => {
      overlayRef.current?.destroy()
      overlayRef.current = null
    }
  }, [viewer])

  useEffect(() => {
    const overlay = overlayRef.current
    if (!overlay) return
    const rects: AOIRectSpec[] = []
    const circles: AOICircleSpec[] = []
    for (const task of tasks) {
      const aoi = parseAOI(task.aoi)
      if (!aoi) continue
      const status = statusFromString(task.status)
      const selected = task.id === selectedTaskId
      const label = task.name
      if (aoi.type === 'bbox') {
        rects.push({ ...aoi, id: task.id, status, label, selected })
      } else {
        circles.push({ ...aoi, id: task.id, status, label, selected })
      }
    }
    overlay.setAOIs(rects, circles)
  }, [tasks, selectedTaskId])

  useEffect(() => {
    const overlay = overlayRef.current
    if (!overlay) return
    if (selectedTaskId == null) {
      overlay.setCone(null)
      return
    }
    const task = tasks.find((t) => t.id === selectedTaskId)
    if (!task || task.norad_id == null) {
      overlay.setCone(null)
      return
    }
    const aoi = parseAOI(task.aoi)
    if (!aoi) {
      overlay.setCone(null)
      return
    }
    const pos = positions.get(task.norad_id)
    if (!pos) {
      overlay.setCone(null)
      return
    }
    const center = aoiCenter(aoi)
    overlay.setCone({
      satLat: pos.lat,
      satLon: pos.lon,
      satAltKm: pos.alt,
      targetLat: center.lat,
      targetLon: center.lon
    })
  }, [selectedTaskId, tasks, positions])

  useEffect(() => {
    const overlay = overlayRef.current
    if (!overlay) return
    overlay.setFootprints(
      footprints.map((fp) => ({
        key: `${fp.norad_id}:${fp.ts}`,
        points: fp.footprint_points,
        selected: `${fp.norad_id}:${fp.ts}` === selectedFootprintKey
      }))
    )
  }, [footprints, selectedFootprintKey])

  useEffect(() => {
    const overlay = overlayRef.current
    if (!overlay) return
    if (!observerLocation) {
      overlay.setLinkLines([])
      return
    }
    const lines = savedLinks
      .map((l) => {
        if (l.norad_id == null) return null
        const pos = positions.get(l.norad_id)
        if (!pos) return null
        return {
          id: l.id,
          groundLat: observerLocation.lat,
          groundLon: observerLocation.lon,
          satLat: pos.lat,
          satLon: pos.lon,
          satAltKm: pos.alt,
          marginDb: l.margin_db,
          selected: l.id === selectedLinkId
        }
      })
      .filter((l): l is NonNullable<typeof l> => l !== null)
    overlay.setLinkLines(lines)
  }, [savedLinks, selectedLinkId, positions, observerLocation])

  useEffect(() => {
    overlayRef.current?.setVisible((activeMode as string) === 'mission')
  }, [activeMode])
}
