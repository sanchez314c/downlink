import { useEffect } from 'react'
import { useWeatherStore } from '../../stores/weatherStore'
import type { GibsCategory } from '../../types/weather'

const CATEGORIES: { id: GibsCategory; label: string }[] = [
  { id: 'atmosphere', label: 'Atmosphere' },
  { id: 'ocean', label: 'Ocean' },
  { id: 'land', label: 'Land' },
  { id: 'cryosphere', label: 'Cryosphere' },
  { id: 'fires', label: 'Fires' },
]

export default function WeatherSidebar() {
  const gibsLayers = useWeatherStore(s => s.gibsLayers)
  const activeLayers = useWeatherStore(s => s.activeLayers)
  const favorites = useWeatherStore(s => s.favorites)
  const selectedDate = useWeatherStore(s => s.selectedDate)
  const categoryFilter = useWeatherStore(s => s.categoryFilter)
  const isLoadingLayers = useWeatherStore(s => s.isLoadingLayers)

  const loadGibsLayers = useWeatherStore(s => s.loadGibsLayers)
  const loadFavorites = useWeatherStore(s => s.loadFavorites)
  const toggleLayer = useWeatherStore(s => s.toggleLayer)
  const setSelectedDate = useWeatherStore(s => s.setSelectedDate)
  const setCategoryFilter = useWeatherStore(s => s.setCategoryFilter)
  const toggleFavorite = useWeatherStore(s => s.toggleFavorite)
  const getFilteredLayers = useWeatherStore(s => s.getFilteredLayers)

  useEffect(() => {
    loadGibsLayers()
    loadFavorites()
  }, []) // eslint-disable-line react-hooks/exhaustive-deps

  const filteredLayers = getFilteredLayers()
  const activeLayerIds = new Set(activeLayers.map(l => l.layerId))
  const favoriteIds = new Set(favorites.map(f => f.id))

  const setToday = () => setSelectedDate(new Date().toISOString().split('T')[0])
  const shiftDate = (days: number) => {
    const d = new Date(selectedDate)
    d.setDate(d.getDate() + days)
    setSelectedDate(d.toISOString().split('T')[0])
  }

  return (
    <div style={{ display: 'flex', flexDirection: 'column', height: '100%', gap: 8, padding: 8 }}>
      {/* Date picker */}
      <div>
        <label style={{ fontSize: 10, color: '#6b7280', textTransform: 'uppercase', letterSpacing: '0.05em' }}>Date</label>
        <div style={{ display: 'flex', gap: 4, marginTop: 4 }}>
          <button onClick={() => shiftDate(-1)} style={{ padding: '4px 8px', borderRadius: 3, background: 'rgba(55,65,81,0.3)', border: '1px solid rgba(55,65,81,0.4)', color: '#9ca3af', cursor: 'pointer', fontSize: 12 }}>←</button>
          <input type="date" value={selectedDate} onChange={e => setSelectedDate(e.target.value)}
            style={{ flex: 1, padding: '4px 6px', borderRadius: 4, background: 'rgba(17,24,39,0.8)', border: '1px solid rgba(55,65,81,0.5)', color: '#e5e7eb', fontSize: 11 }} />
          <button onClick={() => shiftDate(1)} style={{ padding: '4px 8px', borderRadius: 3, background: 'rgba(55,65,81,0.3)', border: '1px solid rgba(55,65,81,0.4)', color: '#9ca3af', cursor: 'pointer', fontSize: 12 }}>→</button>
          <button onClick={setToday} style={{ padding: '4px 8px', borderRadius: 3, background: 'rgba(6,182,212,0.2)', border: 'none', color: '#06b6d4', cursor: 'pointer', fontSize: 10 }}>Today</button>
        </div>
      </div>

      {/* Favorites */}
      {favorites.length > 0 && (
        <div>
          <label style={{ fontSize: 10, color: '#06b6d4', textTransform: 'uppercase', letterSpacing: '0.05em' }}>Favorites</label>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 2, marginTop: 4 }}>
            {favorites.map(fav => (
              <div key={fav.id} style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '4px 6px', borderRadius: 3, background: activeLayerIds.has(fav.id) ? 'rgba(6,182,212,0.1)' : 'rgba(17,24,39,0.3)' }}>
                <button onClick={() => toggleLayer(fav)} style={{ background: 'none', border: 'none', color: activeLayerIds.has(fav.id) ? '#06b6d4' : '#6b7280', cursor: 'pointer', fontSize: 11, textAlign: 'left', flex: 1 }}>
                  {activeLayerIds.has(fav.id) ? '● ' : '○ '}{fav.title}
                </button>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Category filter */}
      <div>
        <label style={{ fontSize: 10, color: '#6b7280', textTransform: 'uppercase', letterSpacing: '0.05em' }}>Category</label>
        <div style={{ display: 'flex', gap: 3, marginTop: 4, flexWrap: 'wrap' }}>
          <button onClick={() => setCategoryFilter(null)}
            style={{ padding: '3px 8px', borderRadius: 3, border: 'none', cursor: 'pointer', background: !categoryFilter ? 'rgba(6,182,212,0.25)' : 'rgba(55,65,81,0.2)', color: !categoryFilter ? '#06b6d4' : '#9ca3af', fontSize: 10 }}>
            All
          </button>
          {CATEGORIES.map(cat => (
            <button key={cat.id} onClick={() => setCategoryFilter(cat.id)}
              style={{ padding: '3px 8px', borderRadius: 3, border: 'none', cursor: 'pointer', background: categoryFilter === cat.id ? 'rgba(6,182,212,0.25)' : 'rgba(55,65,81,0.2)', color: categoryFilter === cat.id ? '#06b6d4' : '#9ca3af', fontSize: 10 }}>
              {cat.label}
            </button>
          ))}
        </div>
      </div>

      {/* Layer list */}
      <div style={{ flex: 1, overflow: 'auto', display: 'flex', flexDirection: 'column', gap: 2 }}>
        {isLoadingLayers ? (
          <div style={{ padding: 16, textAlign: 'center', color: '#4b5563', fontSize: 11 }}>Loading layers...</div>
        ) : (
          filteredLayers.map(layer => (
            <div key={layer.id} style={{
              display: 'flex', alignItems: 'center', gap: 6, padding: '5px 6px', borderRadius: 3,
              background: activeLayerIds.has(layer.id) ? 'rgba(6,182,212,0.1)' : 'transparent'
            }}>
              <button onClick={() => toggleLayer(layer)}
                style={{ background: 'none', border: 'none', color: activeLayerIds.has(layer.id) ? '#06b6d4' : '#4b5563', cursor: 'pointer', fontSize: 12, flexShrink: 0 }}>
                {activeLayerIds.has(layer.id) ? '●' : '○'}
              </button>
              <span style={{ fontSize: 11, color: '#d1d5db', flex: 1, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                {layer.title}
              </span>
              <button onClick={() => toggleFavorite(layer)}
                style={{ background: 'none', border: 'none', color: favoriteIds.has(layer.id) ? '#eab308' : '#374151', cursor: 'pointer', fontSize: 11, flexShrink: 0 }}>
                ★
              </button>
            </div>
          ))
        )}
      </div>

      {/* Active layer count */}
      <div style={{ fontSize: 10, color: '#6b7280', textAlign: 'center', padding: 4 }}>
        {activeLayers.length} active layer{activeLayers.length !== 1 ? 's' : ''}
        {' | '}{gibsLayers.length} available
      </div>
    </div>
  )
}
