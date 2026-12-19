import { useEffect, useMemo, useState, type CSSProperties } from 'react'
import { useMissionStore } from '@/stores/missionStore'
import { useTrackingStore } from '@/stores/trackingStore'
import { useSettingsStore } from '@/stores/settingsStore'
import {
  type MissionSubView,
  type MissionStatus,
  type LinkBand,
  STATUS_COLORS,
  BAND_TYPICAL_FREQ_GHZ,
  BAND_OPTIONS,
  statusFromString,
  parseAOI,
  serializeAOI,
  aoiLabel,
  marginColor,
  elevationColor,
  formatTimeShort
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
  padding: '5px 10px',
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

const BTN_GHOST: CSSProperties = {
  padding: '5px 10px',
  background: 'transparent',
  border: '1px solid rgba(55,65,81,0.4)',
  color: '#9ca3af',
  fontSize: 10,
  fontFamily: 'ui-monospace, monospace',
  cursor: 'pointer',
  borderRadius: 3
}

const SECTION_STYLE: CSSProperties = {
  display: 'flex',
  flexDirection: 'column',
  gap: 8,
  padding: 8,
  flex: 1,
  overflow: 'auto',
  minHeight: 0
}

const PANEL_STYLE: CSSProperties = {
  background: 'rgba(17,24,39,0.5)',
  border: '1px solid rgba(55,65,81,0.4)',
  borderRadius: 4,
  padding: 6
}

const TABS: { id: MissionSubView; label: string }[] = [
  { id: 'tasks', label: 'Tasks' },
  { id: 'coverage', label: 'Coverage' },
  { id: 'link', label: 'Link' },
  { id: 'footprint', label: 'Footprint' }
]

function StatusBadge({ status }: { status: MissionStatus }) {
  const color = STATUS_COLORS[status]
  return (
    <span
      style={{
        fontSize: 8,
        padding: '1px 5px',
        borderRadius: 2,
        background: `${color}22`,
        color,
        border: `1px solid ${color}55`,
        textTransform: 'uppercase',
        letterSpacing: '0.05em',
        fontFamily: 'ui-monospace, monospace',
        fontWeight: 600,
        flexShrink: 0
      }}
    >
      {status}
    </span>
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

  const matches = useMemo(() => {
    if (!query.trim()) return []
    const q = query.toLowerCase()
    return satellites
      .filter((s) => s.name.toLowerCase().includes(q) || String(s.norad_id).includes(q))
      .slice(0, 12)
  }, [query, satellites])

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

interface TaskCreateInput {
  name: string
  norad_id: number | null
  aoi: string
  priority: number
  status: string
  start_ts: number | null
  end_ts: number | null
  constraints: string | null
  notes: string | null
}

function TaskCreateForm({ onCreate }: { onCreate: (input: TaskCreateInput) => Promise<void> }) {
  const [name, setName] = useState('')
  const [priority, setPriority] = useState(3)
  const [aoiType, setAoiType] = useState<'bbox' | 'circle'>('bbox')
  const [west, setWest] = useState(0)
  const [east, setEast] = useState(0)
  const [south, setSouth] = useState(0)
  const [north, setNorth] = useState(0)
  const [lat, setLat] = useState(0)
  const [lon, setLon] = useState(0)
  const [radius, setRadius] = useState(100)
  const [noradId, setNoradId] = useState<number | null>(null)
  const [submitting, setSubmitting] = useState(false)

  function buildAOI(): string {
    if (aoiType === 'bbox') {
      return serializeAOI({ type: 'bbox', west, south, east, north })
    }
    return serializeAOI({ type: 'circle', lat, lon, radius_km: radius })
  }

  async function submit() {
    if (!name.trim() || submitting) return
    setSubmitting(true)
    try {
      await onCreate({
        name: name.trim(),
        norad_id: noradId,
        aoi: buildAOI(),
        priority,
        status: 'pending',
        start_ts: null,
        end_ts: null,
        constraints: null,
        notes: null
      })
    } finally {
      setSubmitting(false)
    }
  }

  const fieldStyle: CSSProperties = { display: 'flex', flexDirection: 'column', gap: 2 }

  return (
    <div style={{ ...PANEL_STYLE, display: 'flex', flexDirection: 'column', gap: 6 }}>
      <div style={fieldStyle}>
        <label style={LABEL_STYLE}>Name</label>
        <input style={INPUT_STYLE} value={name} onChange={(e) => setName(e.target.value)} placeholder="Task name" />
      </div>

      <div style={fieldStyle}>
        <label style={LABEL_STYLE}>Satellite</label>
        <SatPicker noradId={noradId} onChange={setNoradId} />
      </div>

      <div style={fieldStyle}>
        <label style={LABEL_STYLE}>Priority</label>
        <div style={{ display: 'flex', gap: 4 }}>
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

      <div style={fieldStyle}>
        <label style={LABEL_STYLE}>AOI Type</label>
        <div style={{ display: 'flex', gap: 4 }}>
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
            <div key={f} style={fieldStyle}>
              <label style={LABEL_STYLE}>{f}</label>
              <input
                type="number"
                step={0.0001}
                style={INPUT_STYLE}
                value={f === 'west' ? west : f === 'east' ? east : f === 'south' ? south : north}
                onChange={(e) => {
                  const v = parseFloat(e.target.value) || 0
                  if (f === 'west') setWest(v)
                  else if (f === 'east') setEast(v)
                  else if (f === 'south') setSouth(v)
                  else setNorth(v)
                }}
              />
            </div>
          ))}
        </div>
      ) : (
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: 4 }}>
          <div style={fieldStyle}>
            <label style={LABEL_STYLE}>Lat</label>
            <input
              type="number"
              step={0.0001}
              style={INPUT_STYLE}
              value={lat}
              onChange={(e) => setLat(parseFloat(e.target.value) || 0)}
            />
          </div>
          <div style={fieldStyle}>
            <label style={LABEL_STYLE}>Lon</label>
            <input
              type="number"
              step={0.0001}
              style={INPUT_STYLE}
              value={lon}
              onChange={(e) => setLon(parseFloat(e.target.value) || 0)}
            />
          </div>
          <div style={fieldStyle}>
            <label style={LABEL_STYLE}>r (km)</label>
            <input
              type="number"
              step={1}
              style={INPUT_STYLE}
              value={radius}
              onChange={(e) => setRadius(parseFloat(e.target.value) || 0)}
            />
          </div>
        </div>
      )}

      <button
        style={{ ...BTN_PRIMARY, width: '100%', opacity: submitting ? 0.5 : 1 }}
        onClick={submit}
        disabled={submitting}
      >
        {submitting ? 'Creating...' : 'Create Task'}
      </button>
    </div>
  )
}

function TasksSection() {
  const tasks = useMissionStore((s) => s.tasks)
  const selectedTaskId = useMissionStore((s) => s.selectedTaskId)
  const selectTask = useMissionStore((s) => s.selectTask)
  const createTask = useMissionStore((s) => s.createTask)
  const isLoading = useMissionStore((s) => s.loadingTasks)
  const [showForm, setShowForm] = useState(false)

  return (
    <div style={SECTION_STYLE}>
      <div style={{ display: 'flex', gap: 6 }}>
        <button style={BTN_PRIMARY} onClick={() => setShowForm((v) => !v)}>
          {showForm ? 'Cancel' : '+ New Task'}
        </button>
      </div>

      {showForm && (
        <TaskCreateForm
          onCreate={async (input) => {
            await createTask(input)
            setShowForm(false)
          }}
        />
      )}

      <div style={{ ...LABEL_STYLE, padding: '4px 2px 0' }}>
        {tasks.length} task{tasks.length !== 1 ? 's' : ''}
      </div>

      <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
        {isLoading && tasks.length === 0 && (
          <div style={{ padding: 12, textAlign: 'center', color: '#6b7280', fontSize: 11 }}>
            Loading tasks...
          </div>
        )}
        {!isLoading && tasks.length === 0 && (
          <div style={{ padding: 12, textAlign: 'center', color: '#4b5563', fontSize: 11 }}>
            No tasks yet. Create one.
          </div>
        )}
        {tasks.map((t) => {
          const status = statusFromString(t.status)
          const aoi = parseAOI(t.aoi)
          const selected = t.id === selectedTaskId
          const color = STATUS_COLORS[status]
          return (
            <button
              key={t.id}
              onClick={() => selectTask(selected ? null : t.id)}
              style={{
                display: 'block',
                width: '100%',
                textAlign: 'left',
                padding: '6px 8px',
                marginBottom: 2,
                borderRadius: 3,
                border: 'none',
                cursor: 'pointer',
                background: selected ? `${color}1a` : 'rgba(17,24,39,0.4)',
                borderLeft: selected ? `2px solid ${color}` : '2px solid transparent'
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', gap: 6, marginBottom: 3 }}>
                <StatusBadge status={status} />
                <span style={{ fontSize: 9, color: '#6b7280', fontFamily: 'ui-monospace, monospace' }}>
                  P{t.priority}
                </span>
                {t.norad_id != null && (
                  <span style={{ fontSize: 9, color: '#6b7280', fontFamily: 'ui-monospace, monospace' }}>
                    #{t.norad_id}
                  </span>
                )}
              </div>
              <div
                style={{
                  fontSize: 11,
                  color: '#e5e7eb',
                  overflow: 'hidden',
                  textOverflow: 'ellipsis',
                  whiteSpace: 'nowrap',
                  marginBottom: 2
                }}
              >
                {t.name}
              </div>
              <div style={{ fontSize: 9, color: '#6b7280', fontFamily: 'ui-monospace, monospace' }}>
                {aoiLabel(aoi)}
              </div>
            </button>
          )
        })}
      </div>
    </div>
  )
}

function CoverageSection() {
  const observerLocation = useSettingsStore((s) => s.observerLocation)
  const coverageWindows = useMissionStore((s) => s.coverageWindows)
  const selectedCoverageId = useMissionStore((s) => s.selectedCoverageId)
  const selectCoverage = useMissionStore((s) => s.selectCoverage)
  const computeCoverage = useMissionStore((s) => s.computeCoverage)
  const loadCoverage = useMissionStore((s) => s.loadCoverage)
  const isLoading = useMissionStore((s) => s.loadingCoverage)
  const error = useMissionStore((s) => s.error)
  const clearError = useMissionStore((s) => s.clearError)

  const [noradId, setNoradId] = useState<number | null>(null)
  const [lat, setLat] = useState(observerLocation?.lat ?? 0)
  const [lon, setLon] = useState(observerLocation?.lon ?? 0)
  const [alt, setAlt] = useState(observerLocation?.alt ?? 0)
  const [days, setDays] = useState(3)
  const [minEl, setMinEl] = useState(10)

  const satellites = useTrackingStore((s) => s.satellites)
  const sat = satellites.find((s) => s.norad_id === noradId)

  async function compute() {
    if (!sat) return
    if (error) clearError()
    await computeCoverage({
      tleLine1: sat.tle_line1,
      tleLine2: sat.tle_line2,
      noradId: sat.norad_id,
      observer: { lat, lon, alt },
      days,
      minElevation: minEl
    })
  }

  return (
    <div style={SECTION_STYLE}>
      <div style={{ ...PANEL_STYLE, display: 'flex', flexDirection: 'column', gap: 6 }}>
        <div>
          <label style={LABEL_STYLE}>Observer Lat/Lon/Alt (m)</label>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: 4, marginTop: 2 }}>
            <input
              type="number"
              step={0.0001}
              style={INPUT_STYLE}
              value={lat}
              onChange={(e) => setLat(parseFloat(e.target.value) || 0)}
            />
            <input
              type="number"
              step={0.0001}
              style={INPUT_STYLE}
              value={lon}
              onChange={(e) => setLon(parseFloat(e.target.value) || 0)}
            />
            <input
              type="number"
              step={1}
              style={INPUT_STYLE}
              value={alt}
              onChange={(e) => setAlt(parseFloat(e.target.value) || 0)}
            />
          </div>
        </div>

        <div>
          <label style={LABEL_STYLE}>Satellite</label>
          <div style={{ marginTop: 2 }}>
            <SatPicker noradId={noradId} onChange={setNoradId} />
          </div>
        </div>

        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 4 }}>
          <div>
            <label style={LABEL_STYLE}>Days</label>
            <input
              type="number"
              min={1}
              max={30}
              style={INPUT_STYLE}
              value={days}
              onChange={(e) => setDays(Math.max(1, parseInt(e.target.value) || 1))}
            />
          </div>
          <div>
            <label style={LABEL_STYLE}>Min Elev</label>
            <input
              type="number"
              min={0}
              max={90}
              style={INPUT_STYLE}
              value={minEl}
              onChange={(e) => setMinEl(Math.max(0, Math.min(90, parseFloat(e.target.value) || 0)))}
            />
          </div>
        </div>

        <button
          style={{
            ...BTN_PRIMARY,
            width: '100%',
            opacity: !sat || isLoading ? 0.5 : 1,
            cursor: !sat || isLoading ? 'not-allowed' : 'pointer'
          }}
          onClick={compute}
          disabled={!sat || isLoading}
        >
          {isLoading ? 'Computing...' : 'Compute Coverage'}
        </button>

        <button
          style={{ ...BTN_GHOST, width: '100%' }}
          onClick={() => loadCoverage(undefined, true)}
        >
          Load Stored (future)
        </button>

        {error && (
          <div
            style={{
              fontSize: 10,
              color: '#ef4444',
              padding: 4,
              background: 'rgba(239,68,68,0.08)',
              borderRadius: 3
            }}
          >
            {error}
          </div>
        )}
      </div>

      <div style={{ ...LABEL_STYLE, padding: '4px 2px 0' }}>
        {coverageWindows.length} window{coverageWindows.length !== 1 ? 's' : ''}
      </div>

      <div style={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
        {coverageWindows.map((w) => {
          const selected = w.id === selectedCoverageId
          const color = elevationColor(w.max_elevation)
          return (
            <button
              key={w.id}
              onClick={() => selectCoverage(selected ? null : w.id)}
              style={{
                display: 'block',
                width: '100%',
                textAlign: 'left',
                padding: '5px 8px',
                marginBottom: 2,
                borderRadius: 3,
                border: 'none',
                cursor: 'pointer',
                background: selected ? `${color}1a` : 'rgba(17,24,39,0.4)',
                borderLeft: selected ? `2px solid ${color}` : '2px solid transparent'
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                <span
                  style={{
                    fontSize: 10,
                    color,
                    fontFamily: 'ui-monospace, monospace',
                    fontWeight: 600
                  }}
                >
                  {w.max_elevation.toFixed(0)}°
                </span>
                <span
                  style={{
                    fontSize: 9,
                    color: '#9ca3af',
                    fontFamily: 'ui-monospace, monospace'
                  }}
                >
                  {formatTimeShort(w.aos_ts)}-{formatTimeShort(w.los_ts)}
                </span>
                <span
                  style={{
                    fontSize: 9,
                    color: '#6b7280',
                    fontFamily: 'ui-monospace, monospace',
                    marginLeft: 'auto'
                  }}
                >
                  off {w.off_nadir.toFixed(0)}°
                </span>
              </div>
            </button>
          )
        })}
      </div>
    </div>
  )
}

interface LinkFormState {
  name: string
  noradId: number | null
  band: LinkBand
  freqGhz: number
  txPower: number
  txGain: number
  rxGain: number
  bandwidthHz: number
  sysTempK: number
  rangeKm: number
  dataRateBps: number
  notes: string
}

function defaultLinkForm(): LinkFormState {
  return {
    name: 'link-1',
    noradId: null,
    band: 'X',
    freqGhz: BAND_TYPICAL_FREQ_GHZ.X,
    txPower: 10,
    txGain: 30,
    rxGain: 35,
    bandwidthHz: 20e6,
    sysTempK: 150,
    rangeKm: 1000,
    dataRateBps: 10e6,
    notes: ''
  }
}

function LinkField({
  label,
  value,
  onChange,
  step
}: {
  label: string
  value: number
  onChange: (v: number) => void
  step?: number
}) {
  return (
    <div>
      <label style={LABEL_STYLE}>{label}</label>
      <input
        type="number"
        step={step ?? 1}
        style={INPUT_STYLE}
        value={value}
        onChange={(e) => onChange(parseFloat(e.target.value) || 0)}
      />
    </div>
  )
}

function LinkSection() {
  const linkResult = useMissionStore((s) => s.linkResult)
  const savedLinks = useMissionStore((s) => s.savedLinks)
  const selectedLinkId = useMissionStore((s) => s.selectedLinkId)
  const selectLink = useMissionStore((s) => s.selectLink)
  const computeLink = useMissionStore((s) => s.computeLink)
  const saveLink = useMissionStore((s) => s.saveLink)
  const loadSavedLinks = useMissionStore((s) => s.loadSavedLinks)
  const isLoading = useMissionStore((s) => s.loadingLink)
  const error = useMissionStore((s) => s.error)
  const clearError = useMissionStore((s) => s.clearError)

  const [form, setForm] = useState<LinkFormState>(defaultLinkForm())
  const [saving, setSaving] = useState(false)

  useEffect(() => {
    loadSavedLinks()
  }, []) // eslint-disable-line react-hooks/exhaustive-deps

  function onBandChange(band: LinkBand) {
    setForm((f) => ({ ...f, band, freqGhz: BAND_TYPICAL_FREQ_GHZ[band] }))
  }

  async function compute() {
    if (error) clearError()
    await computeLink({
      name: form.name,
      norad_id: form.noradId ?? undefined,
      band: form.band,
      frequency_ghz: form.freqGhz,
      tx_power_dbw: form.txPower,
      tx_gain_dbi: form.txGain,
      rx_gain_dbi: form.rxGain,
      bandwidth_hz: form.bandwidthHz,
      system_temp_k: form.sysTempK,
      range_km: form.rangeKm,
      data_rate_bps: form.dataRateBps,
      notes: form.notes || undefined
    })
  }

  async function save() {
    if (!linkResult || saving) return
    setSaving(true)
    try {
      await saveLink(linkResult)
    } finally {
      setSaving(false)
    }
  }

  return (
    <div style={SECTION_STYLE}>
      <div style={{ ...PANEL_STYLE, display: 'flex', flexDirection: 'column', gap: 6 }}>
        <div>
          <label style={LABEL_STYLE}>Name</label>
          <input
            style={INPUT_STYLE}
            value={form.name}
            onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))}
          />
        </div>

        <div>
          <label style={LABEL_STYLE}>Satellite (optional)</label>
          <div style={{ marginTop: 2 }}>
            <SatPicker
              noradId={form.noradId}
              onChange={(id) => setForm((f) => ({ ...f, noradId: id }))}
            />
          </div>
        </div>

        <div>
          <label style={LABEL_STYLE}>Band</label>
          <div style={{ display: 'flex', gap: 3, marginTop: 2 }}>
            {BAND_OPTIONS.map((b) => (
              <button
                key={b}
                onClick={() => onBandChange(b)}
                style={{
                  flex: 1,
                  padding: '4px 0',
                  background: form.band === b ? 'rgba(6,182,212,0.2)' : 'rgba(55,65,81,0.3)',
                  border: `1px solid ${form.band === b ? '#06b6d4' : 'rgba(55,65,81,0.4)'}`,
                  color: form.band === b ? '#06b6d4' : '#9ca3af',
                  fontSize: 10,
                  fontFamily: 'ui-monospace, monospace',
                  cursor: 'pointer',
                  borderRadius: 3
                }}
              >
                {b}
              </button>
            ))}
          </div>
        </div>

        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 4 }}>
          <LinkField
            label="Freq (GHz)"
            step={0.01}
            value={form.freqGhz}
            onChange={(v) => setForm((f) => ({ ...f, freqGhz: v }))}
          />
          <LinkField
            label="Tx Power (dBW)"
            value={form.txPower}
            onChange={(v) => setForm((f) => ({ ...f, txPower: v }))}
          />
          <LinkField
            label="Tx Gain (dBi)"
            value={form.txGain}
            onChange={(v) => setForm((f) => ({ ...f, txGain: v }))}
          />
          <LinkField
            label="Rx Gain (dBi)"
            value={form.rxGain}
            onChange={(v) => setForm((f) => ({ ...f, rxGain: v }))}
          />
          <LinkField
            label="BW (Hz)"
            value={form.bandwidthHz}
            onChange={(v) => setForm((f) => ({ ...f, bandwidthHz: v }))}
          />
          <LinkField
            label="Sys T (K)"
            value={form.sysTempK}
            onChange={(v) => setForm((f) => ({ ...f, sysTempK: v }))}
          />
          <LinkField
            label="Range (km)"
            value={form.rangeKm}
            onChange={(v) => setForm((f) => ({ ...f, rangeKm: v }))}
          />
          <LinkField
            label="Data (bps)"
            value={form.dataRateBps}
            onChange={(v) => setForm((f) => ({ ...f, dataRateBps: v }))}
          />
        </div>

        <div>
          <label style={LABEL_STYLE}>Notes</label>
          <input
            style={INPUT_STYLE}
            value={form.notes}
            onChange={(e) => setForm((f) => ({ ...f, notes: e.target.value }))}
          />
        </div>

        <div style={{ display: 'flex', gap: 4 }}>
          <button
            style={{
              ...BTN_PRIMARY,
              flex: 1,
              opacity: isLoading ? 0.5 : 1,
              cursor: isLoading ? 'not-allowed' : 'pointer'
            }}
            onClick={compute}
            disabled={isLoading}
          >
            {isLoading ? 'Computing...' : 'Compute'}
          </button>
          <button
            style={{
              ...BTN_GHOST,
              flex: 1,
              opacity: linkResult && !saving ? 1 : 0.4,
              cursor: linkResult && !saving ? 'pointer' : 'not-allowed'
            }}
            onClick={save}
            disabled={!linkResult || saving}
          >
            {saving ? 'Saving...' : 'Save Link'}
          </button>
        </div>

        {error && (
          <div
            style={{
              fontSize: 10,
              color: '#ef4444',
              padding: 4,
              background: 'rgba(239,68,68,0.08)',
              borderRadius: 3
            }}
          >
            {error}
          </div>
        )}
      </div>

      <div style={{ ...LABEL_STYLE, padding: '4px 2px 0' }}>
        {savedLinks.length} saved link{savedLinks.length !== 1 ? 's' : ''}
      </div>

      <div style={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
        {savedLinks.map((l) => {
          const color = marginColor(l.margin_db)
          const selected = l.id === selectedLinkId
          return (
            <button
              key={l.id}
              onClick={() => selectLink(selected ? null : l.id)}
              style={{
                display: 'block',
                width: '100%',
                textAlign: 'left',
                padding: '5px 8px',
                marginBottom: 2,
                borderRadius: 3,
                border: 'none',
                cursor: 'pointer',
                background: selected ? `${color}1a` : 'rgba(17,24,39,0.4)',
                borderLeft: selected ? `2px solid ${color}` : '2px solid transparent'
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                <span
                  style={{
                    fontSize: 9,
                    color,
                    fontFamily: 'ui-monospace, monospace',
                    fontWeight: 600
                  }}
                >
                  {l.margin_db.toFixed(1)}dB
                </span>
                <span
                  style={{
                    fontSize: 9,
                    color: '#9ca3af',
                    fontFamily: 'ui-monospace, monospace'
                  }}
                >
                  {l.band}
                </span>
                <span
                  style={{
                    fontSize: 10,
                    color: '#e5e7eb',
                    marginLeft: 'auto',
                    overflow: 'hidden',
                    textOverflow: 'ellipsis',
                    whiteSpace: 'nowrap'
                  }}
                >
                  {l.name}
                </span>
              </div>
            </button>
          )
        })}
      </div>
    </div>
  )
}

function FootprintSection() {
  const footprints = useMissionStore((s) => s.footprints)
  const selectedFootprintKey = useMissionStore((s) => s.selectedFootprintKey)
  const selectFootprint = useMissionStore((s) => s.selectFootprint)
  const computeFootprint = useMissionStore((s) => s.computeFootprint)
  const removeFootprint = useMissionStore((s) => s.removeFootprint)
  const isLoading = useMissionStore((s) => s.loadingFootprint)
  const error = useMissionStore((s) => s.error)
  const clearError = useMissionStore((s) => s.clearError)

  const [noradId, setNoradId] = useState<number | null>(null)
  const [halfAngle, setHalfAngle] = useState(25)
  const [altOffset, setAltOffset] = useState(0)

  const satellites = useTrackingStore((s) => s.satellites)
  const sat = satellites.find((s) => s.norad_id === noradId)

  async function compute() {
    if (!sat) return
    if (error) clearError()
    await computeFootprint({
      norad_id: sat.norad_id,
      tleLine1: sat.tle_line1,
      tleLine2: sat.tle_line2,
      halfAngleDeg: halfAngle,
      altitudeOffsetKm: altOffset
    })
  }

  return (
    <div style={SECTION_STYLE}>
      <div style={{ ...PANEL_STYLE, display: 'flex', flexDirection: 'column', gap: 6 }}>
        <div>
          <label style={LABEL_STYLE}>Satellite</label>
          <div style={{ marginTop: 2 }}>
            <SatPicker noradId={noradId} onChange={setNoradId} />
          </div>
        </div>

        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 4 }}>
          <div>
            <label style={LABEL_STYLE}>Half Angle (deg)</label>
            <input
              type="number"
              min={1}
              max={90}
              style={INPUT_STYLE}
              value={halfAngle}
              onChange={(e) =>
                setHalfAngle(Math.max(1, Math.min(90, parseFloat(e.target.value) || 25)))
              }
            />
          </div>
          <div>
            <label style={LABEL_STYLE}>Alt Offset (km)</label>
            <input
              type="number"
              step={0.1}
              style={INPUT_STYLE}
              value={altOffset}
              onChange={(e) => setAltOffset(parseFloat(e.target.value) || 0)}
            />
          </div>
        </div>

        <button
          style={{
            ...BTN_PRIMARY,
            width: '100%',
            opacity: !sat || isLoading ? 0.5 : 1,
            cursor: !sat || isLoading ? 'not-allowed' : 'pointer'
          }}
          onClick={compute}
          disabled={!sat || isLoading}
        >
          {isLoading ? 'Computing...' : 'Compute Footprint'}
        </button>

        {error && (
          <div
            style={{
              fontSize: 10,
              color: '#ef4444',
              padding: 4,
              background: 'rgba(239,68,68,0.08)',
              borderRadius: 3
            }}
          >
            {error}
          </div>
        )}
      </div>

      <div style={{ ...LABEL_STYLE, padding: '4px 2px 0' }}>
        {footprints.length} footprint{footprints.length !== 1 ? 's' : ''}
      </div>

      <div style={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
        {footprints.map((fp) => {
          const key = `${fp.norad_id}:${fp.ts}`
          const selected = key === selectedFootprintKey
          return (
            <div
              key={key}
              style={{
                padding: '5px 8px',
                marginBottom: 2,
                borderRadius: 3,
                background: selected ? 'rgba(6,182,212,0.12)' : 'rgba(17,24,39,0.4)',
                borderLeft: selected ? '2px solid #06b6d4' : '2px solid transparent',
                display: 'flex',
                alignItems: 'center',
                gap: 6
              }}
            >
              <button
                onClick={() => selectFootprint(selected ? null : key)}
                style={{
                  flex: 1,
                  background: 'transparent',
                  border: 'none',
                  cursor: 'pointer',
                  textAlign: 'left',
                  padding: 0
                }}
              >
                <div
                  style={{
                    fontSize: 10,
                    color: '#e5e7eb',
                    fontFamily: 'ui-monospace, monospace'
                  }}
                >
                  #{fp.norad_id}
                </div>
                <div
                  style={{
                    fontSize: 9,
                    color: '#6b7280',
                    fontFamily: 'ui-monospace, monospace'
                  }}
                >
                  swath {fp.swath_km.toFixed(0)}km | {fp.alt_km.toFixed(0)}km
                </div>
              </button>
              <button
                onClick={() => removeFootprint(key)}
                style={{
                  background: 'transparent',
                  border: 'none',
                  color: '#6b7280',
                  fontSize: 14,
                  cursor: 'pointer',
                  padding: 4,
                  lineHeight: 1
                }}
                title="Remove footprint"
              >
                x
              </button>
            </div>
          )
        })}
      </div>
    </div>
  )
}

export default function MissionSidebar() {
  const subView = useMissionStore((s) => s.subView)
  const setSubView = useMissionStore((s) => s.setSubView)
  const loadTasks = useMissionStore((s) => s.loadTasks)

  useEffect(() => {
    loadTasks()
  }, []) // eslint-disable-line react-hooks/exhaustive-deps

  return (
    <div style={{ display: 'flex', flexDirection: 'column', height: '100%' }}>
      <div
        style={{
          display: 'flex',
          gap: 2,
          padding: 6,
          borderBottom: '1px solid rgba(55,65,81,0.4)',
          flexShrink: 0
        }}
      >
        {TABS.map((t) => {
          const active = subView === t.id
          return (
            <button
              key={t.id}
              onClick={() => setSubView(t.id)}
              style={{
                flex: 1,
                padding: '5px 0',
                background: active ? 'rgba(6,182,212,0.18)' : 'transparent',
                border: `1px solid ${active ? 'rgba(6,182,212,0.4)' : 'rgba(55,65,81,0.3)'}`,
                color: active ? '#06b6d4' : '#9ca3af',
                fontSize: 10,
                fontFamily: 'ui-monospace, monospace',
                textTransform: 'uppercase',
                letterSpacing: '0.05em',
                cursor: 'pointer',
                borderRadius: 3
              }}
            >
              {t.label}
            </button>
          )
        })}
      </div>

      <div style={{ flex: 1, display: 'flex', flexDirection: 'column', minHeight: 0 }}>
        {subView === 'tasks' && <TasksSection />}
        {subView === 'coverage' && <CoverageSection />}
        {subView === 'link' && <LinkSection />}
        {subView === 'footprint' && <FootprintSection />}
      </div>
    </div>
  )
}
