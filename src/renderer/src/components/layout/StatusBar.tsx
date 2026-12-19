import { useState, useEffect } from 'react'

type AppMode = 'tracker' | 'catalog' | 'imagery' | 'analysis' | 'weather' | 'telemetry' | 'maritime' | 'aviation' | 'seismic' | 'sky' | 'mission' | 'alerts' | 'ml' | 'analytics' | 'oplog'

interface StatusBarProps {
  activeMode: AppMode
  satCount?: number
  tleAge?: string
}

interface SystemStats {
  online: boolean
  memMB: string
}

export default function StatusBar({ activeMode, satCount = 0, tleAge = 'Never' }: StatusBarProps) {
  const [stats, setStats] = useState<SystemStats>({
    online: navigator.onLine,
    memMB: '--'
  })

  // Poll memory + online status every 5 seconds
  useEffect(() => {
    const update = () => {
      const online = navigator.onLine
      let memMB = '--'
      if (typeof window !== 'undefined' && 'performance' in window) {
        // @ts-ignore — memoryInfo is Chrome/Electron only
        const mem = (performance as any).memory
        if (mem) {
          memMB = `${Math.round(mem.usedJSHeapSize / 1024 / 1024)}MB`
        }
      }
      setStats({ online, memMB })
    }
    update()
    const interval = setInterval(update, 5000)

    const handleOnline = () => setStats((prev) => ({ ...prev, online: true }))
    const handleOffline = () => setStats((prev) => ({ ...prev, online: false }))
    window.addEventListener('online', handleOnline)
    window.addEventListener('offline', handleOffline)

    return () => {
      clearInterval(interval)
      window.removeEventListener('online', handleOnline)
      window.removeEventListener('offline', handleOffline)
    }
  }, [])

  const modeLabels: Record<AppMode, string> = {
    tracker: 'TRACKER',
    catalog: 'CATALOG',
    imagery: 'IMAGERY',
    analysis: 'ANALYSIS',
    weather: 'WEATHER',
    telemetry: 'TELEMETRY',
    maritime: 'MARITIME',
    aviation: 'AVIATION',
    seismic: 'SEISMIC',
    sky: 'SKY',
    mission: 'MISSION',
    alerts: 'ALERTS',
    ml: 'ML',
    analytics: 'ANALYTICS',
    oplog: 'OPERATOR'
  }

  return (
    <div
      style={{
        height: 28,
        background: '#080c14',
        borderTop: '1px solid rgba(55, 65, 81, 0.4)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'space-between',
        paddingLeft: 12,
        paddingRight: 12,
        flexShrink: 0,
        position: 'relative',
        zIndex: 40
      }}
    >
      {/* Left side */}
      <div style={{ display: 'flex', alignItems: 'center', gap: 16 }}>
        {/* Online indicator */}
        <div style={{ display: 'flex', alignItems: 'center', gap: 5 }}>
          <div
            style={{
              width: 6,
              height: 6,
              borderRadius: '50%',
              background: stats.online ? '#10b981' : '#ef4444',
              boxShadow: stats.online
                ? '0 0 4px rgba(16, 185, 129, 0.6)'
                : '0 0 4px rgba(239, 68, 68, 0.6)',
              animation: stats.online ? 'pulse-glow 2s ease-in-out infinite' : 'none'
            }}
          />
          <span
            style={{
              fontSize: 10,
              color: stats.online ? '#10b981' : '#ef4444',
              fontFamily: 'ui-monospace, monospace',
              letterSpacing: '0.08em'
            }}
          >
            {stats.online ? 'Online' : 'Offline'}
          </span>
        </div>

        {/* Separator */}
        <div style={{ width: 1, height: 12, background: 'rgba(55, 65, 81, 0.5)' }} />

        {/* TLE status */}
        <span
          style={{
            fontSize: 10,
            color: '#4b5563',
            fontFamily: 'ui-monospace, monospace',
            letterSpacing: '0.06em'
          }}
        >
          TLE: <span style={{ color: '#6b7280' }}>{tleAge}</span>
        </span>
      </div>

      {/* Center — mode badge */}
      <div
        style={{
          position: 'absolute',
          left: '50%',
          transform: 'translateX(-50%)',
          display: 'flex',
          alignItems: 'center',
          gap: 6
        }}
      >
        <span
          style={{
            fontSize: 9,
            fontWeight: 600,
            color: '#06b6d4',
            fontFamily: 'ui-monospace, monospace',
            letterSpacing: '0.2em',
            padding: '1px 6px',
            background: 'rgba(6, 182, 212, 0.1)',
            border: '1px solid rgba(6, 182, 212, 0.2)',
            borderRadius: 2
          }}
        >
          {modeLabels[activeMode]}
        </span>
      </div>

      {/* Right side */}
      <div style={{ display: 'flex', alignItems: 'center', gap: 16 }}>
        {/* Satellite count */}
        <span
          style={{
            fontSize: 10,
            color: '#4b5563',
            fontFamily: 'ui-monospace, monospace',
            letterSpacing: '0.06em'
          }}
        >
          Sats: <span style={{ color: '#6b7280' }}>{satCount.toLocaleString()}</span>
        </span>

        {/* Separator */}
        <div style={{ width: 1, height: 12, background: 'rgba(55, 65, 81, 0.5)' }} />

        {/* Memory */}
        <span
          style={{
            fontSize: 10,
            color: '#4b5563',
            fontFamily: 'ui-monospace, monospace',
            letterSpacing: '0.06em'
          }}
        >
          Mem: <span style={{ color: '#6b7280' }}>{stats.memMB}</span>
        </span>
      </div>
    </div>
  )
}
