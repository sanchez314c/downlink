import { useEffect, useState, type CSSProperties } from 'react'
import { useMissionStore } from '@/stores/missionStore'
import { useTrackingStore } from '@/stores/trackingStore'
import {
  type MissionStatus,
  STATUS_COLORS,
  statusFromString,
  parseAOI,
  serializeAOI,
  marginColor,
  elevationColor,
  formatUTC,
  formatTimeShort,
  formatDuration,
  formatDataRate
} from '@/types/mission'

const INPUT_STYLE: CSSProperties = {
  width: '100%',
  padding: '4px 6px',
  background: 'rgba(17,24,39,0.8)',
  border: '1px solid rgba(55,65,81,0.5)',
  color: '#e5e7eb',
  fontSize: 11,
  fontFamily: 'ui-monospace, monospace',
  borderRadius: 3,
  outline: 'none',
  boxSizing: 'border-box'
}

const LABEL_STYLE: CSSProperties = {
  fontSize: 9,
  color: '#9ca3af',
  textTransform: 'uppercase',
  letterSpacing: '0.08em',
  fontFamily: 'ui-monospace, monospace'
}

const BTN_PRIMARY: CSSProperties = {
  padding: '6px 10px',
  background: 'rgba(6,182,212,0.18)',
  border: '1px solid rgba(6,182,212,0.4)',
  color: '#06b6d4',
  fontSize: 10,
  fontFamily: 'ui-monospace, monospace',
  textTransform: 'uppercase',
  letterSpacing: '0.05em',
  cursor: 'pointer',
  borderRadius: 3
}

const BTN_DANGER: CSSProperties = {
  padding: '6px 10px',
  background: 'rgba(239,68,68,0.12)',
  border: '1px solid rgba(239,68,68,0.4)',
  color: '#ef4444',
  fontSize: 10,
  fontFamily: 'ui-monospace, monospace',
  textTransform: 'uppercase',
  letterSpacing: '0.05em',
  cursor: 'pointer',
  borderRadius: 3
}

const BTN_GHOST: CSSProperties = {
  padding: '6px 10px',
  background: 'transparent',
  border: '1px solid rgba(55,65,81,0.4)',
  color: '#9ca3af',
  fontSize: 10,
  fontFamily: 'ui-monospace, monospace',
  cursor: 'pointer',
  borderRadius: 3
}

const DETAIL_WRAP: CSSProperties = {
  padding: 12,
  display: 'flex',
  flexDirection: 'column',
  gap: 10,
  overflow: 'auto',
  height: '100%'
}

const EMPTY_STYLE: CSSProperties = {
  padding: 16,
  textAlign: 'center',
  color: '#4b5563',
  fontSize: 12
}

function DetailRow({
  label,
  value,
  color
}: {
  label: string
  value: string
  color?: string
}) {
  return (
    <div
      style={{
        display: 'flex',
        justifyContent: 'space-between',
        alignItems: 'center',
        padding: '3px 0',
        borderBottom: '1px solid rgba(31,41,55,0.5)'
      }}
    >
      <span
        style={{
          fontSize: 10,
          color: '#9ca3af',
          fontFamily: 'ui-monospace, monospace',
          textTransform: 'uppercase',
          letterSpacing: '0.05em'
        }}
      >
        {label}
      </span>
      <span
        style={{
          fontSize: 11,
          color: color || '#e5e7eb',
          fontFamily: 'ui-monospace, monospace'
        }}
      >
        {value}
      </span>
    </div>
  )
}

function DataBox({ label, value }: { label: string; value: string }) {
  return (
    <div
      style={{
        padding: '5px 6px',
        borderRadius: 3,
        background: 'rgba(17,24,39,0.5)',
        border: '1px solid rgba(55,65,81,0.3)'
      }}
    >
      <div
        style={{
          fontSize: 9,
          color: '#6b7280',
          textTransform: 'uppercase',
          letterSpacing: '0.05em'
        }}
      >
        {label}
      </div>
      <div
        style={{
          fontSize: 11,
          color: '#d1d5db',
          fontFamily: 'ui-monospace, monospace',
          marginTop: 2,
          wordBreak: 'break-all'
        }}
      >
        {value}
      </div>
    </div>
  )
}

function SatPicker({
  noradId,
  onChange
}: {
  noradId: number | null
  onChange: (id: number | null) => void
}) {
  const satellites = useTrackingStore((s) => s.satellites)
  const [query, setQuery] = useState('')
  const [focused, setFocused] = useState(false)

  const selected = satellites.find((s) => s.norad_id === noradId)
  const matches = (() => {
    if (!query.trim()) return []
    const q = query.toLowerCase()
    return satellites
      .filter((s) => s.name.toLowerCase().includes(q) || String(s.norad_id).includes(q))
      .slice(0, 12)
  })()

  return (
    <div style={{ position: 'relative' }}>
      <input
        style={INPUT_STYLE}
        value={query}
        placeholder={selected ? `${selected.name} (${selected.norad_id})` : 'Search satellite...'}
        onChange={(e) => setQuery(e.target.value)}
        onFocus={() => setFocused(true)}
        onBlur={() => setTimeout(() => setFocused(false), 150)}
      />
      {focused && matches.length > 0 && (
        <div
          style={{
            position: 'absolute',
            top: '100%',
            left: 0,
            right: 0,
            marginTop: 2,
            maxHeight: 200,
            overflow: 'auto',
            border: '1px solid rgba(55,65,81,0.5)',
            borderRadius: 3,
            background: 'rgba(10,14,23,0.97)',
            zIndex: 10,
            boxShadow: '0 4px 12px rgba(0,0,0,0.6)'
          }}
        >
          {matches.map((s) => (
            <button
              key={s.norad_id}
              onMouseDown={(e) => {
                e.preventDefault()
                onChange(s.norad_id)
                setQuery('')
                setFocused(false)
              }}
              style={{
                display: 'block',
                width: '100%',
                textAlign: 'left',
                padding: '5px 8px',
                background: 'transparent',
                border: 'none',
                color: '#d1d5db',
                fontSize: 10,
                cursor: 'pointer',
                fontFamily: 'ui-monospace, monospace'
              }}
            >
              {s.name} <span style={{ color: '#6b7280' }}>#{s.norad_id}</span>
            </button>
          ))}
        </div>
      )}
    </div>
  )
}

function TaskEditor() {
  const selectedTaskId = useMissionStore((s) => s.selectedTaskId)
  const tasks = useMissionStore((s) => s.tasks)
  const updateTask = useMissionStore((s) => s.updateTask)
  const deleteTask = useMissionStore((s) => s.deleteTask)
  const selectTask = useMissionStore((s) => s.selectTask)

  const task = tasks.find((t) => t.id === selectedTaskId) || null

  const [name, setName] = useState('')
  const [priority, setPriority] = useState(3)
  const [status, setStatus] = useState<MissionStatus>('pending')
  const [noradId, setNoradId] = useState<number | null>(null)
  const [constraints, setConstraints] = useState('')
  const [notes, setNotes] = useState('')
  const [aoiType, setAoiType] = useState<'bbox' | 'circle'>('bbox')
  const [bbox, setBbox] = useState({ west: 0, south: 0, east: 0, north: 0 })
  const [circle, setCircle] = useState({ lat: 0, lon: 0, radius_km: 100 })
  const [loadedId, setLoadedId] = useState<number | null>(null)
  const [saving, setSaving] = useState(false)
  const [deleting, setDeleting] = useState(false)

  useEffect(() => {
    if (!task) {
      setLoadedId(null)
      return
    }
    if (loadedId === task.id) return
    setLoadedId(task.id)
    setName(task.name)
    setPriority(task.priority)
    setStatus(statusFromString(task.status))
    setNoradId(task.norad_id)
    setConstraints(task.constraints || '')
    setNotes(task.notes || '')
    const aoi = parseAOI(task.aoi)
    if (aoi?.type === 'circle') {
      setAoiType('circle')
      setCircle({ lat: aoi.lat, lon: aoi.lon, radius_km: aoi.radius_km })
    } else if (aoi?.type === 'bbox') {
      setAoiType('bbox')
      setBbox({ west: aoi.west, south: aoi.south, east: aoi.east, north: aoi.north })
    }
  }, [task, loadedId])

  if (!task) {
    return <div style={EMPTY_STYLE}>Select a task to edit</div>
  }

  function buildAOI(): string {
    if (aoiType === 'bbox') {
      return serializeAOI({ type: 'bbox', ...bbox })
    }
    return serializeAOI({ type: 'circle', ...circle })
  }

  async function save() {
    if (!task || saving) return
    setSaving(true)
    try {
      await updateTask(task.id, {
        name,
        priority,
        status,
        norad_id: noradId,
        constraints: constraints || null,
        notes: notes || null,
        aoi: buildAOI()
      })
    } finally {
      setSaving(false)
    }
  }

  async function remove() {
    if (!task || deleting) return
    setDeleting(true)
    try {
      await deleteTask(task.id)
      selectTask(null)
    } finally {
      setDeleting(false)
    }
  }

  return (
    <div style={DETAIL_WRAP}>
      <div>
        <div
          style={{
            fontSize: 9,
            color: '#9ca3af',
            textTransform: 'uppercase',
            letterSpacing: '0.08em',
            fontFamily: 'ui-monospace, monospace',
            marginBottom: 4
          }}
        >
          Task Editor
        </div>
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: 6,
            marginBottom: 4
          }}
        >
          <span
            style={{
              fontSize: 9,
              padding: '1px 5px',
              borderRadius: 2,
              background: `${STATUS_COLORS[status]}22`,
              color: STATUS_COLORS[status],
              border: `1px solid ${STATUS_COLORS[status]}55`,
              textTransform: 'uppercase',
              letterSpacing: '0.05em',
              fontFamily: 'ui-monospace, monospace',
              fontWeight: 600
            }}
          >
            {status}
          </span>
          <span
            style={{
              fontSize: 9,
              color: '#6b7280',
              fontFamily: 'ui-monospace, monospace'
            }}
          >
            #{task.id}
          </span>
        </div>
      </div>

      <div>
        <label style={LABEL_STYLE}>Name</label>
        <input
          style={INPUT_STYLE}
          value={name}
          onChange={(e) => setName(e.target.value)}
        />
      </div>

      <div>
        <label style={LABEL_STYLE}>Satellite</label>
        <div style={{ marginTop: 2 }}>
          <SatPicker noradId={noradId} onChange={setNoradId} />
        </div>
      </div>

      <div>
        <label style={LABEL_STYLE}>Priority</label>
        <div style={{ display: 'flex', gap: 4, marginTop: 2 }}>
          {[1, 2, 3, 4, 5].map((p) => (
            <button
              key={p}
              onClick={() => setPriority(p)}
              style={{
                flex: 1,
                padding: '4px 0',
                background: priority === p ? 'rgba(6,182,212,0.2)' : 'rgba(55,65,81,0.3)',
                border: `1px solid ${priority === p ? '#06b6d4' : 'rgba(55,65,81,0.4)'}`,
                color: priority === p ? '#06b6d4' : '#9ca3af',
                fontSize: 10,
                fontFamily: 'ui-monospace, monospace',
                cursor: 'pointer',
                borderRadius: 3
              }}
            >
              {p}
            </button>
          ))}
        </div>
      </div>

      <div>
        <label style={LABEL_STYLE}>Status</label>
        <div style={{ display: 'flex', gap: 4, marginTop: 2, flexWrap: 'wrap' }}>
          {(['pending', 'active', 'done', 'failed'] as MissionStatus[]).map((s) => {
            const color = STATUS_COLORS[s]
            const active = status === s
            return (
              <button
                key={s}
                onClick={() => setStatus(s)}
                style={{
                  flex: '1 0 auto',
                  padding: '4px 6px',
                  background: active ? `${color}22` : 'rgba(55,65,81,0.3)',
                  border: `1px solid ${active ? color : 'rgba(55,65,81,0.4)'}`,
                  color: active ? color : '#9ca3af',
                  fontSize: 9,
                  fontFamily: 'ui-monospace, monospace',
                  textTransform: 'uppercase',
                  letterSpacing: '0.05em',
                  cursor: 'pointer',
                  borderRadius: 3
                }}
              >
                {s}
              </button>
            )
          })}
        </div>
      </div>

      <div>
        <label style={LABEL_STYLE}>AOI Type</label>
        <div style={{ display: 'flex', gap: 4, marginTop: 2 }}>
          <button
            onClick={() => setAoiType('bbox')}
            style={{
              flex: 1,
              padding: '4px 0',
              background: aoiType === 'bbox' ? 'rgba(6,182,212,0.2)' : 'rgba(55,65,81,0.3)',
              border: `1px solid ${aoiType === 'bbox' ? '#06b6d4' : 'rgba(55,65,81,0.4)'}`,
              color: aoiType === 'bbox' ? '#06b6d4' : '#9ca3af',
              fontSize: 9,
              fontFamily: 'ui-monospace, monospace',
              cursor: 'pointer',
              borderRadius: 3
            }}
          >
            BBox
          </button>
          <button
            onClick={() => setAoiType('circle')}
            style={{
              flex: 1,
              padding: '4px 0',
              background: aoiType === 'circle' ? 'rgba(6,182,212,0.2)' : 'rgba(55,65,81,0.3)',
              border: `1px solid ${aoiType === 'circle' ? '#06b6d4' : 'rgba(55,65,81,0.4)'}`,
              color: aoiType === 'circle' ? '#06b6d4' : '#9ca3af',
              fontSize: 9,
              fontFamily: 'ui-monospace, monospace',
              cursor: 'pointer',
              borderRadius: 3
            }}
          >
            Circle
          </button>
        </div>
      </div>

      {aoiType === 'bbox' ? (
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 4 }}>
          {(['west', 'east', 'south', 'north'] as const).map((f) => (
            <div key={f}>
              <label style={LABEL_STYLE}>{f}</label>
              <input
                type="number"
                step={0.0001}
                style={INPUT_STYLE}
                value={
                  f === 'west' ? bbox.west : f === 'east' ? bbox.east : f === 'south' ? bbox.south : bbox.north
                }
                onChange={(e) => {
                  const v = parseFloat(e.target.value) || 0
                  setBbox((b) => ({ ...b, [f]: v }))
                }}
              />
            </div>
          ))}
        </div>
      ) : (
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: 4 }}>
          <div>
            <label style={LABEL_STYLE}>Lat</label>
            <input
              type="number"
              step={0.0001}
              style={INPUT_STYLE}
              value={circle.lat}
              onChange={(e) => setCircle((c) => ({ ...c, lat: parseFloat(e.target.value) || 0 }))}
            />
          </div>
          <div>
            <label style={LABEL_STYLE}>Lon</label>
            <input
              type="number"
              step={0.0001}
              style={INPUT_STYLE}
              value={circle.lon}
              onChange={(e) => setCircle((c) => ({ ...c, lon: parseFloat(e.target.value) || 0 }))}
            />
          </div>
          <div>
            <label style={LABEL_STYLE}>r (km)</label>
            <input
              type="number"
              step={1}
              style={INPUT_STYLE}
              value={circle.radius_km}
              onChange={(e) => setCircle((c) => ({ ...c, radius_km: parseFloat(e.target.value) || 0 }))}
            />
          </div>
        </div>
      )}

      <div>
        <label style={LABEL_STYLE}>Constraints</label>
        <input
          style={INPUT_STYLE}
          value={constraints}
          onChange={(e) => setConstraints(e.target.value)}
          placeholder="e.g. sun-elev > 0, cloud < 20%"
        />
      </div>

      <div>
        <label style={LABEL_STYLE}>Notes</label>
        <textarea
          style={{ ...INPUT_STYLE, minHeight: 60, resize: 'vertical' }}
          value={notes}
          onChange={(e) => setNotes(e.target.value)}
        />
      </div>

      <div style={{ display: 'flex', gap: 4, marginTop: 4 }}>
        <button
          style={{ ...BTN_PRIMARY, flex: 1, opacity: saving ? 0.5 : 1, cursor: saving ? 'wait' : 'pointer' }}
          onClick={save}
          disabled={saving}
        >
          {saving ? 'Saving...' : 'Save'}
        </button>
        <button
          style={{ ...BTN_DANGER, flex: 1, opacity: deleting ? 0.5 : 1, cursor: deleting ? 'wait' : 'pointer' }}
          onClick={remove}
          disabled={deleting}
        >
          {deleting ? 'Deleting...' : 'Delete'}
        </button>
      </div>

      <button
        onClick={() => selectTask(null)}
        style={{ ...BTN_GHOST, width: '100%' }}
      >
        Clear selection
      </button>
    </div>
  )
}

function CoverageTimeline() {
  const coverageWindows = useMissionStore((s) => s.coverageWindows)
  const selectedCoverageId = useMissionStore((s) => s.selectedCoverageId)
  const selectCoverage = useMissionStore((s) => s.selectCoverage)

  if (coverageWindows.length === 0) {
    return <div style={EMPTY_STYLE}>No coverage windows. Compute from sidebar.</div>
  }

  const sorted = [...coverageWindows].sort((a, b) => a.aos_ts - b.aos_ts)
  const minT = sorted[0].aos_ts
  const maxLos = sorted.reduce((m, w) => Math.max(m, w.los_ts), 0)
  const range = Math.max(1, maxLos - minT)

  const W = 600
  const H = 160
  const PAD_L = 32
  const PAD_R = 10
  const PAD_T = 10
  const PAD_B = 22
  const plotW = W - PAD_L - PAD_R
  const plotH = H - PAD_T - PAD_B

  const selected = sorted.find((w) => w.id === selectedCoverageId) || null

  const x = (t: number): number => PAD_L + ((t - minT) / range) * plotW
  const y = (el: number): number => PAD_T + (1 - Math.min(90, Math.max(0, el)) / 90) * plotH

  return (
    <div style={DETAIL_WRAP}>
      <div>
        <div
          style={{
            fontSize: 9,
            color: '#9ca3af',
            textTransform: 'uppercase',
            letterSpacing: '0.08em',
            fontFamily: 'ui-monospace, monospace',
            marginBottom: 6
          }}
        >
          Coverage Timeline ({sorted.length} windows)
        </div>
        <div
          style={{
            background: 'rgba(17,24,39,0.5)',
            border: '1px solid rgba(55,65,81,0.4)',
            borderRadius: 4,
            padding: 6
          }}
        >
          <svg viewBox={`0 0 ${W} ${H}`} style={{ width: '100%', height: 'auto' }}>
            {[0, 30, 60, 90].map((el) => (
              <g key={el}>
                <line
                  x1={PAD_L}
                  x2={W - PAD_R}
                  y1={y(el)}
                  y2={y(el)}
                  stroke="rgba(55,65,81,0.4)"
                  strokeWidth={0.5}
                />
                <text
                  x={PAD_L - 4}
                  y={y(el) + 3}
                  fill="#6b7280"
                  fontSize={8}
                  textAnchor="end"
                  fontFamily="ui-monospace, monospace"
                >
                  {el}°
                </text>
              </g>
            ))}
            {sorted.map((w) => {
              const sx = x(w.aos_ts)
              const ex = x(w.los_ts)
              const top = y(w.max_elevation)
              const baseY = y(0)
              const barH = Math.max(1, baseY - top)
              const barW = Math.max(1, ex - sx)
              const color = elevationColor(w.max_elevation)
              const isSelected = w.id === selectedCoverageId
              return (
                <rect
                  key={w.id}
                  x={sx}
                  y={top}
                  width={barW}
                  height={barH}
                  fill={color}
                  fillOpacity={isSelected ? 0.9 : 0.45}
                  stroke={isSelected ? color : 'transparent'}
                  strokeWidth={isSelected ? 1.5 : 0}
                  onClick={() => selectCoverage(isSelected ? null : w.id)}
                  style={{ cursor: 'pointer' }}
                />
              )
            })}
            {[0, 0.25, 0.5, 0.75, 1].map((f) => {
              const t = minT + f * range
              return (
                <text
                  key={f}
                  x={x(t)}
                  y={H - 8}
                  fill="#6b7280"
                  fontSize={8}
                  textAnchor="middle"
                  fontFamily="ui-monospace, monospace"
                >
                  {formatTimeShort(t)}
                </text>
              )
            })}
          </svg>
        </div>
        <div
          style={{
            fontSize: 9,
            color: '#6b7280',
            marginTop: 4,
            fontFamily: 'ui-monospace, monospace'
          }}
        >
          x: time | y: max elevation | color: {`<10° gray, <30° amber, <60° cyan, 60°+ green`}
        </div>
      </div>

      {selected ? (
        <div
          style={{
            background: 'rgba(17,24,39,0.5)',
            border: '1px solid rgba(55,65,81,0.4)',
            borderRadius: 4,
            padding: 10,
            display: 'flex',
            flexDirection: 'column',
            gap: 4
          }}
        >
          <div
            style={{
              fontSize: 10,
              color: '#06b6d4',
              fontFamily: 'ui-monospace, monospace',
              textTransform: 'uppercase',
              letterSpacing: '0.05em',
              marginBottom: 4
            }}
          >
            Window Detail
          </div>
          <DetailRow label="AOS" value={formatUTC(selected.aos_ts)} />
          <DetailRow label="LOS" value={formatUTC(selected.los_ts)} />
          <DetailRow
            label="Duration"
            value={formatDuration((selected.los_ts - selected.aos_ts) / 1000)}
          />
          <DetailRow
            label="Max Elevation"
            value={`${selected.max_elevation.toFixed(1)}°`}
            color={elevationColor(selected.max_elevation)}
          />
          <DetailRow label="Off Nadir" value={`${selected.off_nadir.toFixed(1)}°`} />
          <DetailRow
            label="Sun Elevation"
            value={`${selected.sun_elevation.toFixed(1)}°`}
            color={selected.sun_elevation > 0 ? '#f59e0b' : '#3b82f6'}
          />
        </div>
      ) : (
        <div
          style={{
            padding: 8,
            textAlign: 'center',
            color: '#6b7280',
            fontSize: 10,
            fontFamily: 'ui-monospace, monospace'
          }}
        >
          Click a bar to inspect window detail
        </div>
      )}
    </div>
  )
}

function LinkBreakdown() {
  const linkResult = useMissionStore((s) => s.linkResult)

  if (!linkResult) {
    return <div style={EMPTY_STYLE}>No link budget computed. Use sidebar to compute.</div>
  }

  const marginHex = marginColor(linkResult.margin_db)

  const rows: Array<[string, string]> = [
    ['EIRP', `${linkResult.eirp_dbw.toFixed(2)} dBW`],
    ['FSPL', `${linkResult.fspl_db.toFixed(2)} dB`],
    ['C/N0', `${linkResult.cno_dbhz.toFixed(2)} dB-Hz`],
    ['C/N0 Required', `${linkResult.cn0_required_dbhz.toFixed(2)} dB-Hz`],
    ['Frequency', `${linkResult.frequency_ghz.toFixed(3)} GHz (${linkResult.band})`],
    ['Bandwidth', `${(linkResult.bandwidth_hz / 1e6).toFixed(2)} MHz`],
    ['System Temp', `${linkResult.system_temp_k.toFixed(0)} K`],
    ['Range', `${linkResult.range_km.toFixed(0)} km`],
    ['Tx Power', `${linkResult.tx_power_dbw.toFixed(1)} dBW`],
    ['Tx Gain', `${linkResult.tx_gain_dbi.toFixed(1)} dBi`],
    ['Rx Gain', `${linkResult.rx_gain_dbi.toFixed(1)} dBi`],
    ['Data Rate', formatDataRate(linkResult.data_rate_bps)]
  ]

  return (
    <div style={DETAIL_WRAP}>
      <div>
        <div
          style={{
            fontSize: 9,
            color: '#9ca3af',
            textTransform: 'uppercase',
            letterSpacing: '0.08em',
            fontFamily: 'ui-monospace, monospace',
            marginBottom: 4
          }}
        >
          Link Budget
        </div>
        <div
          style={{
            fontSize: 14,
            color: '#e5e7eb',
            fontFamily: 'ui-monospace, monospace'
          }}
        >
          {linkResult.name}
        </div>
      </div>

      <div
        style={{
          padding: 12,
          borderRadius: 4,
          background: `${marginHex}1a`,
          border: `1px solid ${marginHex}55`,
          display: 'flex',
          alignItems: 'baseline',
          gap: 8
        }}
      >
        <span
          style={{
            fontSize: 28,
            fontWeight: 700,
            color: marginHex,
            fontFamily: 'ui-monospace, monospace',
            lineHeight: 1
          }}
        >
          {linkResult.margin_db >= 0 ? '+' : ''}
          {linkResult.margin_db.toFixed(2)}
        </span>
        <span
          style={{
            fontSize: 12,
            color: marginHex,
            fontFamily: 'ui-monospace, monospace'
          }}
        >
          dB margin
        </span>
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 4 }}>
        {rows.map(([label, value]) => (
          <DataBox key={label} label={label} value={value} />
        ))}
      </div>

      {linkResult.notes && (
        <div
          style={{
            padding: 8,
            background: 'rgba(17,24,39,0.5)',
            border: '1px solid rgba(55,65,81,0.3)',
            borderRadius: 3,
            fontSize: 11,
            color: '#9ca3af'
          }}
        >
          {linkResult.notes}
        </div>
      )}
    </div>
  )
}

function FootprintPreview() {
  const footprints = useMissionStore((s) => s.footprints)
  const selectedFootprintKey = useMissionStore((s) => s.selectedFootprintKey)

  const fp =
    footprints.find((f) => `${f.norad_id}:${f.ts}` === selectedFootprintKey) || null

  if (!fp) {
    return <div style={EMPTY_STYLE}>No footprint selected. Compute from sidebar.</div>
  }

  const pts = fp.footprint_points
  const W = 300
  const H = 220

  let minX = 0
  let minY = 0
  let viewW = 1
  let viewH = 1

  if (pts.length >= 3) {
    const lats = pts.map((p) => p.lat)
    const lons = pts.map((p) => p.lon)
    const minLat = Math.min(...lats)
    const maxLat = Math.max(...lats)
    const minLon = Math.min(...lons)
    const maxLon = Math.max(...lons)
    const latR = Math.max(1e-6, maxLat - minLat)
    const lonR = Math.max(1e-6, maxLon - minLon)
    const padR = 0.1
    const aspect = lonR / latR
    const targetAspect = W / H
    if (aspect > targetAspect) {
      viewW = lonR * (1 + padR * 2)
      viewH = viewW / targetAspect
    } else {
      viewH = latR * (1 + padR * 2)
      viewW = viewH * targetAspect
    }
    const cx = (minLon + maxLon) / 2
    const cy = (minLat + maxLat) / 2
    minX = cx - viewW / 2
    minY = cy - viewH / 2
  }

  const sx = (lon: number): number => ((lon - minX) / viewW) * W
  const sy = (lat: number): number => (1 - (lat - minY) / viewH) * H
  const polyPoints = pts.map((p) => `${sx(p.lon).toFixed(1)},${sy(p.lat).toFixed(1)}`).join(' ')

  return (
    <div style={DETAIL_WRAP}>
      <div>
        <div
          style={{
            fontSize: 9,
            color: '#9ca3af',
            textTransform: 'uppercase',
            letterSpacing: '0.08em',
            fontFamily: 'ui-monospace, monospace',
            marginBottom: 4
          }}
        >
          Sensor Footprint
        </div>
        <div
          style={{
            fontSize: 14,
            color: '#e5e7eb',
            fontFamily: 'ui-monospace, monospace'
          }}
        >
          NORAD {fp.norad_id}
        </div>
      </div>

      <div
        style={{
          padding: 8,
          background: 'rgba(17,24,39,0.5)',
          border: '1px solid rgba(55,65,81,0.4)',
          borderRadius: 4
        }}
      >
        <svg viewBox={`0 0 ${W} ${H}`} style={{ width: '100%', height: 'auto' }}>
          {pts.length >= 3 ? (
            <polygon
              points={polyPoints}
              fill="rgba(6,182,212,0.25)"
              stroke="#06b6d4"
              strokeWidth={1.5}
            />
          ) : (
            <text
              x={W / 2}
              y={H / 2}
              fill="#6b7280"
              fontSize={10}
              textAnchor="middle"
              fontFamily="ui-monospace, monospace"
            >
              insufficient points
            </text>
          )}
        </svg>
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 4 }}>
        <DataBox label="Swath" value={`${fp.swath_km.toFixed(0)} km`} />
        <DataBox label="Altitude" value={`${fp.alt_km.toFixed(1)} km`} />
        <DataBox label="Center Lat" value={fp.lat.toFixed(3)} />
        <DataBox label="Center Lon" value={fp.lon.toFixed(3)} />
        <DataBox label="Points" value={String(pts.length)} />
        <DataBox label="Time (UTC)" value={formatUTC(fp.ts)} />
      </div>
    </div>
  )
}

export default function MissionDetail() {
  const subView = useMissionStore((s) => s.subView)

  if (subView === 'tasks') return <TaskEditor />
  if (subView === 'coverage') return <CoverageTimeline />
  if (subView === 'link') return <LinkBreakdown />
  return <FootprintPreview />
}
