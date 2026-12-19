import { useMemo } from 'react'
import { useTrackingStore } from '../../stores/trackingStore.js'
import { SATELLITE_CATEGORIES, getCategoryColor } from '../../types/satellite.js'

export default function SatelliteList() {
  const satellites = useTrackingStore((s) => s.satellites)
  const positions = useTrackingStore((s) => s.positions)
  const selectedId = useTrackingStore((s) => s.selectedId)
  const activeCategories = useTrackingStore((s) => s.activeCategories)
  const searchQuery = useTrackingStore((s) => s.searchQuery)
  const favorites = useTrackingStore((s) => s.favorites)
  const isLoading = useTrackingStore((s) => s.isLoading)
  const selectSatellite = useTrackingStore((s) => s.selectSatellite)
  const toggleFavorite = useTrackingStore((s) => s.toggleFavorite)
  const toggleCategory = useTrackingStore((s) => s.toggleCategory)
  const setSearch = useTrackingStore((s) => s.setSearch)

  const filtered = useMemo(() => {
    const q = searchQuery.toLowerCase()
    return satellites.filter((s) => {
      if (!activeCategories.has(s.category)) return false
      if (q && !s.name.toLowerCase().includes(q) && !String(s.norad_id).includes(q)) return false
      return true
    })
  }, [satellites, activeCategories, searchQuery])

  return (
    <div className="flex flex-col h-full" style={{ background: 'rgba(17,24,39,0.5)' }}>
      {/* Search */}
      <div className="px-2 pt-2 pb-1 flex-shrink-0">
        <div className="relative">
          <span
            className="absolute left-2 top-1/2 -translate-y-1/2"
            style={{ color: '#4b5563' }}
            aria-hidden="true"
          >
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              <circle cx="11" cy="11" r="8" />
              <line x1="21" y1="21" x2="16.65" y2="16.65" />
            </svg>
          </span>
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search satellites..."
            className="w-full pl-7 pr-7 py-1.5 text-xs rounded"
            style={{
              background: 'rgba(31,41,55,0.8)',
              border: '1px solid rgba(55,65,81,0.6)',
              color: '#e5e7eb',
              outline: 'none',
              fontFamily: 'ui-monospace, monospace',
            }}
          />
          {searchQuery && (
            <button
              onClick={() => setSearch('')}
              className="absolute right-2 top-1/2 -translate-y-1/2"
              style={{ color: '#4b5563' }}
              aria-label="Clear search"
            >
              <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5">
                <line x1="18" y1="6" x2="6" y2="18" />
                <line x1="6" y1="6" x2="18" y2="18" />
              </svg>
            </button>
          )}
        </div>
      </div>

      {/* Category filter chips */}
      <div className="px-2 pb-2 flex flex-wrap gap-1 flex-shrink-0">
        {SATELLITE_CATEGORIES.map((cat) => {
          const active = activeCategories.has(cat.id)
          return (
            <button
              key={cat.id}
              onClick={() => toggleCategory(cat.id)}
              className="flex items-center gap-1 px-1.5 py-0.5 rounded text-xs transition-all"
              style={{
                background: active ? `${cat.color}22` : 'rgba(31,41,55,0.5)',
                border: `1px solid ${active ? cat.color + '66' : 'rgba(55,65,81,0.4)'}`,
                color: active ? cat.color : '#6b7280',
                fontFamily: 'ui-monospace, monospace',
              }}
              title={cat.label}
            >
              <span
                className="rounded-full flex-shrink-0"
                style={{
                  width: 6,
                  height: 6,
                  background: active ? cat.color : '#4b5563',
                }}
              />
              <span className="hidden sm:inline truncate max-w-[70px]">{cat.label}</span>
            </button>
          )
        })}
      </div>

      {/* Count */}
      <div
        className="px-3 pb-1 text-xs flex-shrink-0"
        style={{ color: '#4b5563', fontFamily: 'ui-monospace, monospace' }}
      >
        Showing {filtered.length} of {satellites.length}
      </div>

      {/* List */}
      <div className="flex-1 overflow-y-auto">
        {isLoading && (
          <div className="flex items-center justify-center h-20">
            <span className="text-xs" style={{ color: '#4b5563' }}>Loading satellites...</span>
          </div>
        )}
        {!isLoading && filtered.length === 0 && (
          <div className="flex items-center justify-center h-20">
            <span className="text-xs" style={{ color: '#4b5563' }}>No satellites match filters</span>
          </div>
        )}
        {!isLoading &&
          filtered.map((sat) => {
            const isSelected = sat.norad_id === selectedId
            const isFav = favorites.has(sat.norad_id)
            const pos = positions.get(sat.norad_id)
            const catColor = getCategoryColor(sat.category)

            return (
              <div
                key={sat.norad_id}
                role="button"
                tabIndex={0}
                onClick={() => selectSatellite(sat.norad_id)}
                onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') selectSatellite(sat.norad_id) }}
                className="w-full text-left px-2 py-1.5 flex items-center gap-2 group transition-colors cursor-pointer"
                style={{
                  background: isSelected ? 'rgba(6,182,212,0.08)' : 'transparent',
                  borderLeft: isSelected ? '2px solid #06b6d4' : '2px solid transparent',
                  borderBottom: '1px solid rgba(31,41,55,0.4)',
                }}
              >
                {/* Category dot */}
                <span
                  className="rounded-full flex-shrink-0"
                  style={{ width: 7, height: 7, background: catColor, marginLeft: isSelected ? 0 : 0 }}
                />

                {/* Name + ID */}
                <div className="flex-1 min-w-0">
                  <div
                    className="text-xs truncate leading-tight"
                    style={{ color: isSelected ? '#06b6d4' : '#e5e7eb' }}
                  >
                    {sat.name}
                  </div>
                  <div
                    className="text-xs leading-tight"
                    style={{ color: '#4b5563', fontFamily: 'ui-monospace, monospace' }}
                  >
                    {sat.norad_id}
                    {pos ? (
                      <span style={{ color: '#374151' }}>
                        {' '}· {pos.alt.toFixed(0)} km
                      </span>
                    ) : null}
                  </div>
                </div>

                {/* Favorite */}
                <button
                  onClick={(e) => {
                    e.stopPropagation()
                    toggleFavorite(sat.norad_id)
                  }}
                  className="flex-shrink-0 opacity-0 group-hover:opacity-100 transition-opacity"
                  style={{
                    color: isFav ? '#f59e0b' : '#4b5563',
                    opacity: isFav ? 1 : undefined,
                  }}
                  aria-label={isFav ? 'Remove favorite' : 'Add favorite'}
                >
                  <svg width="13" height="13" viewBox="0 0 24 24" fill={isFav ? 'currentColor' : 'none'} stroke="currentColor" strokeWidth="2">
                    <polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2" />
                  </svg>
                </button>
              </div>
            )
          })}
      </div>
    </div>
  )
}
