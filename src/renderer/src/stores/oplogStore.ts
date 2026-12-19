import { create } from 'zustand'
import type { OperatorEntryRecord, BriefExportRecord } from '../../../preload/types'
import type { OplogCategory, OplogDraft } from '../types/oplog'
import { emptyDraft, draftFromEntry } from '../types/oplog'

interface OplogFilters {
  category: OplogCategory | null
  tag: string | null
  pinnedOnly: boolean
  since: number | null
}

interface OplogState extends OplogFilters {
  entries: OperatorEntryRecord[]
  isLoading: boolean
  error: string | null
  searchQuery: string

  selectedEntryId: number | null
  editing: boolean
  isNew: boolean
  draft: OplogDraft | null

  exportPreview: BriefExportRecord | null

  load: () => Promise<void>
  setFilterCategory: (c: OplogCategory | null) => void
  setFilterTag: (t: string | null) => void
  setFilterPinnedOnly: (b: boolean) => void
  setFilterSince: (ts: number | null) => void
  setSearchQuery: (q: string) => void

  selectEntry: (id: number | null) => void
  startNew: () => void
  startEdit: () => void
  cancelEdit: () => void
  updateDraft: (patch: Partial<OplogDraft>) => void
  save: () => Promise<OperatorEntryRecord | null>
  remove: (id: number) => Promise<void>
  togglePin: (id: number, pinned: boolean) => Promise<void>

  exportBrief: () => Promise<void>
  clearExportPreview: () => void

  getFilteredEntries: () => OperatorEntryRecord[]
}

function buildApiFilters(s: OplogState) {
  const filters: { category?: string; since?: number; pinnedOnly?: boolean; tag?: string } = {}
  if (s.category) filters.category = s.category
  if (s.since != null) filters.since = s.since
  if (s.pinnedOnly) filters.pinnedOnly = true
  if (s.tag && s.tag.trim() !== '') filters.tag = s.tag.trim()
  return filters
}

export const useOplogStore = create<OplogState>()((set, get) => ({
  entries: [],
  isLoading: false,
  error: null,
  searchQuery: '',

  category: null,
  tag: null,
  pinnedOnly: false,
  since: null,

  selectedEntryId: null,
  editing: false,
  isNew: false,
  draft: null,

  exportPreview: null,

  load: async () => {
    set({ isLoading: true, error: null })
    try {
      const filters = buildApiFilters(get())
      const entries = await window.api.oplog.get(filters)
      set({ entries, isLoading: false })
    } catch (err) {
      console.error('[Oplog] Failed to load entries:', err)
      set({ isLoading: false, error: err instanceof Error ? err.message : String(err) })
    }
  },

  setFilterCategory: (c) => {
    set({ category: c })
    void get().load()
  },
  setFilterTag: (t) => {
    set({ tag: t && t.trim() === '' ? null : t })
    void get().load()
  },
  setFilterPinnedOnly: (b) => {
    set({ pinnedOnly: b })
    void get().load()
  },
  setFilterSince: (ts) => {
    set({ since: ts })
    void get().load()
  },
  setSearchQuery: (q) => set({ searchQuery: q }),

  selectEntry: (id) =>
    set({ selectedEntryId: id, editing: false, isNew: false, draft: null, exportPreview: null }),

  startNew: () =>
    set({
      selectedEntryId: null,
      editing: true,
      isNew: true,
      draft: emptyDraft(),
      exportPreview: null,
    }),

  startEdit: () => {
    const { selectedEntryId, entries } = get()
    if (selectedEntryId == null) return
    const entry = entries.find(e => e.id === selectedEntryId)
    if (!entry) return
    set({ editing: true, isNew: false, draft: draftFromEntry(entry), exportPreview: null })
  },

  cancelEdit: () => set({ editing: false, isNew: false, draft: null }),

  updateDraft: (patch) =>
    set((s) => (s.draft ? { draft: { ...s.draft, ...patch } } : {})),

  save: async () => {
    const { draft, isNew, selectedEntryId } = get()
    if (!draft) return null
    if (draft.title.trim() === '') {
      set({ error: 'Title is required' })
      return null
    }
    try {
      const payload = {
        category: draft.category,
        severity: draft.severity,
        title: draft.title.trim(),
        body: draft.body && draft.body.trim() !== '' ? draft.body : null,
        evidence_path: draft.evidence_path && draft.evidence_path.trim() !== '' ? draft.evidence_path : null,
        geometry: draft.geometry && draft.geometry.trim() !== '' ? draft.geometry : null,
        tags: draft.tags && draft.tags.trim() !== '' ? draft.tags : null,
        pinned: !!draft.pinned,
      }
      if (isNew) {
        const created = await window.api.oplog.add(payload)
        set({ editing: false, isNew: false, draft: null, selectedEntryId: created.id })
        await get().load()
        return created
      }
      if (selectedEntryId != null) {
        await window.api.oplog.update(selectedEntryId, payload)
        set({ editing: false, isNew: false, draft: null })
        await get().load()
      }
      return null
    } catch (err) {
      console.error('[Oplog] Save failed:', err)
      set({ error: err instanceof Error ? err.message : String(err) })
      return null
    }
  },

  remove: async (id) => {
    try {
      await window.api.oplog.delete(id)
      const { selectedEntryId } = get()
      set((s) => ({
        entries: s.entries.filter(e => e.id !== id),
        selectedEntryId: selectedEntryId === id ? null : selectedEntryId,
        editing: selectedEntryId === id ? false : s.editing,
        isNew: selectedEntryId === id ? false : s.isNew,
        draft: selectedEntryId === id ? null : s.draft,
      }))
    } catch (err) {
      console.error('[Oplog] Delete failed:', err)
      set({ error: err instanceof Error ? err.message : String(err) })
    }
  },

  togglePin: async (id, pinned) => {
    try {
      await window.api.oplog.pin(id, pinned)
      set((s) => ({
        entries: s.entries.map(e => (e.id === id ? { ...e, pinned } : e)),
      }))
    } catch (err) {
      console.error('[Oplog] Pin toggle failed:', err)
      set({ error: err instanceof Error ? err.message : String(err) })
    }
  },

  exportBrief: async () => {
    set({ isLoading: true, error: null })
    try {
      const { category, since } = get()
      const filters: { category?: string; since?: number } = {}
      if (category) filters.category = category
      if (since != null) filters.since = since
      const result = await window.api.oplog.export(filters)
      set({ exportPreview: result, isLoading: false, editing: false, isNew: false, draft: null })
    } catch (err) {
      console.error('[Oplog] Export failed:', err)
      set({ isLoading: false, error: err instanceof Error ? err.message : String(err) })
    }
  },

  clearExportPreview: () => set({ exportPreview: null }),

  getFilteredEntries: () => {
    const { entries, searchQuery } = get()
    const q = searchQuery.trim().toLowerCase()
    if (q === '') return entries
    return entries.filter(e => {
      if (e.title && e.title.toLowerCase().includes(q)) return true
      if (e.body && e.body.toLowerCase().includes(q)) return true
      if (e.tags && e.tags.toLowerCase().includes(q)) return true
      return false
    })
  },
}))
