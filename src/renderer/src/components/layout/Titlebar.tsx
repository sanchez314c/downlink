import { useState, useEffect } from 'react'

export default function Titlebar() {
  const [isMaximized, setIsMaximized] = useState(false)

  useEffect(() => {
    // Get initial state
    window.api.window.isMaximized().then(setIsMaximized).catch(() => {})

    // Subscribe to changes
    const unsub = window.api.window.onMaximizeChange((val: boolean) => {
      setIsMaximized(val)
    })
    return unsub
  }, [])

  return (
    <div
      className="drag-region flex items-center justify-between flex-shrink-0"
      style={{
        height: 40,
        background: '#111827',
        borderBottom: '1px solid rgba(55, 65, 81, 0.5)',
        position: 'relative',
        zIndex: 50
      }}
    >
      {/* App title */}
      <div
        className="drag-region flex items-center gap-3 px-4"
        style={{ flex: 1, height: '100%' }}
      >
        {/* Satellite icon */}
        <svg
          width="16"
          height="16"
          viewBox="0 0 24 24"
          fill="none"
          stroke="#06b6d4"
          strokeWidth="1.5"
          strokeLinecap="round"
          strokeLinejoin="round"
        >
          <circle cx="12" cy="12" r="3" />
          <path d="M3 12h4M17 12h4M12 3v4M12 17v4" />
          <path d="M5.6 5.6l2.8 2.8M15.6 15.6l2.8 2.8M18.4 5.6l-2.8 2.8M8.4 15.6l-2.8 2.8" />
        </svg>
        <span
          className="text-xs font-bold uppercase tracking-widest"
          style={{ color: '#06b6d4', fontFamily: 'ui-monospace, monospace', letterSpacing: '0.25em' }}
        >
          DOWNLINK
        </span>
        <span
          className="text-xs uppercase tracking-wider"
          style={{ color: '#374151', fontFamily: 'ui-monospace, monospace', letterSpacing: '0.15em' }}
        >
          / Satellite Operations Platform
        </span>
      </div>

      {/* Window controls */}
      <div className="no-drag-region flex items-center" style={{ height: '100%', flexShrink: 0 }}>
        {/* Minimize */}
        <button
          onClick={() => window.api.window.minimize()}
          className="flex items-center justify-center transition-colors"
          style={{
            width: 46,
            height: 40,
            background: 'transparent',
            border: 'none',
            cursor: 'pointer',
            color: '#9ca3af'
          }}
          onMouseEnter={e => (e.currentTarget.style.background = '#374151')}
          onMouseLeave={e => (e.currentTarget.style.background = 'transparent')}
          aria-label="Minimize"
        >
          <svg width="12" height="12" viewBox="0 0 12 12" fill="currentColor">
            <rect x="1" y="5.5" width="10" height="1" rx="0.5" />
          </svg>
        </button>

        {/* Maximize / Restore */}
        <button
          onClick={() => window.api.window.maximize()}
          className="flex items-center justify-center transition-colors"
          style={{
            width: 46,
            height: 40,
            background: 'transparent',
            border: 'none',
            cursor: 'pointer',
            color: '#9ca3af'
          }}
          onMouseEnter={e => (e.currentTarget.style.background = '#374151')}
          onMouseLeave={e => (e.currentTarget.style.background = 'transparent')}
          aria-label={isMaximized ? 'Restore' : 'Maximize'}
        >
          {isMaximized ? (
            /* Restore icon — two overlapping squares */
            <svg width="12" height="12" viewBox="0 0 12 12" fill="none" stroke="currentColor" strokeWidth="1">
              <rect x="3" y="1" width="8" height="8" rx="0.5" />
              <path d="M1 3v7a1 1 0 001 1h7" />
            </svg>
          ) : (
            /* Maximize icon — single square */
            <svg width="12" height="12" viewBox="0 0 12 12" fill="none" stroke="currentColor" strokeWidth="1">
              <rect x="1" y="1" width="10" height="10" rx="0.5" />
            </svg>
          )}
        </button>

        {/* Close */}
        <button
          onClick={() => window.api.window.close()}
          className="flex items-center justify-center transition-colors"
          style={{
            width: 46,
            height: 40,
            background: 'transparent',
            border: 'none',
            cursor: 'pointer',
            color: '#9ca3af'
          }}
          onMouseEnter={e => {
            e.currentTarget.style.background = '#ef4444'
            e.currentTarget.style.color = '#ffffff'
          }}
          onMouseLeave={e => {
            e.currentTarget.style.background = 'transparent'
            e.currentTarget.style.color = '#9ca3af'
          }}
          aria-label="Close"
        >
          <svg width="12" height="12" viewBox="0 0 12 12" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round">
            <path d="M1 1l10 10M11 1L1 11" />
          </svg>
        </button>
      </div>
    </div>
  )
}
