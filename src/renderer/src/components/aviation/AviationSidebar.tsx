import { useEffect, useMemo, useState } from 'react'
import { useAviationStore } from '../../stores/aviationStore'
import { bandColor, ALTITUDE_BANDS, msToKnots } from '../../types/aviation'
import type { CountryStat } from '../../types/aviation'

const PANEL_STYLE = {
  background: 'rgba(17, 24, 39, 0.7)',
  backdropFilter: 'blur(24px)',
  WebkitBackdropFilter: 'blur(24px)',
  border: '1px solid rgba(55, 65, 81, 0.5)'
} as const

const INPUT_STYLE = {
  width: '100%',
  padding: '5px 8px',
  borderRadius: 4,
  background: 'rgba(10, 14, 23, 0.8)',
  border: '1px solid rgba(55, 65, 81, 0.5)',
  color: '#e5e7eb',
  fontSize: 11,
  fontFamily: 'ui-monospace, monospace'
} as const

const LABEL_STYLE = {
  fontSize: 10,
  color: '#6b7280',
  textTransform: 'uppercase',
  letterSpacing: '0.05em'
} as const

const BTN_BASE = {
  borderRadius: 3,
  cursor: 'pointer',
  fontSize: 11,
  fontFamily: 'ui-monospace, monospace',
  border: '1px solid rgba(55, 65, 81, 0.4)'
} as const

function fmtAlt(alt: number | null): string {
  if (alt === null) return 'GND'
  return `${alt.toFixed(0)}m`
}

function fmtTimeAgo(ts: number | null, now: number): string {
  if (ts === null) return '-'
  const delta = Math.max(0, (now - ts) / 1000)
  if (delta < 60) return `${delta.toFixed(0)}s`
  if (delta < 3600) return `${Math.floor(delta / 60)}m`
  return `${Math.floor(delta / 3600)}h`
}

export default function AviationSidebar() {
  const aircraft = useAviationStore(s => s.aircraft)
  const countryStats = useAviationStore(s => s.countryStats)
  const dataSource = useAviationStore(s => s.dataSource)
  const lastUpdate = useAviationStore(s => s.lastUpdate)
  const isLoading = useAviationStore(s => s.isLoading)
  const filters = useAviationStore(s => s.filters)
  const selectedIcao = useAviationStore(s => s.selectedIcao)

  const loadAll = useAviationStore(s => s.loadAll)
  const loadCountryStats = useAviationStore(s => s.loadCountryStats)
  const setFilters = useAviationStore(s => s.setFilters)
  const resetFilters = useAviationStore(s => s.resetFilters)
  const select = useAviationStore(s => s.select)
  const getFilteredAircraft = useAviationStore(s => s.getFilteredAircraft)

  const [now, setNow] = useState(Date.now())

  useEffect(() => {
    loadAll()
    loadCountryStats()
    const id = setInterval(() => setNow(Date.now()), 1000)
    return () => clearInterval(id)
  }, []) // eslint-disable-line react-hooks/exhaustive-deps

  const filtered = getFilteredAircraft()

  const topCountries = useMemo(() => {
    return [...countryStats].sort((a, b) => b.count - a.count).slice(0, 5)
  }, [countryStats])

  const countryOptions = useMemo(() => {
    return [...countryStats].sort((a, b) => b.count - a.count).slice(0, 50)
  }, [countryStats])

  const altMax = filters.altitudeRange.max
  const altMin = filters.altitudeRange.min

  return (
    <div style={{ display: 'flex', flexDirection: 'column', height: '100%', gap: 8, padding: 8 }}>
      {/* Header: count + source badge */}
      <div style={{ ...PANEL_STYLE, borderRadius: 6, padding: 8, display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexShrink: 0 }}>
        <div>
          <div style={{ fontSize: 20, color: '#e5e7eb', fontFamily: 'ui-monospace, monospace', lineHeight: 1 }}>
            {aircraft.length.toLocaleString()}
          </div>
          <div style={{ fontSize: 10, color: '#6b7280', textTransform: 'uppercase', letterSpacing: '0.05em', marginTop: 2 }}>
            Aircraft Tracked
          </div>
        </div>
        <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-end', gap: 4 }}>
          <div style={{
            ...BTN_BASE,
            padding: '3px 8px',
            background: dataSource === 'opensky' ? 'rgba(34,197,94,0.2)' : 'rgba(249,115,22,0.2)',
            color: dataSource === 'opensky' ? '#22c55e' : '#f97316',
            border: `1px solid ${dataSource === 'opensky' ? 'rgba(34,197,94,0.5)' : 'rgba(249,115,22,0.5)'}`,
            fontWeight: 600,
            fontSize: 10,
            letterSpacing: '0.08em'
          }}>
            {dataSource === 'opensky' ? 'LIVE' : 'CACHE'}
          </div>
          <div style={{ fontSize: 9, color: '#6b7280', fontFamily: 'ui-monospace, monospace' }}>
            {fmtTimeAgo(lastUpdate, now)} ago
          </div>
        </div>
      </div>

      {/* Refresh button */}
      <button
        onClick={() => { loadAll(); loadCountryStats() }}
        disabled={isLoading}
        style={{
          ...BTN_BASE,
          padding: '6px 10px',
          background: isLoading ? 'rgba(55,65,81,0.2)' : 'rgba(6,182,212,0.15)',
          color: isLoading ? '#6b7280' : '#06b6d4',
          borderColor: 'rgba(6,182,212,0.4)',
          fontWeight: 600,
          textTransform: 'uppercase',
          letterSpacing: '0.05em'
        }}
      >
        {isLoading ? 'Loading...' : 'Refresh'}
      </button>

      {/* Top countries */}
      {topCountries.length > 0 && (
        <div style={{ ...PANEL_STYLE, borderRadius: 6, padding: 8, flexShrink: 0 }}>
          <div style={{ ...LABEL_STYLE, color: '#06b6d4', marginBottom: 6 }}>Top Countries</div>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
            {topCountries.map((c: CountryStat, i: number) => (
              <div key={c.country} style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 11 }}>
                <span style={{ color: '#6b7280', width: 12, fontFamily: 'ui-monospace, monospace' }}>{i + 1}</span>
                <span style={{ color: '#d1d5db', flex: 1, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{c.country}</span>
                <span style={{ color: '#06b6d4', fontFamily: 'ui-monospace, monospace' }}>{c.count}</span>
                <span style={{ color: '#4b5563', fontFamily: 'ui-monospace, monospace', fontSize: 10, minWidth: 48, textAlign: 'right' }}>
                  {c.avg_alt > 0 ? `${c.avg_alt.toFixed(0)}m` : '-'}
                </span>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Filters */}
      <div style={{ ...PANEL_STYLE, borderRadius: 6, padding: 8, display: 'flex', flexDirection: 'column', gap: 8, flexShrink: 0 }}>
        <div>
          <label style={LABEL_STYLE}>Search (callsign / ICAO)</label>
          <input
            type="text"
            value={filters.search}
            onChange={e => setFilters({ search: e.target.value })}
            placeholder="UAL, A1B2C3..."
            style={{ ...INPUT_STYLE, marginTop: 4 }}
          />
        </div>

        <div>
          <label style={LABEL_STYLE}>Country</label>
          <select
            value={filters.country ?? ''}
            onChange={e => setFilters({ country: e.target.value || null })}
            style={{ ...INPUT_STYLE, marginTop: 4 }}
          >
            <option value="">All Countries</option>
            {countryOptions.map(c => (
              <option key={c.country} value={c.country}>{c.country} ({c.count})</option>
            ))}
          </select>
        </div>

        <div>
          <label style={LABEL_STYLE}>
            Altitude: {altMin}m - {altMax === 13000 ? '13k+' : altMax + 'm'}
          </label>
          <div style={{ display: 'flex', gap: 6, marginTop: 4, alignItems: 'center' }}>
            <input
              type="range" min={0} max={13000} step={500} value={altMin}
              onChange={e => setFilters({ altitudeRange: { min: Math.min(Number(e.target.value), altMax), max: altMax } })}
              style={{ flex: 1 }}
            />
            <input
              type="range" min={0} max={13000} step={500} value={altMax}
              onChange={e => setFilters({ altitudeRange: { min: altMin, max: Math.max(Number(e.target.value), altMin) } })}
              style={{ flex: 1 }}
            />
          </div>
        </div>

        {/* Altitude band legend */}
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 4 }}>
          {ALTITUDE_BANDS.map(b => (
            <div key={b.band} style={{ display: 'flex', alignItems: 'center', gap: 3 }}>
              <span style={{ width: 8, height: 8, borderRadius: 2, background: b.color, display: 'inline-block' }} />
              <span style={{ fontSize: 9, color: '#6b7280', fontFamily: 'ui-monospace, monospace' }}>{b.label}</span>
            </div>
          ))}
        </div>

        <button onClick={resetFilters} style={{ ...BTN_BASE, padding: '3px 8px', background: 'rgba(55,65,81,0.2)', color: '#9ca3af' }}>
          Reset Filters
        </button>
      </div>

      {/* Aircraft list */}
      <div style={{ flex: 1, overflow: 'auto', display: 'flex', flexDirection: 'column', gap: 2 }}>
        {isLoading && aircraft.length === 0 ? (
          <div style={{ padding: 16, textAlign: 'center', color: '#4b5563', fontSize: 11 }}>
            Fetching global aircraft from OpenSky...
          </div>
        ) : filtered.length === 0 ? (
          <div style={{ padding: 16, textAlign: 'center', color: '#4b5563', fontSize: 11 }}>No aircraft match filters</div>
        ) : (
          filtered.slice(0, 500).map(ac => {
            const isSelected = ac.icao === selectedIcao
            const color = bandColor(ac.baro_altitude ?? ac.geo_altitude)
            const knots = msToKnots(ac.velocity)
            return (
              <button
                key={ac.icao}
                onClick={() => select(ac.icao)}
                style={{
                  textAlign: 'left',
                  background: isSelected ? 'rgba(6,182,212,0.15)' : 'rgba(17,24,39,0.4)',
                  border: isSelected ? '1px solid rgba(6,182,212,0.5)' : '1px solid rgba(55,65,81,0.3)',
                  borderRadius: 3,
                  padding: '5px 7px',
                  cursor: 'pointer',
                  display: 'flex',
                  flexDirection: 'column',
                  gap: 2
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                  <span style={{ width: 8, height: 8, borderRadius: 2, background: color, flexShrink: 0, display: 'inline-block' }} />
                  <span style={{ color: isSelected ? '#06b6d4' : '#e5e7eb', fontSize: 12, fontFamily: 'ui-monospace, monospace', fontWeight: 600, flex: 1, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                    {ac.callsign?.trim() || ac.icao}
                  </span>
                  <span style={{ color: '#6b7280', fontSize: 9, fontFamily: 'ui-monospace, monospace' }}>
                    {ac.on_ground ? 'GND' : fmtAlt(ac.baro_altitude ?? ac.geo_altitude)}
                  </span>
                </div>
                <div style={{ display: 'flex', justifyContent: 'space-between', paddingLeft: 14, fontSize: 10, color: '#6b7280', fontFamily: 'ui-monospace, monospace' }}>
                  <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', maxWidth: 120 }}>{ac.origin_country}</span>
                  <span>{knots !== null ? `${knots.toFixed(0)}kt` : '-'} {ac.heading !== null ? `HDG ${ac.heading.toFixed(0)}\u00B0` : ''}</span>
                </div>
              </button>
            )
          })
        )}
      </div>

      <div style={{ fontSize: 10, color: '#6b7280', textAlign: 'center', padding: 4, fontFamily: 'ui-monospace, monospace' }}>
        {filtered.length} shown / {aircraft.length} total
      </div>
    </div>
  )
}
