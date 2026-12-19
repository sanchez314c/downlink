import { useEffect, useRef, useState, type CSSProperties, type ReactElement } from 'react'
import {
  Chart,
  LineController,
  LineElement,
  PointElement,
  LinearScale,
  Tooltip,
  Filler,
  type TooltipItem
} from 'chart.js'
import { useAnalyticsStore } from '../../stores/analyticsStore'

Chart.register(LineController, LineElement, PointElement, LinearScale, Tooltip, Filler)

function fmt(v: number): string {
  if (!isFinite(v)) return 'n/a'
  return v.toLocaleString(undefined, { maximumFractionDigits: 3 })
}

function formatTime(ms: number): string {
  return new Date(ms).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
}

function formatDateTime(ms: number): string {
  return new Date(ms).toLocaleString([], {
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit'
  })
}

function interpretCorrelation(r: number): { strength: string; direction: string; color: string } {
  const abs = Math.abs(r)
  let strength: string
  let color: string
  if (abs < 0.3) {
    strength = 'Negligible'
    color = '#6b7280'
  } else if (abs < 0.5) {
    strength = 'Weak'
    color = '#06b6d4'
  } else if (abs < 0.7) {
    strength = 'Moderate'
    color = '#eab308'
  } else if (abs < 0.9) {
    strength = 'Strong'
    color = '#f97316'
  } else {
    strength = 'Very Strong'
    color = '#ef4444'
  }
  const direction = r >= 0 ? 'positive' : 'inverse'
  return { strength, direction, color }
}

const selectStyle: CSSProperties = {
  flex: 1,
  padding: '4px 6px',
  borderRadius: 4,
  background: 'rgba(17,24,39,0.8)',
  border: '1px solid rgba(55,65,81,0.5)',
  color: '#e5e7eb',
  fontSize: 11,
  fontFamily: 'ui-monospace, monospace'
}

const inputStyle: CSSProperties = {
  width: 70,
  padding: '4px 6px',
  borderRadius: 4,
  background: 'rgba(17,24,39,0.8)',
  border: '1px solid rgba(55,65,81,0.5)',
  color: '#e5e7eb',
  fontSize: 11,
  fontFamily: 'ui-monospace, monospace'
}

const computeBtn: CSSProperties = {
  padding: '5px 12px',
  borderRadius: 4,
  border: 'none',
  background: 'rgba(6,182,212,0.2)',
  color: '#06b6d4',
  cursor: 'pointer',
  fontSize: 11,
  fontWeight: 600
}

const th: CSSProperties = {
  padding: '4px 6px',
  fontWeight: 500,
  fontSize: 9,
  textTransform: 'uppercase',
  textAlign: 'left'
}

const td: CSSProperties = {
  padding: '4px 6px',
  color: '#d1d5db'
}

export default function AnalyticsDetail() {
  const metrics = useAnalyticsStore((s) => s.metrics)
  const selectedMetric = useAnalyticsStore((s) => s.selectedMetric)
  const queryResult = useAnalyticsStore((s) => s.queryResult)
  const correlationResult = useAnalyticsStore((s) => s.correlationResult)
  const suggestedPair = useAnalyticsStore((s) => s.suggestedPair)
  const isQuerying = useAnalyticsStore((s) => s.isQuerying)
  const isCorrelating = useAnalyticsStore((s) => s.isCorrelating)
  const computeCorrelation = useAnalyticsStore((s) => s.computeCorrelation)

  const canvasRef = useRef<HTMLCanvasElement>(null)
  const chartRef = useRef<Chart | null>(null)

  const [metricA, setMetricA] = useState('')
  const [metricB, setMetricB] = useState('')
  const [windowSec, setWindowSec] = useState(60)

  useEffect(() => {
    if (suggestedPair) {
      setMetricA(suggestedPair.a)
      setMetricB(suggestedPair.b)
    }
  }, [suggestedPair])

  useEffect(() => {
    if (metrics.length > 0 && !metricA) setMetricA(metrics[0].metric)
    if (metrics.length > 1 && !metricB) setMetricB(metrics[1].metric)
  }, [metrics]) // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    if (chartRef.current) {
      chartRef.current.destroy()
      chartRef.current = null
    }
    if (!canvasRef.current || !queryResult || queryResult.points.length === 0) return
    const ctx = canvasRef.current.getContext('2d')
    if (!ctx) return
    chartRef.current = new Chart(ctx, {
      type: 'line',
      data: {
        datasets: [
          {
            label: queryResult.metric,
            data: queryResult.points.map((p) => ({ x: p.ts, y: p.value })),
            borderColor: '#06b6d4',
            backgroundColor: 'rgba(6,182,212,0.08)',
            borderWidth: 1.5,
            pointRadius: 0,
            pointHoverRadius: 3,
            pointHoverBackgroundColor: '#06b6d4',
            tension: 0.2,
            fill: true
          }
        ]
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        animation: false,
        interaction: { mode: 'nearest', axis: 'x', intersect: false },
        scales: {
          x: {
            type: 'linear',
            grid: { color: 'rgba(55,65,81,0.3)' },
            ticks: {
              color: '#6b7280',
              maxTicksLimit: 8,
              callback: (value: number | string) => formatTime(Number(value))
            }
          },
          y: {
            type: 'linear',
            grid: { color: 'rgba(55,65,81,0.3)' },
            ticks: { color: '#6b7280' }
          }
        },
        plugins: {
          legend: { display: false },
          tooltip: {
            backgroundColor: 'rgba(10,14,23,0.9)',
            borderColor: 'rgba(55,65,81,0.5)',
            borderWidth: 1,
            titleColor: '#e5e7eb',
            bodyColor: '#06b6d4',
            displayColors: false,
            callbacks: {
              title: (items) =>
                items.length > 0
                  ? formatDateTime(Number((items[0] as TooltipItem<'line'>).parsed.x))
                  : '',
              label: (item) => `value: ${fmt(Number((item as TooltipItem<'line'>).parsed.y))}`
            }
          }
        }
      }
    })
    return () => {
      if (chartRef.current) {
        chartRef.current.destroy()
        chartRef.current = null
      }
    }
  }, [queryResult])

  const onCompute = (): void => {
    if (!metricA || !metricB || metricA === metricB) return
    computeCorrelation(metricA, metricB, windowSec)
  }

  const stats = queryResult?.stats
  const cards: { label: string; value: string }[] = [
    { label: 'Min', value: stats ? fmt(stats.min) : 'n/a' },
    { label: 'Max', value: stats ? fmt(stats.max) : 'n/a' },
    { label: 'Mean', value: stats ? fmt(stats.mean) : 'n/a' },
    { label: 'Std Dev', value: stats ? fmt(stats.stddev) : 'n/a' },
    { label: 'Count', value: stats ? stats.count.toLocaleString() : 'n/a' }
  ]

  const hasSelection = selectedMetric && queryResult
  const corrValid = metricA && metricB && metricA !== metricB

  const renderCorrelationResult = (): ReactElement | null => {
    if (!correlationResult) return null
    const interp = interpretCorrelation(correlationResult.pearson_r)
    const strong = Math.abs(correlationResult.pearson_r) >= 0.7
    return (
      <div
        style={{
          marginTop: 6,
          padding: 8,
          borderRadius: 5,
          background: strong ? `${interp.color}15` : 'rgba(10,14,23,0.4)',
          border: `1px solid ${strong ? interp.color : 'rgba(55,65,81,0.4)'}`
        }}
      >
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline' }}>
          <span
            style={{
              fontSize: 16,
              color: interp.color,
              fontFamily: 'ui-monospace, monospace',
              fontWeight: 600
            }}
          >
            r = {correlationResult.pearson_r.toFixed(4)}
          </span>
          <span style={{ fontSize: 10, color: interp.color, fontWeight: 600 }}>{interp.strength}</span>
        </div>
        <div style={{ fontSize: 10, color: '#9ca3af', marginTop: 4 }}>
          {interp.strength.toLowerCase()} {interp.direction} correlation between {correlationResult.metric_a}{' '}
          and {correlationResult.metric_b}
        </div>
        <div style={{ fontSize: 9, color: '#6b7280', marginTop: 2, fontFamily: 'ui-monospace, monospace' }}>
          n = {correlationResult.count.toLocaleString()} · lag = {correlationResult.lag_ms.toLocaleString()} ms
        </div>
        {strong && (
          <div style={{ fontSize: 10, color: interp.color, marginTop: 4 }}>
            Strong correlation threshold reached.
          </div>
        )}
      </div>
    )
  }

  return (
    <div style={{ padding: 12, display: 'flex', flexDirection: 'column', gap: 10, overflow: 'auto', height: '100%' }}>
      {!hasSelection ? (
        <div>
          <h3 style={{ margin: 0, fontSize: 12, color: '#e5e7eb', fontWeight: 600 }}>All Metrics</h3>
          {metrics.length === 0 ? (
            <div style={{ fontSize: 11, color: '#4b5563', marginTop: 8 }}>
              No metrics available. Use &quot;Seed Demo Data&quot; in the sidebar.
            </div>
          ) : (
            <table
              style={{
                width: '100%',
                borderCollapse: 'collapse',
                marginTop: 8,
                fontSize: 10,
                fontFamily: 'ui-monospace, monospace'
              }}
            >
              <thead>
                <tr style={{ color: '#6b7280' }}>
                  <th style={th}>Metric</th>
                  <th style={th}>Count</th>
                  <th style={th}>Min</th>
                  <th style={th}>Max</th>
                  <th style={th}>Mean</th>
                </tr>
              </thead>
              <tbody>
                {metrics.map((m) => (
                  <tr key={m.metric} style={{ borderTop: '1px solid rgba(55,65,81,0.3)' }}>
                    <td style={td}>{m.metric}</td>
                    <td style={td}>{m.count.toLocaleString()}</td>
                    <td style={td}>{fmt(m.min)}</td>
                    <td style={td}>{fmt(m.max)}</td>
                    <td style={td}>{fmt(m.mean)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      ) : (
        <>
          <div>
            <div
              style={{
                fontSize: 13,
                color: '#e5e7eb',
                fontFamily: 'ui-monospace, monospace',
                fontWeight: 600
              }}
            >
              {selectedMetric}
            </div>
            <div style={{ fontSize: 10, color: '#6b7280', marginTop: 2 }}>
              {queryResult.points.length.toLocaleString()} points
              {queryResult.stats.last_ts
                ? ` · last update ${formatDateTime(queryResult.stats.last_ts)}`
                : ''}
            </div>
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(5, 1fr)', gap: 4 }}>
            {cards.map((c) => (
              <div
                key={c.label}
                style={{
                  padding: '6px 8px',
                  borderRadius: 5,
                  background: 'rgba(17,24,39,0.6)',
                  border: '1px solid rgba(55,65,81,0.35)'
                }}
              >
                <div style={{ fontSize: 9, color: '#6b7280', textTransform: 'uppercase' }}>{c.label}</div>
                <div
                  style={{
                    fontSize: 12,
                    color: '#06b6d4',
                    fontFamily: 'ui-monospace, monospace',
                    fontWeight: 600,
                    marginTop: 2
                  }}
                >
                  {c.value}
                </div>
              </div>
            ))}
          </div>

          <div
            style={{
              position: 'relative',
              height: 220,
              background: 'rgba(10,14,23,0.4)',
              borderRadius: 6,
              border: '1px solid rgba(55,65,81,0.3)',
              padding: 8
            }}
          >
            <canvas ref={canvasRef} />
            {isQuerying && (
              <div
                style={{
                  position: 'absolute',
                  inset: 0,
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  color: '#6b7280',
                  fontSize: 11
                }}
              >
                Querying...
              </div>
            )}
            {!isQuerying && queryResult.points.length === 0 && (
              <div
                style={{
                  position: 'absolute',
                  inset: 0,
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  color: '#4b5563',
                  fontSize: 11
                }}
              >
                No data in range
              </div>
            )}
          </div>
        </>
      )}

      <div
        style={{
          padding: 8,
          borderRadius: 6,
          background: 'rgba(17,24,39,0.5)',
          border: '1px solid rgba(55,65,81,0.4)'
        }}
      >
        <div
          style={{
            fontSize: 10,
            color: '#9ca3af',
            textTransform: 'uppercase',
            letterSpacing: '0.05em',
            marginBottom: 6
          }}
        >
          Correlation
        </div>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
          <div style={{ display: 'flex', gap: 6 }}>
            <select value={metricA} onChange={(e) => setMetricA(e.target.value)} style={selectStyle}>
              <option value="">Metric A...</option>
              {metrics.map((m) => (
                <option key={m.metric} value={m.metric}>
                  {m.metric}
                </option>
              ))}
            </select>
            <select value={metricB} onChange={(e) => setMetricB(e.target.value)} style={selectStyle}>
              <option value="">Metric B...</option>
              {metrics.map((m) => (
                <option key={m.metric} value={m.metric}>
                  {m.metric}
                </option>
              ))}
            </select>
          </div>
          <div style={{ display: 'flex', gap: 6, alignItems: 'center' }}>
            <label style={{ fontSize: 10, color: '#6b7280' }}>Window (s)</label>
            <input
              type="number"
              min={1}
              value={windowSec}
              onChange={(e) => setWindowSec(Math.max(1, parseInt(e.target.value) || 60))}
              style={inputStyle}
            />
            <button
              onClick={onCompute}
              disabled={isCorrelating || !corrValid}
              style={{
                ...computeBtn,
                opacity: isCorrelating || !corrValid ? 0.5 : 1,
                cursor: isCorrelating || !corrValid ? 'not-allowed' : 'pointer'
              }}
            >
              {isCorrelating ? 'Computing...' : 'Compute Correlation'}
            </button>
          </div>
          {renderCorrelationResult()}
        </div>
      </div>
    </div>
  )
}
