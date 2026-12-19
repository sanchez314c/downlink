import { useWeatherStore } from '../../stores/weatherStore'

export default function WeatherDetail() {
  const gibsLayers = useWeatherStore(s => s.gibsLayers)
  const activeLayers = useWeatherStore(s => s.activeLayers)
  const selectedLayerId = useWeatherStore(s => s.selectedLayerId)
  const fireHotspots = useWeatherStore(s => s.fireHotspots)
  const alertZones = useWeatherStore(s => s.alertZones)
  const setLayerOpacity = useWeatherStore(s => s.setLayerOpacity)
  const removeActiveLayer = useWeatherStore(s => s.removeActiveLayer)
  const loadFireHotspots = useWeatherStore(s => s.loadFireHotspots)
  const fireTimeFilter = useWeatherStore(s => s.fireTimeFilter)
  const setFireTimeFilter = useWeatherStore(s => s.setFireTimeFilter)
  const isLoadingFires = useWeatherStore(s => s.isLoadingFires)

  const selectedLayer = gibsLayers.find(l => l.id === selectedLayerId)

  return (
    <div style={{ padding: 12, display: 'flex', flexDirection: 'column', gap: 10, overflow: 'auto', height: '100%' }}>
      {/* Active layers control */}
      <div>
        <h3 style={{ margin: 0, fontSize: 12, color: '#e5e7eb', fontWeight: 600 }}>Active Layers</h3>
        {activeLayers.length === 0 ? (
          <div style={{ fontSize: 11, color: '#4b5563', marginTop: 4 }}>No layers active</div>
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 4, marginTop: 4 }}>
            {activeLayers.map(al => {
              const layer = gibsLayers.find(l => l.id === al.layerId)
              return (
                <div key={al.layerId} style={{ padding: '6px 8px', borderRadius: 4, background: 'rgba(17,24,39,0.5)', border: '1px solid rgba(55,65,81,0.3)' }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                    <span style={{ fontSize: 11, color: '#d1d5db' }}>{layer?.title || al.layerId}</span>
                    <button onClick={() => removeActiveLayer(al.layerId)}
                      style={{ background: 'none', border: 'none', color: '#4b5563', cursor: 'pointer', fontSize: 14 }}>×</button>
                  </div>
                  <div style={{ marginTop: 4 }}>
                    <span style={{ fontSize: 9, color: '#6b7280' }}>Opacity: {Math.round(al.opacity * 100)}%</span>
                    <input type="range" min={0} max={100} value={al.opacity * 100}
                      onChange={e => setLayerOpacity(al.layerId, parseInt(e.target.value) / 100)}
                      style={{ width: '100%' }} />
                  </div>
                </div>
              )
            })}
          </div>
        )}
      </div>

      {/* Fire hotspots */}
      <div>
        <h3 style={{ margin: 0, fontSize: 12, color: '#ef4444', fontWeight: 600 }}>Fire Hotspots</h3>
        <div style={{ display: 'flex', gap: 4, marginTop: 4 }}>
          {(['1d', '2d', '7d'] as const).map(f => (
            <button key={f} onClick={() => setFireTimeFilter(f)}
              style={{
                flex: 1, padding: '4px 0', borderRadius: 3, border: 'none', cursor: 'pointer',
                background: fireTimeFilter === f ? 'rgba(239,68,68,0.2)' : 'rgba(55,65,81,0.2)',
                color: fireTimeFilter === f ? '#ef4444' : '#9ca3af', fontSize: 10
              }}>
              {f === '1d' ? '24h' : f === '2d' ? '48h' : '7 days'}
            </button>
          ))}
        </div>
        <button onClick={() => loadFireHotspots('-180,-90,180,90')}
          disabled={isLoadingFires}
          style={{
            width: '100%', marginTop: 4, padding: '6px 0', borderRadius: 4, border: 'none', cursor: 'pointer',
            background: 'rgba(239,68,68,0.2)', color: '#ef4444', fontSize: 11
          }}>
          {isLoadingFires ? 'Loading...' : `Load Fires (${fireHotspots.length} active)`}
        </button>
      </div>

      {/* Selected layer info */}
      {selectedLayer && (
        <div>
          <h3 style={{ margin: 0, fontSize: 12, color: '#e5e7eb', fontWeight: 600 }}>Layer Info</h3>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 4, marginTop: 4 }}>
            {[
              ['Category', selectedLayer.category],
              ['Format', selectedLayer.format],
              ['Resolution', selectedLayer.resolution],
              ['Matrix Set', selectedLayer.tileMatrixSet],
            ].map(([label, value]) => (
              <div key={label} style={{ padding: '4px 6px', background: 'rgba(17,24,39,0.5)', borderRadius: 3 }}>
                <div style={{ fontSize: 9, color: '#6b7280', textTransform: 'uppercase' }}>{label}</div>
                <div style={{ fontSize: 11, color: '#d1d5db' }}>{value}</div>
              </div>
            ))}
          </div>
          {selectedLayer.description && (
            <p style={{ fontSize: 11, color: '#9ca3af', marginTop: 4 }}>{selectedLayer.description}</p>
          )}
        </div>
      )}

      {/* Alert zones */}
      <div>
        <h3 style={{ margin: 0, fontSize: 12, color: '#e5e7eb', fontWeight: 600 }}>Alert Zones ({alertZones.length})</h3>
        {alertZones.map(zone => (
          <div key={zone.id} style={{ padding: '4px 6px', borderRadius: 3, background: 'rgba(17,24,39,0.4)', marginTop: 3 }}>
            <div style={{ fontSize: 11, color: '#d1d5db' }}>{zone.name}</div>
            <div style={{ fontSize: 9, color: '#6b7280', fontFamily: 'monospace' }}>{zone.bbox}</div>
          </div>
        ))}
      </div>
    </div>
  )
}
