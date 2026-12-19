import { useAnalysisStore } from '../../stores/analysisStore'
import { SPECTRAL_INDICES, COLORMAPS } from '../../types/analysis'

export default function AnalysisSidebar() {
  const selectedIndexId = useAnalysisStore(s => s.selectedIndexId)
  const customExpression = useAnalysisStore(s => s.customExpression)
  const colormap = useAnalysisStore(s => s.colormap)
  const sourceCogUrl = useAnalysisStore(s => s.sourceCogUrl)
  const isComputing = useAnalysisStore(s => s.isComputing)
  const result = useAnalysisStore(s => s.result)
  const sessions = useAnalysisStore(s => s.sessions)

  const setSelectedIndex = useAnalysisStore(s => s.setSelectedIndex)
  const setCustomExpression = useAnalysisStore(s => s.setCustomExpression)
  const setColormap = useAnalysisStore(s => s.setColormap)
  const computeIndex = useAnalysisStore(s => s.computeIndex)
  const computeExpression = useAnalysisStore(s => s.computeExpression)
  const loadSessions = useAnalysisStore(s => s.loadSessions)

  const handleCompute = () => {
    if (selectedIndexId) {
      computeIndex()
    } else if (customExpression) {
      computeExpression()
    }
  }

  return (
    <div style={{ display: 'flex', flexDirection: 'column', height: '100%', gap: 8, padding: 8 }}>
      {/* Source indicator */}
      <div style={{ padding: '6px 8px', borderRadius: 4, background: 'rgba(17,24,39,0.5)', border: '1px solid rgba(55,65,81,0.3)' }}>
        <div style={{ fontSize: 9, color: '#6b7280', textTransform: 'uppercase' }}>Source</div>
        <div style={{ fontSize: 11, color: sourceCogUrl ? '#d1d5db' : '#4b5563', marginTop: 2 }}>
          {sourceCogUrl ? sourceCogUrl.split('/').pop() : 'No source selected. Open a layer from Imagery.'}
        </div>
      </div>

      {/* Spectral indices */}
      <div>
        <label style={{ fontSize: 10, color: '#6b7280', textTransform: 'uppercase', letterSpacing: '0.05em' }}>Index</label>
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 3, marginTop: 4 }}>
          {SPECTRAL_INDICES.map(idx => (
            <button key={idx.id}
              onClick={() => setSelectedIndex(idx.id)}
              style={{
                padding: '6px 8px', borderRadius: 4, border: 'none', cursor: 'pointer', textAlign: 'left',
                background: selectedIndexId === idx.id ? 'rgba(6,182,212,0.2)' : 'rgba(55,65,81,0.2)',
                color: selectedIndexId === idx.id ? '#06b6d4' : '#9ca3af'
              }}>
              <div style={{ fontSize: 12, fontWeight: 600 }}>{idx.name}</div>
              <div style={{ fontSize: 9, color: '#6b7280', marginTop: 1 }}>{idx.description.slice(0, 25)}</div>
            </button>
          ))}
        </div>
      </div>

      {/* Custom expression */}
      <div>
        <label style={{ fontSize: 10, color: '#6b7280', textTransform: 'uppercase', letterSpacing: '0.05em' }}>Custom Expression</label>
        <input
          type="text" value={customExpression}
          onChange={e => setCustomExpression(e.target.value)}
          placeholder="(B8 - B4) / (B8 + B4)"
          style={{
            width: '100%', marginTop: 4, padding: '6px 8px', borderRadius: 4,
            background: 'rgba(17,24,39,0.8)', border: '1px solid rgba(55,65,81,0.5)',
            color: '#e5e7eb', fontSize: 11, fontFamily: 'monospace', outline: 'none'
          }}
        />
      </div>

      {/* Colormap */}
      <div>
        <label style={{ fontSize: 10, color: '#6b7280', textTransform: 'uppercase', letterSpacing: '0.05em' }}>Colormap</label>
        <div style={{ display: 'flex', gap: 4, marginTop: 4, flexWrap: 'wrap' }}>
          {COLORMAPS.map(cm => (
            <button key={cm.name}
              onClick={() => setColormap(cm.name)}
              style={{
                padding: '4px 8px', borderRadius: 3, border: 'none', cursor: 'pointer',
                background: colormap === cm.name ? 'rgba(6,182,212,0.25)' : 'rgba(55,65,81,0.2)',
                color: colormap === cm.name ? '#06b6d4' : '#9ca3af', fontSize: 10
              }}>
              {cm.label}
            </button>
          ))}
        </div>
      </div>

      {/* Compute button */}
      <button onClick={handleCompute}
        disabled={isComputing || !sourceCogUrl || (!selectedIndexId && !customExpression)}
        style={{
          padding: '10px 0', borderRadius: 4, border: 'none', cursor: isComputing ? 'wait' : 'pointer',
          background: isComputing ? 'rgba(6,182,212,0.1)' : 'rgba(6,182,212,0.3)',
          color: '#06b6d4', fontSize: 12, fontWeight: 500
        }}>
        {isComputing ? 'Computing...' : 'Compute'}
      </button>

      {/* Result stats */}
      {result && (
        <div style={{ padding: '6px 8px', borderRadius: 4, background: 'rgba(17,24,39,0.5)', border: '1px solid rgba(6,182,212,0.2)' }}>
          <div style={{ fontSize: 9, color: '#06b6d4', textTransform: 'uppercase' }}>Result</div>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 4, marginTop: 4 }}>
            {[
              ['Min', result.stats.min.toFixed(4)],
              ['Max', result.stats.max.toFixed(4)],
              ['Mean', result.stats.mean.toFixed(4)],
              ['StdDev', result.stats.stddev.toFixed(4)],
            ].map(([l, v]) => (
              <div key={l}>
                <span style={{ fontSize: 9, color: '#6b7280' }}>{l}: </span>
                <span style={{ fontSize: 10, color: '#d1d5db', fontFamily: 'monospace' }}>{v}</span>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  )
}
