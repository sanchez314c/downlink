import { useMlStore } from '../../stores/mlStore'
import type { SavedInference } from '../../types/ml'
import {
  MODEL_CATALOG,
  getCatalogEntry,
  confidenceColor,
  classColor,
  formatBBox,
  truncateUrl
} from '../../types/ml'

const labelStyle: React.CSSProperties = {
  fontSize: 10,
  color: '#6b7280',
  textTransform: 'uppercase',
  letterSpacing: '0.05em'
}

const monoStyle: React.CSSProperties = {
  fontFamily: 'ui-monospace, SFMono-Regular, Menlo, monospace'
}

function formatMs(ms: number): string {
  if (ms < 1000) return `${ms}ms`
  return `${(ms / 1000).toFixed(2)}s`
}

function RunningState() {
  const job = useMlStore(s => s.currentJob)
  const accent = job?.accent ?? '#06b6d4'
  const elapsed = job ? Math.floor((Date.now() - job.startedAt) / 1000) : 0
  return (
    <div style={{
      flex: 1,
      display: 'flex',
      flexDirection: 'column',
      alignItems: 'center',
      justifyContent: 'center',
      gap: 14,
      padding: 24,
      animation: 'fade-in 0.3s ease'
    }}>
      <style>{`
        @keyframes ml-dots {
          0%, 80%, 100% { opacity: 0.2; }
          40% { opacity: 1; }
        }
      `}</style>
      <div style={{
        width: 42,
        height: 42,
        borderRadius: '50%',
        border: `2px solid ${accent}40`,
        borderTopColor: accent,
        animation: 'spin-slow 0.9s linear infinite'
      }} />
      <div style={{ textAlign: 'center' }}>
        <div style={{ fontSize: 13, color: '#e5e7eb', fontWeight: 600 }}>
          Running {job?.modelName ?? 'inference'}
        </div>
        <div style={{ fontSize: 10, color: '#6b7280', marginTop: 4 }}>
          Large COGs can take 5 to 30 seconds
        </div>
      </div>
      <div style={{ fontSize: 18, color: accent, letterSpacing: 4, display: 'flex', gap: 4 }}>
        {[0, 1, 2].map(i => (
          <span
            key={i}
            style={{
              animation: `ml-dots 1.2s ease-in-out ${i * 0.2}s infinite`
            }}
          >
            .
          </span>
        ))}
      </div>
      <div style={{ fontSize: 10, color: '#4b5563', ...monoStyle }}>
        {elapsed}s elapsed
      </div>
    </div>
  )
}

function EmptyState() {
  return (
    <div style={{
      flex: 1,
      display: 'flex',
      flexDirection: 'column',
      gap: 12,
      padding: 20,
      overflow: 'auto'
    }}>
      <div>
        <h2 style={{ margin: 0, fontSize: 16, color: '#e5e7eb', fontWeight: 600 }}>
          ML Inference
        </h2>
        <p style={{ margin: '4px 0 0', fontSize: 11, color: '#9ca3af', lineHeight: 1.5 }}>
          Select a model in the sidebar, point it at a COG URL, and run inference.
          Results persist across sessions.
        </p>
      </div>
      <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
        {MODEL_CATALOG.map(m => (
          <div
            key={m.id}
            style={{
              padding: '8px 10px',
              borderRadius: 4,
              background: 'rgba(17,24,39,0.5)',
              borderLeft: `3px solid ${m.accent}`,
              border: '1px solid rgba(55,65,81,0.3)',
              borderLeftWidth: 3
            }}
          >
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <span style={{ fontSize: 12, color: '#e5e7eb', fontWeight: 600 }}>{m.name}</span>
              <span style={{ fontSize: 9, color: m.accent, ...monoStyle }}>{m.version}</span>
            </div>
            <p style={{ margin: '3px 0 0', fontSize: 10, color: '#9ca3af', lineHeight: 1.4 }}>
              {m.description}
            </p>
            <div style={{ fontSize: 9, color: '#6b7280', marginTop: 4, ...monoStyle }}>
              inputs: {m.bands.map(b => `${b.label}=${b.default}`).join(', ')}
              {m.requiresBeforeAfter ? ', before+after URLs' : ''}
            </div>
          </div>
        ))}
      </div>
    </div>
  )
}

function StatCell({ label, value, color }: { label: string; value: string; color?: string }) {
  return (
    <div style={{
      padding: '6px 8px',
      borderRadius: 3,
      background: 'rgba(17,24,39,0.5)',
      border: '1px solid rgba(55,65,81,0.3)'
    }}>
      <div style={{ ...labelStyle, fontSize: 9 }}>{label}</div>
      <div style={{
        fontSize: 12,
        color: color ?? '#d1d5db',
        marginTop: 2,
        ...monoStyle,
        overflow: 'hidden',
        textOverflow: 'ellipsis',
        whiteSpace: 'nowrap'
      }}>
        {value}
      </div>
    </div>
  )
}

function DetectionRow({
  det,
  index
}: {
  det: SavedInference['detections'][number]
  index: number
}) {
  const conf = det.confidence
  const confColor = confidenceColor(conf)
  const clsColor = classColor(det.class)
  return (
    <div style={{
      padding: '6px 8px',
      borderRadius: 3,
      background: 'rgba(17,24,39,0.4)',
      border: '1px solid rgba(55,65,81,0.25)'
    }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
        <span style={{
          fontSize: 9,
          color: '#6b7280',
          width: 22,
          flexShrink: 0,
          ...monoStyle
        }}>
          #{String(index + 1).padStart(3, '0')}
        </span>
        <span style={{
          fontSize: 10,
          color: clsColor,
          padding: '1px 6px',
          borderRadius: 2,
          background: `${clsColor}20`,
          fontWeight: 600
        }}>
          {det.class}
        </span>
        <span style={{ flex: 1 }} />
        <span style={{ fontSize: 10, color: confColor, ...monoStyle }}>
          {(conf * 100).toFixed(1)}%
        </span>
      </div>
      {/* Confidence bar */}
      <div style={{
        marginTop: 4,
        height: 3,
        borderRadius: 2,
        background: 'rgba(55,65,81,0.4)',
        overflow: 'hidden'
      }}>
        <div style={{
          width: `${Math.max(2, Math.min(100, conf * 100))}%`,
          height: '100%',
          background: confColor,
          transition: 'width 0.3s ease'
        }} />
      </div>
      {/* Coords */}
      <div style={{
        display: 'flex',
        gap: 8,
        marginTop: 4,
        fontSize: 9,
        color: '#6b7280',
        ...monoStyle,
        flexWrap: 'wrap'
      }}>
        <span>px {formatBBox(det.bbox)}</span>
        {det.geo_bbox && <span style={{ color: '#9ca3af' }}>geo {formatBBox(det.geo_bbox)}</span>}
      </div>
    </div>
  )
}

function InferenceView({ inference }: { inference: SavedInference }) {
  const deleteInference = useMlStore(s => s.deleteInference)
  const catalog = MODEL_CATALOG.find(m => m.name === inference.model_name)
  const accent = catalog?.accent ?? '#06b6d4'

  const metaEntries: Array<[string, unknown]> = []
  const seenKeys = new Set<string>()
  if (catalog) {
    for (const hint of catalog.metaHints) {
      if (inference.meta && hint in inference.meta) {
        metaEntries.push([hint, (inference.meta as Record<string, unknown>)[hint]])
        seenKeys.add(hint)
      }
    }
  }
  if (inference.meta) {
    for (const [k, v] of Object.entries(inference.meta)) {
      if (!seenKeys.has(k)) metaEntries.push([k, v])
    }
  }

  const formatMetaValue = (v: unknown): string => {
    if (typeof v === 'number') {
      if (Number.isInteger(v)) return v.toLocaleString()
      return v.toFixed(3)
    }
    if (typeof v === 'boolean') return v ? 'true' : 'false'
    if (v == null) return '-'
    return String(v)
  }

  const createdDate = new Date(inference.created_at).toLocaleString(undefined, {
    month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit'
  })

  return (
    <div style={{
      flex: 1,
      display: 'flex',
      flexDirection: 'column',
      gap: 10,
      padding: 12,
      overflow: 'auto',
      animation: 'fade-in 0.2s ease'
    }}>
      {/* Header */}
      <div style={{
        paddingBottom: 8,
        borderBottom: '1px solid rgba(55,65,81,0.4)'
      }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
          <span style={{
            width: 8,
            height: 8,
            borderRadius: '50%',
            background: accent,
            boxShadow: `0 0 6px ${accent}80`,
            flexShrink: 0
          }} />
          <h2 style={{ margin: 0, fontSize: 14, color: '#e5e7eb', fontWeight: 600 }}>
            {inference.model_name}
          </h2>
          <span style={{
            fontSize: 9,
            color: accent,
            padding: '1px 6px',
            borderRadius: 2,
            background: `${accent}20`,
            ...monoStyle
          }}>
            {inference.model_version}
          </span>
        </div>
        <div style={{ fontSize: 10, color: '#6b7280', marginTop: 4, ...monoStyle }}>
          processed in {formatMs(inference.process_ms)} | {createdDate}
        </div>
      </div>

      {/* Stats grid */}
      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 4 }}>
        <StatCell
          label="Detections"
          value={String(inference.detections.length)}
          color={accent}
        />
        <StatCell
          label="Mean Confidence"
          value={`${(inference.confidence_mean * 100).toFixed(1)}%`}
          color={confidenceColor(inference.confidence_mean)}
        />
        <StatCell
          label="Source URL"
          value={truncateUrl(inference.source_url, 26)}
        />
        <StatCell
          label="Scene BBox"
          value={formatBBox(inference.bbox)}
        />
      </div>

      {/* Model-specific metadata */}
      {metaEntries.length > 0 && (
        <div>
          <label style={labelStyle}>Model Metadata</label>
          <div style={{
            display: 'grid',
            gridTemplateColumns: '1fr 1fr',
            gap: 4,
            marginTop: 4
          }}>
            {metaEntries.map(([k, v]) => (
              <StatCell key={k} label={k} value={formatMetaValue(v)} />
            ))}
          </div>
        </div>
      )}

      {/* Detection list */}
      <div style={{ display: 'flex', flexDirection: 'column', minHeight: 0, flex: 1 }}>
        <label style={labelStyle}>
          Detections ({inference.detections.length})
        </label>
        <div style={{
          marginTop: 4,
          overflow: 'auto',
          display: 'flex',
          flexDirection: 'column',
          gap: 3,
          paddingRight: 2
        }}>
          {inference.detections.length === 0 ? (
            <div style={{
              padding: 14,
              textAlign: 'center',
              color: '#4b5563',
              fontSize: 11,
              background: 'rgba(17,24,39,0.3)',
              borderRadius: 4
            }}>
              No detections returned for this run.
            </div>
          ) : (
            inference.detections.map((det, i) => (
              <DetectionRow key={i} det={det} index={i} />
            ))
          )}
        </div>
      </div>

      {/* Delete */}
      <button
        onClick={() => deleteInference(inference.id)}
        style={{
          padding: '6px 0',
          borderRadius: 4,
          border: '1px solid rgba(239,68,68,0.3)',
          cursor: 'pointer',
          background: 'rgba(239,68,68,0.1)',
          color: '#ef4444',
          fontSize: 11,
          fontWeight: 500
        }}
      >
        Delete Inference
      </button>
    </div>
  )
}

export default function MlDetail() {
  const running = useMlStore(s => s.running)
  const selectedInference = useMlStore(s => s.getSelectedInference())

  if (running) return <RunningState />
  if (!selectedInference) return <EmptyState />
  return <InferenceView inference={selectedInference} />
}
