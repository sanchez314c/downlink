import { useEffect, useState } from 'react'
import { useMlStore } from '../../stores/mlStore'
import { useImageryStore } from '../../stores/imageryStore'
import type { MlModelId } from '../../types/ml'
import { MODEL_CATALOG, getCatalogEntry, truncateUrl } from '../../types/ml'

function formatRelative(ts: number): string {
  const diff = Date.now() - ts
  if (diff < 60_000) return 'just now'
  if (diff < 3_600_000) return `${Math.floor(diff / 60_000)}m ago`
  if (diff < 86_400_000) return `${Math.floor(diff / 3_600_000)}h ago`
  return `${Math.floor(diff / 86_400_000)}d ago`
}

const inputStyle: React.CSSProperties = {
  width: '100%',
  padding: '5px 8px',
  borderRadius: 4,
  background: 'rgba(17,24,39,0.8)',
  border: '1px solid rgba(55,65,81,0.5)',
  color: '#e5e7eb',
  fontSize: 11,
  outline: 'none',
  fontFamily: 'ui-monospace, monospace'
}

const labelStyle: React.CSSProperties = {
  fontSize: 10,
  color: '#6b7280',
  textTransform: 'uppercase',
  letterSpacing: '0.05em'
}

export default function MlSidebar() {
  const models = useMlStore(s => s.models)
  const recentInferences = useMlStore(s => s.recentInferences)
  const selectedInferenceId = useMlStore(s => s.selectedInferenceId)
  const running = useMlStore(s => s.running)
  const error = useMlStore(s => s.error)
  const loadRecent = useMlStore(s => s.loadRecent)
  const selectInference = useMlStore(s => s.selectInference)
  const runInference = useMlStore(s => s.runInference)

  const imageryLayers = useImageryStore(s => s.layers)
  const selectedImageryLayerId = useImageryStore(s => s.selectedLayerId)

  const [selectedModelId, setSelectedModelId] = useState<MlModelId>('ship-detector')
  const [values, setValues] = useState<Record<string, string>>({})

  useEffect(() => {
    loadRecent()
  }, []) // eslint-disable-line react-hooks/exhaustive-deps

  const entry = getCatalogEntry(selectedModelId)

  const setVal = (key: string, v: string) => setValues(prev => ({ ...prev, [key]: v }))

  const handleUseLoadedLayer = (target: 'url' | 'urlBefore') => {
    const layer = imageryLayers.find(l => l.id === selectedImageryLayerId)
    if (!layer) return
    setVal(target, layer.url)
  }

  const canRun = (() => {
    if (running) return false
    if (entry.requiresBeforeAfter) {
      return Boolean(values.urlBefore?.trim() && values.urlAfter?.trim())
    }
    return Boolean(values.url?.trim())
  })()

  const handleRun = async () => {
    if (!canRun) return
    const payload: Record<string, string> = { ...values }
    for (const band of entry.bands) {
      if (payload[band.key] === undefined || payload[band.key] === '') {
        payload[band.key] = String(band.default)
      }
    }
    await runInference(selectedModelId, payload)
  }

  const loadedLayer = imageryLayers.find(l => l.id === selectedImageryLayerId)
  const hasLoadedLayer = Boolean(loadedLayer)

  return (
    <div style={{ display: 'flex', flexDirection: 'column', height: '100%', gap: 8, padding: 8 }}>
      {/* Model selector */}
      <div>
        <label style={labelStyle}>Model</label>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 3, marginTop: 4 }}>
          {models.map(m => {
            const active = m.id === selectedModelId
            return (
              <button
                key={m.id}
                onClick={() => setSelectedModelId(m.id)}
                style={{
                  textAlign: 'left',
                  padding: '6px 8px',
                  borderRadius: 4,
                  cursor: 'pointer',
                  background: active ? 'rgba(6,182,212,0.12)' : 'rgba(17,24,39,0.4)',
                  border: active
                    ? `1px solid ${m.accent}80`
                    : '1px solid rgba(55,65,81,0.35)',
                  borderLeft: `3px solid ${active ? m.accent : 'transparent'}`
                }}
              >
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <span style={{ fontSize: 11, color: active ? '#e5e7eb' : '#d1d5db', fontWeight: 600 }}>
                    {m.name}
                  </span>
                  <span style={{ fontSize: 9, color: '#6b7280', fontFamily: 'ui-monospace, monospace' }}>
                    {m.version}
                  </span>
                </div>
                <div style={{ fontSize: 10, color: '#9ca3af', marginTop: 2, lineHeight: 1.3 }}>
                  {m.description}
                </div>
                <div style={{ fontSize: 9, color: '#6b7280', marginTop: 3, fontFamily: 'ui-monospace, monospace' }}>
                  bands: {m.bands.map(b => b.label).join(', ')}
                </div>
              </button>
            )
          })}
        </div>
      </div>

      {/* URL input(s) */}
      <div>
        <label style={labelStyle}>
          {entry.requiresBeforeAfter ? 'Source URLs' : 'Source URL'}
        </label>

        {entry.requiresBeforeAfter ? (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 4, marginTop: 4 }}>
            <div style={{ display: 'flex', gap: 4 }}>
              <input
                type="text"
                value={values.urlBefore ?? ''}
                onChange={e => setVal('urlBefore', e.target.value)}
                placeholder="before.tif"
                style={inputStyle}
              />
              <button
                onClick={() => handleUseLoadedLayer('urlBefore')}
                disabled={!hasLoadedLayer}
                title={hasLoadedLayer ? `Use ${loadedLayer?.name}` : 'No layer loaded'}
                style={{
                  padding: '5px 8px',
                  borderRadius: 4,
                  border: 'none',
                  cursor: hasLoadedLayer ? 'pointer' : 'not-allowed',
                  background: hasLoadedLayer ? 'rgba(6,182,212,0.25)' : 'rgba(55,65,81,0.2)',
                  color: hasLoadedLayer ? '#06b6d4' : '#4b5563',
                  fontSize: 9,
                  whiteSpace: 'nowrap',
                  flexShrink: 0
                }}
              >
                Layer
              </button>
            </div>
            <input
              type="text"
              value={values.urlAfter ?? ''}
              onChange={e => setVal('urlAfter', e.target.value)}
              placeholder="after.tif"
              style={inputStyle}
            />
          </div>
        ) : (
          <div style={{ display: 'flex', gap: 4, marginTop: 4 }}>
            <input
              type="text"
              value={values.url ?? ''}
              onChange={e => setVal('url', e.target.value)}
              placeholder="https://...tif"
              style={inputStyle}
            />
            <button
              onClick={() => handleUseLoadedLayer('url')}
              disabled={!hasLoadedLayer}
              title={hasLoadedLayer ? `Use ${loadedLayer?.name}` : 'No layer loaded'}
              style={{
                padding: '5px 8px',
                borderRadius: 4,
                border: 'none',
                cursor: hasLoadedLayer ? 'pointer' : 'not-allowed',
                background: hasLoadedLayer ? 'rgba(6,182,212,0.25)' : 'rgba(55,65,81,0.2)',
                color: hasLoadedLayer ? '#06b6d4' : '#4b5563',
                fontSize: 9,
                whiteSpace: 'nowrap',
                flexShrink: 0
              }}
            >
              Layer
            </button>
          </div>
        )}
      </div>

      {/* Dynamic band inputs */}
      <div>
        <label style={labelStyle}>Bands</label>
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 4, marginTop: 4 }}>
          {entry.bands.map(band => (
            <div key={band.key}>
              <div style={{ fontSize: 9, color: '#9ca3af', marginBottom: 2 }}>
                {band.label}
                <span style={{ color: '#4b5563' }}> | {band.hint}</span>
              </div>
              <input
                type="number"
                min={1}
                value={values[band.key] ?? ''}
                placeholder={String(band.default)}
                onChange={e => setVal(band.key, e.target.value)}
                style={{
                  ...inputStyle,
                  padding: '4px 6px',
                  fontFamily: 'ui-monospace, monospace'
                }}
              />
            </div>
          ))}
        </div>
      </div>

      {/* Run button */}
      <button
        onClick={handleRun}
        disabled={!canRun}
        style={{
          width: '100%',
          padding: '8px 0',
          borderRadius: 4,
          border: 'none',
          cursor: canRun ? 'pointer' : 'not-allowed',
          background: canRun
            ? `linear-gradient(90deg, ${entry.accent}30, ${entry.accent}50)`
            : 'rgba(55,65,81,0.2)',
          color: canRun ? entry.accent : '#4b5563',
          fontSize: 12,
          fontWeight: 600,
          letterSpacing: '0.05em',
          textTransform: 'uppercase',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          gap: 6
        }}
      >
        {running && (
          <span
            style={{
              display: 'inline-block',
              width: 10,
              height: 10,
              borderRadius: '50%',
              border: '2px solid currentColor',
              borderTopColor: 'transparent',
              animation: 'spin-slow 0.8s linear infinite'
            }}
          />
        )}
        {running ? 'Running...' : 'Run Inference'}
      </button>

      {error && (
        <div style={{
          padding: '5px 8px',
          borderRadius: 3,
          background: 'rgba(239,68,68,0.1)',
          border: '1px solid rgba(239,68,68,0.3)',
          fontSize: 10,
          color: '#ef4444',
          fontFamily: 'ui-monospace, monospace'
        }}>
          {error}
        </div>
      )}

      {/* Recent inferences */}
      <div style={{ flex: 1, display: 'flex', flexDirection: 'column', minHeight: 0 }}>
        <label style={labelStyle}>
          Recent ({recentInferences.length})
        </label>
        <div style={{ flex: 1, overflow: 'auto', display: 'flex', flexDirection: 'column', gap: 2, marginTop: 4 }}>
          {recentInferences.length === 0 ? (
            <div style={{ padding: 16, textAlign: 'center', color: '#4b5563', fontSize: 11 }}>
              No inferences yet. Run a model to begin.
            </div>
          ) : (
            recentInferences.map(inf => {
              const active = inf.id === selectedInferenceId
              const cat = MODEL_CATALOG.find(m => m.name === inf.model_name)
              const accent = cat?.accent ?? '#06b6d4'
              return (
                <div
                  key={inf.id}
                  onClick={() => selectInference(inf.id)}
                  style={{
                    padding: '5px 8px',
                    borderRadius: 3,
                    cursor: 'pointer',
                    background: active ? 'rgba(6,182,212,0.12)' : 'transparent',
                    borderLeft: `2px solid ${active ? accent : 'transparent'}`
                  }}
                >
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                    <span style={{ fontSize: 11, color: active ? '#e5e7eb' : '#d1d5db', fontWeight: 500 }}>
                      {inf.model_name}
                    </span>
                    <span style={{ fontSize: 9, color: '#6b7280' }}>
                      {formatRelative(inf.created_at)}
                    </span>
                  </div>
                  <div style={{
                    fontSize: 9,
                    color: '#6b7280',
                    fontFamily: 'ui-monospace, monospace',
                    overflow: 'hidden',
                    textOverflow: 'ellipsis',
                    whiteSpace: 'nowrap',
                    marginTop: 1
                  }}>
                    {truncateUrl(inf.source_url)}
                  </div>
                  <div style={{ fontSize: 9, color: accent, marginTop: 1 }}>
                    {inf.detections.length} detection{inf.detections.length !== 1 ? 's' : ''}
                    {' | '}conf {(inf.confidence_mean * 100).toFixed(0)}%
                  </div>
                </div>
              )
            })
          )}
        </div>
      </div>
    </div>
  )
}
