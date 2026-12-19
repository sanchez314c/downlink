import { useState, useEffect } from 'react'
import { useSettingsStore } from '../../stores/settingsStore.js'
import { useTrackingStore } from '../../stores/trackingStore.js'
import type { ObserverLocation } from '../../../../preload/types.js'

interface SettingsPanelProps {
  open: boolean
  onClose: () => void
}

function formatTs(ts: number | null): string {
  if (!ts) return 'Never'
  const diff = Date.now() - ts
  const hours = Math.floor(diff / 3_600_000)
  const mins = Math.floor((diff % 3_600_000) / 60_000)
  if (hours === 0) return `${mins}m ago`
  if (hours < 24) return `${hours}h ${mins}m ago`
  return new Date(ts).toLocaleDateString()
}

export default function SettingsPanel({ open, onClose }: SettingsPanelProps) {
  const observerLocation = useSettingsStore((s) => s.observerLocation)
  const units = useSettingsStore((s) => s.units)
  const setObserverLocation = useSettingsStore((s) => s.setObserverLocation)
  const setUnits = useSettingsStore((s) => s.setUnits)

  const tleLastUpdated = useTrackingStore((s) => s.tleLastUpdated)
  const isLoading = useTrackingStore((s) => s.isLoading)
  const loadSatellites = useTrackingStore((s) => s.loadSatellites)

  const [locForm, setLocForm] = useState<ObserverLocation>(
    observerLocation ?? { lat: 0, lon: 0, alt: 0 }
  )
  const [locSaved, setLocSaved] = useState(false)
  const [geoLoading, setGeoLoading] = useState(false)

  useEffect(() => {
    if (observerLocation) {
      setLocForm(observerLocation)
    }
  }, [observerLocation])

  if (!open) return null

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
      setLocForm({ lat: data.lat, lon: data.lon, alt: 0 })
    } catch {
      // silently fail
    } finally {
      setGeoLoading(false)
    }
  }

  return (
    <>
      {/* Backdrop */}
      <div
        className="fixed inset-0 z-50"
        style={{ background: 'rgba(0,0,0,0.6)', backdropFilter: 'blur(4px)' }}
        onClick={onClose}
      />

      {/* Panel */}
      <div
        className="fixed top-1/2 left-1/2 z-50 rounded-xl overflow-hidden flex flex-col"
        style={{
          transform: 'translate(-50%, -50%)',
          width: 480,
          maxHeight: '80vh',
          background: 'rgba(17,24,39,0.95)',
          border: '1px solid rgba(55,65,81,0.5)',
          backdropFilter: 'blur(24px)',
          WebkitBackdropFilter: 'blur(24px)',
          boxShadow: '0 25px 50px rgba(0,0,0,0.7)',
        }}
      >
        {/* Header */}
        <div
          className="flex items-center justify-between px-5 py-3 border-b flex-shrink-0"
          style={{ borderColor: 'rgba(55,65,81,0.4)' }}
        >
          <div className="flex items-center gap-2">
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="#06b6d4" strokeWidth="2">
              <circle cx="12" cy="12" r="3" />
              <path d="M19.07 4.93a10 10 0 0 1 0 14.14M4.93 4.93a10 10 0 0 0 0 14.14" />
              <path d="M15.54 8.46a5 5 0 0 1 0 7.07M8.46 8.46a5 5 0 0 0 0 7.07" />
            </svg>
            <span
              className="text-sm font-semibold"
              style={{ color: '#e5e7eb', fontFamily: 'ui-monospace, monospace' }}
            >
              Settings
            </span>
          </div>
          <button
            onClick={onClose}
            className="rounded p-1 transition-colors hover:bg-gray-700/60"
            style={{ color: '#6b7280' }}
            aria-label="Close settings"
          >
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              <line x1="18" y1="6" x2="6" y2="18" />
              <line x1="6" y1="6" x2="18" y2="18" />
            </svg>
          </button>
        </div>

        {/* Content */}
        <div className="flex-1 overflow-y-auto px-5 py-4 flex flex-col gap-6">
          {/* Observer Location */}
          <section>
            <div
              className="text-xs uppercase tracking-wider mb-3"
              style={{ color: '#6b7280', fontFamily: 'ui-monospace, monospace' }}
            >
              Observer Location
            </div>
            <div className="grid grid-cols-3 gap-3 mb-3">
              {(['lat', 'lon', 'alt'] as const).map((field) => (
                <div key={field} className="flex flex-col gap-1">
                  <label
                    className="text-xs"
                    style={{ color: '#4b5563', fontFamily: 'ui-monospace, monospace' }}
                  >
                    {field === 'lat' ? 'Latitude' : field === 'lon' ? 'Longitude' : 'Altitude (m)'}
                  </label>
                  <input
                    type="number"
                    value={locForm[field]}
                    onChange={(e) =>
                      setLocForm((prev) => ({ ...prev, [field]: parseFloat(e.target.value) || 0 }))
                    }
                    step={field === 'alt' ? 1 : 0.0001}
                    className="w-full px-2 py-1.5 text-xs rounded"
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
                className="px-3 py-1.5 text-xs rounded transition-colors"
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
                className="px-3 py-1.5 text-xs rounded transition-colors"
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
          </section>

          {/* Divider */}
          <div style={{ borderTop: '1px solid rgba(55,65,81,0.3)' }} />

          {/* Units */}
          <section>
            <div
              className="text-xs uppercase tracking-wider mb-3"
              style={{ color: '#6b7280', fontFamily: 'ui-monospace, monospace' }}
            >
              Units
            </div>
            <div className="flex gap-2">
              {(['metric', 'imperial'] as const).map((u) => (
                <button
                  key={u}
                  onClick={() => setUnits(u)}
                  className="px-4 py-1.5 text-xs rounded transition-colors capitalize"
                  style={{
                    background: units === u ? 'rgba(6,182,212,0.15)' : 'rgba(31,41,55,0.5)',
                    border: `1px solid ${units === u ? '#06b6d4' : 'rgba(55,65,81,0.4)'}`,
                    color: units === u ? '#06b6d4' : '#6b7280',
                    fontFamily: 'ui-monospace, monospace',
                  }}
                >
                  {u}
                </button>
              ))}
            </div>
          </section>

          {/* Divider */}
          <div style={{ borderTop: '1px solid rgba(55,65,81,0.3)' }} />

          {/* TLE Refresh */}
          <section>
            <div
              className="text-xs uppercase tracking-wider mb-3"
              style={{ color: '#6b7280', fontFamily: 'ui-monospace, monospace' }}
            >
              TLE Data
            </div>
            <div className="flex items-center justify-between">
              <div className="flex flex-col gap-0.5">
                <span className="text-xs" style={{ color: '#4b5563', fontFamily: 'ui-monospace, monospace' }}>
                  Last updated
                </span>
                <span className="text-xs" style={{ color: '#9ca3af', fontFamily: 'ui-monospace, monospace' }}>
                  {formatTs(tleLastUpdated)}
                </span>
              </div>
              <button
                onClick={loadSatellites}
                disabled={isLoading}
                className="px-3 py-1.5 text-xs rounded transition-colors"
                style={{
                  background: isLoading ? 'rgba(31,41,55,0.4)' : 'rgba(6,182,212,0.15)',
                  border: `1px solid ${isLoading ? 'rgba(55,65,81,0.3)' : '#06b6d4'}`,
                  color: isLoading ? '#374151' : '#06b6d4',
                  fontFamily: 'ui-monospace, monospace',
                  cursor: isLoading ? 'not-allowed' : 'pointer',
                }}
              >
                {isLoading ? 'Refreshing...' : 'Refresh Now'}
              </button>
            </div>
          </section>

          {/* Divider */}
          <div style={{ borderTop: '1px solid rgba(55,65,81,0.3)' }} />

          {/* About */}
          <section>
            <div
              className="text-xs uppercase tracking-wider mb-3"
              style={{ color: '#6b7280', fontFamily: 'ui-monospace, monospace' }}
            >
              About
            </div>
            <div className="flex flex-col gap-1">
              <div className="flex items-center gap-2">
                <span
                  className="text-sm font-semibold"
                  style={{ color: '#06b6d4', fontFamily: 'ui-monospace, monospace' }}
                >
                  Downlink
                </span>
                <span
                  className="text-xs px-1.5 py-0.5 rounded"
                  style={{
                    background: 'rgba(6,182,212,0.1)',
                    border: '1px solid rgba(6,182,212,0.25)',
                    color: '#4b5563',
                    fontFamily: 'ui-monospace, monospace',
                  }}
                >
                  v0.1.0
                </span>
              </div>
              <span className="text-xs" style={{ color: '#374151' }}>
                Unified Satellite Operations Platform
              </span>
            </div>
          </section>
        </div>
      </div>
    </>
  )
}
