import { useState } from 'react'
import { useImageryStore } from '../../stores/imageryStore'
import { BAND_PRESETS } from '../../types/imagery'

export default function ImageryControls() {
  const layers = useImageryStore(s => s.layers)
  const selectedLayerId = useImageryStore(s => s.selectedLayerId)
  const isLoadingCog = useImageryStore(s => s.isLoadingCog)
  const addLayer = useImageryStore(s => s.addLayer)
  const removeLayer = useImageryStore(s => s.removeLayer)
  const selectLayer = useImageryStore(s => s.selectLayer)
  const toggleLayerVisibility = useImageryStore(s => s.toggleLayerVisibility)
  const setLayerOpacity = useImageryStore(s => s.setLayerOpacity)
  const setLayerBands = useImageryStore(s => s.setLayerBands)

  const [cogUrl, setCogUrl] = useState('')

  const handleAddLayer = () => {
    if (!cogUrl.trim()) return
    addLayer(cogUrl.trim())
    setCogUrl('')
  }

  const selectedLayer = layers.find(l => l.id === selectedLayerId)

  return (
    <div style={{ display: 'flex', flexDirection: 'column', height: '100%', gap: 8, padding: 8 }}>
      {/* Add layer */}
      <div>
        <label style={{ fontSize: 10, color: '#6b7280', textTransform: 'uppercase', letterSpacing: '0.05em' }}>Add COG Layer</label>
        <div style={{ display: 'flex', gap: 4, marginTop: 4 }}>
          <input
            type="text" value={cogUrl} onChange={e => setCogUrl(e.target.value)}
            placeholder="https://...tif"
            onKeyDown={e => e.key === 'Enter' && handleAddLayer()}
            style={{
              flex: 1, padding: '6px 8px', borderRadius: 4,
              background: 'rgba(17,24,39,0.8)', border: '1px solid rgba(55,65,81,0.5)',
              color: '#e5e7eb', fontSize: 11, outline: 'none'
            }}
          />
          <button onClick={handleAddLayer} disabled={isLoadingCog}
            style={{
              padding: '6px 10px', borderRadius: 4, border: 'none', cursor: 'pointer',
              background: 'rgba(6,182,212,0.3)', color: '#06b6d4', fontSize: 11
            }}>
            {isLoadingCog ? '...' : '+'}
          </button>
        </div>
      </div>

      {/* Layer list */}
      <div>
        <label style={{ fontSize: 10, color: '#6b7280', textTransform: 'uppercase', letterSpacing: '0.05em' }}>
          Layers ({layers.length})
        </label>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 3, marginTop: 4 }}>
          {layers.map(layer => (
            <div key={layer.id}
              onClick={() => selectLayer(layer.id)}
              style={{
                padding: '6px 8px', borderRadius: 4, cursor: 'pointer',
                background: selectedLayerId === layer.id ? 'rgba(6,182,212,0.15)' : 'rgba(17,24,39,0.5)',
                borderLeft: selectedLayerId === layer.id ? '2px solid #06b6d4' : '2px solid transparent',
                display: 'flex', alignItems: 'center', justifyContent: 'space-between'
              }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                <button onClick={e => { e.stopPropagation(); toggleLayerVisibility(layer.id) }}
                  style={{ background: 'none', border: 'none', color: layer.visible ? '#06b6d4' : '#4b5563', cursor: 'pointer', fontSize: 12 }}>
                  {layer.visible ? '●' : '○'}
                </button>
                <span style={{ fontSize: 11, color: '#d1d5db' }}>{layer.name}</span>
              </div>
              <button onClick={e => { e.stopPropagation(); removeLayer(layer.id) }}
                style={{ background: 'none', border: 'none', color: '#4b5563', cursor: 'pointer', fontSize: 12 }}>
                ×
              </button>
            </div>
          ))}
        </div>
      </div>

      {/* Band presets for selected layer */}
      {selectedLayer && (
        <div>
          <label style={{ fontSize: 10, color: '#6b7280', textTransform: 'uppercase', letterSpacing: '0.05em' }}>Band Combo</label>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 3, marginTop: 4 }}>
            {BAND_PRESETS.map(preset => (
              <button key={preset.name}
                onClick={() => setLayerBands(selectedLayer.id, preset.bands)}
                style={{
                  textAlign: 'left', padding: '5px 8px', borderRadius: 3, border: 'none', cursor: 'pointer',
                  background: selectedLayer.bandConfig.red === preset.bands.red &&
                    selectedLayer.bandConfig.green === preset.bands.green &&
                    selectedLayer.bandConfig.blue === preset.bands.blue
                    ? 'rgba(6,182,212,0.2)' : 'rgba(55,65,81,0.2)',
                  color: '#d1d5db', fontSize: 11
                }}>
                <div style={{ fontWeight: 500 }}>{preset.label}</div>
                <div style={{ fontSize: 9, color: '#6b7280' }}>{preset.description}</div>
              </button>
            ))}
          </div>
        </div>
      )}

      {/* Opacity */}
      {selectedLayer && (
        <div>
          <label style={{ fontSize: 10, color: '#6b7280', textTransform: 'uppercase', letterSpacing: '0.05em' }}>
            Opacity: {Math.round(selectedLayer.opacity * 100)}%
          </label>
          <input type="range" min={0} max={100} value={selectedLayer.opacity * 100}
            onChange={e => setLayerOpacity(selectedLayer.id, parseInt(e.target.value) / 100)}
            style={{ width: '100%', marginTop: 4 }} />
        </div>
      )}

      {layers.length === 0 && (
        <div style={{ padding: 16, textAlign: 'center', color: '#4b5563', fontSize: 11 }}>
          Add a COG URL or open imagery from the Catalog
        </div>
      )}
    </div>
  )
}
