import { useEffect, useRef, useState } from 'react'
import type { CSSProperties } from 'react'
import { useMaritimeStore } from '../../stores/maritimeStore'
import type { VesselHistoryPoint } from '../../types/maritime'

const NAV_STATUS: Record<number, string> = {
  0: 'Under way using engine',
  1: 'At anchor',
  2: 'Not under command',
  3: 'Restricted maneuverability',
  4: 'Constrained by her draught',
  5: 'Moored',
  6: 'Aground',
  7: 'Engaged in fishing',
  8: 'Under way sailing',
  14: 'AIS-SART active',
  15: 'Undefined',
}

function navStatusLabel(code: number | null): string {
  if (code === null) return 'Unknown'
  return NAV_STATUS[code] ?? `Code ${code}`
}

function fmtCoord(lat: number, lon: number): string {
  const ns = lat >= 0 ? 'N' : 'S'
  const ew = lon >= 0 ? 'E' : 'W'
  return `${Math.abs(lat).toFixed(4)}deg ${ns}  ${Math.abs(lon).toFixed(4)}deg ${ew}`
}

function fmtSpeed(kn: number | null): string {
  if (kn === null) return 'N/A'
  return `${kn.toFixed(1)} kn`
}

function fmtAngle(deg: number | null): string {
  if (deg === null) return 'N/A'
  return `${Math.round(deg).toString().padStart(3, '0')}deg`
}

function fmtTime(ts: number): string {
  return new Date(ts).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
}

const cellStyle: CSSProperties = {
  padding: '4px 6px',
  background: 'rgba(17,24,39,0.5)',
  borderRadius: 3,
  border: '1px solid rgba(55,65,81,0.3)',
}

export default function MaritimeDetail() {
  const vessels = useMaritimeStore((s) => s.vessels)
  const selectedMmsi = useMaritimeStore((s) => s.selectedMmsi)
  const clearSelection = useMaritimeStore((s) => s.clearSelection)

  const [history, setHistory] = useState<VesselHistoryPoint[]>([])
  const [typeLabel, setTypeLabel] = useState<string>('Unknown')
  const canvasRef = useRef<HTMLCanvasElement | null>(null)

  const vessel = vessels.find((v) => v.mmsi === selectedMmsi) ?? null

  useEffect(() => {
    if (selectedMmsi === null) {
      setHistory([])
      setTypeLabel('Unknown')
      return
    }
    let cancelled = false
    window.api.maritime.getHistory(selectedMmsi, 60).then((pts) => {
      if (!cancelled) setHistory(pts as VesselHistoryPoint[])
    }).catch((err) => console.error('[Maritime] history fetch failed:', err))
    const code = vessel?.ship_type ?? null
    if (code !== null) {
      window.api.maritime.shipTypeLabel(code).then((lbl) => {
        if (!cancelled) setTypeLabel(lbl)
      }).catch(() => { if (!cancelled) setTypeLabel(`Code ${code}`) })
    } else {
      setTypeLabel('Unknown')
    }
    return () => { cancelled = true }
  }, [selectedMmsi, vessel?.ship_type])

  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas) return
    const ctx = canvas.getContext('2d')
    if (!ctx) return
    const W = canvas.width
    const H = canvas.height
    ctx.clearRect(0, 0, W, H)
    ctx.fillStyle = 'rgba(10, 14, 23, 0.6)'
    ctx.fillRect(0, 0, W, H)
    if (history.length < 2) {
      ctx.fillStyle = '#4b5563'
      ctx.font = '10px monospace'
      ctx.textAlign = 'center'
      ctx.fillText('No track history', W / 2, H / 2)
      return
    }
    let minLat = Infinity, maxLat = -Infinity, minLon = Infinity, maxLon = -Infinity
    for (const p of history) {
      if (p.lat < minLat) minLat = p.lat
      if (p.lat > maxLat) maxLat = p.lat
      if (p.lon < minLon) minLon = p.lon
      if (p.lon > maxLon) maxLon = p.lon
    }
    const padX = 14, padY = 14
    const spanLat = Math.max(maxLat - minLat, 1e-4)
    const spanLon = Math.max(maxLon - minLon, 1e-4)
    const project = (p: VesselHistoryPoint): [number, number] => {
      const x = padX + ((p.lon - minLon) / spanLon) * (W - 2 * padX)
      const y = H - padY - ((p.lat - minLat) / spanLat) * (H - 2 * padY)
      return [x, y]
    }
    ctx.strokeStyle = '#06b6d4'
    ctx.lineWidth = 1.5
    ctx.beginPath()
    history.forEach((p, i) => {
      const [x, y] = project(p)
      if (i === 0) ctx.moveTo(x, y)
      else ctx.lineTo(x, y)
    })
    ctx.stroke()
    history.forEach((p, i) => {
      const [x, y] = project(p)
      const isLast = i === history.length - 1
      ctx.fillStyle = isLast ? '#06b6d4' : 'rgba(6, 182, 212, 0.45)'
      ctx.beginPath()
      ctx.arc(x, y, isLast ? 3 : 1.5, 0, Math.PI * 2)
      ctx.fill()
    })
  }, [history])

  if (!vessel) {
    return (
      <div style={{ padding: 16, textAlign: 'center', color: '#4b5563', fontSize: 11 }}>
        Select a vessel to view details
      </div>
    )
  }

  return (
    <div style={{ padding: 12, display: 'flex', flexDirection: 'column', gap: 10, overflow: 'auto', height: '100%' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 8 }}>
        <div style={{ minWidth: 0, flex: 1 }}>
          <h3 style={{ margin: 0, fontSize: 13, color: '#e5e7eb', fontWeight: 600, wordBreak: 'break-word' }}>
            {vessel.name || `MMSI ${vessel.mmsi}`}
          </h3>
          <div style={{ fontSize: 10, color: '#06b6d4', fontFamily: 'monospace', marginTop: 2 }}>
            {typeLabel}
          </div>
        </div>
        <button onClick={clearSelection}
          style={{ background: 'none', border: 'none', color: '#4b5563', cursor: 'pointer', fontSize: 16, flexShrink: 0 }}>x</button>
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 4 }}>
        {([
          ['MMSI', String(vessel.mmsi)],
          ['IMO', vessel.imo ? String(vessel.imo) : 'N/A'],
          ['Callsign', vessel.callsign || 'N/A'],
          ['Nav Status', navStatusLabel(vessel.nav_status)],
        ] as Array<[string, string]>).map(([label, value]) => (
          <div key={label} style={cellStyle}>
            <div style={{ fontSize: 9, color: '#6b7280', textTransform: 'uppercase' }}>{label}</div>
            <div style={{ fontSize: 11, color: '#d1d5db', fontFamily: 'monospace' }}>{value}</div>
          </div>
        ))}
      </div>

      <div>
        <div style={{ fontSize: 9, color: '#6b7280', textTransform: 'uppercase', marginBottom: 3 }}>Position</div>
        <div style={{ fontSize: 11, color: '#06b6d4', fontFamily: 'monospace' }}>{fmtCoord(vessel.lat, vessel.lon)}</div>
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: 4 }}>
        {([
          ['Course', fmtAngle(vessel.course)],
          ['Heading', fmtAngle(vessel.heading)],
          ['Speed', fmtSpeed(vessel.speed)],
        ] as Array<[string, string]>).map(([label, value]) => (
          <div key={label} style={cellStyle}>
            <div style={{ fontSize: 9, color: '#6b7280', textTransform: 'uppercase' }}>{label}</div>
            <div style={{ fontSize: 11, color: '#d1d5db', fontFamily: 'monospace' }}>{value}</div>
          </div>
        ))}
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 4 }}>
        <div style={cellStyle}>
          <div style={{ fontSize: 9, color: '#6b7280', textTransform: 'uppercase' }}>Destination</div>
          <div style={{ fontSize: 11, color: '#d1d5db', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
            {vessel.destination || 'N/A'}
          </div>
        </div>
        <div style={cellStyle}>
          <div style={{ fontSize: 9, color: '#6b7280', textTransform: 'uppercase' }}>ETA</div>
          <div style={{ fontSize: 11, color: '#d1d5db', fontFamily: 'monospace' }}>{vessel.eta || 'N/A'}</div>
        </div>
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: 4 }}>
        {([
          ['Length', vessel.length ? `${vessel.length} m` : 'N/A'],
          ['Width', vessel.width ? `${vessel.width} m` : 'N/A'],
          ['Draught', vessel.draught ? `${vessel.draught.toFixed(1)} m` : 'N/A'],
        ] as Array<[string, string]>).map(([label, value]) => (
          <div key={label} style={cellStyle}>
            <div style={{ fontSize: 9, color: '#6b7280', textTransform: 'uppercase' }}>{label}</div>
            <div style={{ fontSize: 11, color: '#d1d5db', fontFamily: 'monospace' }}>{value}</div>
          </div>
        ))}
      </div>

      <div>
        <div style={{ fontSize: 9, color: '#6b7280', textTransform: 'uppercase', marginBottom: 4 }}>
          Track History ({history.length} pts)
        </div>
        <canvas
          ref={canvasRef}
          width={280}
          height={120}
          style={{ width: '100%', height: 120, background: 'rgba(10,14,23,0.6)', borderRadius: 4, border: '1px solid rgba(55,65,81,0.3)' }}
        />
        {history.length > 0 && (
          <div style={{ fontSize: 9, color: '#6b7280', marginTop: 3, fontFamily: 'monospace' }}>
            Last ping {fmtTime(history[history.length - 1].ts)}
          </div>
        )}
      </div>
    </div>
  )
}
