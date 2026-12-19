import { useSeismicStore } from '../../stores/seismicStore'
import {
  magnitudeColor,
  magnitudeTypeLabel,
  relativeTime,
  utcTime,
  alertLevelColor
} from '../../types/seismic'

export default function SeismicDetail() {
  const selectedId = useSeismicStore(s => s.selectedId)
  const earthquakes = useSeismicStore(s => s.earthquakes)
  const setSelected = useSeismicStore(s => s.setSelected)

  const quake = earthquakes.find(q => q.id === selectedId) || null

  if (!quake) {
    return (
      <div style={{ padding: 16, textAlign: 'center', color: '#4b5563', fontSize: 12 }}>
        Select an event to view details
      </div>
    )
  }

  const latHem = quake.lat >= 0 ? 'N' : 'S'
  const lonHem = quake.lon >= 0 ? 'E' : 'W'
  const coords = `${Math.abs(quake.lat).toFixed(4)}\u00B0${latHem}, ${Math.abs(quake.lon).toFixed(4)}\u00B0${lonHem}`

  const isQuake = (quake.type || 'earthquake') === 'earthquake'

  const rows: Array<[string, string]> = [
    ['Time (UTC)', utcTime(quake.time)],
    ['Relative', relativeTime(quake.time)],
    ['Depth', `${quake.depth.toFixed(1)} km`],
    ['Coordinates', coords],
    ['Type', quake.type || 'earthquake'],
    ['Significance', quake.sig != null ? String(quake.sig) : 'N/A'],
    ['Felt', quake.felt != null ? String(quake.felt) : 'N/A'],
    ['Alert (PAGER)', quake.alert_level || 'none']
  ]

  return (
    <div style={{ padding: 12, display: 'flex', flexDirection: 'column', gap: 10, overflow: 'auto', height: '100%' }}>
      {/* Magnitude + type */}
      <div>
        <div style={{ display: 'flex', alignItems: 'baseline', gap: 8 }}>
          <span style={{
            fontSize: 28,
            fontWeight: 700,
            color: magnitudeColor(quake.magnitude),
            fontFamily: 'ui-monospace, monospace',
            lineHeight: 1
          }}>
            {quake.magnitude.toFixed(1)}
          </span>
          <span style={{
            fontSize: 13,
            color: '#9ca3af',
            fontFamily: 'ui-monospace, monospace'
          }}>
            {magnitudeTypeLabel(quake.magnitude_type)}
          </span>
          {!isQuake && (
            <span style={{
              fontSize: 9,
              color: '#6b7280',
              fontFamily: 'ui-monospace, monospace',
              textTransform: 'uppercase',
              padding: '2px 5px',
              border: '1px solid rgba(55,65,81,0.5)',
              borderRadius: 2
            }}>
              {quake.type}
            </span>
          )}
        </div>
        <p style={{ margin: '4px 0 0', fontSize: 12, color: '#e5e7eb' }}>
          {quake.place || 'Unknown location'}
        </p>
      </div>

      {/* Badges */}
      <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
        {quake.tsunami && (
          <span style={{
            padding: '3px 8px',
            borderRadius: 3,
            background: 'rgba(239,68,68,0.2)',
            border: '1px solid rgba(239,68,68,0.5)',
            color: '#ef4444',
            fontSize: 10,
            fontWeight: 600,
            fontFamily: 'ui-monospace, monospace',
            letterSpacing: '0.05em'
          }}>
            TSUNAMI WARNING
          </span>
        )}
        {quake.alert_level && (
          <span style={{
            padding: '3px 8px',
            borderRadius: 3,
            background: `${alertLevelColor(quake.alert_level)}26`,
            border: `1px solid ${alertLevelColor(quake.alert_level)}66`,
            color: alertLevelColor(quake.alert_level),
            fontSize: 10,
            fontWeight: 600,
            fontFamily: 'ui-monospace, monospace',
            textTransform: 'uppercase',
            letterSpacing: '0.05em'
          }}>
            PAGER {quake.alert_level}
          </span>
        )}
      </div>

      {/* Data rows */}
      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 4 }}>
        {rows.map(([label, value]) => (
          <div key={label} style={{
            padding: '5px 6px',
            borderRadius: 3,
            background: 'rgba(17,24,39,0.5)',
            border: '1px solid rgba(55,65,81,0.3)'
          }}>
            <div style={{
              fontSize: 9,
              color: '#6b7280',
              textTransform: 'uppercase',
              letterSpacing: '0.05em'
            }}>
              {label}
            </div>
            <div style={{
              fontSize: 11,
              color: '#d1d5db',
              fontFamily: 'ui-monospace, monospace',
              marginTop: 2,
              wordBreak: 'break-all'
            }}>
              {value}
            </div>
          </div>
        ))}
      </div>

      {/* USGS link */}
      {quake.url && (
        <a
          href={quake.url}
          target='_blank'
          rel='noopener noreferrer'
          style={{
            display: 'block',
            padding: '6px 8px',
            borderRadius: 3,
            background: 'rgba(6,182,212,0.1)',
            border: '1px solid rgba(6,182,212,0.3)',
            color: '#06b6d4',
            fontSize: 10,
            fontFamily: 'ui-monospace, monospace',
            textDecoration: 'none',
            textAlign: 'center'
          }}
        >
          USGS Event Page
        </a>
      )}

      {/* Deselect */}
      <button
        onClick={() => setSelected(null)}
        style={{
          padding: '4px 8px',
          borderRadius: 3,
          border: '1px solid rgba(55,65,81,0.4)',
          background: 'transparent',
          color: '#6b7280',
          cursor: 'pointer',
          fontSize: 10,
          fontFamily: 'ui-monospace, monospace'
        }}
      >
        Clear selection
      </button>
    </div>
  )
}
