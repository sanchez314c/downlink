import { ReactNode } from 'react'
import EmptyState from '../shared/EmptyState'
import ResizeHandle from '../shared/ResizeHandle'
import { useUiStore } from '../../stores/uiStore'

const MODE_TITLES: Record<string, string> = {
  tracker: 'Satellite Detail',
  catalog: 'Catalog Detail',
  imagery: 'Imagery Detail',
  analysis: 'Analysis Detail',
  weather: 'Weather Detail',
  telemetry: 'Telemetry Detail',
  maritime: 'Maritime Detail',
  aviation: 'Aviation Detail',
  seismic: 'Seismic Detail',
  sky: 'Sky Detail',
  mission: 'Mission Detail',
  alerts: 'Alert Detail',
  ml: 'Inference Detail',
  analytics: 'Analytics Detail',
  oplog: 'Operator Log Entry'
}

interface DetailPanelProps {
  open: boolean
  onToggle: () => void
  width: number
  onResize: (delta: number) => void
  children?: ReactNode
}

const MIN_WIDTH = 200
const MAX_WIDTH = 560

// Satellite icon for empty state
const SatelliteIcon = () => (
  <svg
    width="40"
    height="40"
    viewBox="0 0 24 24"
    fill="none"
    stroke="#374151"
    strokeWidth="1"
    strokeLinecap="round"
    strokeLinejoin="round"
  >
    <circle cx="12" cy="12" r="3" />
    <path d="M3 12h4M17 12h4M12 3v4M12 17v4" />
    <path d="M5.6 5.6l2.8 2.8M15.6 15.6l2.8 2.8M18.4 5.6l-2.8 2.8M8.4 15.6l-2.8 2.8" />
  </svg>
)

export default function DetailPanel({ open, onToggle, width, onResize, children }: DetailPanelProps) {
  const activeMode = useUiStore(s => s.activeMode)
  const panelTitle = MODE_TITLES[activeMode] ?? 'Detail'

  const handleResize = (delta: number) => {
    // Resizing from left edge: negative delta = wider, positive = narrower
    const next = width - delta
    if (next >= MIN_WIDTH && next <= MAX_WIDTH) {
      onResize(-delta)
    }
  }

  return (
    <div
      style={{
        display: 'flex',
        flexShrink: 0,
        position: 'relative'
      }}
    >
      {/* Left-edge resize handle — only when open */}
      {open && <ResizeHandle direction="horizontal" onResize={handleResize} />}

      {/* Collapse toggle when closed */}
      {!open && (
        <button
          onClick={onToggle}
          title="Expand detail panel"
          style={{
            width: 20,
            height: '100%',
            background: '#0d1421',
            border: 'none',
            borderLeft: '1px solid rgba(55, 65, 81, 0.4)',
            cursor: 'pointer',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            flexShrink: 0,
            color: '#4b5563',
            transition: 'color 0.15s ease'
          }}
          onMouseEnter={e => (e.currentTarget.style.color = '#06b6d4')}
          onMouseLeave={e => (e.currentTarget.style.color = '#4b5563')}
        >
          <svg width="10" height="10" viewBox="0 0 12 12" fill="currentColor">
            <path d="M8 2L4 6l4 4" />
          </svg>
        </button>
      )}

      {open && (
        <div
          style={{
            width,
            height: '100%',
            display: 'flex',
            flexDirection: 'column',
            background: '#0d1421',
            borderLeft: '1px solid rgba(55, 65, 81, 0.4)',
            overflow: 'hidden',
            flexShrink: 0
          }}
        >
          {/* Panel header */}
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              padding: '8px 12px',
              borderBottom: '1px solid rgba(55, 65, 81, 0.4)',
              flexShrink: 0,
              height: 40
            }}
          >
            <button
              onClick={onToggle}
              title="Collapse detail panel"
              style={{
                background: 'none',
                border: 'none',
                cursor: 'pointer',
                color: '#4b5563',
                display: 'flex',
                alignItems: 'center',
                padding: 2,
                borderRadius: 3,
                transition: 'color 0.15s ease'
              }}
              onMouseEnter={e => (e.currentTarget.style.color = '#9ca3af')}
              onMouseLeave={e => (e.currentTarget.style.color = '#4b5563')}
            >
              <svg width="12" height="12" viewBox="0 0 12 12" fill="currentColor">
                <path d="M4 2l4 4-4 4" />
              </svg>
            </button>
            <span
              style={{
                fontSize: 10,
                fontWeight: 600,
                color: '#9ca3af',
                letterSpacing: '0.15em',
                textTransform: 'uppercase',
                fontFamily: 'ui-monospace, monospace'
              }}
            >
              {panelTitle}
            </span>
          </div>

          {/* Content */}
          <div style={{ flex: 1, overflow: 'auto', position: 'relative' }}>
            {children ?? (
              <EmptyState
                title="No satellite selected"
                description="Select a satellite from the catalog to view orbital parameters and pass data."
                icon={<SatelliteIcon />}
              />
            )}
          </div>
        </div>
      )}
    </div>
  )
}
