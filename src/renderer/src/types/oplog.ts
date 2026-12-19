import type { OperatorEntryRecord } from '../../../preload/types'

export type OplogCategory = 'observation' | 'event' | 'alert' | 'decision' | 'note' | 'intel'
export type OplogSeverity = 'info' | 'warn' | 'critical'

export interface OplogCategoryMeta {
  id: OplogCategory
  label: string
  color: string
  description: string
}

export interface OplogSeverityMeta {
  id: OplogSeverity
  label: string
  color: string
}

export const OPLOG_CATEGORIES: OplogCategoryMeta[] = [
  { id: 'observation', label: 'Observation', color: '#06b6d4', description: 'General data point or sensor reading' },
  { id: 'event', label: 'Event', color: '#a855f7', description: 'Something happened at a specific time' },
  { id: 'alert', label: 'Alert', color: '#ef4444', description: 'Cross-reference to the alerts module' },
  { id: 'decision', label: 'Decision', color: '#22c55e', description: 'Operator choice or call made' },
  { id: 'note', label: 'Note', color: '#6b7280', description: 'Informational, no action required' },
  { id: 'intel', label: 'Intel', color: '#f97316', description: 'Analysis or assessed product' },
]

export const OPLOG_SEVERITIES: OplogSeverityMeta[] = [
  { id: 'info', label: 'Info', color: '#06b6d4' },
  { id: 'warn', label: 'Warn', color: '#f59e0b' },
  { id: 'critical', label: 'Critical', color: '#ef4444' },
]

export const OPLOG_CATEGORY_MAP: Record<OplogCategory, OplogCategoryMeta> = OPLOG_CATEGORIES.reduce(
  (acc, c) => {
    acc[c.id] = c
    return acc
  },
  {} as Record<OplogCategory, OplogCategoryMeta>
)

export const OPLOG_SEVERITY_MAP: Record<OplogSeverity, OplogSeverityMeta> = OPLOG_SEVERITIES.reduce(
  (acc, s) => {
    acc[s.id] = s
    return acc
  },
  {} as Record<OplogSeverity, OplogSeverityMeta>
)

export function categoryMeta(cat: string): OplogCategoryMeta {
  return OPLOG_CATEGORY_MAP[cat as OplogCategory] || OPLOG_CATEGORY_MAP.note
}

export function severityMeta(sev: string): OplogSeverityMeta {
  return OPLOG_SEVERITY_MAP[sev as OplogSeverity] || OPLOG_SEVERITY_MAP.info
}

// Auto-tag suggestions keyed by category
export const CATEGORY_TAG_SUGGESTIONS: Partial<Record<OplogCategory, string[]>> = {
  alert: ['alert-source'],
  intel: ['analysis'],
}

// Parsed geometry helpers
export interface ParsedPoint {
  type: 'Point'
  lon: number
  lat: number
}
export interface ParsedPolygon {
  type: 'Polygon'
  rings: Array<Array<{ lon: number; lat: number }>>
}
export type ParsedGeometry = ParsedPoint | ParsedPolygon | null

export function parseGeometry(geom: string | null): ParsedGeometry {
  if (!geom || geom.trim() === '') return null
  try {
    const obj = JSON.parse(geom)
    if (!obj || typeof obj !== 'object') return null
    if (obj.type === 'Point' && Array.isArray(obj.coordinates) && obj.coordinates.length >= 2) {
      const [lon, lat] = obj.coordinates as number[]
      if (typeof lon !== 'number' || typeof lat !== 'number') return null
      return { type: 'Point', lon, lat }
    }
    if (obj.type === 'Polygon' && Array.isArray(obj.coordinates)) {
      const rings: Array<Array<{ lon: number; lat: number }>> = []
      for (const ring of obj.coordinates) {
        if (!Array.isArray(ring)) return null
        const pts: Array<{ lon: number; lat: number }> = []
        for (const p of ring) {
          if (!Array.isArray(p) || p.length < 2) return null
          const lon = (p as number[])[0]
          const lat = (p as number[])[1]
          if (typeof lon !== 'number' || typeof lat !== 'number') return null
          pts.push({ lon, lat })
        }
        rings.push(pts)
      }
      if (rings.length === 0) return null
      return { type: 'Polygon', rings }
    }
  } catch {
    // invalid JSON
  }
  return null
}

// Draft used by the editor (body / title always strings for form state)
export interface OplogDraft {
  category: OplogCategory
  severity: OplogSeverity
  title: string
  body: string
  evidence_path: string | null
  geometry: string | null
  tags: string | null
  pinned: boolean
}

export function emptyDraft(): OplogDraft {
  return {
    category: 'observation',
    severity: 'info',
    title: '',
    body: '',
    evidence_path: null,
    geometry: null,
    tags: null,
    pinned: false,
  }
}

export function draftFromEntry(e: OperatorEntryRecord): OplogDraft {
  return {
    category: (e.category as OplogCategory) || 'observation',
    severity: (e.severity as OplogSeverity) || 'info',
    title: e.title || '',
    body: e.body || '',
    evidence_path: e.evidence_path,
    geometry: e.geometry,
    tags: e.tags,
    pinned: !!e.pinned,
  }
}

// Time formatters
export function relativeTime(ts: number): string {
  const diff = Date.now() - ts
  if (diff < 0) return 'just now'
  const sec = Math.floor(diff / 1000)
  if (sec < 60) return `${sec}s ago`
  const min = Math.floor(sec / 60)
  if (min < 60) return `${min}m ago`
  const hr = Math.floor(min / 60)
  if (hr < 24) return `${hr}h ago`
  const day = Math.floor(hr / 24)
  if (day < 7) return `${day}d ago`
  if (day < 365) return new Date(ts).toLocaleDateString(undefined, { month: 'short', day: 'numeric' })
  return new Date(ts).toLocaleDateString()
}

export function utcTime(ts: number): string {
  return new Date(ts).toISOString().replace('T', ' ').replace(/\.\d+Z$/, ' UTC')
}

// Tag helpers (tags stored comma-separated in the record)
export function parseTags(tags: string | null): string[] {
  if (!tags) return []
  return tags
    .split(',')
    .map(t => t.trim())
    .filter(t => t.length > 0)
}

export function joinTags(tags: string[]): string | null {
  const cleaned = tags.map(t => t.trim()).filter(t => t.length > 0)
  return cleaned.length > 0 ? cleaned.join(', ') : null
}
