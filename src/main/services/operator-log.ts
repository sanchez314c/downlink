import { getDb } from '../db/index.js'

// ============================================================
// Operator Log — mission narrative / story builder
// ============================================================

export interface OperatorEntry {
  id: number
  ts: number
  category: string  // 'observation' | 'event' | 'alert' | 'decision' | 'note' | 'intel'
  severity: 'info' | 'warn' | 'critical'
  title: string
  body: string | null
  evidence_path: string | null
  geometry: string | null
  tags: string | null
  pinned: boolean
}

export interface BriefExport {
  markdown: string
  json: string
  entries: OperatorEntry[]
}

export function getEntries(filters?: { category?: string; since?: number; pinnedOnly?: boolean; tag?: string }): OperatorEntry[] {
  const db = getDb()
  let sql = 'SELECT * FROM operator_log WHERE 1=1'
  const args: (string | number)[] = []
  if (filters?.category) {
    sql += ' AND category = ?'
    args.push(filters.category)
  }
  if (filters?.since) {
    sql += ' AND ts >= ?'
    args.push(filters.since)
  }
  if (filters?.pinnedOnly) {
    sql += ' AND pinned = 1'
  }
  if (filters?.tag) {
    sql += ' AND tags LIKE ?'
    args.push(`%${filters.tag}%`)
  }
  sql += ' ORDER BY pinned DESC, ts DESC LIMIT 1000'
  const rows = db.prepare(sql).all(...args) as Array<Record<string, unknown>>
  return rows.map((r) => ({
    id: r.id as number,
    ts: r.ts as number,
    category: r.category as string,
    severity: r.severity as 'info' | 'warn' | 'critical',
    title: r.title as string,
    body: r.body as string | null,
    evidence_path: r.evidence_path as string | null,
    geometry: r.geometry as string | null,
    tags: r.tags as string | null,
    pinned: Boolean(r.pinned),
  }))
}

export function addEntry(input: Omit<OperatorEntry, 'id' | 'ts'>): OperatorEntry {
  const db = getDb()
  const ts = Date.now()
  const r = db.prepare(`
    INSERT INTO operator_log (ts, category, severity, title, body, evidence_path, geometry, tags, pinned)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
  `).run(ts, input.category, input.severity, input.title, input.body, input.evidence_path, input.geometry, input.tags, input.pinned ? 1 : 0)
  return { ...input, id: Number(r.lastInsertRowid), ts }
}

export function updateEntry(id: number, patch: Partial<OperatorEntry>): void {
  const db = getDb()
  const cur = db.prepare('SELECT * FROM operator_log WHERE id = ?').get(id) as OperatorEntry | undefined
  if (!cur) return
  const next = { ...cur, ...patch, id }
  db.prepare(`
    UPDATE operator_log SET
      category=?, severity=?, title=?, body=?, evidence_path=?, geometry=?, tags=?, pinned=?
    WHERE id=?
  `).run(
    next.category, next.severity, next.title, next.body, next.evidence_path,
    next.geometry, next.tags, next.pinned ? 1 : 0, id
  )
}

export function deleteEntry(id: number): void {
  const db = getDb()
  db.prepare('DELETE FROM operator_log WHERE id = ?').run(id)
}

export function pinEntry(id: number, pinned: boolean): void {
  const db = getDb()
  db.prepare('UPDATE operator_log SET pinned = ? WHERE id = ?').run(pinned ? 1 : 0, id)
}

export function getEntry(id: number): OperatorEntry | null {
  const db = getDb()
  const r = db.prepare('SELECT * FROM operator_log WHERE id = ?').get(id) as Record<string, unknown> | undefined
  if (!r) return null
  return {
    id: r.id as number,
    ts: r.ts as number,
    category: r.category as string,
    severity: r.severity as 'info' | 'warn' | 'critical',
    title: r.title as string,
    body: r.body as string | null,
    evidence_path: r.evidence_path as string | null,
    geometry: r.geometry as string | null,
    tags: r.tags as string | null,
    pinned: Boolean(r.pinned),
  }
}

/**
 * Generate a markdown brief from log entries.
 * Groups by day, then lists entries chronologically with severity markers.
 */
export function exportBrief(filters?: { category?: string; since?: number }): BriefExport {
  const entries = getEntries(filters).sort((a, b) => a.ts - b.ts)
  const byDay = new Map<string, OperatorEntry[]>()
  for (const e of entries) {
    const day = new Date(e.ts).toISOString().split('T')[0]
    if (!byDay.has(day)) byDay.set(day, [])
    byDay.get(day)!.push(e)
  }

  const md: string[] = []
  md.push(`# Downlink Mission Brief`)
  md.push('')
  md.push(`Generated: ${new Date().toISOString()}`)
  md.push(`Entries: ${entries.length}`)
  md.push('')
  for (const [day, dayEntries] of Array.from(byDay.entries())) {
    md.push(`## ${day}`)
    md.push('')
    for (const e of dayEntries) {
      const time = new Date(e.ts).toISOString().split('T')[1].split('.')[0] + 'Z'
      const sev = e.severity === 'critical' ? ' [CRITICAL]' : e.severity === 'warn' ? ' [WARN]' : ''
      md.push(`### ${time} ${e.title}${sev}`)
      md.push(`*Category: ${e.category}${e.tags ? ' | Tags: ' + e.tags : ''}*`)
      md.push('')
      if (e.body) {
        md.push(e.body)
        md.push('')
      }
    }
    md.push('---')
    md.push('')
  }

  return {
    markdown: md.join('\n'),
    json: JSON.stringify(entries, null, 2),
    entries,
  }
}

/**
 * Quick-add shortcut for other modules
 */
export function quickEntry(category: string, title: string, body?: string, severity: 'info' | 'warn' | 'critical' = 'info', tags?: string, geometry?: string): OperatorEntry {
  return addEntry({
    category,
    severity,
    title,
    body: body ?? null,
    evidence_path: null,
    geometry: geometry ?? null,
    tags: tags ?? null,
    pinned: false,
  })
}
