import { useTrackingStore } from '../../stores/trackingStore.js'
import { SATELLITE_CATEGORIES } from '../../types/satellite.js'

export default function CategoryTree() {
  const categories = useTrackingStore((s) => s.categories)
  const activeCategories = useTrackingStore((s) => s.activeCategories)
  const toggleCategory = useTrackingStore((s) => s.toggleCategory)
  const setAllCategories = useTrackingStore((s) => s.setAllCategories)

  const totalCats = SATELLITE_CATEGORIES.length
  const activeCatCount = SATELLITE_CATEGORIES.filter((c) => activeCategories.has(c.id)).length
  const allActive = activeCatCount === totalCats

  function getCount(catId: string): number {
    return categories.find((c) => c.category === catId)?.count ?? 0
  }

  return (
    <div className="flex flex-col" style={{ background: 'rgba(17,24,39,0.5)' }}>
      {/* Header row */}
      <div
        className="flex items-center justify-between px-3 py-2 border-b"
        style={{ borderColor: 'rgba(55,65,81,0.4)' }}
      >
        <span
          className="text-xs uppercase tracking-widest"
          style={{ color: '#6b7280', fontFamily: 'ui-monospace, monospace' }}
        >
          Categories
        </span>
        <button
          onClick={() => setAllCategories(!allActive)}
          className="text-xs px-2 py-0.5 rounded transition-colors"
          style={{
            color: allActive ? '#06b6d4' : '#4b5563',
            border: `1px solid ${allActive ? 'rgba(6,182,212,0.3)' : 'rgba(55,65,81,0.4)'}`,
            background: allActive ? 'rgba(6,182,212,0.08)' : 'transparent',
            fontFamily: 'ui-monospace, monospace',
          }}
        >
          {allActive ? 'Deselect All' : 'Select All'}
        </button>
      </div>

      {/* Category rows */}
      <div className="py-1">
        {SATELLITE_CATEGORIES.map((cat) => {
          const active = activeCategories.has(cat.id)
          const count = getCount(cat.id)

          return (
            <div
              key={cat.id}
              className="flex items-center gap-2 px-3 py-1.5 group transition-colors"
              style={{
                background: active ? `${cat.color}08` : 'transparent',
                borderLeft: `2px solid ${active ? cat.color : 'transparent'}`,
              }}
            >
              {/* Color dot */}
              <span
                className="rounded-full flex-shrink-0"
                style={{ width: 8, height: 8, background: active ? cat.color : '#374151' }}
              />

              {/* Label */}
              <span
                className="flex-1 text-xs truncate"
                style={{
                  color: active ? '#d1d5db' : '#4b5563',
                  fontFamily: 'ui-monospace, monospace',
                }}
              >
                {cat.label}
              </span>

              {/* Count badge */}
              {count > 0 && (
                <span
                  className="text-xs px-1 rounded"
                  style={{
                    color: active ? '#6b7280' : '#374151',
                    background: 'rgba(31,41,55,0.6)',
                    fontFamily: 'ui-monospace, monospace',
                    minWidth: 24,
                    textAlign: 'right',
                  }}
                >
                  {count}
                </span>
              )}

              {/* Eye toggle */}
              <button
                onClick={() => toggleCategory(cat.id)}
                className="flex-shrink-0 opacity-50 group-hover:opacity-100 transition-opacity"
                style={{ color: active ? '#06b6d4' : '#4b5563' }}
                aria-label={active ? `Hide ${cat.label}` : `Show ${cat.label}`}
              >
                {active ? (
                  <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                    <path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z" />
                    <circle cx="12" cy="12" r="3" />
                  </svg>
                ) : (
                  <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                    <path d="M17.94 17.94A10.07 10.07 0 0 1 12 20c-7 0-11-8-11-8a18.45 18.45 0 0 1 5.06-5.94M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 8 11 8a18.5 18.5 0 0 1-2.16 3.19m-6.72-1.07a3 3 0 1 1-4.24-4.24" />
                    <line x1="1" y1="1" x2="23" y2="23" />
                  </svg>
                )}
              </button>
            </div>
          )
        })}
      </div>
    </div>
  )
}
