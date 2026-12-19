import { getDb } from '../db/index.js'

// ============================================================
// Time-Series Analytics — generic metric storage + retrieval
// ============================================================

export interface TimeSeriesPoint {
  metric: string
  ts: number
  value: number
  tags?: Record<string, string>
}

export interface TimeSeriesQuery {
  metric: string
  start_ts: number
  end_ts: number
  tags?: Record<string, string>
  interval_sec?: number  // if set, aggregate to buckets
  agg?: 'avg' | 'min' | 'max' | 'sum' | 'count'
}

export interface TimeSeriesResult {
  metric: string
  points: Array<{ ts: number; value: number; count: number }>
  stats: {
    min: number
    max: number
    mean: number
    stddev: number
    count: number
    first_ts: number
    last_ts: number
  }
}

export interface MetricMeta {
  metric: string
  count: number
  first_ts: number
  last_ts: number
  min: number
  max: number
  mean: number
}

export function ingest(points: TimeSeriesPoint | TimeSeriesPoint[]): number {
  const arr = Array.isArray(points) ? points : [points]
  if (arr.length === 0) return 0
  const db = getDb()
  const stmt = db.prepare(`
    INSERT INTO time_series (metric, ts, value, tags)
    VALUES (?, ?, ?, ?)
  `)
  const tx = db.transaction((rows: TimeSeriesPoint[]) => {
    for (const r of rows) {
      stmt.run(r.metric, r.ts, r.value, r.tags ? JSON.stringify(r.tags) : null)
    }
  })
  tx(arr)
  return arr.length
}

export function query(q: TimeSeriesQuery): TimeSeriesResult {
  const db = getDb()
  const tagFilter = q.tags ? Object.entries(q.tags).map(([k, v]) => `"${k}":"${v}"`).join(' ') : null

  if (q.interval_sec && q.agg) {
    const bucketMs = q.interval_sec * 1000
    const aggFn = q.agg === 'avg' ? 'AVG' : q.agg === 'min' ? 'MIN' : q.agg === 'max' ? 'MAX' : q.agg === 'sum' ? 'SUM' : 'COUNT'
    const rows = db.prepare(`
      SELECT
        FLOOR(ts / ?) * ? AS bucket_ts,
        ${aggFn}(value) AS value,
        COUNT(*) AS count
      FROM time_series
      WHERE metric = ? AND ts >= ? AND ts <= ?
      ${tagFilter ? `AND tags LIKE ?` : ''}
      GROUP BY bucket_ts
      ORDER BY bucket_ts ASC
    `).all(
      bucketMs, bucketMs, q.metric, q.start_ts, q.end_ts,
      ...(tagFilter ? [`%${tagFilter}%`] : [])
    ) as Array<{ bucket_ts: number; value: number | null; count: number }>

    const points = rows.map(r => ({
      ts: r.bucket_ts,
      value: r.value ?? 0,
      count: r.count,
    }))

    return {
      metric: q.metric,
      points,
      stats: computeStats(points.map(p => p.value)),
    }
  }

  const rows = db.prepare(`
    SELECT ts, value FROM time_series
    WHERE metric = ? AND ts >= ? AND ts <= ?
    ${tagFilter ? `AND tags LIKE ?` : ''}
    ORDER BY ts ASC
  `).all(q.metric, q.start_ts, q.end_ts, ...(tagFilter ? [`%${tagFilter}%`] : [])) as Array<{ ts: number; value: number }>

  const points = rows.map(r => ({ ts: r.ts, value: r.value, count: 1 }))
  return {
    metric: q.metric,
    points,
    stats: computeStats(points.map(p => p.value)),
  }
}

function computeStats(values: number[]): TimeSeriesResult['stats'] {
  if (values.length === 0) {
    return { min: 0, max: 0, mean: 0, stddev: 0, count: 0, first_ts: 0, last_ts: 0 }
  }
  const min = Math.min(...values)
  const max = Math.max(...values)
  const sum = values.reduce((s, v) => s + v, 0)
  const mean = sum / values.length
  const variance = values.reduce((s, v) => s + (v - mean) ** 2, 0) / values.length
  const stddev = Math.sqrt(variance)
  return { min, max, mean, stddev, count: values.length, first_ts: 0, last_ts: 0 }
}

export function listMetrics(): MetricMeta[] {
  const db = getDb()
  return db.prepare(`
    SELECT
      metric,
      COUNT(*) AS count,
      MIN(ts) AS first_ts,
      MAX(ts) AS last_ts,
      MIN(value) AS min,
      MAX(value) AS max,
      AVG(value) AS mean
    FROM time_series
    GROUP BY metric
    ORDER BY metric ASC
  `).all() as MetricMeta[]
}

export interface CorrelationResult {
  metric_a: string
  metric_b: string
  pearson_r: number
  count: number
  lag_ms: number
}

/**
 * Pearson correlation between two metrics over a time window.
 * Aligns points by nearest timestamp within windowMs.
 */
export function correlate(metricA: string, metricB: string, startTs: number, endTs: number, windowMs: number = 60000): CorrelationResult {
  const db = getDb()
  const a = db.prepare('SELECT ts, value FROM time_series WHERE metric = ? AND ts >= ? AND ts <= ? ORDER BY ts ASC').all(metricA, startTs, endTs) as Array<{ ts: number; value: number }>
  const b = db.prepare('SELECT ts, value FROM time_series WHERE metric = ? AND ts >= ? AND ts <= ? ORDER BY ts ASC').all(metricB, startTs, endTs) as Array<{ ts: number; value: number }>

  if (a.length < 3 || b.length < 3) {
    return { metric_a: metricA, metric_b: metricB, pearson_r: 0, count: 0, lag_ms: 0 }
  }

  // Align by bucketing to windowMs
  const buckets = new Map<number, { a: number[]; b: number[] }>()
  for (const p of a) {
    const bucket = Math.floor(p.ts / windowMs) * windowMs
    if (!buckets.has(bucket)) buckets.set(bucket, { a: [], b: [] })
    buckets.get(bucket)!.a.push(p.value)
  }
  for (const p of b) {
    const bucket = Math.floor(p.ts / windowMs) * windowMs
    if (!buckets.has(bucket)) buckets.set(bucket, { a: [], b: [] })
    buckets.get(bucket)!.b.push(p.value)
  }

  const pairs: Array<{ a: number; b: number }> = []
  for (const [, v] of buckets) {
    if (v.a.length > 0 && v.b.length > 0) {
      pairs.push({
        a: v.a.reduce((s, x) => s + x, 0) / v.a.length,
        b: v.b.reduce((s, x) => s + x, 0) / v.b.length,
      })
    }
  }

  if (pairs.length < 3) {
    return { metric_a: metricA, metric_b: metricB, pearson_r: 0, count: pairs.length, lag_ms: 0 }
  }

  const n = pairs.length
  const sumA = pairs.reduce((s, p) => s + p.a, 0)
  const sumB = pairs.reduce((s, p) => s + p.b, 0)
  const sumAB = pairs.reduce((s, p) => s + p.a * p.b, 0)
  const sumA2 = pairs.reduce((s, p) => s + p.a ** 2, 0)
  const sumB2 = pairs.reduce((s, p) => s + p.b ** 2, 0)
  const num = n * sumAB - sumA * sumB
  const den = Math.sqrt((n * sumA2 - sumA ** 2) * (n * sumB2 - sumB ** 2))
  const r = den === 0 ? 0 : num / den

  return {
    metric_a: metricA,
    metric_b: metricB,
    pearson_r: Math.round(r * 1000) / 1000,
    count: n,
    lag_ms: 0,
  }
}

export function deleteMetric(metric: string): void {
  const db = getDb()
  db.prepare('DELETE FROM time_series WHERE metric = ?').run(metric)
}

export function pruneOld(maxAgeMs: number): number {
  const db = getDb()
  const cutoff = Date.now() - maxAgeMs
  const r = db.prepare('DELETE FROM time_series WHERE ts < ?').run(cutoff)
  return r.changes
}
