import { useState } from 'react'
import { useTrackingStore } from '../../stores/trackingStore.js'
import { useSettingsStore } from '../../stores/settingsStore.js'
import { usePassPrediction } from '../../hooks/usePassPrediction.js'
import type { ObserverLocation, PassRecord } from '../../../../preload/types.js'

function formatDate(ts: number): string {
  return new Date(ts).toLocaleDateString([], { month: 'short', day: 'numeric' })
}

function formatTime(ts: number): string {
  return new Date(ts).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' })
}

function formatDuration(seconds: number): string {
  const m = Math.floor(seconds / 60)
  const s = Math.round(seconds % 60)
  return `${m}m ${s.toString().padStart(2, '0')}s`
}

function elevColor(el: number): string {
  if (el >= 60) return '#10b981'
  if (el >= 30) return '#f59e0b'
  return '#6b7280'
}

interface PassRowProps {
  pass: PassRecord
}

function PassRow({ pass }: PassRowProps) {
  return (
    <tr
      style={{
        borderBottom: '1px solid rgba(31,41,55,0.6)',
        background: pass.isVisible ? 'rgba(16,185,129,0.04)' : 'transparent',
      }}
    >
      <td className="py-1.5 px-2 text-xs" style={{ color: '#9ca3af', fontFamily: 'ui-monospace, monospace', whiteSpace: 'nowrap' }}>
        {formatDate(pass.aos)}
      </td>
      <td className="py-1.5 px-2 text-xs" style={{ color: '#e5e7eb', fontFamily: 'ui-monospace, monospace', whiteSpace: 'nowrap' }}>
        {formatTime(pass.aos)}
      </td>
      <td className="py-1.5 px-2 text-xs" style={{ color: '#e5e7eb', fontFamily: 'ui-monospace, monospace', whiteSpace: 'nowrap' }}>
        {formatTime(pass.los)}
      </td>
      <td className="py-1.5 px-2 text-xs" style={{ color: '#9ca3af', fontFamily: 'ui-monospace, monospace', whiteSpace: 'nowrap' }}>
        {formatDuration(pass.duration)}
      </td>
      <td className="py-1.5 px-2 text-xs text-center" style={{ color: elevColor(pass.maxElevation), fontFamily: 'ui-monospace, monospace', whiteSpace: 'nowrap' }}>
        {pass.maxElevation.toFixed(1)}°
      </td>
      <td className="py-1.5 px-2 text-xs" style={{ color: '#6b7280', fontFamily: 'ui-monospace, monospace', whiteSpace: 'nowrap' }}>
        {Math.round(pass.azimuthAos)}°
      </td>
      <td className="py-1.5 px-2 text-xs" style={{ color: '#6b7280', fontFamily: 'ui-monospace, monospace', whiteSpace: 'nowrap' }}>
        {Math.round(pass.azimuthLos)}°
      </td>
      <td className="py-1.5 px-2 text-center">
        {pass.isVisible ? (
          <span
            className="rounded-full inline-block"
            style={{ width: 7, height: 7, background: '#10b981' }}
          />
        ) : (
          <span
            className="rounded-full inline-block"
            style={{ width: 7, height: 7, background: '#374151' }}
          />
        )}
      </td>
    </tr>
  )
}

const DAY_OPTIONS = [1, 2, 3, 5, 7] as const

export default function PassPredictor() {
  const selectedId = useTrackingStore((s) => s.selectedId)
  const satellites = useTrackingStore((s) => s.satellites)
  const favorites = useTrackingStore((s) => s.favorites)
  const observerLocation = useSettingsStore((s) => s.observerLocation)
  const setObserverLocation = useSettingsStore((s) => s.setObserverLocation)

  const [days, setDays] = useState<number>(3)
  const [locForm, setLocForm] = useState<ObserverLocation>(
    observerLocation ?? { lat: 0, lon: 0, alt: 0 }
  )
  const [locSaved, setLocSaved] = useState(false)
  const [geoLoading, setGeoLoading] = useState(false)

  // For override — allow picking from favorites if nothing selected
  const [overrideId, setOverrideId] = useState<number | null>(null)
  const effectiveId = selectedId ?? overrideId

  const effectiveObserver = observerLocation

  const { passes, loading, error, compute } = usePassPrediction(effectiveId, effectiveObserver, days)

  const selectedSat = satellites.find((s) => s.norad_id === effectiveId)
  const favoritesList = satellites.filter((s) => favorites.has(s.norad_id))

  async function saveLocation() {
    await setObserverLocation(locForm)
    setLocSaved(true)
    setTimeout(() => setLocSaved(false), 2000)
  }

  async function geoLocate() {
    setGeoLoading(true)
    try {
      const res = await fetch('http://ip-api.com/json')
      const data = await res.json() as { lat: number; lon: number }
      const loc: ObserverLocation = { lat: data.lat, lon: data.lon, alt: 0 }
      setLocForm(loc)
    } catch {
      // silently fail, user can enter manually
    } finally {
      setGeoLoading(false)
    }
  }

  const sorted = [...passes].sort((a, b) => a.aos - b.aos)

  return (
    <div className="flex flex-col gap-4 p-3 overflow-y-auto h-full">
      {/* Observer Location */}
      <div>
        <div
          className="text-xs uppercase tracking-wider mb-2"
          style={{ color: '#6b7280', fontFamily: 'ui-monospace, monospace' }}
        >
          Observer Location
        </div>
        <div className="grid grid-cols-3 gap-2 mb-2">
          {(['lat', 'lon', 'alt'] as const).map((field) => (
            <div key={field} className="flex flex-col gap-1">
              <label
                className="text-xs"
                style={{ color: '#4b5563', fontFamily: 'ui-monospace, monospace' }}
              >
                {field === 'lat' ? 'Latitude' : field === 'lon' ? 'Longitude' : 'Alt (m)'}
              </label>
              <input
                type="number"
                value={locForm[field]}
                onChange={(e) =>
                  setLocForm((prev) => ({ ...prev, [field]: parseFloat(e.target.value) || 0 }))
                }
                step={field === 'alt' ? 1 : 0.0001}
                className="w-full px-2 py-1 text-xs rounded"
                style={{
                  background: 'rgba(31,41,55,0.8)',
                  border: '1px solid rgba(55,65,81,0.6)',
                  color: '#e5e7eb',
                  outline: 'none',
                  fontFamily: 'ui-monospace, monospace',
                }}
              />
            </div>
          ))}
        </div>
        <div className="flex gap-2">
          <button
            onClick={saveLocation}
            className="px-3 py-1 text-xs rounded transition-colors"
            style={{
              background: locSaved ? 'rgba(16,185,129,0.2)' : 'rgba(6,182,212,0.15)',
              border: `1px solid ${locSaved ? '#10b981' : '#06b6d4'}`,
              color: locSaved ? '#10b981' : '#06b6d4',
              fontFamily: 'ui-monospace, monospace',
            }}
          >
            {locSaved ? 'Saved' : 'Save Location'}
          </button>
          <button
            onClick={geoLocate}
            disabled={geoLoading}
            className="px-3 py-1 text-xs rounded transition-colors"
            style={{
              background: 'rgba(31,41,55,0.6)',
              border: '1px solid rgba(55,65,81,0.5)',
              color: geoLoading ? '#4b5563' : '#9ca3af',
              fontFamily: 'ui-monospace, monospace',
            }}
          >
            {geoLoading ? 'Locating...' : 'Use IP Location'}
          </button>
        </div>
      </div>

      {/* Satellite selection */}
      <div>
        <div
          className="text-xs uppercase tracking-wider mb-2"
          style={{ color: '#6b7280', fontFamily: 'ui-monospace, monospace' }}
        >
          Satellite
        </div>
        {selectedSat ? (
          <div
            className="text-xs px-2 py-1.5 rounded"
            style={{
              background: 'rgba(6,182,212,0.08)',
              border: '1px solid rgba(6,182,212,0.25)',
              color: '#06b6d4',
              fontFamily: 'ui-monospace, monospace',
            }}
          >
            {selectedSat.name} ({selectedSat.norad_id})
          </div>
        ) : (
          <div className="flex flex-col gap-1">
            <span className="text-xs" style={{ color: '#4b5563' }}>
              Select a satellite from the list, or pick a favorite:
            </span>
            {favoritesList.length > 0 ? (
              <select
                value={overrideId ?? ''}
                onChange={(e) => setOverrideId(e.target.value ? Number(e.target.value) : null)}
                className="w-full px-2 py-1 text-xs rounded"
                style={{
                  background: 'rgba(31,41,55,0.8)',
                  border: '1px solid rgba(55,65,81,0.6)',
                  color: '#e5e7eb',
                  outline: 'none',
                  fontFamily: 'ui-monospace, monospace',
                }}
              >
                <option value="">-- pick favorite --</option>
                {favoritesList.map((s) => (
                  <option key={s.norad_id} value={s.norad_id}>
                    {s.name} ({s.norad_id})
                  </option>
                ))}
              </select>
            ) : (
              <span className="text-xs" style={{ color: '#374151' }}>No favorites yet</span>
            )}
          </div>
        )}
      </div>

      {/* Prediction range */}
      <div>
        <div
          className="text-xs uppercase tracking-wider mb-2"
          style={{ color: '#6b7280', fontFamily: 'ui-monospace, monospace' }}
        >
          Prediction Range
        </div>
        <div className="flex gap-2">
          {DAY_OPTIONS.map((d) => (
            <button
              key={d}
              onClick={() => setDays(d)}
              className="px-2 py-1 text-xs rounded transition-colors"
              style={{
                background: days === d ? 'rgba(6,182,212,0.15)' : 'rgba(31,41,55,0.5)',
                border: `1px solid ${days === d ? '#06b6d4' : 'rgba(55,65,81,0.4)'}`,
                color: days === d ? '#06b6d4' : '#6b7280',
                fontFamily: 'ui-monospace, monospace',
              }}
            >
              {d}d
            </button>
          ))}
        </div>
      </div>

      {/* Compute button */}
      <button
        onClick={compute}
        disabled={!effectiveId || !effectiveObserver || loading}
        className="w-full py-2 text-xs rounded transition-colors"
        style={{
          background:
            !effectiveId || !effectiveObserver
              ? 'rgba(31,41,55,0.4)'
              : 'rgba(6,182,212,0.2)',
          border: `1px solid ${!effectiveId || !effectiveObserver ? 'rgba(55,65,81,0.3)' : '#06b6d4'}`,
          color: !effectiveId || !effectiveObserver ? '#374151' : '#06b6d4',
          fontFamily: 'ui-monospace, monospace',
          cursor: !effectiveId || !effectiveObserver ? 'not-allowed' : 'pointer',
        }}
      >
        {loading ? 'Computing...' : 'Compute Passes'}
      </button>

      {error && (
        <div
          className="text-xs px-2 py-1.5 rounded"
          style={{ background: 'rgba(239,68,68,0.1)', border: '1px solid rgba(239,68,68,0.3)', color: '#ef4444' }}
        >
          {error}
        </div>
      )}

      {/* Results table */}
      {passes.length > 0 && (
        <div>
          <div
            className="text-xs uppercase tracking-wider mb-2"
            style={{ color: '#6b7280', fontFamily: 'ui-monospace, monospace' }}
          >
            {sorted.length} passes found
          </div>
          <div className="overflow-x-auto rounded" style={{ border: '1px solid rgba(31,41,55,0.8)' }}>
            <table className="w-full text-left" style={{ borderCollapse: 'collapse', minWidth: 520 }}>
              <thead>
                <tr style={{ borderBottom: '1px solid rgba(55,65,81,0.5)', background: 'rgba(0,0,0,0.2)' }}>
                  {['Date', 'AOS', 'LOS', 'Duration', 'Max El', 'Az AOS', 'Az LOS', 'Vis'].map((h) => (
                    <th
                      key={h}
                      className="py-1.5 px-2 text-xs"
                      style={{ color: '#4b5563', fontFamily: 'ui-monospace, monospace', fontWeight: 600, whiteSpace: 'nowrap' }}
                    >
                      {h}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {sorted.map((pass, i) => (
                  <PassRow key={i} pass={pass} />
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {passes.length === 0 && !loading && !error && effectiveId && effectiveObserver && (
        <div className="text-center text-xs py-4" style={{ color: '#374151' }}>
          Hit "Compute Passes" to predict
        </div>
      )}
    </div>
  )
}
