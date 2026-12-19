import { useEffect, useRef, useCallback } from 'react'
import type { Viewer } from 'cesium'
import { StacFootprints } from '@/components/globe/StacFootprints'
import { BBoxDrawTool } from '@/components/globe/BBoxDrawTool'
import { useCatalogStore } from '@/stores/catalogStore'
import { useUiStore } from '@/stores/uiStore'

export function useCatalogGlobe(viewer: Viewer | null): void {
  const footprintsRef = useRef<StacFootprints | null>(null)
  const bboxToolRef = useRef<BBoxDrawTool | null>(null)

  const results = useCatalogStore(s => s.results)
  const selectedItem = useCatalogStore(s => s.selectedItem)
  const selectItem = useCatalogStore(s => s.selectItem)
  const isDrawing = useCatalogStore(s => s.isDrawing)
  const setIsDrawing = useCatalogStore(s => s.setIsDrawing)
  const setDrawnBbox = useCatalogStore(s => s.setDrawnBbox)
  const activeMode = useUiStore(s => s.activeMode)

  const handleSelect = useCallback((itemId: string) => {
    const item = results.find(r => r.id === itemId)
    if (item) selectItem(item)
  }, [results, selectItem])

  useEffect(() => {
    if (!viewer) return
    footprintsRef.current = new StacFootprints(viewer, handleSelect)
    bboxToolRef.current = new BBoxDrawTool(viewer)
    return () => {
      footprintsRef.current?.destroy()
      footprintsRef.current = null
      bboxToolRef.current?.destroy()
      bboxToolRef.current = null
    }
  }, [viewer, handleSelect])

  useEffect(() => {
    if (!footprintsRef.current) return
    const items = results.map(r => ({
      id: r.id,
      geometry: JSON.stringify(r.geometry),
      cloud_cover: r.properties['eo:cloud_cover'] ?? null
    }))
    footprintsRef.current.setFootprints(items)
  }, [results])

  useEffect(() => {
    footprintsRef.current?.highlightItem(selectedItem?.id ?? null)
  }, [selectedItem])

  useEffect(() => {
    footprintsRef.current?.setVisible(activeMode === 'catalog')
    bboxToolRef.current?.setVisible(activeMode === 'catalog')
    if (activeMode !== 'catalog' && bboxToolRef.current?.isActive()) {
      bboxToolRef.current.stop()
      setIsDrawing(false)
    }
  }, [activeMode, setIsDrawing])

  useEffect(() => {
    const tool = bboxToolRef.current
    if (!tool) return
    if (isDrawing) {
      tool.start((bbox) => {
        setDrawnBbox(bbox)
        setIsDrawing(false)
      })
    } else if (tool.isActive()) {
      tool.stop()
    }
  }, [isDrawing, setDrawnBbox, setIsDrawing])
}
