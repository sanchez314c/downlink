import { useEffect } from 'react'
import { useSeismicStore } from '../../stores/seismicStore'
import {
  MAG_BANDS,
  FEED_PERIODS,
  magnitudeColor,
  relativeTime,
  utcTime
} from '../../types/seismic'
import type { MagBand } from '../../types/seismic'

export default function SeismicSidebar() {
  const stats = useSeismicStore(s => s.stats)
  const lastUpdate = useSeismicStore(s => s.lastUpdate)
  const filters = useSeismicStore(s => s.filters)
  const selectedId = useSeismicStore(s => s.selectedId)
  const isLoading = useSeismicStore(s => s.isLoading)
  const error = useSeismicStore(s => s.error)

  const loadFeed = useSeismicStore(s => s.loadFeed)
  const loadStats = useSeismicStore(s => s.loadStats)
  const refresh = useSeismicStore(s => s.refresh)
  const setSelected = useSeismicStore(s => s.setSelected)
  const setMinMag = useSeismicStore(s => s.setMinMag)
  const setFeedLevel = useSeismicStore(s => s.setFeedLevel)
  const setFeedPeriod = useSeismicStore(s => s.setFeedPeriod)
  const getFilteredEarthquakes = useSeismicStore(s => s.getFilteredEarthquakes)

  useEffect(() => {
    loadStats()
  }, []) // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    loadFeed()
  }, [filters.feedLevel, filters.feedPeriod]) // eslint-disable-line react-hooks/exhaustive-deps

  const activeBand: MagBand = filters.feedLevel === 'significant'
    ? 'significant'
    : filters.minMag >= 6 ? 'M6'
    : filters.minMag >= 5 ? 'M5'
    : filters.minMag >= 4.5 ? 'M4.5'
    : 'M2.5'

  const handleBand = (band: MagBand) => {
    const def = MAG_BANDS.find(b => b.id === band)!
    if (band === 'significant') {
      setFeedLevel('significant')
      setMinMag(0)
    } else {
      setFeedLevel('all')
      setMinMag(def.minMag)
    }
  }

  const filtered = getFilteredEarthquakes()

  const labelStyle: React.CSSProperties = {
    fontSize: 10,
    color: '#6b7280',
    textTransform: 'uppercase',
    letterSpacing: '0.05em'
  }

  const pillBase: React.CSSProperties = {
    padding: '3px 8px',
    borderRadius: 3,
    border: 'none',
    cursor: 'pointer',
    fontSize: 10,
    fontFamily: 'ui-monospace, monospace'
  }

  return (
    <div style={{ display: 'flex', flexDirection: 'column', height: '100%', gap: 8, padding: 8 }}>
      {/* Stats header */}
      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: 4 }}>
        <StatTile label='Total' value={stats?.total ?? null} accent='#06b6d4' />
        <StatTile label='24h' value={stats?.last24h ?? null} accent='#f97316' />
        <StatTile label='1h' value={stats?.lastHour ?? null} accent='#ef4444' />
        {stats?.largest24h && (
          <div style={{
            gridColumn: '1 / -1',
            padding: '5px 6px',
            borderRadius: 3,
            background: 'rgba(17,24,39,0.5)',
            border: '1px solid rgba(55,65,81,0.4)'
          }}>
            <div style={{ fontSize: 9, color: '#6b7280', textTransform: 'uppercase' }}>Largest 24h</div>
            <div style={{ display: 'flex', alignItems: 'baseline', gap: 6, marginTop: 2 }}>
              <span style={{
                fontSize: 14,
                fontWeight: 700,
                color: magnitudeColor(stats.largest24h.magnitude),
                fontFamily: 'ui-monospace, monospace'
              }}>
                M{stats.largest24h.magnitude.toFixed(1)}
              </span>
              <span style={{ fontSize: 10, color: '#9ca3af', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                {stats.largest24h.place || 'Unknown'}
              </span>
            </div>
          </div>
        )}
      </div>

      {/* Magnitude filter pills */}
      <div>
        <label style={labelStyle}>Magnitude</label>
        <div style={{ display: 'flex', gap: 3, marginTop: 4, flexWrap: 'wrap' }}>
          {MAG_BANDS.map(band => {
            const active = activeBand === band.id
            return (
              <button
                key={band.id}
                onClick={() => handleBand(band.id)}
                style={{
                  ...pillBase,
                  background: active ? `${band.color}26` : 'rgba(55,65,81,0.2)',
                  color: active ? band.color : '#9ca3af'
                }}
              >
                {band.label}
              </button>
            )
          })}
        </div>
      </div>

      {/* Time window */}
      <div>
        <label style={labelStyle}>Time Window</label>
        <div style={{ display: 'flex', gap: 3, marginTop: 4 }}>
          {FEED_PERIODS.map(p => {
            const active = filters.feedPeriod === p.id
            return (
              <button
                key={p.id}
                onClick={() => setFeedPeriod(p.id)}
                style={{
                  ...pillBase,
                  flex: 1,
                  background: active ? 'rgba(6,182,212,0.2)' : 'rgba(55,65,81,0.2)',
                  color: active ? '#06b6d4' : '#9ca3af'
                }}
              >
                {p.label}
              </button>
            )
          })}
        </div>
      </div>

      {/* Refresh + status */}
      <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
        <button
          onClick={() => refresh()}
          disabled={isLoading}
          style={{
            padding: '4px 10px',
            borderRadius: 3,
            border: '1px solid rgba(55,65,81,0.5)',
            background: 'rgba(6,182,212,0.15)',
            color: '#06b6d4',
            cursor: isLoading ? 'wait' : 'pointer',
            fontSize: 10,
            fontFamily: 'ui-monospace, monospace',
            opacity: isLoading ? 0.6 : 1
          }}
        >
          {isLoading ? 'Loading' : 'Refresh'}
        </button>
        <span style={{ fontSize: 9, color: '#6b7280', fontFamily: 'ui-monospace, monospace' }}>
          {lastUpdate ? `${filtered.length} events | ${utcTime(lastUpdate)}` : (error ? 'error' : 'idle')}
        </span>
      </div>

      {/* Quake list */}
      <div style={{ flex: 1, overflow: 'auto', display: 'flex', flexDirection: 'column', gap: 2, minHeight: 0 }}>
        {error && (
          <div style={{ padding: 8, fontSize: 10, color: '#ef4444', fontFamily: 'ui-monospace, monospace' }}>
            {error}
          </div>
        )}
        {!error && filtered.length === 0 && !isLoading && (
          <div style={{ padding: 16, textAlign: 'center', color: '#4b5563', fontSize: 11 }}>
            No events in window
          </div>
        )}
        {filtered.map(q => {
          const isSelected = selectedId === q.id
          return (
            <button
              key={q.id}
              onClick={() => setSelected(q.id)}
              style={{
                textAlign: 'left',
                padding: '5px 6px',
                borderRadius: 3,
                border: isSelected ? '1px solid rgba(6,182,212,0.5)' : '1px solid transparent',
                background: isSelected ? 'rgba(6,182,212,0.1)' : 'transparent',
                cursor: 'pointer',
                display: 'flex',
                alignItems: 'baseline',
                gap: 6
              }}
            >
              <span style={{
                fontSize: 12,
                fontWeight: 700,
                color: magnitudeColor(q.magnitude),
                fontFamily: 'ui-monospace, monospace',
                minWidth: 38,
                flexShrink: 0
              }}>
                {q.tsunami ? '\u25B6 ' : ''}M{q.magnitude.toFixed(1)}
              </span>
              <span style={{ flex: 1, minWidth: 0 }}>
                <span style={{
                  display: 'block',
                  fontSize: 11,
                  color: '#d1d5db',
                  overflow: 'hidden',
                  textOverflow: 'ellipsis',
                  whiteSpace: 'nowrap'
                }}>
                  {q.place || 'Unknown location'}
                </span>
                <span style={{
                  display: 'block',
                  fontSize: 9,
                  color: '#6b7280',
                  fontFamily: 'ui-monospace, monospace'
                }}>
                  {relativeTime(q.time)} | {q.depth.toFixed(1)} km
                </span>
              </span>
            </button>
          )
        })}
      </div>
    </div>
  )
}

function StatTile({ label, value, accent }: { label: string; value: number | null; accent: string }) {
  return (
    <div style={{
      padding: '5px 6px',
      borderRadius: 3,
      background: 'rgba(17,24,39,0.5)',
      border: '1px solid rgba(55,65,81,0.4)'
    }}>
      <div style={{ fontSize: 9, color: '#6b7280', textTransform: 'uppercase' }}>{label}</div>
      <div style={{
        fontSize: 16,
        fontWeight: 700,
        color: value != null ? accent : '#374151',
        fontFamily: 'ui-monospace, monospace'
      }}>
        {value != null ? value : '--'}
      </div>
    </div>
  )
}
