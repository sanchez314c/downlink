import { ReactNode, useState } from 'react'
import GlassPanel from '../shared/GlassPanel'
import LoadingState from '../shared/LoadingState'
import ResizeHandle from '../shared/ResizeHandle'

interface SidebarProps {
  open: boolean
  onToggle: () => void
  width: number
  onResize: (delta: number) => void
  children?: ReactNode
}

const MIN_WIDTH = 180
const MAX_WIDTH = 480

export default function Sidebar({ open, onToggle, width, onResize, children }: SidebarProps) {
  const [categoryFilter, setCategoryFilter] = useState<string>('all')

  const handleResize = (delta: number) => {
    const next = width + delta
    if (next >= MIN_WIDTH && next <= MAX_WIDTH) {
      onResize(delta)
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
      {/* Collapse toggle — always visible even when closed */}
      {!open && (
        <button
          onClick={onToggle}
          title="Expand sidebar"
          style={{
            width: 20,
            height: '100%',
            background: '#0d1421',
            border: 'none',
            borderRight: '1px solid rgba(55, 65, 81, 0.4)',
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
            <path d="M4 2l4 4-4 4" />
          </svg>
        </button>
      )}

      {open && (
        <>
          <div
            style={{
              width,
              height: '100%',
              display: 'flex',
              flexDirection: 'column',
              background: '#0d1421',
              borderRight: '1px solid rgba(55, 65, 81, 0.4)',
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
                Satellite Catalog
              </span>
              <button
                onClick={onToggle}
                title="Collapse sidebar"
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
                  <path d="M8 2L4 6l4 4" />
                </svg>
              </button>
            </div>

            {/* Category filter pills */}
            <div
              style={{
                display: 'flex',
                gap: 4,
                padding: '8px 10px',
                borderBottom: '1px solid rgba(55, 65, 81, 0.3)',
                flexWrap: 'wrap',
                flexShrink: 0
              }}
            >
              {['all', 'leo', 'geo', 'meo', 'other'].map(cat => (
                <button
                  key={cat}
                  onClick={() => setCategoryFilter(cat)}
                  style={{
                    fontSize: 9,
                    padding: '2px 7px',
                    borderRadius: 2,
                    border: 'none',
                    cursor: 'pointer',
                    fontFamily: 'ui-monospace, monospace',
                    letterSpacing: '0.08em',
                    textTransform: 'uppercase',
                    transition: 'all 0.15s ease',
                    background: categoryFilter === cat ? 'rgba(6, 182, 212, 0.2)' : 'rgba(55, 65, 81, 0.3)',
                    color: categoryFilter === cat ? '#06b6d4' : '#6b7280',
                    outline: categoryFilter === cat ? '1px solid rgba(6, 182, 212, 0.4)' : 'none'
                  }}
                >
                  {cat}
                </button>
              ))}
            </div>

            {/* Content area — children or placeholder */}
            <div style={{ flex: 1, overflow: 'auto', position: 'relative' }}>
              {children ?? (
                <GlassPanel className="m-3" style={{ height: 'calc(100% - 24px)' }}>
                  <LoadingState message="Loading satellites..." />
                </GlassPanel>
              )}
            </div>
          </div>

          {/* Right-edge resize handle */}
          <ResizeHandle direction="horizontal" onResize={handleResize} />
        </>
      )}
    </div>
  )
}
