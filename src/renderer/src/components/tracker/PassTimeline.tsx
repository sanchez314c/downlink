import { useState, useEffect, useRef } from 'react'
import { useSettingsStore } from '../../stores/settingsStore.js'
import { useTrackingStore } from '../../stores/trackingStore.js'
import type { UpcomingPass } from '../../../../preload/types.js'

const HOURS = 24

function formatTime(ts: number): string {
  return new Date(ts).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
}

function formatDuration(seconds: number): string {
  const m = Math.floor(seconds / 60)
  const s = Math.round(seconds % 60)
  return `${m}m ${s}s`
}

interface TooltipState {
  pass: UpcomingPass
  x: number
  y: number
}

interface PassBarProps {
  pass: UpcomingPass
  startMs: number
  windowMs: number
  onHover: (state: TooltipState | null) => void
  onClick: (noradId: number) => void
}

function PassBar({ pass, startMs, windowMs, onHover, onClick }: PassBarProps) {
  const left = ((pass.aos - startMs) / windowMs) * 100
  const width = ((pass.los - pass.aos) / windowMs) * 100
  const heightPct = Math.max(4, (pass.maxElevation / 90) * 100)
  const color = pass.isVisible ? '#10b981' : '#3b82f6'
  const colorBg = pass.isVisible ? 'rgba(16,185,129,0.15)' : 'rgba(59,130,246,0.15)'

  if (left > 100 || left + width < 0) return null

  return (
    <div
      className="absolute bottom-0 cursor-pointer group"
      style={{
        left: `${Math.max(0, left)}%`,
        width: `${Math.min(width, 100 - Math.max(0, left))}%`,
        height: `${heightPct}%`,
        minWidth: 4,
        background: colorBg,
        border: `1px solid ${color}`,
        borderRadius: 2,
        transition: 'opacity 0.1s',
      }}
      onMouseEnter={(e) => {
        const rect = e.currentTarget.getBoundingClientRect()
        onHover({ pass, x: rect.left + rect.width / 2, y: rect.top })
      }}
      onMouseLeave={() => onHover(null)}
      onClick={() => onClick(pass.noradId)}
    />
  )
}

export default function PassTimeline() {
  const observerLocation = useSettingsStore((s) => s.observerLocation)
  const selectSatellite = useTrackingStore((s) => s.selectSatellite)

  const [passes, setPasses] = useState<UpcomingPass[]>([])
  const [loading, setLoading] = useState(false)
  const [tooltip, setTooltip] = useState<TooltipState | null>(null)
  const intervalRef = useRef<ReturnType<typeof setInterval> | null>(null)

  const now = Date.now()
  const startMs = now
  const windowMs = HOURS * 3_600_000

  async function fetchPasses() {
    if (!observerLocation) return
    setLoading(true)
    try {
      const result = await window.api.passes.getUpcoming(observerLocation)
      setPasses(result)
    } catch {
      // silently ignore — no observer location set errors
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    if (!observerLocation) {
      setPasses([])
      return
    }
    fetchPasses()
    intervalRef.current = setInterval(fetchPasses, 5 * 60_000)
    return () => {
      if (intervalRef.current) clearInterval(intervalRef.current)
    }
  }, [observerLocation])

  if (!observerLocation) {
    return (
      <div className="flex items-center justify-center h-full px-4">
        <span className="text-xs text-center" style={{ color: '#4b5563' }}>
          Set observer location in Settings to see pass predictions
        </span>
      </div>
    )
  }

  // Build hour markers
  const hourMarkers: number[] = []
  for (let i = 0; i <= HOURS; i += 3) {
    hourMarkers.push(i)
  }

  return (
    <div className="flex flex-col h-full px-3 py-2 gap-1 relative">
      {loading && (
        <div className="absolute inset-0 flex items-center justify-center">
          <span className="text-xs" style={{ color: '#374151' }}>Computing passes...</span>
        </div>
      )}

      {/* Hour markers */}
      <div className="relative flex-shrink-0" style={{ height: 16 }}>
        {hourMarkers.map((h) => {
          const leftPct = (h / HOURS) * 100
          const label = new Date(startMs + h * 3_600_000).getHours().toString().padStart(2, '0') + ':00'
          return (
            <div
              key={h}
              className="absolute"
              style={{ left: `${leftPct}%`, transform: 'translateX(-50%)' }}
            >
              <span
                className="text-xs"
                style={{ color: '#374151', fontFamily: 'ui-monospace, monospace', fontSize: 10 }}
              >
                {label}
              </span>
            </div>
          )
        })}
      </div>

      {/* Timeline bar area */}
      <div
        className="relative flex-1 rounded"
        style={{ background: 'rgba(0,0,0,0.2)', border: '1px solid rgba(55,65,81,0.3)' }}
      >
        {/* Hour grid lines */}
        {hourMarkers.map((h) => (
          <div
            key={h}
            className="absolute top-0 bottom-0"
            style={{
              left: `${(h / HOURS) * 100}%`,
              borderLeft: '1px solid rgba(55,65,81,0.2)',
            }}
          />
        ))}

        {/* Current time indicator */}
        <div
          className="absolute top-0 bottom-0"
          style={{
            left: '0%',
            borderLeft: '2px solid #06b6d4',
            opacity: 0.7,
          }}
        />

        {/* Pass bars */}
        {passes.map((pass, i) => (
          <PassBar
            key={`${pass.noradId}-${i}`}
            pass={pass}
            startMs={startMs}
            windowMs={windowMs}
            onHover={setTooltip}
            onClick={selectSatellite}
          />
        ))}

        {passes.length === 0 && !loading && (
          <div className="flex items-center justify-center h-full">
            <span className="text-xs" style={{ color: '#374151' }}>No passes in next 24h</span>
          </div>
        )}
      </div>

      {/* Legend */}
      <div className="flex gap-3 flex-shrink-0" style={{ marginTop: 2 }}>
        <div className="flex items-center gap-1">
          <span className="rounded-full" style={{ width: 8, height: 8, background: '#10b981' }} />
          <span className="text-xs" style={{ color: '#4b5563', fontSize: 10 }}>Visible</span>
        </div>
        <div className="flex items-center gap-1">
          <span className="rounded-full" style={{ width: 8, height: 8, background: '#3b82f6' }} />
          <span className="text-xs" style={{ color: '#4b5563', fontSize: 10 }}>Radio</span>
        </div>
        <span className="text-xs ml-auto" style={{ color: '#374151', fontFamily: 'ui-monospace, monospace', fontSize: 10 }}>
          {passes.length} passes · next 24h
        </span>
      </div>

      {/* Tooltip */}
      {tooltip && (
        <div
          className="fixed z-50 rounded p-2 pointer-events-none"
          style={{
            left: tooltip.x,
            top: tooltip.y - 8,
            transform: 'translate(-50%, -100%)',
            background: 'rgba(17,24,39,0.95)',
            border: '1px solid rgba(55,65,81,0.6)',
            backdropFilter: 'blur(8px)',
            minWidth: 160,
          }}
        >
          <div className="text-xs font-semibold mb-1" style={{ color: '#06b6d4' }}>
            {tooltip.pass.name}
          </div>
          <div className="flex flex-col gap-0.5">
            <div className="flex justify-between gap-4 text-xs" style={{ fontFamily: 'ui-monospace, monospace' }}>
              <span style={{ color: '#6b7280' }}>AOS</span>
              <span style={{ color: '#e5e7eb' }}>{formatTime(tooltip.pass.aos)}</span>
            </div>
            <div className="flex justify-between gap-4 text-xs" style={{ fontFamily: 'ui-monospace, monospace' }}>
              <span style={{ color: '#6b7280' }}>LOS</span>
              <span style={{ color: '#e5e7eb' }}>{formatTime(tooltip.pass.los)}</span>
            </div>
            <div className="flex justify-between gap-4 text-xs" style={{ fontFamily: 'ui-monospace, monospace' }}>
              <span style={{ color: '#6b7280' }}>Max El</span>
              <span style={{ color: '#e5e7eb' }}>{tooltip.pass.maxElevation.toFixed(1)}°</span>
            </div>
            <div className="flex justify-between gap-4 text-xs" style={{ fontFamily: 'ui-monospace, monospace' }}>
              <span style={{ color: '#6b7280' }}>Duration</span>
              <span style={{ color: '#e5e7eb' }}>{formatDuration(tooltip.pass.duration)}</span>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
