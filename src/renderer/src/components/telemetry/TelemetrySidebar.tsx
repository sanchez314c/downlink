import { useEffect } from 'react'
import { useTelemetryStore } from '../../stores/telemetryStore'
import type { TelemetryStatusFilter } from '../../stores/telemetryStore'
import { statusColor } from '../../types/telemetry'
import type { TelemetryStatus } from '../../types/telemetry'

function relativeTime(ts: number): string {
  if (!ts) return 'unknown'
  const now = Date.now()
  const diff = Math.max(0, now - ts)
  const seconds = Math.floor(diff / 1000)
  if (seconds < 60) return `${seconds}s ago`
  const minutes = Math.floor(seconds / 60)
  if (minutes < 60) return `${minutes}m ago`
  const hours = Math.floor(minutes / 60)
  if (hours < 24) return `${hours}h ago`
  const days = Math.floor(hours / 24)
  return `${days}d ago`
}

const STATUS_PILLS: { id: TelemetryStatusFilter; label: string }[] = [
  { id: 'all', label: 'All' },
  { id: 'good', label: 'Good' },
  { id: 'bad', label: 'Bad' },
  { id: 'fail', label: 'Fail' },
  { id: 'unknown', label: 'Unknown' },
]

export default function TelemetrySidebar() {
  const observations = useTelemetryStore(s => s.observations)
  const satellites = useTelemetryStore(s => s.satellites)
  const stations = useTelemetryStore(s => s.stations)
  const isLoadingObservations = useTelemetryStore(s => s.isLoadingObservations)
  const isLoadingSatellites = useTelemetryStore(s => s.isLoadingSatellites)
  const isLoadingStations = useTelemetryStore(s => s.isLoadingStations)
  const statusFilter = useTelemetryStore(s => s.statusFilter)
  const searchQuery = useTelemetryStore(s => s.searchQuery)
  const selectedObservation = useTelemetryStore(s => s.selectedObservation)

  const loadObservations = useTelemetryStore(s => s.loadObservations)
  const loadSatellites = useTelemetryStore(s => s.loadSatellites)
  const loadStations = useTelemetryStore(s => s.loadStations)
  const selectObservation = useTelemetryStore(s => s.selectObservation)
  const setStatusFilter = useTelemetryStore(s => s.setStatusFilter)
  const setSearchQuery = useTelemetryStore(s => s.setSearchQuery)
  const getFilteredObservations = useTelemetryStore(s => s.getFilteredObservations)

  useEffect(() => {
    loadObservations(50)
  }, []) // eslint-disable-line react-hooks/exhaustive-deps

  const filtered = getFilteredObservations()

  return (
    <div style={{ display: 'flex', flexDirection: 'column', height: '100%', gap: 8, padding: 8 }}>
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
        <span style={{
          fontSize: 10, color: '#06b6d4', textTransform: 'uppercase', letterSpacing: '0.05em',
          fontFamily: 'ui-monospace, monospace',
        }}>
          Observations
        </span>
        <button
          onClick={() => loadObservations(50)}
          disabled={isLoadingObservations}
          style={{
            padding: '4px 10px', borderRadius: 3, border: 'none', cursor: 'pointer',
            background: 'rgba(6,182,212,0.2)', color: '#06b6d4', fontSize: 10,
          }}
        >
          {isLoadingObservations ? 'Loading...' : 'Refresh'}
        </button>
      </div>

      <div>
        <label style={{ fontSize: 10, color: '#6b7280', textTransform: 'uppercase', letterSpacing: '0.05em' }}>Search</label>
        <input
          type="text"
          value={searchQuery}
          onChange={e => setSearchQuery(e.target.value)}
          placeholder="Name or NORAD id"
          style={{
            width: '100%', marginTop: 4, padding: '5px 8px', borderRadius: 4,
            background: 'rgba(17,24,39,0.8)', border: '1px solid rgba(55,65,81,0.5)',
            color: '#e5e7eb', fontSize: 11, boxSizing: 'border-box',
          }}
        />
      </div>

      <div>
        <label style={{ fontSize: 10, color: '#6b7280', textTransform: 'uppercase', letterSpacing: '0.05em' }}>Status</label>
        <div style={{ display: 'flex', gap: 3, marginTop: 4, flexWrap: 'wrap' }}>
          {STATUS_PILLS.map(p => {
            const active = statusFilter === p.id
            const color = p.id === 'all' ? '#06b6d4' : statusColor(p.id as TelemetryStatus)
            return (
              <button
                key={p.id}
                onClick={() => setStatusFilter(p.id)}
                style={{
                  padding: '3px 8px', borderRadius: 3, border: 'none', cursor: 'pointer',
                  background: active ? `${color}33` : 'rgba(55,65,81,0.2)',
                  color: active ? color : '#9ca3af', fontSize: 10,
                }}
              >
                {p.label}
              </button>
            )
          })}
        </div>
      </div>

      <div style={{ display: 'flex', gap: 4 }}>
        <button
          onClick={() => loadSatellites()}
          disabled={isLoadingSatellites}
          style={{
            flex: 1, padding: '5px 0', borderRadius: 3, border: 'none', cursor: 'pointer',
            background: 'rgba(55,65,81,0.3)', color: '#9ca3af', fontSize: 10,
          }}
        >
          {isLoadingSatellites ? 'Loading...' : `Load Sats (${satellites.length})`}
        </button>
        <button
          onClick={() => loadStations()}
          disabled={isLoadingStations}
          style={{
            flex: 1, padding: '5px 0', borderRadius: 3, border: 'none', cursor: 'pointer',
            background: 'rgba(55,65,81,0.3)', color: '#9ca3af', fontSize: 10,
          }}
        >
          {isLoadingStations ? 'Loading...' : `Load Stations (${stations.length})`}
        </button>
      </div>

      <div style={{ flex: 1, overflow: 'auto', display: 'flex', flexDirection: 'column', gap: 2 }}>
        {isLoadingObservations && observations.length === 0 ? (
          <div style={{ padding: 16, textAlign: 'center', color: '#4b5563', fontSize: 11 }}>Loading observations...</div>
        ) : filtered.length === 0 ? (
          <div style={{ padding: 16, textAlign: 'center', color: '#4b5563', fontSize: 11 }}>No observations</div>
        ) : (
          filtered.map(obs => {
            const isSelected = selectedObservation?.id === obs.id
            const dotColor = statusColor(obs.status)
            return (
              <button
                key={obs.id}
                onClick={() => selectObservation(obs.id)}
                style={{
                  display: 'flex', alignItems: 'center', gap: 8, padding: '6px 8px',
                  borderRadius: 3, cursor: 'pointer', textAlign: 'left',
                  background: isSelected ? 'rgba(6,182,212,0.15)' : 'transparent',
                  border: 'none', width: '100%',
                }}
              >
                <span style={{
                  width: 8, height: 8, borderRadius: '50%', flexShrink: 0,
                  background: dotColor, boxShadow: `0 0 6px ${dotColor}`,
                }} />
                <div style={{ flex: 1, minWidth: 0 }}>
                  <div style={{
                    fontSize: 11, color: isSelected ? '#06b6d4' : '#d1d5db',
                    overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap',
                  }}>
                    {obs.satName ?? `Sat ${obs.noradId}`}
                  </div>
                  <div style={{
                    fontSize: 9, color: '#6b7280', fontFamily: 'ui-monospace, monospace',
                    overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap',
                  }}>
                    #{obs.noradId} | {obs.stationName ?? `Stn ${obs.stationId}`} | {relativeTime(obs.startTs)}
                  </div>
                </div>
              </button>
            )
          })
        )}
      </div>

      <div style={{ fontSize: 10, color: '#6b7280', textAlign: 'center', padding: 4 }}>
        {filtered.length} shown | {observations.length} total
      </div>
    </div>
  )
}
