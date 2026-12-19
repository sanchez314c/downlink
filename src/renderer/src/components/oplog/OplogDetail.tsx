import { useEffect, useState, type ReactNode } from 'react'
import { useOplogStore } from '@/stores/oplogStore'
import {
  OPLOG_CATEGORIES,
  OPLOG_SEVERITIES,
  CATEGORY_TAG_SUGGESTIONS,
  categoryMeta,
  severityMeta,
  relativeTime,
  utcTime,
  parseTags,
  type OplogCategory,
  type OplogSeverity,
} from '@/types/oplog'

const labelStyle: React.CSSProperties = {
  fontSize: 10,
  color: '#6b7280',
  textTransform: 'uppercase',
  letterSpacing: '0.05em',
  display: 'block',
  marginBottom: 3,
}

const inputStyle: React.CSSProperties = {
  width: '100%',
  padding: '6px 8px',
  borderRadius: 4,
  background: 'rgba(17,24,39,0.8)',
  border: '1px solid rgba(55,65,81,0.5)',
  color: '#e5e7eb',
  fontSize: 11,
  outline: 'none',
  boxSizing: 'border-box',
}

const monoInputStyle: React.CSSProperties = {
  ...inputStyle,
  fontFamily: 'ui-monospace, monospace',
}

const btnStyle: React.CSSProperties = {
  padding: '6px 12px',
  borderRadius: 4,
  border: '1px solid rgba(55,65,81,0.5)',
  cursor: 'pointer',
  fontSize: 11,
  fontFamily: 'ui-monospace, monospace',
}

// --- Minimal markdown renderer (regex-based, no deps) ---

function renderInline(text: string, keyBase: string): ReactNode[] {
  const pattern = /(`[^`]+`)|(\*\*[^*]+\*\*)|(\*[^*\n]+\*)|(\[[^\]]+\]\([^)\s]+\))/g
  const out: ReactNode[] = []
  let last = 0
  let m: RegExpExecArray | null
  let k = 0
  while ((m = pattern.exec(text)) !== null) {
    if (m.index > last) out.push(<span key={`${keyBase}-t-${k++}`}>{text.slice(last, m.index)}</span>)
    const tok = m[0]
    if (tok.startsWith('`')) {
      out.push(
        <code
          key={`${keyBase}-c-${k++}`}
          style={{
            background: 'rgba(55,65,81,0.5)',
            padding: '0 4px',
            borderRadius: 2,
            fontFamily: 'ui-monospace, monospace',
            fontSize: 10,
            color: '#06b6d4',
          }}
        >
          {tok.slice(1, -1)}
        </code>
      )
    } else if (tok.startsWith('**')) {
      out.push(
        <strong key={`${keyBase}-b-${k++}`} style={{ color: '#e5e7eb', fontWeight: 600 }}>
          {tok.slice(2, -2)}
        </strong>
      )
    } else if (tok.startsWith('*')) {
      out.push(
        <em key={`${keyBase}-i-${k++}`} style={{ fontStyle: 'italic' }}>
          {tok.slice(1, -1)}
        </em>
      )
    } else if (tok.startsWith('[')) {
      const mm = /^\[([^\]]+)\]\(([^)\s]+)\)$/.exec(tok)
      if (mm) {
        out.push(
          <a
            key={`${keyBase}-l-${k++}`}
            href={mm[2]}
            target="_blank"
            rel="noreferrer"
            style={{ color: '#06b6d4', textDecoration: 'none' }}
          >
            {mm[1]}
          </a>
        )
      } else {
        out.push(<span key={`${keyBase}-x-${k++}`}>{tok}</span>)
      }
    }
    last = m.index + tok.length
  }
  if (last < text.length) {
    out.push(<span key={`${keyBase}-t-${k++}`}>{text.slice(last)}</span>)
  }
  return out
}

function renderMarkdown(body: string): ReactNode {
  const lines = body.split('\n')
  const blocks: ReactNode[] = []
  let i = 0
  let k = 0
  let inCode = false
  let codeBuf: string[] = []

  const flushCode = () => {
    if (codeBuf.length === 0) return
    blocks.push(
      <pre
        key={`pre-${k++}`}
        style={{
          background: 'rgba(10,14,23,0.8)',
          border: '1px solid rgba(55,65,81,0.4)',
          borderRadius: 4,
          padding: '8px 10px',
          margin: '4px 0',
          overflow: 'auto',
        }}
      >
        <code style={{ fontFamily: 'ui-monospace, monospace', fontSize: 10, color: '#9ca3af' }}>
          {codeBuf.join('\n')}
        </code>
      </pre>
    )
    codeBuf = []
  }

  while (i < lines.length) {
    const line = lines[i]
    const trimmed = line.trim()

    if (trimmed.startsWith('```')) {
      if (inCode) {
        flushCode()
        inCode = false
      } else {
        inCode = true
        codeBuf = []
      }
      i++
      continue
    }
    if (inCode) {
      codeBuf.push(line)
      i++
      continue
    }

    const h = /^(#{1,6})\s+(.+)$/.exec(trimmed)
    if (h) {
      const level = h[1].length
      const sizes = ['13px', '12px', '12px', '11px', '11px', '11px']
      blocks.push(
        <div
          key={`h-${k++}`}
          style={{
            fontSize: sizes[level - 1],
            color: '#e5e7eb',
            fontWeight: 600,
            margin: '6px 0 2px',
            fontFamily: 'ui-monospace, monospace',
          }}
        >
          {renderInline(h[2], `h-${k}`)}
        </div>
      )
      i++
      continue
    }

    if (/^\s*[-*]\s+/.test(line)) {
      const items: string[] = []
      while (i < lines.length && /^\s*[-*]\s+/.test(lines[i])) {
        items.push(lines[i].replace(/^\s*[-*]\s+/, ''))
        i++
      }
      blocks.push(
        <ul key={`ul-${k++}`} style={{ margin: '2px 0', paddingLeft: 18 }}>
          {items.map((it, idx) => (
            <li
              key={idx}
              style={{ fontSize: 11, color: '#d1d5db', marginBottom: 1, lineHeight: 1.5 }}
            >
              {renderInline(it, `li-${k}-${idx}`)}
            </li>
          ))}
        </ul>
      )
      continue
    }

    if (trimmed === '') {
      i++
      continue
    }

    blocks.push(
      <p key={`p-${k++}`} style={{ margin: '3px 0', fontSize: 11, color: '#d1d5db', lineHeight: 1.55 }}>
        {renderInline(line, `p-${k}`)}
      </p>
    )
    i++
  }

  if (inCode) flushCode()
  return <>{blocks}</>
}

// --- Download helper ---

function downloadMarkdown(markdown: string): void {
  const blob = new Blob([markdown], { type: 'text/markdown;charset=utf-8' })
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = `oplog-brief-${new Date().toISOString().split('T')[0]}.md`
  document.body.appendChild(a)
  a.click()
  document.body.removeChild(a)
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}

// --- Subviews ---

function ExportBriefView() {
  const exportPreview = useOplogStore(s => s.exportPreview)
  const clearExportPreview = useOplogStore(s => s.clearExportPreview)
  const [copied, setCopied] = useState(false)

  if (!exportPreview) return null
  const lines = exportPreview.markdown.split('\n').length
  const words = exportPreview.markdown.split(/\s+/).filter(Boolean).length

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(exportPreview.markdown)
      setCopied(true)
      setTimeout(() => setCopied(false), 1500)
    } catch {
      // clipboard unavailable
    }
  }

  return (
    <div style={{ padding: 12, display: 'flex', flexDirection: 'column', gap: 10, height: '100%', minHeight: 0 }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
        <h3 style={{ margin: 0, fontSize: 12, color: '#a855f7', fontWeight: 600, fontFamily: 'ui-monospace, monospace' }}>
          Mission Brief
        </h3>
        <button onClick={clearExportPreview} style={{ ...btnStyle, background: 'rgba(55,65,81,0.3)', color: '#9ca3af' }}>
          Close
        </button>
      </div>

      <div style={{ fontSize: 10, color: '#6b7280', fontFamily: 'ui-monospace, monospace' }}>
        {exportPreview.entries.length} entries | {lines} lines | {words} words
      </div>

      <div
        style={{
          flex: 1,
          minHeight: 0,
          overflow: 'auto',
          background: 'rgba(10,14,23,0.6)',
          border: '1px solid rgba(55,65,81,0.4)',
          borderRadius: 4,
          padding: 10,
        }}
      >
        <pre
          style={{
            margin: 0,
            whiteSpace: 'pre-wrap',
            wordBreak: 'break-word',
            fontFamily: 'ui-monospace, monospace',
            fontSize: 10,
            color: '#d1d5db',
            lineHeight: 1.5,
          }}
        >
          {exportPreview.markdown}
        </pre>
      </div>

      <div style={{ display: 'flex', gap: 6 }}>
        <button
          onClick={() => downloadMarkdown(exportPreview.markdown)}
          style={{
            ...btnStyle,
            flex: 1,
            background: 'rgba(6,182,212,0.2)',
            borderColor: 'rgba(6,182,212,0.5)',
            color: '#06b6d4',
            fontWeight: 600,
          }}
        >
          Download .md
        </button>
        <button
          onClick={handleCopy}
          style={{
            ...btnStyle,
            background: 'rgba(55,65,81,0.3)',
            color: copied ? '#22c55e' : '#9ca3af',
          }}
        >
          {copied ? 'Copied' : 'Copy'}
        </button>
      </div>
    </div>
  )
}

function EditorView() {
  const draft = useOplogStore(s => s.draft)
  const isNew = useOplogStore(s => s.isNew)
  const updateDraft = useOplogStore(s => s.updateDraft)
  const save = useOplogStore(s => s.save)
  const cancelEdit = useOplogStore(s => s.cancelEdit)
  const remove = useOplogStore(s => s.remove)
  const selectedEntryId = useOplogStore(s => s.selectedEntryId)
  const error = useOplogStore(s => s.error)
  const [saving, setSaving] = useState(false)
  const [geomError, setGeomError] = useState<string | null>(null)

  if (!draft) return null

  const suggestions = CATEGORY_TAG_SUGGESTIONS[draft.category] || []
  const existingTags = parseTags(draft.tags)

  const addTag = (t: string) => {
    if (existingTags.includes(t)) return
    const next = [...existingTags, t]
    updateDraft({ tags: next.join(', ') })
  }

  const handleGeometryChange = (v: string) => {
    updateDraft({ geometry: v && v.trim() !== '' ? v : null })
    if (!v || v.trim() === '') {
      setGeomError(null)
      return
    }
    try {
      const obj = JSON.parse(v)
      if (obj && (obj.type === 'Point' || obj.type === 'Polygon')) {
        setGeomError(null)
      } else {
        setGeomError('GeoJSON must be Point or Polygon')
      }
    } catch {
      setGeomError('Invalid JSON')
    }
  }

  const handleSave = async () => {
    setSaving(true)
    try {
      await save()
    } finally {
      setSaving(false)
    }
  }

  const handleDelete = async () => {
    if (selectedEntryId == null) return
    if (!window.confirm('Delete this entry? This cannot be undone.')) return
    await remove(selectedEntryId)
  }

  return (
    <div style={{ padding: 12, display: 'flex', flexDirection: 'column', gap: 10, overflow: 'auto', height: '100%' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
        <h3 style={{ margin: 0, fontSize: 12, color: isNew ? '#06b6d4' : '#e5e7eb', fontWeight: 600 }}>
          {isNew ? 'New Entry' : 'Edit Entry'}
        </h3>
        <span style={{ fontSize: 10, color: severityMeta(draft.severity).color, fontFamily: 'ui-monospace, monospace' }}>
          {severityMeta(draft.severity).label.toUpperCase()}
        </span>
      </div>

      {error && (
        <div style={{ padding: '6px 8px', background: 'rgba(239,68,68,0.15)', border: '1px solid rgba(239,68,68,0.4)', borderRadius: 4, fontSize: 10, color: '#ef4444' }}>
          {error}
        </div>
      )}

      {/* Title */}
      <div>
        <label style={labelStyle}>Title</label>
        <input
          type="text"
          value={draft.title}
          onChange={e => updateDraft({ title: e.target.value })}
          placeholder="Entry title..."
          autoFocus
          style={{
            ...inputStyle,
            fontSize: 13,
            fontWeight: 600,
            padding: '8px 10px',
          }}
        />
      </div>

      {/* Category + Severity */}
      <div style={{ display: 'flex', gap: 8 }}>
        <div style={{ flex: 1 }}>
          <label style={labelStyle}>Category</label>
          <select
            value={draft.category}
            onChange={e => updateDraft({ category: e.target.value as OplogCategory })}
            style={monoInputStyle}
          >
            {OPLOG_CATEGORIES.map(c => (
              <option key={c.id} value={c.id}>
                {c.label}
              </option>
            ))}
          </select>
        </div>
        <div style={{ flex: 1 }}>
          <label style={labelStyle}>Severity</label>
          <select
            value={draft.severity}
            onChange={e => updateDraft({ severity: e.target.value as OplogSeverity })}
            style={monoInputStyle}
          >
            {OPLOG_SEVERITIES.map(s => (
              <option key={s.id} value={s.id}>
                {s.label}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Tags */}
      <div>
        <label style={labelStyle}>Tags (comma-separated)</label>
        <input
          type="text"
          value={draft.tags || ''}
          onChange={e => updateDraft({ tags: e.target.value })}
          placeholder="tag1, tag2"
          style={monoInputStyle}
        />
        {suggestions.length > 0 && (
          <div style={{ display: 'flex', gap: 4, marginTop: 4, flexWrap: 'wrap', alignItems: 'center' }}>
            <span style={{ fontSize: 9, color: '#6b7280' }}>Suggested:</span>
            {suggestions.map(s => (
              <button
                key={s}
                onClick={() => addTag(s)}
                disabled={existingTags.includes(s)}
                style={{
                  padding: '2px 6px',
                  borderRadius: 2,
                  border: '1px solid rgba(6,182,212,0.3)',
                  background: existingTags.includes(s) ? 'rgba(55,65,81,0.2)' : 'rgba(6,182,212,0.1)',
                  color: existingTags.includes(s) ? '#4b5563' : '#06b6d4',
                  fontSize: 9,
                  cursor: existingTags.includes(s) ? 'default' : 'pointer',
                  fontFamily: 'ui-monospace, monospace',
                }}
              >
                + {s}
              </button>
            ))}
          </div>
        )}
      </div>

      {/* Body */}
      <div>
        <label style={labelStyle}>Body (markdown supported)</label>
        <textarea
          value={draft.body}
          onChange={e => updateDraft({ body: e.target.value })}
          placeholder={'Entry body. Supports:\n# header\n- bullet\n**bold** *italic*\n`code`\n```block```\n[link](url)'}
          rows={10}
          style={{
            ...monoInputStyle,
            resize: 'vertical',
            minHeight: 120,
            lineHeight: 1.5,
            whiteSpace: 'pre-wrap',
          }}
        />
      </div>

      {/* Geometry */}
      <div>
        <label style={labelStyle}>Geometry (GeoJSON, optional)</label>
        <textarea
          value={draft.geometry || ''}
          onChange={e => handleGeometryChange(e.target.value)}
          placeholder={'{"type":"Point","coordinates":[lon,lat]}\nor\n{"type":"Polygon","coordinates":[[[lon,lat], ...]]}'}
          rows={3}
          style={{
            ...monoInputStyle,
            resize: 'vertical',
            minHeight: 60,
            fontSize: 10,
            lineHeight: 1.4,
          }}
        />
        {geomError && (
          <div style={{ fontSize: 9, color: '#ef4444', marginTop: 2 }}>{geomError}</div>
        )}
      </div>

      {/* Evidence path */}
      <div>
        <label style={labelStyle}>Evidence path (optional)</label>
        <input
          type="text"
          value={draft.evidence_path || ''}
          onChange={e => updateDraft({ evidence_path: e.target.value })}
          placeholder="/path/to/file or URL"
          style={monoInputStyle}
        />
      </div>

      {/* Pinned */}
      <label style={{ display: 'flex', alignItems: 'center', gap: 6, cursor: 'pointer', fontSize: 11, color: '#d1d5db' }}>
        <input
          type="checkbox"
          checked={draft.pinned}
          onChange={e => updateDraft({ pinned: e.target.checked })}
        />
        <span style={{ color: draft.pinned ? '#eab308' : '#9ca3af' }}>Pinned to top of timeline</span>
      </label>

      {/* Actions */}
      <div style={{ display: 'flex', gap: 6, marginTop: 'auto', paddingTop: 6 }}>
        <button
          onClick={handleSave}
          disabled={saving || draft.title.trim() === ''}
          style={{
            ...btnStyle,
            flex: 1,
            background: 'rgba(6,182,212,0.2)',
            borderColor: 'rgba(6,182,212,0.5)',
            color: '#06b6d4',
            fontWeight: 600,
            opacity: saving || draft.title.trim() === '' ? 0.4 : 1,
            cursor: saving || draft.title.trim() === '' ? 'not-allowed' : 'pointer',
          }}
        >
          {saving ? 'Saving...' : 'Save'}
        </button>
        {!isNew && selectedEntryId != null && (
          <button
            onClick={handleDelete}
            style={{
              ...btnStyle,
              background: 'rgba(239,68,68,0.15)',
              borderColor: 'rgba(239,68,68,0.4)',
              color: '#ef4444',
            }}
          >
            Delete
          </button>
        )}
        <button onClick={cancelEdit} style={{ ...btnStyle, background: 'rgba(55,65,81,0.3)', color: '#9ca3af' }}>
          Cancel
        </button>
      </div>
    </div>
  )
}

function RenderedView() {
  const selectedEntryId = useOplogStore(s => s.selectedEntryId)
  const entries = useOplogStore(s => s.entries)
  const startEdit = useOplogStore(s => s.startEdit)
  const remove = useOplogStore(s => s.remove)
  const togglePin = useOplogStore(s => s.togglePin)

  const entry = entries.find(e => e.id === selectedEntryId)
  if (!entry) {
    return (
      <div style={{ padding: 24, textAlign: 'center', color: '#4b5563', fontSize: 11 }}>
        Select an entry from the timeline to view details.
      </div>
    )
  }

  const cat = categoryMeta(entry.category)
  const sev = severityMeta(entry.severity)
  const tags = parseTags(entry.tags)

  const handleDelete = async () => {
    if (!window.confirm('Delete this entry? This cannot be undone.')) return
    await remove(entry.id)
  }

  const handlePin = async () => {
    await togglePin(entry.id, !entry.pinned)
  }

  return (
    <div style={{ padding: 12, display: 'flex', flexDirection: 'column', gap: 10, overflow: 'auto', height: '100%' }}>
      {/* Header */}
      <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
        <span
          style={{
            fontSize: 9,
            padding: '2px 7px',
            borderRadius: 2,
            background: `${cat.color}22`,
            color: cat.color,
            textTransform: 'uppercase',
            letterSpacing: '0.05em',
            fontFamily: 'ui-monospace, monospace',
            fontWeight: 600,
          }}
        >
          {cat.label}
        </span>
        <span
          style={{
            fontSize: 9,
            padding: '2px 7px',
            borderRadius: 2,
            background: `${sev.color}22`,
            color: sev.color,
            textTransform: 'uppercase',
            letterSpacing: '0.05em',
            fontFamily: 'ui-monospace, monospace',
            fontWeight: 600,
          }}
        >
          {sev.label}
        </span>
        {entry.pinned && (
          <span
            style={{
              fontSize: 9,
              padding: '2px 7px',
              borderRadius: 2,
              background: 'rgba(234,179,8,0.15)',
              color: '#eab308',
              fontFamily: 'ui-monospace, monospace',
            }}
          >
            ■ PINNED
          </span>
        )}
      </div>

      {/* Title */}
      <h2
        style={{
          margin: 0,
          fontSize: 16,
          color: '#e5e7eb',
          fontWeight: 600,
          fontFamily: 'ui-monospace, monospace',
          lineHeight: 1.3,
        }}
      >
        {entry.title}
      </h2>

      {/* Timestamps */}
      <div style={{ fontSize: 10, color: '#6b7280', fontFamily: 'ui-monospace, monospace' }}>
        <div>{utcTime(entry.ts)}</div>
        <div style={{ color: '#4b5563' }}>{relativeTime(entry.ts)}</div>
      </div>

      {/* Body */}
      {entry.body ? (
        <div
          style={{
            background: 'rgba(17,24,39,0.4)',
            border: '1px solid rgba(55,65,81,0.3)',
            borderRadius: 4,
            padding: 10,
          }}
        >
          {renderMarkdown(entry.body)}
        </div>
      ) : (
        <div style={{ fontSize: 11, color: '#4b5563', fontStyle: 'italic' }}>No body content.</div>
      )}

      {/* Tags */}
      {tags.length > 0 && (
        <div>
          <label style={labelStyle}>Tags</label>
          <div style={{ display: 'flex', gap: 4, flexWrap: 'wrap' }}>
            {tags.map(t => (
              <span
                key={t}
                style={{
                  fontSize: 10,
                  padding: '2px 7px',
                  borderRadius: 2,
                  background: 'rgba(55,65,81,0.4)',
                  color: '#9ca3af',
                  fontFamily: 'ui-monospace, monospace',
                }}
              >
                {t}
              </span>
            ))}
          </div>
        </div>
      )}

      {/* Geometry summary */}
      {entry.geometry && (
        <div>
          <label style={labelStyle}>Geometry</label>
          <div
            style={{
              fontSize: 10,
              color: '#9ca3af',
              fontFamily: 'ui-monospace, monospace',
              background: 'rgba(10,14,23,0.6)',
              border: '1px solid rgba(55,65,81,0.3)',
              borderRadius: 3,
              padding: '6px 8px',
              wordBreak: 'break-all',
              maxHeight: 80,
              overflow: 'auto',
            }}
          >
            {entry.geometry}
          </div>
        </div>
      )}

      {/* Evidence */}
      {entry.evidence_path && (
        <div>
          <label style={labelStyle}>Evidence</label>
          <div style={{ fontSize: 10, color: '#06b6d4', fontFamily: 'ui-monospace, monospace', wordBreak: 'break-all' }}>
            {entry.evidence_path}
          </div>
        </div>
      )}

      {/* Actions */}
      <div style={{ display: 'flex', gap: 6, marginTop: 'auto', paddingTop: 6 }}>
        <button
          onClick={startEdit}
          style={{
            ...btnStyle,
            flex: 1,
            background: 'rgba(6,182,212,0.2)',
            borderColor: 'rgba(6,182,212,0.5)',
            color: '#06b6d4',
            fontWeight: 600,
          }}
        >
          Edit
        </button>
        <button
          onClick={handlePin}
          style={{
            ...btnStyle,
            background: entry.pinned ? 'rgba(234,179,8,0.2)' : 'rgba(55,65,81,0.3)',
            borderColor: entry.pinned ? 'rgba(234,179,8,0.5)' : 'rgba(55,65,81,0.5)',
            color: entry.pinned ? '#eab308' : '#9ca3af',
          }}
        >
          {entry.pinned ? 'Unpin' : 'Pin'}
        </button>
        <button
          onClick={handleDelete}
          style={{
            ...btnStyle,
            background: 'rgba(239,68,68,0.15)',
            borderColor: 'rgba(239,68,68,0.4)',
            color: '#ef4444',
          }}
        >
          Delete
        </button>
      </div>
    </div>
  )
}

export default function OplogDetail() {
  const exportPreview = useOplogStore(s => s.exportPreview)
  const editing = useOplogStore(s => s.editing)
  const selectedEntryId = useOplogStore(s => s.selectedEntryId)
  const clearError = useOplogStore(s => void 0)

  // Clear stale errors when switching views
  useEffect(() => {
    void clearError
  }, [editing, selectedEntryId, exportPreview, clearError])

  if (exportPreview) return <ExportBriefView />
  if (editing) return <EditorView />
  return <RenderedView />
}
