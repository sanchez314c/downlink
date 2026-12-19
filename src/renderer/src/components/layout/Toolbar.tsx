type AppMode = 'tracker' | 'catalog' | 'imagery' | 'analysis' | 'weather' | 'telemetry' | 'maritime' | 'aviation' | 'seismic' | 'sky' | 'mission' | 'alerts' | 'ml' | 'analytics' | 'oplog'

interface ToolbarProps {
  activeMode: AppMode
  onModeChange: (mode: AppMode) => void
}

interface ModeTab {
  id: AppMode
  label: string
  available: boolean
  icon: React.ReactNode
}

const MODES: ModeTab[] = [
  {
    id: 'tracker',
    label: 'Tracker',
    available: true,
    icon: (
      <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
        <circle cx="12" cy="12" r="3" />
        <path d="M12 2v4M12 18v4M2 12h4M18 12h4" />
        <path d="M4.9 4.9l2.8 2.8M16.3 16.3l2.8 2.8M19.1 4.9l-2.8 2.8M7.7 16.3l-2.8 2.8" />
      </svg>
    )
  },
  {
    id: 'catalog',
    label: 'Catalog',
    available: true,
    icon: (
      <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
        <path d="M4 6h16M4 10h16M4 14h16M4 18h16" />
      </svg>
    )
  },
  {
    id: 'imagery',
    label: 'Imagery',
    available: true,
    icon: (
      <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
        <rect x="3" y="3" width="18" height="18" rx="2" />
        <circle cx="8.5" cy="8.5" r="1.5" />
        <path d="M21 15l-5-5L5 21" />
      </svg>
    )
  },
  {
    id: 'analysis',
    label: 'Analysis',
    available: true,
    icon: (
      <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
        <polyline points="22 12 18 12 15 21 9 3 6 12 2 12" />
      </svg>
    )
  },
  {
    id: 'weather',
    label: 'Weather',
    available: true,
    icon: (
      <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
        <path d="M18 10h-1.26A8 8 0 109 20h9a5 5 0 000-10z" />
      </svg>
    )
  },
  {
    id: 'telemetry',
    label: 'Telemetry',
    available: true,
    icon: (
      <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
        <path d="M3 3v18h18" />
        <path d="M7 14l4-4 4 4 5-7" />
      </svg>
    )
  },
  {
    id: 'maritime',
    label: 'Maritime',
    available: true,
    icon: (
      <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
        <path d="M2 20a3 3 0 003-1.5 3 3 0 005 0 3 3 0 005 0 3 3 0 005 0 3 3 0 003 1.5" />
        <path d="M4 16l4-8 4 6 3-4 5 6" />
      </svg>
    )
  },
  {
    id: 'aviation',
    label: 'Aviation',
    available: true,
    icon: (
      <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
        <path d="M21 16v-2l-8-5V3.5a1.5 1.5 0 00-3 0V9l-8 5v2l8-2.5V19l-2 1.5V22l3.5-1 3.5 1v-1.5L13 19v-5.5z" />
      </svg>
    )
  },
  {
    id: 'seismic',
    label: 'Seismic',
    available: true,
    icon: (
      <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
        <path d="M2 12h3l3-8 4 16 3-8h7" />
      </svg>
    )
  },
  {
    id: 'sky',
    label: 'Sky',
    available: true,
    icon: (
      <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
        <circle cx="12" cy="12" r="3" />
        <path d="M12 1v3M12 20v3M1 12h3M20 12h3M4.2 4.2l2.1 2.1M17.7 17.7l2.1 2.1M4.2 19.8l2.1-2.1M17.7 6.3l2.1-2.1" />
      </svg>
    )
  },
  {
    id: 'mission',
    label: 'Mission',
    available: true,
    icon: (
      <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
        <circle cx="12" cy="12" r="10" />
        <circle cx="12" cy="12" r="6" />
        <circle cx="12" cy="12" r="2" />
      </svg>
    )
  },
  {
    id: 'alerts',
    label: 'Alerts',
    available: true,
    icon: (
      <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
        <path d="M18 8A6 6 0 006 8c0 7-3 9-3 9h18s-3-2-3-9" />
        <path d="M13.73 21a2 2 0 01-3.46 0" />
      </svg>
    )
  },
  {
    id: 'ml',
    label: 'ML',
    available: true,
    icon: (
      <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
        <rect x="3" y="3" width="18" height="18" rx="2" />
        <circle cx="9" cy="9" r="2" />
        <path d="M21 15l-3-3L7 21" />
      </svg>
    )
  },
  {
    id: 'analytics',
    label: 'Analytics',
    available: true,
    icon: (
      <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
        <path d="M3 3v18h18" />
        <path d="M7 12l4-4 4 4 5-6" />
      </svg>
    )
  },
  {
    id: 'oplog',
    label: 'Operator',
    available: true,
    icon: (
      <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
        <path d="M14 2H6a2 2 0 00-2 2v16a2 2 0 002 2h12a2 2 0 002-2V8z" />
        <polyline points="14 2 14 8 20 8" />
        <line x1="16" y1="13" x2="8" y2="13" />
        <line x1="16" y1="17" x2="8" y2="17" />
      </svg>
    )
  }
]

export default function Toolbar({ activeMode, onModeChange }: ToolbarProps) {
  return (
    <div
      className="no-drag-region flex items-center flex-shrink-0"
      style={{
        height: 40,
        background: '#0d1421',
        borderBottom: '1px solid rgba(55, 65, 81, 0.4)',
        paddingLeft: 8,
        paddingRight: 8,
        gap: 2
      }}
    >
      {MODES.map(mode => {
        const isActive = activeMode === mode.id
        const isDisabled = !mode.available

        return (
          <div key={mode.id} style={{ position: 'relative' }}>
            <button
              onClick={() => {
                if (mode.available) onModeChange(mode.id)
              }}
              disabled={isDisabled}
              title={isDisabled ? `${mode.label} — Coming Soon` : mode.label}
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: 6,
                paddingLeft: 12,
                paddingRight: 12,
                height: 32,
                borderRadius: 4,
                border: 'none',
                cursor: isDisabled ? 'not-allowed' : 'pointer',
                opacity: isDisabled ? 0.4 : 1,
                fontFamily: 'ui-sans-serif, system-ui, sans-serif',
                fontSize: 12,
                fontWeight: isActive ? 500 : 400,
                letterSpacing: '0.02em',
                transition: 'background 0.15s ease, color 0.15s ease',
                background: isActive ? 'rgba(6, 182, 212, 0.15)' : 'transparent',
                color: isActive ? '#06b6d4' : '#9ca3af',
                borderBottom: isActive ? '2px solid #06b6d4' : '2px solid transparent',
                position: 'relative'
              }}
              onMouseEnter={e => {
                if (!isActive && !isDisabled) {
                  e.currentTarget.style.background = 'rgba(55, 65, 81, 0.4)'
                  e.currentTarget.style.color = '#e5e7eb'
                }
              }}
              onMouseLeave={e => {
                if (!isActive && !isDisabled) {
                  e.currentTarget.style.background = 'transparent'
                  e.currentTarget.style.color = '#9ca3af'
                }
              }}
            >
              <span style={{ color: 'inherit', display: 'flex', alignItems: 'center' }}>
                {mode.icon}
              </span>
              {mode.label}
              {isDisabled && (
                <span
                  style={{
                    fontSize: 9,
                    color: '#4b5563',
                    fontFamily: 'ui-monospace, monospace',
                    letterSpacing: '0.05em',
                    marginLeft: 2
                  }}
                >
                  SOON
                </span>
              )}
            </button>
          </div>
        )
      })}

      {/* Right side — spacer + build info */}
      <div style={{ flex: 1 }} />
      <span
        style={{
          fontSize: 10,
          color: '#374151',
          fontFamily: 'ui-monospace, monospace',
          letterSpacing: '0.1em',
          paddingRight: 4
        }}
      >
        v0.1.0
      </span>
    </div>
  )
}

export type { AppMode }
