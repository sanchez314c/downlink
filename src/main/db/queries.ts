import { getDb } from './index.js'

export interface SatelliteRow {
  norad_id: number
  name: string
  intl_designator: string | null
  category: string
  tle_line1: string
  tle_line2: string
  epoch_ms: number | null
  period_min: number | null
  inclination: number | null
  eccentricity: number | null
  updated_at: number
}

export interface CategoryCountRow {
  category: string
  count: number
}

export function upsertSatellite(sat: Omit<SatelliteRow, 'updated_at'>): void {
  const db = getDb()
  db.prepare(`
    INSERT INTO satellites (norad_id, name, intl_designator, category, tle_line1, tle_line2, epoch_ms, period_min, inclination, eccentricity, updated_at)
    VALUES (@norad_id, @name, @intl_designator, @category, @tle_line1, @tle_line2, @epoch_ms, @period_min, @inclination, @eccentricity, unixepoch())
    ON CONFLICT(norad_id) DO UPDATE SET
      name = excluded.name,
      intl_designator = excluded.intl_designator,
      category = excluded.category,
      tle_line1 = excluded.tle_line1,
      tle_line2 = excluded.tle_line2,
      epoch_ms = excluded.epoch_ms,
      period_min = excluded.period_min,
      inclination = excluded.inclination,
      eccentricity = excluded.eccentricity,
      updated_at = unixepoch()
  `).run(sat)
}

export function upsertSatellitesBatch(satellites: Omit<SatelliteRow, 'updated_at'>[]): void {
  const db = getDb()
  const stmt = db.prepare(`
    INSERT INTO satellites (norad_id, name, intl_designator, category, tle_line1, tle_line2, epoch_ms, period_min, inclination, eccentricity, updated_at)
    VALUES (@norad_id, @name, @intl_designator, @category, @tle_line1, @tle_line2, @epoch_ms, @period_min, @inclination, @eccentricity, unixepoch())
    ON CONFLICT(norad_id) DO UPDATE SET
      name = excluded.name,
      intl_designator = excluded.intl_designator,
      category = excluded.category,
      tle_line1 = excluded.tle_line1,
      tle_line2 = excluded.tle_line2,
      epoch_ms = excluded.epoch_ms,
      period_min = excluded.period_min,
      inclination = excluded.inclination,
      eccentricity = excluded.eccentricity,
      updated_at = unixepoch()
  `)
  const insertMany = db.transaction((sats: Omit<SatelliteRow, 'updated_at'>[]) => {
    for (const sat of sats) {
      stmt.run(sat)
    }
  })
  insertMany(satellites)
}

export function getSatelliteCount(): number {
  const db = getDb()
  const row = db.prepare('SELECT COUNT(*) as cnt FROM satellites').get() as { cnt: number }
  return row.cnt
}

export function getSatellitesByCategory(category?: string): SatelliteRow[] {
  const db = getDb()
  if (category) {
    return db.prepare(
      'SELECT * FROM satellites WHERE category = ? ORDER BY name ASC'
    ).all(category) as SatelliteRow[]
  }
  return db.prepare('SELECT * FROM satellites ORDER BY name ASC').all() as SatelliteRow[]
}

export function searchSatellites(query: string): SatelliteRow[] {
  const db = getDb()
  const like = `%${query}%`
  const noradNum = parseInt(query, 10)
  if (!isNaN(noradNum)) {
    return db.prepare(`
      SELECT * FROM satellites
      WHERE name LIKE ? OR norad_id = ?
      ORDER BY name ASC
      LIMIT 100
    `).all(like, noradNum) as SatelliteRow[]
  }
  return db.prepare(`
    SELECT * FROM satellites
    WHERE name LIKE ?
    ORDER BY name ASC
    LIMIT 100
  `).all(like) as SatelliteRow[]
}

export function getSatelliteById(noradId: number): SatelliteRow | null {
  const db = getDb()
  return db.prepare('SELECT * FROM satellites WHERE norad_id = ?').get(noradId) as SatelliteRow | null
}

export function getAllCategories(): CategoryCountRow[] {
  const db = getDb()
  return db.prepare(`
    SELECT category, COUNT(*) as count
    FROM satellites
    GROUP BY category
    ORDER BY count DESC
  `).all() as CategoryCountRow[]
}

export function toggleFavorite(noradId: number): boolean {
  const db = getDb()
  const existing = db.prepare('SELECT norad_id FROM favorites WHERE norad_id = ?').get(noradId)
  if (existing) {
    db.prepare('DELETE FROM favorites WHERE norad_id = ?').run(noradId)
    return false
  } else {
    db.prepare('INSERT INTO favorites (norad_id) VALUES (?)').run(noradId)
    return true
  }
}

export function getFavorites(): number[] {
  const db = getDb()
  const rows = db.prepare('SELECT norad_id FROM favorites ORDER BY added_at DESC').all() as { norad_id: number }[]
  return rows.map(r => r.norad_id)
}

export function getSetting(key: string): string | null {
  const db = getDb()
  const row = db.prepare('SELECT value FROM settings WHERE key = ?').get(key) as { value: string } | undefined
  return row ? row.value : null
}

export function setSetting(key: string, value: string): void {
  const db = getDb()
  db.prepare(`
    INSERT INTO settings (key, value) VALUES (?, ?)
    ON CONFLICT(key) DO UPDATE SET value = excluded.value
  `).run(key, value)
}

export function getAllSettings(): Record<string, string> {
  const db = getDb()
  const rows = db.prepare('SELECT key, value FROM settings').all() as { key: string; value: string }[]
  const result: Record<string, string> = {}
  for (const row of rows) {
    result[row.key] = row.value
  }
  return result
}
