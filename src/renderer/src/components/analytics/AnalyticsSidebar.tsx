import { useEffect } from 'react'
import { useAnalyticsStore } from '../../stores/analyticsStore'
import type { TimeRange } from '../../types/analytics'

const RANGES: { id: TimeRange; label: string }[] = [
  { id: '1h', label: '1H' },
  { id: '6h', label: '6H' },
  { id: '24h', label: '24H' },
  { id: '7d', label: '7D' },
  { id: '30d', label: '30D' }
]

function fmt(v: number): string {
  return v.toLocaleString(undefined, { maximumFractionDigits: 3 })
}

export default function AnalyticsSidebar() {
  const metrics = useAnalyticsStore((s) => s.metrics)
  const selectedMetric = useAnalyticsStore((s) => s.selectedMetric)
  const timeRange = useAnalyticsStore((s) => s.timeRange)
  const isLoadingMetrics = useAnalyticsStore((s) => s.isLoadingMetrics)
  const isQuerying = useAnalyticsStore((s) => s.isQuerying)
  const isSeeding = useAnalyticsStore((s) => s.isSeeding)

  const loadMetrics = useAnalyticsStore((s) => s.loadMetrics)
  const selectMetric = useAnalyticsStore((s) => s.selectMetric)
  const setTimeRange = useAnalyticsStore((s) => s.setTimeRange)
  const seedDemoData = useAnalyticsStore((s) => s.seedDemoData)
  const suggestCorrelationPair = useAnalyticsStore((s) => s.suggestCorrelationPair)

  useEffect(() => {
    loadMetrics()
  }, []) // eslint-disable-line react-hooks/exhaustive-deps

  const onSeed = async (): Promise<void> => {
    await seedDemoData()
  }

  const onCorrelate = (): void => {
    suggestCorrelationPair('sat.altitude.iss', 'sat.velocity.iss')
  }

  return (
    <div style={{ display: 'flex', flexDirection: 'column', height: '100%', gap: 8, padding: 8 }}>
      <div>
        <label style={{ fontSize: 10, color: '#6b7280', textTransform: 'uppercase', letterSpacing: '0.05em' }}>
          Time Range
        </label>
        <div style={{ display: 'flex', gap: 3, marginTop: 4 }}>
          {RANGES.map((r) => (
            <button
              key={r.id}
              onClick={() => setTimeRange(r.id)}
              style={{
                flex: 1,
                padding: '5px 0',
                borderRadius: 3,
                border: 'none',
                cursor: 'pointer',
                background: timeRange === r.id ? 'rgba(6,182,212,0.25)' : 'rgba(55,65,81,0.2)',
                color: timeRange === r.id ? '#06b6d4' : '#9ca3af',
                fontSize: 10,
                fontWeight: 600
              }}
            >
              {r.label}
            </button>
          ))}
        </div>
      </div>

      <button
        onClick={() => loadMetrics()}
        disabled={isLoadingMetrics}
        style={{
          padding: '6px 0',
          borderRadius: 4,
          border: '1px solid rgba(55,65,81,0.4)',
          background: 'rgba(17,24,39,0.6)',
          color: '#9ca3af',
          cursor: isLoadingMetrics ? 'wait' : 'pointer',
          fontSize: 11
        }}
      >
        {isLoadingMetrics ? 'Refreshing...' : `Refresh Metrics (${metrics.length})`}
      </button>

      <div style={{ flex: 1, overflow: 'auto', display: 'flex', flexDirection: 'column', gap: 3 }}>
        {metrics.length === 0 ? (
          <div style={{ padding: 16, textAlign: 'center', color: '#4b5563', fontSize: 11 }}>
            {isLoadingMetrics ? 'Loading...' : 'No metrics. Seed demo data to begin.'}
          </div>
        ) : (
          metrics.map((m) => {
            const selected = m.metric === selectedMetric
            return (
              <button
                key={m.metric}
                onClick={() => selectMetric(m.metric)}
                style={{
                  textAlign: 'left',
                  padding: '6px 8px',
                  borderRadius: 4,
                  cursor: 'pointer',
                  background: selected ? 'rgba(6,182,212,0.12)' : 'rgba(17,24,39,0.4)',
                  border: selected ? '1px solid rgba(6,182,212,0.4)' : '1px solid rgba(55,65,81,0.3)'
                }}
              >
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline' }}>
                  <span
                    style={{
                      fontSize: 11,
                      color: selected ? '#06b6d4' : '#e5e7eb',
                      fontFamily: 'ui-monospace, monospace'
                    }}
                  >
                    {m.metric}
                  </span>
                  {selected && isQuerying && <span style={{ fontSize: 9, color: '#6b7280' }}>...</span>}
                </div>
                <div style={{ fontSize: 9, color: '#6b7280', marginTop: 2 }}>
                  {m.count.toLocaleString()} pts · avg {fmt(m.mean)}
                </div>
                <div style={{ fontSize: 9, color: '#4b5563', fontFamily: 'ui-monospace, monospace' }}>
                  {fmt(m.min)} to {fmt(m.max)}
                </div>
              </button>
            )
          })
        )}
      </div>

      <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
        <button
          onClick={onCorrelate}
          style={{
            padding: '6px 0',
            borderRadius: 4,
            border: '1px solid rgba(6,182,212,0.3)',
            background: 'rgba(6,182,212,0.12)',
            color: '#06b6d4',
            cursor: 'pointer',
            fontSize: 11
          }}
        >
          Correlate
        </button>
        <button
          onClick={onSeed}
          disabled={isSeeding}
          style={{
            padding: '6px 0',
            borderRadius: 4,
            border: '1px solid rgba(55,65,81,0.4)',
            background: 'rgba(17,24,39,0.6)',
            color: isSeeding ? '#6b7280' : '#9ca3af',
            cursor: isSeeding ? 'wait' : 'pointer',
            fontSize: 11
          }}
        >
          {isSeeding ? 'Seeding...' : 'Seed Demo Data'}
        </button>
      </div>
    </div>
  )
}
