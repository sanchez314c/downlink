import { useCatalogStore } from '../../stores/catalogStore'
import { useUiStore } from '../../stores/uiStore'
import { useImageryStore } from '../../stores/imageryStore'

export default function CatalogDetail() {
  const selectedItem = useCatalogStore(s => s.selectedItem)
  const setMode = useUiStore(s => s.setMode)
  const addLayer = useImageryStore(s => s.addLayer)

  if (!selectedItem) {
    return (
      <div style={{ padding: 16, textAlign: 'center', color: '#4b5563', fontSize: 12 }}>
        Select a search result to view details
      </div>
    )
  }

  const props = selectedItem.properties
  const assets = Object.entries(selectedItem.assets)
  const cogAssets = assets.filter(([, a]) => a.type?.includes('geotiff') || a.roles?.includes('data'))

  const handleOpenInImagery = (assetUrl: string) => {
    addLayer(assetUrl, `${selectedItem.collection} - ${props.datetime?.split('T')[0]}`, selectedItem.id)
    setMode('imagery')
  }

  return (
    <div style={{ padding: 12, display: 'flex', flexDirection: 'column', gap: 10, overflow: 'auto', height: '100%' }}>
      <div>
        <h3 style={{ margin: 0, fontSize: 13, color: '#e5e7eb', fontWeight: 600 }}>{selectedItem.collection}</h3>
        <p style={{ margin: '2px 0 0', fontSize: 10, color: '#6b7280', fontFamily: 'monospace' }}>{selectedItem.id}</p>
      </div>

      {/* Metadata */}
      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 4 }}>
        {[
          ['Date', props.datetime?.split('T')[0]],
          ['Cloud', props['eo:cloud_cover'] != null ? `${Math.round(props['eo:cloud_cover']!)}%` : 'N/A'],
          ['Platform', props.platform || 'N/A'],
          ['Provider', selectedItem.provider],
        ].map(([label, value]) => (
          <div key={label as string} style={{ padding: '4px 6px', background: 'rgba(17,24,39,0.5)', borderRadius: 3 }}>
            <div style={{ fontSize: 9, color: '#6b7280', textTransform: 'uppercase' }}>{label}</div>
            <div style={{ fontSize: 11, color: '#d1d5db' }}>{value}</div>
          </div>
        ))}
      </div>

      {/* Bbox */}
      {selectedItem.bbox && selectedItem.bbox.length >= 4 && (
        <div style={{ padding: '4px 6px', background: 'rgba(17,24,39,0.5)', borderRadius: 3 }}>
          <div style={{ fontSize: 9, color: '#6b7280', textTransform: 'uppercase' }}>Bbox</div>
          <div style={{ fontSize: 10, color: '#9ca3af', fontFamily: 'monospace' }}>
            {selectedItem.bbox.map(v => v.toFixed(3)).join(', ')}
          </div>
        </div>
      )}

      {/* Assets */}
      <div>
        <div style={{ fontSize: 10, color: '#6b7280', textTransform: 'uppercase', marginBottom: 4 }}>Assets ({assets.length})</div>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
          {assets.slice(0, 12).map(([key, asset]) => {
            const isCog = asset.type?.includes('geotiff') || asset.roles?.includes('data')
            return (
              <div key={key} style={{
                padding: '5px 8px', borderRadius: 3, display: 'flex', alignItems: 'center', justifyContent: 'space-between',
                background: 'rgba(17,24,39,0.4)', border: '1px solid rgba(55,65,81,0.3)'
              }}>
                <div>
                  <div style={{ fontSize: 11, color: '#d1d5db' }}>{asset.title || key}</div>
                  <div style={{ fontSize: 9, color: '#4b5563' }}>{asset.roles?.join(', ')}</div>
                </div>
                {isCog && (
                  <button onClick={() => handleOpenInImagery(asset.href)}
                    style={{
                      padding: '3px 8px', borderRadius: 3, border: 'none', cursor: 'pointer',
                      background: 'rgba(6,182,212,0.2)', color: '#06b6d4', fontSize: 10
                    }}>
                    View
                  </button>
                )}
              </div>
            )
          })}
        </div>
      </div>
    </div>
  )
}
