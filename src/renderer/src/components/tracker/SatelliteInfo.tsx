import { useState, useEffect } from 'react'
import { useTrackingStore } from '../../stores/trackingStore.js'
import { useUiStore } from '../../stores/uiStore.js'
import { useCatalogStore } from '../../stores/catalogStore.js'
import { getCategoryColor } from '../../types/satellite.js'
import { getSatelliteDataSources, type SatelliteDataSource } from '../../lib/satellite-data-map.js'
import type { SatelliteRecord } from '../../../../preload/types.js'

function epochAge(epochMs: number | null): string {
  if (!epochMs) return '--'
  const diffMs = Date.now() - epochMs
  const hours = diffMs / 3_600_000
  if (hours < 48) return `${Math.round(hours)}h ago`
  return `${Math.round(hours / 24)}d ago`
}

function fmt(val: number | null | undefined, decimals: number, suffix = ''): string {
  if (val == null) return '--'
  return `${val.toFixed(decimals)}${suffix}`
}

interface TLESectionProps {
  sat: SatelliteRecord
}

function TLESection({ sat }: TLESectionProps) {
  const [open, setOpen] = useState(false)

  return (
    <div>
      <button
        onClick={() => setOpen((o) => !o)}
        className="flex items-center gap-1 text-xs uppercase tracking-wider w-full mb-1"
        style={{ color: '#6b7280', fontFamily: 'ui-monospace, monospace' }}
      >
        <svg
          width="10"
          height="10"
          viewBox="0 0 12 12"
          fill="currentColor"
          style={{ transform: open ? 'rotate(0deg)' : 'rotate(-90deg)', transition: 'transform 0.15s' }}
        >
          <path d="M6 8L1 3h10L6 8z" />
        </svg>
        TLE Data
      </button>
      {open && (
        <div
          className="rounded p-2 select-all cursor-text"
          style={{
            background: 'rgba(0,0,0,0.3)',
            border: '1px solid rgba(55,65,81,0.4)',
            fontFamily: 'ui-monospace, monospace',
            fontSize: 10,
            color: '#6b7280',
            lineHeight: 1.6,
            wordBreak: 'break-all',
          }}
        >
          <div>{sat.tle_line1}</div>
          <div>{sat.tle_line2}</div>
        </div>
      )}
    </div>
  )
}

interface DataRowProps {
  label: string
  value: string
}

function DataRow({ label, value }: DataRowProps) {
  return (
    <div className="flex flex-col gap-0.5">
      <span className="text-xs" style={{ color: '#4b5563', fontFamily: 'ui-monospace, monospace' }}>
        {label}
      </span>
      <span className="text-xs font-mono" style={{ color: '#e5e7eb' }}>
        {value}
      </span>
    </div>
  )
}

function AvailableDataSection({ satName }: { satName: string }) {
  const setMode = useUiStore(s => s.setMode)
  const setActiveProvider = useCatalogStore(s => s.setActiveProvider)
  const setSearchParams = useCatalogStore(s => s.setSearchParams)

  const sources = getSatelliteDataSources(satName)
  if (sources.length === 0) return null

  const handleFindData = (source: SatelliteDataSource) => {
    setActiveProvider(source.provider)
    if (source.collections.length > 0) {
      setSearchParams({ collections: source.collections })
    }
    setMode('catalog')
  }

  return (
    <div>
      <div
        className="text-xs uppercase tracking-wider mb-2"
        style={{ color: '#4b5563', fontFamily: 'ui-monospace, monospace' }}
      >
        Available Data
      </div>
      <div className="flex flex-col gap-1.5">
        {sources.map((src) => (
          <div
            key={src.label}
            className="rounded p-2"
            style={{
              background: 'rgba(6,182,212,0.05)',
              border: '1px solid rgba(6,182,212,0.15)',
            }}
          >
            <div className="flex items-center justify-between mb-1">
              <span className="text-xs font-medium" style={{ color: '#06b6d4' }}>
                {src.label}
              </span>
              <button
                onClick={() => handleFindData(src)}
                className="text-xs px-1.5 py-0.5 rounded"
                style={{
                  background: 'rgba(6,182,212,0.15)',
                  border: '1px solid rgba(6,182,212,0.3)',
                  color: '#06b6d4',
                  cursor: 'pointer',
                  fontFamily: 'ui-monospace, monospace',
                  transition: 'all 0.15s ease',
                }}
                onMouseEnter={e => {
                  e.currentTarget.style.background = 'rgba(6,182,212,0.25)'
                  e.currentTarget.style.borderColor = 'rgba(6,182,212,0.5)'
                }}
                onMouseLeave={e => {
                  e.currentTarget.style.background = 'rgba(6,182,212,0.15)'
                  e.currentTarget.style.borderColor = 'rgba(6,182,212,0.3)'
                }}
              >
                Find Data
              </button>
            </div>
            <div className="text-xs" style={{ color: '#9ca3af', lineHeight: 1.4 }}>
              {src.description}
            </div>
            <div className="flex gap-2 mt-1">
              <span className="text-xs" style={{ color: '#6b7280' }}>
                {src.dataType}
              </span>
              {src.resolution && (
                <span className="text-xs" style={{ color: '#6b7280' }}>
                  {src.resolution}
                </span>
              )}
            </div>
          </div>
        ))}
      </div>
    </div>
  )
}

export default function SatelliteInfo() {
  const selectedId = useTrackingStore((s) => s.selectedId)
  const satellites = useTrackingStore((s) => s.satellites)
  const positions = useTrackingStore((s) => s.positions)
  const favorites = useTrackingStore((s) => s.favorites)
  const toggleFavorite = useTrackingStore((s) => s.toggleFavorite)

  const [sat, setSat] = useState<SatelliteRecord | null>(null)

  useEffect(() => {
    if (selectedId == null) {
      setSat(null)
      return
    }
    const found = satellites.find((s) => s.norad_id === selectedId)
    if (found) {
      setSat(found)
    } else {
      window.api.tracking.getSatelliteById(selectedId).then((rec) => setSat(rec))
    }
  }, [selectedId, satellites])

  if (!sat) {
    return (
      <div className="flex items-center justify-center h-32">
        <span className="text-xs" style={{ color: '#374151' }}>
          Select a satellite to view details
        </span>
      </div>
    )
  }

  const pos = positions.get(sat.norad_id)
  const isFav = favorites.has(sat.norad_id)
  const catColor = getCategoryColor(sat.category)

  return (
    <div className="flex flex-col gap-3 p-3 overflow-y-auto">
      {/* Header */}
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <div className="text-sm font-semibold leading-tight truncate" style={{ color: '#06b6d4' }}>
            {sat.name}
          </div>
          <div
            className="mt-0.5 inline-flex px-1.5 py-0.5 rounded text-xs"
            style={{
              background: 'rgba(6,182,212,0.1)',
              border: '1px solid rgba(6,182,212,0.3)',
              color: '#06b6d4',
              fontFamily: 'ui-monospace, monospace',
            }}
          >
            NORAD {sat.norad_id}
          </div>
        </div>
        <button
          onClick={() => toggleFavorite(sat.norad_id)}
          className="flex-shrink-0 mt-0.5"
          style={{ color: isFav ? '#f59e0b' : '#374151' }}
          aria-label={isFav ? 'Remove favorite' : 'Add favorite'}
        >
          <svg width="16" height="16" viewBox="0 0 24 24" fill={isFav ? 'currentColor' : 'none'} stroke="currentColor" strokeWidth="2">
            <polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2" />
          </svg>
        </button>
      </div>

      {/* Orbital Data */}
      <div>
        <div
          className="text-xs uppercase tracking-wider mb-2"
          style={{ color: '#4b5563', fontFamily: 'ui-monospace, monospace' }}
        >
          Orbital Data
        </div>
        <div className="grid grid-cols-2 gap-2">
          <DataRow label="Altitude" value={pos ? `${pos.alt.toFixed(1)} km` : '--'} />
          <DataRow label="Velocity" value={pos ? `${pos.velocity.toFixed(2)} km/s` : '--'} />
          <DataRow label="Period" value={fmt(sat.period_min, 1, ' min')} />
          <DataRow label="Inclination" value={fmt(sat.inclination, 2, '°')} />
          <DataRow label="Eccentricity" value={fmt(sat.eccentricity, 6)} />
          <DataRow label="Epoch Age" value={epochAge(sat.epoch_ms)} />
        </div>
      </div>

      {/* Position */}
      {pos && (
        <div>
          <div
            className="text-xs uppercase tracking-wider mb-2"
            style={{ color: '#4b5563', fontFamily: 'ui-monospace, monospace' }}
          >
            Position
          </div>
          <div className="grid grid-cols-2 gap-2">
            <DataRow label="Latitude" value={`${pos.lat.toFixed(4)}°`} />
            <DataRow label="Longitude" value={`${pos.lon.toFixed(4)}°`} />
          </div>
        </div>
      )}

      {/* Identity */}
      <div>
        <div
          className="text-xs uppercase tracking-wider mb-2"
          style={{ color: '#4b5563', fontFamily: 'ui-monospace, monospace' }}
        >
          Identity
        </div>
        <div className="flex flex-col gap-2">
          <DataRow
            label="Intl. Designator"
            value={sat.intl_designator ?? '--'}
          />
          <div className="flex flex-col gap-0.5">
            <span className="text-xs" style={{ color: '#4b5563', fontFamily: 'ui-monospace, monospace' }}>
              Category
            </span>
            <span className="flex items-center gap-1.5">
              <span
                className="rounded-full flex-shrink-0"
                style={{ width: 8, height: 8, background: catColor }}
              />
              <span className="text-xs" style={{ color: '#e5e7eb' }}>
                {sat.category}
              </span>
            </span>
          </div>
        </div>
      </div>

      {/* Available Data */}
      <AvailableDataSection satName={sat.name} />

      {/* TLE */}
      <TLESection sat={sat} />
    </div>
  )
}
