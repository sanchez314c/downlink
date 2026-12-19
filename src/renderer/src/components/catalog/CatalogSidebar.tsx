import { useState, useEffect } from 'react'
import { useCatalogStore } from '../../stores/catalogStore'

export default function CatalogSidebar() {
  const providers = useCatalogStore(s => s.providers)
  const activeProvider = useCatalogStore(s => s.activeProvider)
  const collections = useCatalogStore(s => s.collections)
  const searchParams = useCatalogStore(s => s.searchParams)
  const results = useCatalogStore(s => s.results)
  const isLoading = useCatalogStore(s => s.isLoading)
  const totalMatched = useCatalogStore(s => s.totalMatched)
  const setActiveProvider = useCatalogStore(s => s.setActiveProvider)
  const setSearchParams = useCatalogStore(s => s.setSearchParams)
  const search = useCatalogStore(s => s.search)
  const loadProviders = useCatalogStore(s => s.loadProviders)
  const selectItem = useCatalogStore(s => s.selectItem)
  const selectedItem = useCatalogStore(s => s.selectedItem)

  const drawnBbox = useCatalogStore(s => s.drawnBbox)
  const isDrawing = useCatalogStore(s => s.isDrawing)
  const setIsDrawing = useCatalogStore(s => s.setIsDrawing)
  const setDrawnBbox = useCatalogStore(s => s.setDrawnBbox)

  const [dateStart, setDateStart] = useState('')
  const [dateEnd, setDateEnd] = useState('')
  const [collectionFilter, setCollectionFilter] = useState('')

  useEffect(() => {
    loadProviders()
  }, []) // eslint-disable-line react-hooks/exhaustive-deps

  const handleSearch = () => {
    const params: Record<string, unknown> = {}
    if (collectionFilter) params.collections = [collectionFilter]
    if (dateStart && dateEnd) params.datetime = { start: dateStart, end: dateEnd }
    setSearchParams(params)
    search()
  }

  const setQuickDate = (days: number) => {
    const end = new Date()
    const start = new Date(end.getTime() - days * 86400000)
    setDateStart(start.toISOString().split('T')[0])
    setDateEnd(end.toISOString().split('T')[0])
  }

  return (
    <div style={{ display: 'flex', flexDirection: 'column', height: '100%', gap: 8, padding: 8 }}>
      {/* Provider selector */}
      <div>
        <label style={{ fontSize: 10, color: '#6b7280', textTransform: 'uppercase', letterSpacing: '0.05em' }}>Provider</label>
        <select
          value={activeProvider}
          onChange={e => setActiveProvider(e.target.value)}
          style={{
            width: '100%', marginTop: 4, padding: '6px 8px', borderRadius: 4,
            background: 'rgba(17,24,39,0.8)', border: '1px solid rgba(55,65,81,0.5)',
            color: '#e5e7eb', fontSize: 12, outline: 'none'
          }}
        >
          <option value="earth-search">Earth Search (Element84)</option>
          <option value="cmr-stac">NASA CMR-STAC</option>
        </select>
      </div>

      {/* Collection selector */}
      <div>
        <label style={{ fontSize: 10, color: '#6b7280', textTransform: 'uppercase', letterSpacing: '0.05em' }}>Collection</label>
        <select
          value={collectionFilter}
          onChange={e => setCollectionFilter(e.target.value)}
          style={{
            width: '100%', marginTop: 4, padding: '6px 8px', borderRadius: 4,
            background: 'rgba(17,24,39,0.8)', border: '1px solid rgba(55,65,81,0.5)',
            color: '#e5e7eb', fontSize: 12, outline: 'none'
          }}
        >
          <option value="">All Collections</option>
          {collections.map(c => (
            <option key={c.id} value={c.id}>{c.title || c.id}</option>
          ))}
        </select>
      </div>

      {/* Date range */}
      <div>
        <label style={{ fontSize: 10, color: '#6b7280', textTransform: 'uppercase', letterSpacing: '0.05em' }}>Date Range</label>
        <div style={{ display: 'flex', gap: 4, marginTop: 4 }}>
          <input type="date" value={dateStart} onChange={e => setDateStart(e.target.value)}
            style={{ flex: 1, padding: '4px 6px', borderRadius: 4, background: 'rgba(17,24,39,0.8)', border: '1px solid rgba(55,65,81,0.5)', color: '#e5e7eb', fontSize: 11 }} />
          <input type="date" value={dateEnd} onChange={e => setDateEnd(e.target.value)}
            style={{ flex: 1, padding: '4px 6px', borderRadius: 4, background: 'rgba(17,24,39,0.8)', border: '1px solid rgba(55,65,81,0.5)', color: '#e5e7eb', fontSize: 11 }} />
        </div>
        <div style={{ display: 'flex', gap: 4, marginTop: 4 }}>
          {[7, 30, 90, 365].map(d => (
            <button key={d} onClick={() => setQuickDate(d)}
              style={{ flex: 1, padding: '3px 0', borderRadius: 3, background: 'rgba(55,65,81,0.3)', border: '1px solid rgba(55,65,81,0.4)', color: '#9ca3af', fontSize: 10, cursor: 'pointer' }}>
              {d < 365 ? `${d}d` : '1y'}
            </button>
          ))}
        </div>
      </div>

      {/* Cloud cover */}
      <div>
        <label style={{ fontSize: 10, color: '#6b7280', textTransform: 'uppercase', letterSpacing: '0.05em' }}>
          Max Cloud Cover: {searchParams.maxCloudCover ?? 20}%
        </label>
        <input type="range" min={0} max={100} value={searchParams.maxCloudCover ?? 20}
          onChange={e => setSearchParams({ maxCloudCover: parseInt(e.target.value) })}
          style={{ width: '100%', marginTop: 4 }} />
      </div>

      {/* Bbox draw */}
      <div>
        <label style={{ fontSize: 10, color: '#6b7280', textTransform: 'uppercase', letterSpacing: '0.05em' }}>Area of Interest</label>
        <div style={{ display: 'flex', gap: 4, marginTop: 4 }}>
          <button
            onClick={() => setIsDrawing(!isDrawing)}
            style={{
              flex: 1, padding: '6px 0', borderRadius: 4, border: 'none', cursor: 'pointer',
              background: isDrawing ? 'rgba(6,182,212,0.3)' : 'rgba(55,65,81,0.3)',
              color: isDrawing ? '#06b6d4' : '#9ca3af', fontSize: 11,
              borderBottom: isDrawing ? '2px solid #06b6d4' : '2px solid transparent',
            }}
          >
            {isDrawing ? 'Drawing...' : 'Draw BBox'}
          </button>
          {drawnBbox && (
            <button
              onClick={() => { setDrawnBbox(null); setIsDrawing(false) }}
              style={{
                padding: '6px 10px', borderRadius: 4, border: 'none', cursor: 'pointer',
                background: 'rgba(239,68,68,0.15)', color: '#ef4444', fontSize: 11,
              }}
            >
              Clear
            </button>
          )}
        </div>
        {drawnBbox && (
          <div style={{ marginTop: 4, padding: '4px 6px', borderRadius: 3, background: 'rgba(6,182,212,0.08)', border: '1px solid rgba(6,182,212,0.15)' }}>
            <div style={{ fontSize: 9, color: '#6b7280', fontFamily: 'monospace' }}>
              {drawnBbox.south.toFixed(2)}°, {drawnBbox.west.toFixed(2)}° → {drawnBbox.north.toFixed(2)}°, {drawnBbox.east.toFixed(2)}°
            </div>
          </div>
        )}
      </div>

      {/* Search button */}
      <button onClick={handleSearch} disabled={isLoading}
        style={{
          padding: '8px 0', borderRadius: 4, border: 'none', cursor: isLoading ? 'wait' : 'pointer',
          background: isLoading ? 'rgba(6,182,212,0.2)' : 'rgba(6,182,212,0.3)',
          color: '#06b6d4', fontSize: 12, fontWeight: 500, letterSpacing: '0.05em'
        }}>
        {isLoading ? 'Searching...' : 'Search'}
        {totalMatched != null && ` (${totalMatched})`}
      </button>

      {/* Results */}
      <div style={{ flex: 1, overflow: 'auto', display: 'flex', flexDirection: 'column', gap: 4 }}>
        {results.map(item => {
          const thumb = item.assets?.thumbnail?.href || item.assets?.rendered_preview?.href || null
          return (
            <button
              key={item.id}
              onClick={() => selectItem(item)}
              style={{
                textAlign: 'left', padding: '6px 8px', borderRadius: 4, border: 'none', cursor: 'pointer',
                background: selectedItem?.id === item.id ? 'rgba(6,182,212,0.15)' : 'rgba(17,24,39,0.6)',
                borderLeft: selectedItem?.id === item.id ? '2px solid #06b6d4' : '2px solid transparent',
                color: '#e5e7eb', display: 'flex', gap: 8, alignItems: 'flex-start',
              }}
            >
              {thumb && (
                <img
                  src={thumb}
                  alt=""
                  style={{
                    width: 48, height: 48, objectFit: 'cover', borderRadius: 3, flexShrink: 0,
                    background: 'rgba(0,0,0,0.3)', border: '1px solid rgba(55,65,81,0.3)',
                  }}
                  onError={e => { (e.target as HTMLImageElement).style.display = 'none' }}
                />
              )}
              <div style={{ display: 'flex', flexDirection: 'column', gap: 2, minWidth: 0 }}>
                <span style={{ fontSize: 11, fontWeight: 500 }}>{item.collection}</span>
                <span style={{ fontSize: 10, color: '#9ca3af' }}>
                  {item.properties.datetime?.split('T')[0]}
                  {item.properties['eo:cloud_cover'] != null && ` | ${Math.round(item.properties['eo:cloud_cover']!)}% cloud`}
                </span>
                <span style={{ fontSize: 9, color: '#4b5563', fontFamily: 'monospace', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{item.id}</span>
              </div>
            </button>
          )
        })}
        {results.length === 0 && !isLoading && (
          <div style={{ padding: 16, textAlign: 'center', color: '#4b5563', fontSize: 11 }}>
            Draw a bbox on the globe and search
          </div>
        )}
      </div>
    </div>
  )
}
