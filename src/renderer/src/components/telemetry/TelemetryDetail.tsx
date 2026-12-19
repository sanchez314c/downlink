import { useTelemetryStore } from '../../stores/telemetryStore'
import { statusColor } from '../../types/telemetry'

function formatTs(ts: number | null): string {
  if (!ts) return 'unknown'
  return new Date(ts).toISOString().replace('T', ' ').slice(0, 19) + ' UTC'
}

function durationLabel(start: number, end: number | null): string {
  if (!end) return 'in progress'
  const sec = Math.max(0, Math.floor((end - start) / 1000))
  if (sec < 60) return `${sec}s`
  const m = Math.floor(sec / 60)
  const s = sec % 60
  return `${m}m ${s}s`
}

type ParsedPayload = { json: unknown } | { text: string } | null

function tryParsePayload(raw: string | null): ParsedPayload {
  if (!raw) return null
  try {
    return { json: JSON.parse(raw) }
  } catch {
    return { text: raw }
  }
}

export default function TelemetryDetail() {
  const selected = useTelemetryStore(s => s.selectedObservation)
  const satellites = useTelemetryStore(s => s.satellites)
  const stations = useTelemetryStore(s => s.stations)

  const satellite = selected
    ? satellites.find(s => s.noradId === selected.noradId) ?? null
    : null
  const station = selected
    ? stations.find(st => st.id === selected.stationId) ?? null
    : null
  const payload = tryParsePayload(selected?.payload ?? null)

  if (!selected) {
    return (
      <div style={{
        padding: 24, display: 'flex', alignItems: 'center', justifyContent: 'center',
        height: '100%', color: '#4b5563', fontSize: 12,
      }}>
        Select an observation to view details
      </div>
    )
  }

  const dotColor = statusColor(selected.status)

  return (
    <div style={{ padding: 12, display: 'flex', flexDirection: 'column', gap: 12, overflow: 'auto', height: '100%' }}>
      <div>
        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
          <span style={{
            width: 10, height: 10, borderRadius: '50%',
            background: dotColor, boxShadow: `0 0 8px ${dotColor}`, flexShrink: 0,
          }} />
          <h2 style={{
            margin: 0, fontSize: 14, color: '#e5e7eb', fontWeight: 600,
            fontFamily: 'ui-monospace, monospace',
          }}>
            {selected.satName ?? `Sat ${selected.noradId}`}
          </h2>
        </div>
        <div style={{
          marginTop: 4, fontSize: 10, color: '#6b7280',
          fontFamily: 'ui-monospace, monospace',
        }}>
          Observation #{selected.id}
        </div>
      </div>

      <div>
        <h3 style={{
          margin: 0, fontSize: 11, color: '#06b6d4', fontWeight: 600,
          textTransform: 'uppercase', letterSpacing: '0.05em',
        }}>
          Observation
        </h3>
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 4, marginTop: 6 }}>
          <Field label="Status" value={selected.status} valueColor={dotColor} />
          <Field label="Vetted" value={selected.vettedStatus || 'unknown'} />
          <Field label="AOS" value={formatTs(selected.startTs)} mono />
          <Field label="LOS" value={formatTs(selected.endTs)} mono />
          <Field label="Duration" value={durationLabel(selected.startTs, selected.endTs)} mono />
          <Field label="NORAD" value={String(selected.noradId)} mono />
        </div>
      </div>

      <div>
        <h3 style={{
          margin: 0, fontSize: 11, color: '#06b6d4', fontWeight: 600,
          textTransform: 'uppercase', letterSpacing: '0.05em',
        }}>
          Satellite
        </h3>
        {satellite ? (
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 4, marginTop: 6 }}>
            <Field label="Name" value={satellite.name} />
            <Field label="Status" value={satellite.status} />
            <Field label="Launched" value={satellite.launched ?? 'unknown'} />
            <Field label="Deployed" value={satellite.deployed ?? 'unknown'} />
            {satellite.telemetries.length > 0 && (
              <Field label="Telemetries" value={satellite.telemetries.join(', ')} />
            )}
          </div>
        ) : (
          <div style={{ marginTop: 4, fontSize: 11, color: '#4b5563' }}>
            Cached sat metadata unavailable. Use "Load Sats" for full info.
          </div>
        )}
      </div>

      <div>
        <h3 style={{
          margin: 0, fontSize: 11, color: '#06b6d4', fontWeight: 600,
          textTransform: 'uppercase', letterSpacing: '0.05em',
        }}>
          Station
        </h3>
        {station ? (
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 4, marginTop: 6 }}>
            <Field label="Name" value={station.name} />
            <Field
              label="Status"
              value={station.status}
              valueColor={(station.status ?? '').toLowerCase() === 'online' ? '#22c55e' : '#6b7280'}
            />
            <Field label="Lat" value={station.lat.toFixed(4)} mono />
            <Field label="Lng" value={station.lng.toFixed(4)} mono />
            <Field label="Altitude" value={`${station.altitude.toFixed(0)} m`} mono />
            <Field label="Horizon" value={`${station.minHorizon.toFixed(0)} deg`} mono />
            {station.antenna.length > 0 && (
              <Field label="Antenna" value={station.antenna.join(', ')} />
            )}
          </div>
        ) : (
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 4, marginTop: 6 }}>
            <Field label="Name" value={selected.stationName ?? `Stn ${selected.stationId}`} />
            <Field label="Status" value="unknown" />
            <Field label="Lat" value={selected.stationLat?.toFixed(4) ?? 'unknown'} mono />
            <Field label="Lng" value={selected.stationLon?.toFixed(4) ?? 'unknown'} mono />
          </div>
        )}
      </div>

      <div>
        <h3 style={{
          margin: 0, fontSize: 11, color: '#06b6d4', fontWeight: 600,
          textTransform: 'uppercase', letterSpacing: '0.05em',
        }}>
          Payload
        </h3>
        {payload === null ? (
          <div style={{ marginTop: 4, fontSize: 11, color: '#4b5563' }}>No payload data</div>
        ) : 'json' in payload ? (
          <pre style={{
            margin: '4px 0 0 0', padding: 8, maxHeight: 200, overflow: 'auto',
            background: 'rgba(10,14,23,0.7)', border: '1px solid rgba(55,65,81,0.3)',
            borderRadius: 4, fontSize: 10, color: '#d1d5db',
            fontFamily: 'ui-monospace, monospace',
          }}>
            {JSON.stringify(payload.json, null, 2)}
          </pre>
        ) : (
          <pre style={{
            margin: '4px 0 0 0', padding: 8, maxHeight: 200, overflow: 'auto',
            background: 'rgba(10,14,23,0.7)', border: '1px solid rgba(55,65,81,0.3)',
            borderRadius: 4, fontSize: 10, color: '#d1d5db',
            fontFamily: 'ui-monospace, monospace',
            whiteSpace: 'pre-wrap', wordBreak: 'break-all',
          }}>
            {payload.text}
          </pre>
        )}
      </div>

      {(selected.waterfallUrl || selected.demodDataUrl) && (
        <div>
          <h3 style={{
            margin: 0, fontSize: 11, color: '#06b6d4', fontWeight: 600,
            textTransform: 'uppercase', letterSpacing: '0.05em',
          }}>
            Links
          </h3>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 4, marginTop: 6 }}>
            {selected.waterfallUrl && <LinkRow href={selected.waterfallUrl} label="Waterfall" />}
            {selected.demodDataUrl && <LinkRow href={selected.demodDataUrl} label="Demodulated Data" />}
          </div>
        </div>
      )}
    </div>
  )
}

function Field({
  label,
  value,
  mono,
  valueColor,
}: {
  label: string
  value: string
  mono?: boolean
  valueColor?: string
}) {
  return (
    <div style={{
      padding: '5px 7px', background: 'rgba(17,24,39,0.5)', borderRadius: 3,
      border: '1px solid rgba(55,65,81,0.2)',
    }}>
      <div style={{
        fontSize: 9, color: '#6b7280', textTransform: 'uppercase', letterSpacing: '0.05em',
      }}>
        {label}
      </div>
      <div style={{
        fontSize: 11, color: valueColor ?? '#d1d5db', marginTop: 2,
        fontFamily: mono ? 'ui-monospace, monospace' : 'system-ui, sans-serif',
        overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap',
      }}>
        {value}
      </div>
    </div>
  )
}

function LinkRow({ href, label }: { href: string; label: string }) {
  return (
    <a
      href={href}
      target="_blank"
      rel="noreferrer"
      style={{
        display: 'block', padding: '5px 8px', borderRadius: 3,
        background: 'rgba(6,182,212,0.1)', border: '1px solid rgba(6,182,212,0.3)',
        color: '#06b6d4', fontSize: 11, textDecoration: 'none',
        fontFamily: 'ui-monospace, monospace',
        overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap',
      }}
    >
      {label}
    </a>
  )
}
