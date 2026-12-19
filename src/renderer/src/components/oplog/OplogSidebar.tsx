import { useEffect } from 'react'
import { useOplogStore } from '@/stores/oplogStore'
import {
  OPLOG_CATEGORIES,
  categoryMeta,
  severityMeta,
  relativeTime,
  parseTags,
  type OplogCategory,
} from '@/types/oplog'
import type { OperatorEntryRecord } from '../../../../preload/types'

const inputStyle: React.CSSProperties = {
  width: '100%',
  padding: '5px 8px',
  borderRadius: 4,
  background: 'rgba(17,24,39,0.8)',
  border: '1px solid rgba(55,65,81,0.5)',
  color: '#e5e7eb',
  fontSize: 11,
  fontFamily: 'ui-monospace, monospace',
  outline: 'none',
}

const btnStyle: React.CSSProperties = {
  padding: '5px 10px',
  borderRadius: 4,
  border: '1px solid rgba(55,65,81,0.5)',
  cursor: 'pointer',
  fontSize: 11,
  fontFamily: 'ui-monospace, monospace',
}

function EntryCard({
  entry,
  selected,
  onClick,
}: {
  entry: OperatorEntryRecord
  selected: boolean
  onClick: () => void
}) {
  const cat = categoryMeta(entry.category)
  const sev = severityMeta(entry.severity)
  const tags = parseTags(entry.tags)

  return (
    <button
      onClick={onClick}
      style={{
        display: 'flex',
        width: '100%',
        textAlign: 'left',
        background: selected ? 'rgba(6,182,212,0.12)' : 'rgba(17,24,39,0.45)',
        border: selected ? '1px solid rgba(6,182,212,0.5)' : '1px solid rgba(55,65,81,0.35)',
        borderRadius: 4,
        padding: '7px 8px 7px 0',
        cursor: 'pointer',
        gap: 8,
        alignItems: 'stretch',
      }}
    >
      {/* Severity color bar */}
      <div style={{ width: 3, flexShrink: 0, borderRadius: 2, background: sev.color, alignSelf: 'stretch' }} />

      <div style={{ flex: 1, minWidth: 0 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
          {entry.pinned && (
            <span style={{ color: '#eab308', fontSize: 10, flexShrink: 0 }} aria-label="pinned">
              {'■'}
            </span>
          )}
          <span
            style={{
              fontSize: 9,
              textTransform: 'uppercase',
              letterSpacing: '0.04em',
              color: cat.color,
              fontFamily: 'ui-monospace, monospace',
              flexShrink: 0,
            }}
          >
            {cat.label}
          </span>
          <span style={{ fontSize: 9, color: '#6b7280', marginLeft: 'auto', flexShrink: 0 }}>
            {relativeTime(entry.ts)}
          </span>
        </div>

        <div
          style={{
            fontSize: 11,
            color: '#e5e7eb',
            marginTop: 2,
            overflow: 'hidden',
            textOverflow: 'ellipsis',
            whiteSpace: 'nowrap',
            fontFamily: 'ui-monospace, monospace',
          }}
        >
          {entry.title || '(untitled)'}
        </div>

        {entry.body && (
          <div
            style={{
              fontSize: 10,
              color: '#9ca3af',
              marginTop: 2,
              overflow: 'hidden',
              textOverflow: 'ellipsis',
              whiteSpace: 'nowrap',
            }}
          >
            {entry.body.split('\n')[0]}
          </div>
        )}

        {tags.length > 0 && (
          <div style={{ display: 'flex', gap: 3, marginTop: 3, flexWrap: 'wrap' }}>
            {tags.slice(0, 4).map(t => (
              <span
                key={t}
                style={{
                  fontSize: 9,
                  padding: '1px 5px',
                  borderRadius: 2,
                  background: 'rgba(55,65,81,0.4)',
                  color: '#9ca3af',
                  fontFamily: 'ui-monospace, monospace',
                }}
              >
                {t}
              </span>
            ))}
            {tags.length > 4 && (
              <span style={{ fontSize: 9, color: '#6b7280' }}>+{tags.length - 4}</span>
            )}
          </div>
        )}
      </div>
    </button>
  )
}

export default function OplogSidebar() {
  const entries = useOplogStore(s => s.entries)
  const isLoading = useOplogStore(s => s.isLoading)
  const category = useOplogStore(s => s.category)
  const tag = useOplogStore(s => s.tag)
  const pinnedOnly = useOplogStore(s => s.pinnedOnly)
  const searchQuery = useOplogStore(s => s.searchQuery)
  const selectedEntryId = useOplogStore(s => s.selectedEntryId)
  const editing = useOplogStore(s => s.editing)
  const exportPreview = useOplogStore(s => s.exportPreview)

  const load = useOplogStore(s => s.load)
  const startNew = useOplogStore(s => s.startNew)
  const exportBrief = useOplogStore(s => s.exportBrief)
  const setSearchQuery = useOplogStore(s => s.setSearchQuery)
  const setFilterCategory = useOplogStore(s => s.setFilterCategory)
  const setFilterTag = useOplogStore(s => s.setFilterTag)
  const setFilterPinnedOnly = useOplogStore(s => s.setFilterPinnedOnly)
  const selectEntry = useOplogStore(s => s.selectEntry)
  const clearExportPreview = useOplogStore(s => s.clearExportPreview)
  const getFilteredEntries = useOplogStore(s => s.getFilteredEntries)

  useEffect(() => {
    void load()
  }, []) // eslint-disable-line react-hooks/exhaustive-deps

  const filtered = getFilteredEntries()
  const sorted = [...filtered].sort((a, b) => {
    if (a.pinned !== b.pinned) return a.pinned ? -1 : 1
    return b.ts - a.ts
  })

  const handleExport = () => {
    if (exportPreview) {
      clearExportPreview()
      return
    }
    void exportBrief()
  }

  return (
    <div style={{ display: 'flex', flexDirection: 'column', height: '100%', gap: 8, padding: 8 }}>
      {/* Action bar */}
      <div style={{ display: 'flex', gap: 4 }}>
        <button
          onClick={startNew}
          style={{
            ...btnStyle,
            flex: 1,
            background: editing ? 'rgba(6,182,212,0.35)' : 'rgba(6,182,212,0.2)',
            borderColor: 'rgba(6,182,212,0.5)',
            color: '#06b6d4',
            fontWeight: 600,
          }}
        >
          + New Entry
        </button>
        <button
          onClick={handleExport}
          style={{
            ...btnStyle,
            flex: 1,
            background: exportPreview ? 'rgba(168,85,247,0.25)' : 'rgba(55,65,81,0.3)',
            borderColor: exportPreview ? 'rgba(168,85,247,0.5)' : 'rgba(55,65,81,0.5)',
            color: exportPreview ? '#a855f7' : '#9ca3af',
          }}
        >
          {exportPreview ? 'Close Brief' : 'Export Brief'}
        </button>
      </div>

      {/* Search */}
      <input
        type="text"
        value={searchQuery}
        onChange={e => setSearchQuery(e.target.value)}
        placeholder="Search title, body, tags..."
        style={inputStyle}
      />

      {/* Category pills */}
      <div>
        <label
          style={{
            fontSize: 10,
            color: '#6b7280',
            textTransform: 'uppercase',
            letterSpacing: '0.05em',
            display: 'block',
            marginBottom: 3,
          }}
        >
          Category
        </label>
        <div style={{ display: 'flex', gap: 3, flexWrap: 'wrap' }}>
          <button
            onClick={() => setFilterCategory(null)}
            style={{
              padding: '3px 8px',
              borderRadius: 3,
              border: 'none',
              cursor: 'pointer',
              background: !category ? 'rgba(6,182,212,0.25)' : 'rgba(55,65,81,0.2)',
              color: !category ? '#06b6d4' : '#9ca3af',
              fontSize: 10,
              fontFamily: 'ui-monospace, monospace',
            }}
          >
            All
          </button>
          {OPLOG_CATEGORIES.map(cat => {
            const active = category === (cat.id as OplogCategory)
            return (
              <button
                key={cat.id}
                onClick={() => setFilterCategory(active ? null : cat.id)}
                style={{
                  padding: '3px 8px',
                  borderRadius: 3,
                  border: 'none',
                  cursor: 'pointer',
                  background: active ? `${cat.color}33` : 'rgba(55,65,81,0.2)',
                  color: active ? cat.color : '#9ca3af',
                  fontSize: 10,
                  fontFamily: 'ui-monospace, monospace',
                }}
              >
                {cat.label}
              </button>
            )
          })}
        </div>
      </div>

      {/* Pinned toggle + Tag filter */}
      <div style={{ display: 'flex', gap: 4, alignItems: 'center' }}>
        <button
          onClick={() => setFilterPinnedOnly(!pinnedOnly)}
          style={{
            ...btnStyle,
            background: pinnedOnly ? 'rgba(234,179,8,0.2)' : 'rgba(55,65,81,0.3)',
            borderColor: pinnedOnly ? 'rgba(234,179,8,0.5)' : 'rgba(55,65,81,0.5)',
            color: pinnedOnly ? '#eab308' : '#9ca3af',
            fontSize: 10,
            padding: '5px 8px',
            flexShrink: 0,
          }}
          aria-pressed={pinnedOnly}
        >
          ■ Pinned
        </button>
        <input
          type="text"
          value={tag || ''}
          onChange={e => setFilterTag(e.target.value)}
          placeholder="tag filter"
          style={{ ...inputStyle, fontSize: 10 }}
        />
      </div>

      {/* Entry list */}
      <div style={{ flex: 1, overflow: 'auto', display: 'flex', flexDirection: 'column', gap: 4, minHeight: 0 }}>
        {isLoading && entries.length === 0 ? (
          <div style={{ padding: 16, textAlign: 'center', color: '#6b7280', fontSize: 11 }}>
            Loading entries...
          </div>
        ) : sorted.length === 0 ? (
          <div style={{ padding: 16, textAlign: 'center', color: '#4b5563', fontSize: 11 }}>
            {entries.length === 0 ? 'No entries yet. Create one to start the log.' : 'No entries match filters.'}
          </div>
        ) : (
          sorted.map(entry => (
            <EntryCard
              key={entry.id}
              entry={entry}
              selected={selectedEntryId === entry.id && !editing}
              onClick={() => selectEntry(entry.id)}
            />
          ))
        )}
      </div>

      {/* Footer */}
      <div style={{ fontSize: 10, color: '#6b7280', textAlign: 'center', padding: 4, fontFamily: 'ui-monospace, monospace' }}>
        {filtered.length} shown | {entries.length} total
      </div>
    </div>
  )
}
