import { useEffect, useState } from 'react'
import { useAviationStore } from '../../stores/aviationStore'
import { msToKnots, bandColor } from '../../types/aviation'
import type { TrackPoint } from '../../types/aviation'

const PANEL_STYLE = {
  background: 'rgba(17, 24, 39, 0.7)',
  backdropFilter: 'blur(24px)',
  WebkitBackdropFilter: 'blur(24px)',
  border: '1px solid rgba(55, 65, 81, 0.5)'
} as const

const LABEL_STYLE = {
  fontSize: 9,
  color: '#6b7280',
  textTransform: 'uppercase',
  letterSpacing: '0.06em'
} as const

const VALUE_STYLE = {
  fontSize: 12,
  color: '#e5e7eb',
  fontFamily: 'ui-monospace, monospace'
} as const

function padSquawk(code: string | null): string {
  if (code === null) return '----'
  return code.padStart(4, '0')
}

function fmtPosition(lat: number, lon: number): string {
  const ns = lat >= 0 ? 'N' : 'S'
  const ew = lon >= 0 ? 'E' : 'W'
  return `${Math.abs(lat).toFixed(4)}\u00B0${ns} ${Math.abs(lon).toFixed(4)}\u00B0${ew}`
}

function positionSourceLabel(code: number): string {
  switch (code) {
    case 0: return 'ADS-B'
    case 1: return 'ASTERIX'
    case 2: return 'MLAT'
    case 3: return 'FLARM'
    default: return `Source ${code}`
  }
}

interface TrackChartProps {
  icao: string
}

function TrackChart({ icao }: TrackChartProps) {
  const [track, setTrack] = useState<TrackPoint[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    let cancelled = false
    setLoading(true)
    setError(null)
    window.api.aviation.getTrack(icao)
      .then(pts => {
        if (cancelled) return
        setTrack(pts as TrackPoint[])
        setLoading(false)
      })
      .catch(err => {
        if (cancelled) return
        setError(err instanceof Error ? err.message : String(err))
        setLoading(false)
      })
    return () => { cancelled = true }
  }, [icao])

  if (loading) {
    return <div style={{ padding: 16, textAlign: 'center', color: '#4b5563', fontSize: 10 }}>Loading track...</div>
  }
  if (error) {
    return <div style={{ padding: 12, textAlign: 'center', color: '#6b7280', fontSize: 10 }}>No track available</div>
  }
  if (track.length < 2) {
    return <div style={{ padding: 12, textAlign: 'center', color: '#6b7280', fontSize: 10 }}>Insufficient track data</div>
  }

  const width = 280
  const height = 90
  const padding = 4

  const tsMin = Math.min(...track.map(p => p.ts))
  const tsMax = Math.max(...track.map(p => p.ts))
  const tsRange = Math.max(1, tsMax - tsMin)

  const altitudes = track.map(p => p.alt ?? 0)
  const altMax = Math.max(...altitudes, 1)

  const points = track.map(p => {
    const x = padding + ((p.ts - tsMin) / tsRange) * (width - padding * 2)
    const y = height - padding - ((p.alt ?? 0) / altMax) * (height - padding * 2 - 12)
    return { x, y, alt: p.alt, ts: p.ts }
  })

  const path = points.map((p, i) => `${i === 0 ? 'M' : 'L'}${p.x.toFixed(1)},${p.y.toFixed(1)}`).join(' ')
  const areaPath = `${path} L${points[points.length - 1].x.toFixed(1)},${height - padding} L${points[0].x.toFixed(1)},${height - padding} Z`

  return (
    <div style={{ marginTop: 4 }}>
      <div style={{ ...LABEL_STYLE, color: '#06b6d4', marginBottom: 4 }}>Altitude Track ({track.length} pts)</div>
      <svg width={width} height={height} style={{ background: 'rgba(10,14,23,0.6)', borderRadius: 3, border: '1px solid rgba(55,65,81,0.3)', display: 'block' }}>
        <defs>
          <linearGradient id="aviation-track-fill" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#06b6d4" stopOpacity="0.4" />
            <stop offset="100%" stopColor="#06b6d4" stopOpacity="0.02" />
          </linearGradient>
        </defs>
        {[0.25, 0.5, 0.75].map(frac => (
          <line key={frac} x1={padding} x2={width - padding} y1={padding + frac * (height - padding * 2 - 12)} y2={padding + frac * (height - padding * 2 - 12)} stroke="rgba(55,65,81,0.3)" strokeWidth="0.5" />
        ))}
        <path d={areaPath} fill="url(#aviation-track-fill)" />
        <path d={path} stroke="#06b6d4" strokeWidth="1.5" fill="none" />
        {points.length > 0 && (
          <circle cx={points[points.length - 1].x} cy={points[points.length - 1].y} r="2.5" fill="#06b6d4" stroke="#fff" strokeWidth="1" />
        )}
      </svg>
      <div style={{ display: 'flex', justifyContent: 'space-between', marginTop: 2, fontSize: 9, color: '#6b7280', fontFamily: 'ui-monospace, monospace' }}>
        <span>0m</span>
        <span>{altMax.toFixed(0)}m max</span>
      </div>
    </div>
  )
}

function DataRow({ label, value, accent }: { label: string; value: string | number | null; accent?: string }) {
  const display = value === null || value === undefined ? '-' : typeof value === 'number' ? value.toString() : value
  return (
    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', padding: '3px 0', borderBottom: '1px solid rgba(55,65,81,0.2)' }}>
      <span style={LABEL_STYLE}>{label}</span>
      <span style={{ ...VALUE_STYLE, color: accent ?? '#e5e7eb' }}>{display}</span>
    </div>
  )
}

export default function AviationDetail() {
  const selectedIcao = useAviationStore(s => s.selectedIcao)
  const aircraft = useAviationStore(s => s.aircraft)
  const select = useAviationStore(s => s.select)

  const ac = aircraft.find(a => a.icao === selectedIcao) ?? null

  if (!ac) {
    return (
      <div style={{ padding: 16, textAlign: 'center', color: '#4b5563', fontSize: 11, fontFamily: 'ui-monospace, monospace' }}>
        No aircraft selected
      </div>
    )
  }

  const knots = msToKnots(ac.velocity)
  const altColor = bandColor(ac.baro_altitude ?? ac.geo_altitude)
  const altDiff = (ac.baro_altitude ?? null) !== null && (ac.geo_altitude ?? null) !== null
    ? ((ac.baro_altitude ?? 0) - (ac.geo_altitude ?? 0))
    : null

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 8, padding: 8, height: '100%', overflow: 'auto' }}>
      {/* Header */}
      <div style={{ ...PANEL_STYLE, borderRadius: 6, padding: 10 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
          <span style={{ width: 12, height: 12, borderRadius: 3, background: altColor, flexShrink: 0, display: 'inline-block' }} />
          <div style={{ flex: 1, minWidth: 0 }}>
            <div style={{ fontSize: 16, color: '#e5e7eb', fontFamily: 'ui-monospace, monospace', fontWeight: 700, lineHeight: 1 }}>
              {ac.callsign?.trim() || 'Unknown'}
            </div>
            <div style={{ fontSize: 10, color: '#6b7280', fontFamily: 'ui-monospace, monospace', marginTop: 2 }}>
              ICAO {ac.icao.toUpperCase()} | {ac.origin_country}
            </div>
          </div>
          {ac.on_ground && (
            <span style={{
              padding: '2px 6px', borderRadius: 3, fontSize: 9, fontWeight: 600, letterSpacing: '0.05em',
              background: 'rgba(107,114,128,0.25)', color: '#9ca3af', border: '1px solid rgba(107,114,128,0.4)'
            }}>
              ON GROUND
            </span>
          )}
        </div>
      </div>

      {/* Telemetry */}
      <div style={{ ...PANEL_STYLE, borderRadius: 6, padding: 10 }}>
        <div style={{ ...LABEL_STYLE, color: '#06b6d4', marginBottom: 6 }}>Telemetry</div>

        <DataRow label="Position" value={fmtPosition(ac.lat, ac.lon)} />
        <DataRow label="Baro Altitude" value={ac.baro_altitude !== null ? `${ac.baro_altitude.toFixed(0)} m` : null} />
        <DataRow label="Geo Altitude" value={ac.geo_altitude !== null ? `${ac.geo_altitude.toFixed(0)} m` : null} />
        {altDiff !== null && (
          <DataRow label="Baro - Geo" value={`${altDiff.toFixed(0)} m`} accent={Math.abs(altDiff) > 100 ? '#f97316' : undefined} />
        )}
        <DataRow label="Velocity" value={ac.velocity !== null ? `${ac.velocity.toFixed(1)} m/s | ${knots !== null ? knots.toFixed(0) : '-'} kt` : null} accent="#06b6d4" />
        <DataRow label="Heading" value={ac.heading !== null ? `${ac.heading.toFixed(0)}\u00B0` : null} />
        <DataRow label="Vertical Rate" value={ac.vertical_rate !== null ? `${ac.vertical_rate.toFixed(1)} m/s` : null} accent={(ac.vertical_rate ?? 0) > 1 ? '#22c55e' : (ac.vertical_rate ?? 0) < -1 ? '#ef4444' : undefined} />
        <DataRow label="Squawk" value={padSquawk(ac.squawk)} accent="#06b6d4" />
        <DataRow label="SPI" value={ac.spi ? 'ACTIVE' : 'inactive'} />
        <DataRow label="Position Source" value={positionSourceLabel(ac.position_source)} />
      </div>

      {/* Track chart */}
      <div style={{ ...PANEL_STYLE, borderRadius: 6, padding: 10 }}>
        <TrackChart icao={ac.icao} />
      </div>

      <button
        onClick={() => select(null)}
        style={{
          padding: '6px 10px', borderRadius: 3, cursor: 'pointer',
          background: 'rgba(55,65,81,0.2)', border: '1px solid rgba(55,65,81,0.4)',
          color: '#9ca3af', fontSize: 11, fontFamily: 'ui-monospace, monospace',
          textTransform: 'uppercase', letterSpacing: '0.05em'
        }}
      >
        Deselect
      </button>
    </div>
  )
}
