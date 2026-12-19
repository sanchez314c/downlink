import { useState } from 'react'
import { useAnalysisStore } from '../../stores/analysisStore'
import { SPECTRAL_INDICES } from '../../types/analysis'

export default function AnalysisDetail() {
  const result = useAnalysisStore(s => s.result)
  const selectedIndexId = useAnalysisStore(s => s.selectedIndexId)
  const customExpression = useAnalysisStore(s => s.customExpression)
  const colormap = useAnalysisStore(s => s.colormap)
  const valueRange = useAnalysisStore(s => s.valueRange)
  const setValueRange = useAnalysisStore(s => s.setValueRange)
  const saveSession = useAnalysisStore(s => s.saveSession)

  const [sessionName, setSessionName] = useState('')

  const selectedIndex = SPECTRAL_INDICES.find(i => i.id === selectedIndexId)

  if (!result) {
    return (
      <div style={{ padding: 16, textAlign: 'center', color: '#4b5563', fontSize: 12 }}>
        Compute an index or expression to see results
      </div>
    )
  }

  const handleSave = () => {
    if (!sessionName.trim()) return
    saveSession(sessionName.trim())
    setSessionName('')
  }

  return (
    <div style={{ padding: 12, display: 'flex', flexDirection: 'column', gap: 10, overflow: 'auto', height: '100%' }}>
      <h3 style={{ margin: 0, fontSize: 13, color: '#e5e7eb', fontWeight: 600 }}>
        {selectedIndex?.name || 'Custom Expression'}
      </h3>

      {selectedIndex && (
        <div style={{ fontSize: 10, color: '#9ca3af', fontFamily: 'monospace' }}>
          {selectedIndex.formula}
        </div>
      )}
      {!selectedIndex && customExpression && (
        <div style={{ fontSize: 10, color: '#9ca3af', fontFamily: 'monospace' }}>
          {customExpression}
        </div>
      )}

      {/* Statistics */}
      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 4 }}>
        {[
          ['Min', result.stats.min.toFixed(4)],
          ['Max', result.stats.max.toFixed(4)],
          ['Mean', result.stats.mean.toFixed(4)],
          ['Std Dev', result.stats.stddev.toFixed(4)],
          ['Valid Pixels', result.stats.validPixels.toLocaleString()],
          ['Total Pixels', result.stats.totalPixels.toLocaleString()],
        ].map(([label, value]) => (
          <div key={label} style={{ padding: '4px 6px', background: 'rgba(17,24,39,0.5)', borderRadius: 3 }}>
            <div style={{ fontSize: 9, color: '#6b7280', textTransform: 'uppercase' }}>{label}</div>
            <div style={{ fontSize: 11, color: '#d1d5db', fontFamily: 'monospace' }}>{value}</div>
          </div>
        ))}
      </div>

      {/* Value range slider */}
      <div>
        <label style={{ fontSize: 10, color: '#6b7280', textTransform: 'uppercase' }}>
          Display Range: [{valueRange[0].toFixed(2)}, {valueRange[1].toFixed(2)}]
        </label>
        <div style={{ display: 'flex', gap: 8, marginTop: 4 }}>
          <input type="number" step="0.01" value={valueRange[0]}
            onChange={e => setValueRange([parseFloat(e.target.value), valueRange[1]])}
            style={{ width: 70, padding: '4px 6px', borderRadius: 3, background: 'rgba(17,24,39,0.8)', border: '1px solid rgba(55,65,81,0.5)', color: '#e5e7eb', fontSize: 11 }} />
          <input type="number" step="0.01" value={valueRange[1]}
            onChange={e => setValueRange([valueRange[0], parseFloat(e.target.value)])}
            style={{ width: 70, padding: '4px 6px', borderRadius: 3, background: 'rgba(17,24,39,0.8)', border: '1px solid rgba(55,65,81,0.5)', color: '#e5e7eb', fontSize: 11 }} />
        </div>
      </div>

      {/* Colormap display */}
      <div style={{ padding: '4px 6px', background: 'rgba(17,24,39,0.5)', borderRadius: 3 }}>
        <div style={{ fontSize: 9, color: '#6b7280', textTransform: 'uppercase' }}>Colormap</div>
        <div style={{ fontSize: 11, color: '#d1d5db', marginTop: 2 }}>{colormap}</div>
      </div>

      {/* Save session */}
      <div style={{ display: 'flex', gap: 4 }}>
        <input
          type="text" value={sessionName} onChange={e => setSessionName(e.target.value)}
          placeholder="Session name"
          style={{
            flex: 1, padding: '6px 8px', borderRadius: 4,
            background: 'rgba(17,24,39,0.8)', border: '1px solid rgba(55,65,81,0.5)',
            color: '#e5e7eb', fontSize: 11, outline: 'none'
          }}
        />
        <button onClick={handleSave}
          style={{ padding: '6px 12px', borderRadius: 4, border: 'none', cursor: 'pointer', background: 'rgba(6,182,212,0.3)', color: '#06b6d4', fontSize: 11 }}>
          Save
        </button>
      </div>
    </div>
  )
}
