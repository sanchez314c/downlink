import { getDb } from '../db/index.js'

// ============================================================
// Alert Engine — rule evaluation + dispatch + storage
// ============================================================

export type AlertSeverity = 'info' | 'advisory' | 'warning' | 'critical'
export type AlertSource = 'seismic' | 'spaceweather' | 'fire' | 'ais' | 'aircraft' | 'satellite' | 'mission' | 'system'

export interface AlertRule {
  id: number
  name: string
  enabled: boolean
  source: AlertSource
  condition: string  // e.g. "magnitude >", "kp >=", "within_bbox"
  threshold: number | null
  severity: AlertSeverity
  cooldown_min: number
  last_fired: number | null
  created_at: number
}

export interface Alert {
  id: number
  rule_id: number | null
  source: AlertSource
  severity: AlertSeverity
  title: string
  body: string | null
  geometry: string | null  // GeoJSON geometry
  ts: number
  acknowledged: boolean
  created_at: number
}

export interface RuleEvalResult {
  rule_id: number
  fired: boolean
  matched_count: number
  alerts_created: Alert[]
}

const SEVERITY_RANK: Record<AlertSeverity, number> = {
  info: 1,
  advisory: 2,
  warning: 3,
  critical: 4,
}

export function getRules(): AlertRule[] {
  const db = getDb()
  return db.prepare('SELECT * FROM alert_rules ORDER BY created_at DESC').all() as AlertRule[]
}

export function createRule(input: Omit<AlertRule, 'id' | 'created_at' | 'last_fired'>): AlertRule {
  const db = getDb()
  const r = db.prepare(`
    INSERT INTO alert_rules (name, enabled, source, condition, threshold, severity, cooldown_min)
    VALUES (?, ?, ?, ?, ?, ?, ?)
  `).run(input.name, input.enabled ? 1 : 0, input.source, input.condition, input.threshold, input.severity, input.cooldown_min)
  return { ...input, id: Number(r.lastInsertRowid), last_fired: null, created_at: Date.now() }
}

export function updateRule(id: number, patch: Partial<AlertRule>): void {
  const db = getDb()
  const cur = db.prepare('SELECT * FROM alert_rules WHERE id = ?').get(id) as AlertRule | undefined
  if (!cur) return
  const next = { ...cur, ...patch, id }
  db.prepare(`
    UPDATE alert_rules SET name=?, enabled=?, source=?, condition=?, threshold=?, severity=?, cooldown_min=?
    WHERE id=?
  `).run(next.name, next.enabled ? 1 : 0, next.source, next.condition, next.threshold, next.severity, next.cooldown_min, id)
}

export function deleteRule(id: number): void {
  const db = getDb()
  db.prepare('DELETE FROM alert_rules WHERE id = ?').run(id)
}

export function getAlerts(limit: number = 200, unacknowledgedOnly: boolean = false): Alert[] {
  const db = getDb()
  let sql = 'SELECT * FROM alerts'
  if (unacknowledgedOnly) sql += ' WHERE acknowledged = 0'
  sql += ' ORDER BY ts DESC LIMIT ?'
  const rows = db.prepare(sql).all(limit) as Array<Record<string, unknown>>
  return rows.map((r) => ({
    id: r.id as number,
    rule_id: r.rule_id as number | null,
    source: r.source as AlertSource,
    severity: r.severity as AlertSeverity,
    title: r.title as string,
    body: r.body as string | null,
    geometry: r.geometry as string | null,
    ts: r.ts as number,
    acknowledged: Boolean(r.acknowledged),
    created_at: r.created_at as number,
  }))
}

export function acknowledgeAlert(id: number): void {
  const db = getDb()
  db.prepare('UPDATE alerts SET acknowledged = 1 WHERE id = ?').run(id)
}

export function acknowledgeAll(): void {
  const db = getDb()
  db.prepare('UPDATE alerts SET acknowledged = 1 WHERE acknowledged = 0').run()
}

export function clearAlerts(beforeTs?: number): void {
  const db = getDb()
  if (beforeTs !== undefined) {
    db.prepare('DELETE FROM alerts WHERE ts < ?').run(beforeTs)
  } else {
    db.prepare('DELETE FROM alerts').run()
  }
}

function fireAlert(input: Omit<Alert, 'id' | 'created_at' | 'acknowledged'>): Alert | null {
  const db = getDb()
  const existing = db.prepare(`
    SELECT id FROM alerts WHERE source=? AND title=? AND ts=?
  `).get(input.source, input.title, input.ts) as { id: number } | undefined
  if (existing) return null

  const r = db.prepare(`
    INSERT INTO alerts (rule_id, source, severity, title, body, geometry, ts)
    VALUES (?, ?, ?, ?, ?, ?, ?)
  `).run(input.rule_id, input.source, input.severity, input.title, input.body, input.geometry, input.ts)
  const id = Number(r.lastInsertRowid)
  return {
    ...input,
    id,
    acknowledged: false,
    created_at: Date.now(),
  }
}

/**
 * Seed sensible default rules on first run
 */
export function ensureDefaultRules(): void {
  const db = getDb()
  const count = (db.prepare('SELECT COUNT(*) AS c FROM alert_rules').get() as { c: number }).c
  if (count > 0) return

  const defaults = [
    { name: 'Significant Earthquake (M5+)', source: 'seismic' as AlertSource, condition: 'magnitude >=', threshold: 5, severity: 'warning' as AlertSeverity, cooldown_min: 60 },
    { name: 'Major Earthquake (M6+)', source: 'seismic' as AlertSource, condition: 'magnitude >=', threshold: 6, severity: 'critical' as AlertSeverity, cooldown_min: 1440 },
    { name: 'Tsunami Warning', source: 'seismic' as AlertSource, condition: 'tsunami = true', threshold: 1, severity: 'critical' as AlertSeverity, cooldown_min: 240 },
    { name: 'G3+ Geomagnetic Storm', source: 'spaceweather' as AlertSource, condition: 'kp >=', threshold: 6, severity: 'warning' as AlertSeverity, cooldown_min: 180 },
    { name: 'X-class Solar Flare', source: 'spaceweather' as AlertSource, condition: 'class = X', threshold: 1, severity: 'critical' as AlertSeverity, cooldown_min: 240 },
    { name: 'Hazardous NEO Approach', source: 'spaceweather' as AlertSource, condition: 'hazardous = true', threshold: 1, severity: 'advisory' as AlertSeverity, cooldown_min: 1440 },
    { name: 'High-Confidence Fire', source: 'fire' as AlertSource, condition: 'confidence = high', threshold: 1, severity: 'advisory' as AlertSeverity, cooldown_min: 30 },
  ]
  for (const d of defaults) {
    db.prepare(`
      INSERT INTO alert_rules (name, enabled, source, condition, threshold, severity, cooldown_min)
      VALUES (?, 1, ?, ?, ?, ?, ?)
    `).run(d.name, d.source, d.condition, d.threshold, d.severity, d.cooldown_min)
  }
}

/**
 * Evaluate rules against recent data sources
 */
export async function evaluateAllRules(): Promise<RuleEvalResult[]> {
  const db = getDb()
  const rules = db.prepare('SELECT * FROM alert_rules WHERE enabled = 1').all() as AlertRule[]
  const results: RuleEvalResult[] = []
  const now = Date.now()
  const newAlerts: Alert[] = []

  for (const rule of rules) {
    if (rule.last_fired && (now - rule.last_fired) < rule.cooldown_min * 60_000) {
      continue
    }
    let matchedCount = 0
    const fired: Alert[] = []

    if (rule.source === 'seismic') {
      const cutoff = now - 2 * 3600_000
      const quakes = db.prepare(`
        SELECT * FROM earthquakes WHERE time >= ? ORDER BY time DESC LIMIT 50
      `).all(cutoff) as Array<Record<string, unknown>>
      for (const q of quakes) {
        const mag = q.magnitude as number
        const tsunami = Boolean(q.tsunami)
        const match = rule.condition.startsWith('magnitude') && mag >= (rule.threshold ?? 99)
          || rule.condition === 'tsunami = true' && tsunami
        if (match) {
          matchedCount++
          const alert = fireAlert({
            rule_id: rule.id,
            source: 'seismic',
            severity: rule.severity,
            title: `M${mag.toFixed(1)} ${q.place || 'earthquake'}`,
            body: `Magnitude ${mag.toFixed(1)} earthquake at ${(q.depth as number).toFixed(0)}km depth. ${tsunami ? 'TSUNAMI WARNING.' : ''} ${q.url ? 'Source: ' + q.url : ''}`,
            geometry: JSON.stringify({ type: 'Point', coordinates: [q.lon, q.lat] }),
            ts: q.time as number,
          })
          if (alert) fired.push(alert)
        }
      }
    } else if (rule.source === 'spaceweather') {
      const cutoff = now - 6 * 3600_000
      const sw = db.prepare(`
        SELECT * FROM space_weather_events WHERE start_ts >= ? AND start_ts <= ?
        ORDER BY start_ts DESC LIMIT 30
      `).all(cutoff, now) as Array<Record<string, unknown>>
      for (const s of sw) {
        const type = s.type as string
        const sev = s.severity as string | null
        const match =
          (rule.condition === 'kp >=' && type === 'GEOMAGNETIC_STORM' && sev) ||
          (rule.condition === 'class = X' && type === 'RADIO_BLACKOUT' && sev === 'X-class') ||
          (rule.condition === 'hazardous = true' && type === 'NEO')
        if (match) {
          matchedCount++
          const alert = fireAlert({
            rule_id: rule.id,
            source: 'spaceweather',
            severity: rule.severity,
            title: s.summary ? (s.summary as string).slice(0, 80) : `${type} ${sev || ''}`,
            body: s.summary as string,
            geometry: null,
            ts: s.start_ts as number,
          })
          if (alert) fired.push(alert)
        }
      }
    } else if (rule.source === 'fire') {
      // Tracked via FIRMS / weather module
      const cutoff = now - 3600_000
      const fires = db.prepare(`
        SELECT * FROM fire_alert_zones WHERE active = 1 AND (last_checked IS NULL OR last_checked < ?)
      `).all(cutoff) as Array<Record<string, unknown>>
      // Direct match would require FIRMS query; the operator can rely on WeatherModule + alerts integration
      matchedCount = fires.length
    }

    if (fired.length > 0) {
      db.prepare('UPDATE alert_rules SET last_fired = ? WHERE id = ?').run(now, rule.id)
      newAlerts.push(...fired)
    }

    results.push({
      rule_id: rule.id,
      fired: fired.length > 0,
      matched_count: matchedCount,
      alerts_created: fired,
    })
  }

  return results
}

export function getAlertStats(): {
  total: number
  unack: number
  by_severity: Record<AlertSeverity, number>
  by_source: Record<AlertSource, number>
  last24h: number
} {
  const db = getDb()
  const total = (db.prepare('SELECT COUNT(*) AS c FROM alerts').get() as { c: number }).c
  const unack = (db.prepare('SELECT COUNT(*) AS c FROM alerts WHERE acknowledged = 0').get() as { c: number }).c
  const last24h = (db.prepare('SELECT COUNT(*) AS c FROM alerts WHERE ts >= ?').get(Date.now() - 86400000) as { c: number }).c

  const severityRows = db.prepare('SELECT severity, COUNT(*) AS c FROM alerts GROUP BY severity').all() as Array<{ severity: string; c: number }>
  const bySeverity: Record<AlertSeverity, number> = { info: 0, advisory: 0, warning: 0, critical: 0 }
  for (const r of severityRows) bySeverity[r.severity as AlertSeverity] = r.c

  const sourceRows = db.prepare('SELECT source, COUNT(*) AS c FROM alerts GROUP BY source').all() as Array<{ source: string; c: number }>
  const bySource: Record<AlertSource, number> = {
    seismic: 0,
    spaceweather: 0,
    fire: 0,
    ais: 0,
    aircraft: 0,
    satellite: 0,
    mission: 0,
    system: 0,
  }
  for (const r of sourceRows) bySource[r.source as AlertSource] = r.c

  return { total, unack, by_severity: bySeverity, by_source: bySource, last24h }
}
