import { useImageryStore } from '../../stores/imageryStore'
import { useUiStore } from '../../stores/uiStore'
import { useAnalysisStore } from '../../stores/analysisStore'

export default function ImageryDetail() {
  const layers = useImageryStore(s => s.layers)
  const selectedLayerId = useImageryStore(s => s.selectedLayerId)
  const setMode = useUiStore(s => s.setMode)
  const setSource = useAnalysisStore(s => s.setSource)

  const layer = layers.find(l => l.id === selectedLayerId)

  if (!layer) {
    return (
      <div style={{ padding: 16, textAlign: 'center', color: '#4b5563', fontSize: 12 }}>
        Select a layer to view details
      </div>
    )
  }

  const meta = layer.metadata

  const handleAnalyze = () => {
    setSource(layer.url, layer.stacItemId)
    setMode('analysis')
  }

  return (
    <div style={{ padding: 12, display: 'flex', flexDirection: 'column', gap: 10, overflow: 'auto', height: '100%' }}>
      <h3 style={{ margin: 0, fontSize: 13, color: '#e5e7eb', fontWeight: 600 }}>{layer.name}</h3>

      {meta && (
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 4 }}>
          {[
            ['Dimensions', `${meta.width} × ${meta.height}`],
            ['Bands', String(meta.bandCount)],
            ['Data Type', meta.dataType],
            ['NoData', meta.noDataValue != null ? String(meta.noDataValue) : 'None'],
          ].map(([label, value]) => (
            <div key={label} style={{ padding: '4px 6px', background: 'rgba(17,24,39,0.5)', borderRadius: 3 }}>
              <div style={{ fontSize: 9, color: '#6b7280', textTransform: 'uppercase' }}>{label}</div>
              <div style={{ fontSize: 11, color: '#d1d5db' }}>{value}</div>
            </div>
          ))}
        </div>
      )}

      {meta && (
        <div style={{ padding: '4px 6px', background: 'rgba(17,24,39,0.5)', borderRadius: 3 }}>
          <div style={{ fontSize: 9, color: '#6b7280', textTransform: 'uppercase' }}>Bbox</div>
          <div style={{ fontSize: 10, color: '#9ca3af', fontFamily: 'monospace' }}>
            {meta.bbox.map(v => v.toFixed(4)).join(', ')}
          </div>
        </div>
      )}

      {/* Band config display */}
      <div style={{ padding: '4px 6px', background: 'rgba(17,24,39,0.5)', borderRadius: 3 }}>
        <div style={{ fontSize: 9, color: '#6b7280', textTransform: 'uppercase' }}>Band Mapping</div>
        <div style={{ fontSize: 11, color: '#d1d5db', display: 'flex', gap: 8, marginTop: 2 }}>
          <span style={{ color: '#ef4444' }}>R: B{layer.bandConfig.red}</span>
          <span style={{ color: '#22c55e' }}>G: B{layer.bandConfig.green}</span>
          <span style={{ color: '#3b82f6' }}>B: B{layer.bandConfig.blue}</span>
        </div>
      </div>

      {/* URL */}
      <div style={{ padding: '4px 6px', background: 'rgba(17,24,39,0.5)', borderRadius: 3 }}>
        <div style={{ fontSize: 9, color: '#6b7280', textTransform: 'uppercase' }}>Source</div>
        <div style={{ fontSize: 9, color: '#6b7280', fontFamily: 'monospace', wordBreak: 'break-all', marginTop: 2 }}>
          {layer.url}
        </div>
      </div>

      {/* Actions */}
      <button onClick={handleAnalyze}
        style={{
          padding: '8px 0', borderRadius: 4, border: 'none', cursor: 'pointer',
          background: 'rgba(6,182,212,0.3)', color: '#06b6d4', fontSize: 12, fontWeight: 500
        }}>
        Analyze This Layer
      </button>
    </div>
  )
}
