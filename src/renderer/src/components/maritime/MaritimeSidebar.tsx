import { useEffect } from 'react'
import type { CSSProperties } from 'react'
import { useMaritimeStore } from '../../stores/maritimeStore'
import { SHIP_TYPE_COLORS, shipTypeCategory } from '../../types/maritime'
import type { ShipTypeFilter } from '../../types/maritime'

const TYPE_FILTERS: { id: ShipTypeFilter; label: string }[] = [
  { id: 'tanker', label: 'Tanker' },
  { id: 'cargo', label: 'Cargo' },
  { id: 'passenger', label: 'Passenger' },
  { id: 'fishing', label: 'Fishing' },
  { id: 'other', label: 'Other' },
]

const MAX_LIST_ROWS = 500

function fmtAgo(ts: number | null): string {
  if (!ts) return 'never'
  const diff = Math.max(0, Date.now() - ts)
  const s = Math.floor(diff / 1000)
  if (s < 60) return `${s}s ago`
  const m = Math.floor(s / 60)
  if (m < 60) return `${m}m ago`
  const h = Math.floor(m / 60)
  return `${h}h ${m % 60}m ago`
}

export default function MaritimeSidebar() {
  const vessels = useMaritimeStore((s) => s.vessels)
  const dataSource = useMaritimeStore((s) => s.dataSource)
  const lastUpdate = useMaritimeStore((s) => s.lastUpdate)
  const isLoading = useMaritimeStore((s) => s.isLoading)
  const filters = useMaritimeStore((s) => s.filters)
  const selectedMmsi = useMaritimeStore((s) => s.selectedMmsi)
  const densityMode = useMaritimeStore((s) => s.densityMode)

  const loadVessels = useMaritimeStore((s) => s.loadVessels)
  const loadDensity = useMaritimeStore((s) => s.loadDensity)
  const setTypeFilter = useMaritimeStore((s) => s.setTypeFilter)
  const setSearch = useMaritimeStore((s) => s.setSearch)
  const setMinSpeed = useMaritimeStore((s) => s.setMinSpeed)
  const setSelectedMmsi = useMaritimeStore((s) => s.setSelectedMmsi)
  const setDensityMode = useMaritimeStore((s) => s.setDensityMode)
  const getFilteredVessels = useMaritimeStore((s) => s.getFilteredVessels)

  useEffect(() => {
    loadVessels()
    loadDensity()
    const id = window.setInterval(() => {
      loadVessels()
    }, 60_000)
    return () => window.clearInterval(id)
  }, []) // eslint-disable-line react-hooks/exhaustive-deps

  const allFiltered = getFilteredVessels()
  const filtered = allFiltered.slice(0, MAX_LIST_ROWS)
  const sourceColor = dataSource === 'aishub' ? '#10b981' : '#f97316'
  const sourceLabel = dataSource === 'aishub' ? 'AISHUB LIVE' : 'SIMULATED'

  const inputStyle: CSSProperties = {
    width: '100%',
    marginTop: 4,
    padding: '4px 6px',
    borderRadius: 4,
    background: 'rgba(17,24,39,0.8)',
    border: '1px solid rgba(55,65,81,0.5)',
    color: '#e5e7eb',
    fontSize: 11,
    boxSizing: 'border-box',
  }

  return (
    <div style={{ display: 'flex', flexDirection: 'column', height: '100%', gap: 8, padding: 8 }}>
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 6 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 6, minWidth: 0 }}>
          <span style={{ fontSize: 13, color: '#e5e7eb', fontWeight: 600, fontFamily: 'monospace' }}>{vessels.length}</span>
          <span style={{ fontSize: 10, color: '#6b7280' }}>vessels</span>
        </div>
        <div style={{ display: 'flex', alignItems: 'center', gap: 4 }}>
          <span style={{
            fontSize: 9, padding: '2px 6px', borderRadius: 3,
            background: `${sourceColor}22`, color: sourceColor,
            border: `1px solid ${sourceColor}55`,
            fontFamily: 'monospace', letterSpacing: '0.05em', whiteSpace: 'nowrap'
          }}>{sourceLabel}</span>
          <button
            onClick={() => setDensityMode(!densityMode)}
            title="Toggle density heatmap"
            style={{
              padding: '3px 8px', borderRadius: 3, border: 'none', cursor: 'pointer',
              background: densityMode ? 'rgba(6,182,212,0.25)' : 'rgba(55,65,81,0.3)',
              color: densityMode ? '#06b6d4' : '#9ca3af', fontSize: 10
            }}>DENSITY</button>
          <button
            onClick={() => loadVessels()}
            disabled={isLoading}
            title="Refresh now"
            style={{
              padding: '3px 8px', borderRadius: 3, border: 'none', cursor: 'pointer',
              background: 'rgba(55,65,81,0.3)',
              color: isLoading ? '#4b5563' : '#9ca3af', fontSize: 10
            }}>{isLoading ? '...' : 'RFSH'}</button>
        </div>
      </div>

      <div style={{ fontSize: 9, color: '#6b7280', fontFamily: 'monospace' }}>Updated {fmtAgo(lastUpdate)}</div>

      <div>
        <label style={{ fontSize: 10, color: '#6b7280', textTransform: 'uppercase', letterSpacing: '0.05em' }}>Type</label>
        <div style={{ display: 'flex', gap: 3, marginTop: 4, flexWrap: 'wrap' }}>
          <button onClick={() => setTypeFilter(null)}
            style={{ padding: '3px 8px', borderRadius: 3, border: 'none', cursor: 'pointer',
              background: filters.type === null ? 'rgba(6,182,212,0.25)' : 'rgba(55,65,81,0.2)',
              color: filters.type === null ? '#06b6d4' : '#9ca3af', fontSize: 10 }}>All</button>
          {TYPE_FILTERS.map((t) => (
            <button key={t.id} onClick={() => setTypeFilter(t.id)}
              style={{ padding: '3px 8px', borderRadius: 3, border: 'none', cursor: 'pointer',
                background: filters.type === t.id ? `${SHIP_TYPE_COLORS[t.id]}33` : 'rgba(55,65,81,0.2)',
                color: filters.type === t.id ? SHIP_TYPE_COLORS[t.id] : '#9ca3af', fontSize: 10 }}>{t.label}</button>
          ))}
        </div>
      </div>

      <div>
        <label style={{ fontSize: 10, color: '#6b7280', textTransform: 'uppercase', letterSpacing: '0.05em' }}>Search</label>
        <input type="text" value={filters.search} placeholder="MMSI, name, callsign"
          onChange={(e) => setSearch(e.target.value)} style={inputStyle} />
      </div>

      <div>
        <label style={{ fontSize: 10, color: '#6b7280', textTransform: 'uppercase', letterSpacing: '0.05em' }}>
          Min Speed: {filters.minSpeed.toFixed(0)} kn
        </label>
        <input type="range" min={0} max={30} step={1} value={filters.minSpeed}
          onChange={(e) => setMinSpeed(parseInt(e.target.value, 10))}
          style={{ width: '100%', marginTop: 4 }} />
      </div>

      <div style={{ flex: 1, overflow: 'auto', display: 'flex', flexDirection: 'column', minHeight: 0 }}>
        {filtered.length === 0 ? (
          <div style={{ padding: 16, textAlign: 'center', color: '#4b5563', fontSize: 11 }}>
            {isLoading ? 'Loading vessels...' : 'No vessels match filters'}
          </div>
        ) : (
          filtered.map((v) => {
            const isSel = v.mmsi === selectedMmsi
            const dotColor = SHIP_TYPE_COLORS[shipTypeCategory(v.ship_type)]
            return (
              <button key={v.mmsi} onClick={() => setSelectedMmsi(v.mmsi)}
                style={{
                  display: 'flex', alignItems: 'center', gap: 8, padding: '5px 6px',
                  background: isSel ? 'rgba(6,182,212,0.12)' : 'transparent',
                  border: 'none', cursor: 'pointer', textAlign: 'left',
                  borderBottom: '1px solid rgba(55,65,81,0.2)'
                }}>
                <span style={{ width: 7, height: 7, borderRadius: '50%', background: dotColor, flexShrink: 0, boxShadow: `0 0 4px ${dotColor}` }} />
                <div style={{ flex: 1, minWidth: 0 }}>
                  <div style={{
                    fontSize: 11,
                    color: isSel ? '#06b6d4' : '#d1d5db',
                    overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap'
                  }}>
                    {v.name || `MMSI ${v.mmsi}`}
                  </div>
                  <div style={{ fontSize: 9, color: '#6b7280', fontFamily: 'monospace' }}>
                    {v.mmsi}{v.speed !== null && v.speed > 0 ? ` · ${v.speed.toFixed(1)} kn` : ''}
                  </div>
                </div>
              </button>
            )
          })
        )}
      </div>

      <div style={{ fontSize: 9, color: '#6b7280', textAlign: 'center', padding: 4 }}>
        {allFiltered.length === vessels.length ? `${allFiltered.length} shown` : `${Math.min(filtered.length, allFiltered.length)} / ${allFiltered.length} shown`}
      </div>
    </div>
  )
}
