export type TimeRange = '1h' | '6h' | '24h' | '7d' | '30d'

export interface TimeSeriesPoint {
  metric: string
  ts: number
  value: number
  tags?: Record<string, string>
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

export interface CorrelationResult {
  metric_a: string
  metric_b: string
  pearson_r: number
  count: number
  lag_ms: number
}
