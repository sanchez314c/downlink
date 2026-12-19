import { useEffect, useRef, createContext, useContext } from 'react'
import type { ReactElement } from 'react'
import type { Viewer } from 'cesium'
import { createViewer } from '@/lib/cesium-config'

// Context so child components / hooks can access the viewer
export const CesiumViewerContext = createContext<Viewer | null>(null)

export function useCesiumViewer(): Viewer | null {
  return useContext(CesiumViewerContext)
}

interface CesiumViewProps {
  onViewerReady?: (viewer: Viewer) => void
  className?: string
}

export function CesiumView({ onViewerReady, className }: CesiumViewProps): ReactElement {
  const containerRef = useRef<HTMLDivElement>(null)
  const viewerRef = useRef<Viewer | null>(null)

  useEffect(() => {
    const container = containerRef.current
    if (!container) return

    // Create viewer
    const viewer = createViewer(container)
    viewerRef.current = viewer

    if (onViewerReady) {
      onViewerReady(viewer)
    }

    // Resize observer so Cesium canvas stays matched to container
    const ro = new ResizeObserver(() => {
      if (!viewer.isDestroyed()) {
        viewer.resize()
      }
    })
    ro.observe(container)

    return () => {
      ro.disconnect()
      if (!viewer.isDestroyed()) {
        viewer.destroy()
      }
      viewerRef.current = null
    }
  }, []) // run once on mount

  return (
    <div
      ref={containerRef}
      className={className}
      style={{
        position: 'relative',
        width: '100%',
        height: '100%',
        overflow: 'hidden'
      }}
    />
  )
}
