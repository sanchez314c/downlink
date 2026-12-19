import { useEffect, type CSSProperties } from 'react'
import { useAlertsStore } from '../../stores/alertsStore'
import {
  SEVERITY_COLORS,
  SEVERITY_LABELS,
  SEVERITY_LEVELS,
  SOURCE_COLORS,
  SOURCE_LABELS,
  ALL_SOURCES,
  relativeTime,
  type SeverityFilter,
  type SourceFilter,
  type AlertSeverity
} from '../../types/alerts'

const SEVERITY_PILLS: { id: SeverityFilter; label: string }[] = [
  { id: 'all', label: 'All' },
  { id: 'info', label: 'Info' },
  { id: 'advisory', label: 'Advisory' },
  { id: 'warning', label: 'Warning' },
  { id: 'critical', label: 'Critical' }
]

export default function AlertsSidebar() {
  const alerts = useAlertsStore(s => s.alerts)
  const stats = useAlertsStore(s => s.stats)
  const unackCount = useAlertsStore(s => s.unackCount)
  const flashKey = useAlertsStore(s => s.flashKey)
  const filters = useAlertsStore(s => s.filters)
  const selectedAlertId = useAlertsStore(s => s.selectedAlertId)
  const isLoading = useAlertsStore(s => s.isLoading)
  const isEvaluating = useAlertsStore(s => s.isEvaluating)

  const init = useAlertsStore(s => s.init)
  const refresh = useAlertsStore(s => s.refresh)
  const setSeverityFilter = useAlertsStore(s => s.setSeverityFilter)
  const setSourceFilter = useAlertsStore(s => s.setSourceFilter)
  const setUnackOnly = useAlertsStore(s => s.setUnackOnly)
  const selectAlert = useAlertsStore(s => s.selectAlert)
  const ackAll = useAlertsStore(s => s.ackAll)
  const evaluateNow = useAlertsStore(s => s.evaluateNow)
  const onNewAlerts = useAlertsStore(s => s.onNewAlerts)
  const getFilteredAlerts = useAlertsStore(s => s.getFilteredAlerts)

  useEffect(() => {
    void init()
    const unsubscribe = window.api.alerts.onNewAlerts(() => onNewAlerts())
    return unsubscribe
  }, []) // eslint-disable-line react-hooks/exhaustive-deps

  const filtered = getFilteredAlerts()
  const bySeverity = stats?.by_severity ?? {
    info: 0,
    advisory: 0,
    warning: 0,
    critical: 0
  }
  const bySource = stats?.by_source ?? {
    seismic: 0,
    spaceweather: 0,
    fire: 0,
    ais: 0,
    aircraft: 0,
    satellite: 0,
    mission: 0,
    system: 0
  }
  const maxSeverity = Math.max(
    1,
    ...Object.values(bySeverity) as number[]
  )
  const totalAlerts = stats?.total ?? alerts.length
  const last24h = stats?.last24h ?? 0

  const handleAckAll = () => void ackAll()
  const handleRefresh = () => void refresh()
  const handleEvaluate = () => void evaluateNow()

  return (
    <div style={{ display: 'flex', flexDirection: 'column', height: '100%', gap: 8, padding: 8 }}>
      <div style={panelStyle}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline' }}>
          <span style={captionStyle}>Total Alerts</span>
          <span style={{ ...monoValueStyle, color: '#9ca3af' }}>{totalAlerts}</span>
        </div>

        <div style={rowDividerStyle}>
          <span
            key={flashKey}
            style={{
              fontSize: 32,
              fontWeight: 700,
              color: unackCount > 0 ? '#ef4444' : '#06b6d4',
              fontFamily: 'ui-monospace, monospace',
              lineHeight: 1,
              transition: 'color 0.2s ease'
            }}
          >
            {unackCount}
          </span>
          <div style={{ display: 'flex', flexDirection: 'column' }}>
            <span style={{ fontSize: 9, color: '#6b7280', textTransform: 'uppercase', letterSpacing: '0.06em' }}>
              Unacknowledged
            </span>
            <span style={{ fontSize: 10, color: '#9ca3af', fontFamily: 'ui-monospace, monospace' }}>
              {last24h} in last 24h
            </span>
          </div>
        </div>

        <div style={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
          {SEVERITY_LEVELS.map(sev => {
            const count = bySeverity[sev] ?? 0
            const pct = (count / maxSeverity) * 100
            return (
              <div key={sev} style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                <span style={{
                  fontSize: 9,
                  color: SEVERITY_COLORS[sev],
                  fontFamily: 'ui-monospace, monospace',
                  width: 60,
                  textTransform: 'uppercase'
                }}>
                  {SEVERITY_LABELS[sev]}
                </span>
                <div style={{
                  flex: 1,
                  height: 5,
                  background: 'rgba(55,65,81,0.3)',
                  borderRadius: 2,
                  overflow: 'hidden'
                }}>
                  <div style={{
                    width: `${pct}%`,
                    height: '100%',
                    background: SEVERITY_COLORS[sev],
                    transition: 'width 0.3s ease'
                  }} />
                </div>
                <span style={{
                  fontSize: 10,
                  color: '#9ca3af',
                  fontFamily: 'ui-monospace, monospace',
                  width: 24,
                  textAlign: 'right'
                }}>
                  {count}
                </span>
              </div>
            )
          })}
        </div>

        <div style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(4, 1fr)',
          gap: 4
        }}>
          {ALL_SOURCES.map(src => {
            const count = bySource[src] ?? 0
            return (
              <div key={src} style={{
                padding: '3px 4px',
                background: 'rgba(17,24,39,0.6)',
                border: '1px solid rgba(55,65,81,0.3)',
                borderRadius: 3,
                textAlign: 'center'
              }}>
                <div style={{
                  fontSize: 11,
                  fontWeight: 600,
                  color: count > 0 ? SOURCE_COLORS[src] : '#4b5563',
                  fontFamily: 'ui-monospace, monospace'
                }}>
                  {count}
                </div>
                <div style={{
                  fontSize: 8,
                  color: '#6b7280',
                  textTransform: 'uppercase'
                }}>
                  {SOURCE_LABELS[src]}
                </div>
              </div>
            )
          })}
        </div>
      </div>

      <div style={{ display: 'flex', gap: 4 }}>
        <button
          onClick={handleAckAll}
          disabled={unackCount === 0}
          style={btnStyle(unackCount === 0, '#06b6d4')}
        >
          Ack All
        </button>
        <button
          onClick={handleRefresh}
          disabled={isLoading}
          style={btnStyle(isLoading, '#9ca3af')}
        >
          {isLoading ? 'Loading' : 'Refresh'}
        </button>
        <button
          onClick={handleEvaluate}
          disabled={isEvaluating}
          style={btnStyle(isEvaluating, '#f59e0b')}
        >
          {isEvaluating ? 'Working' : 'Evaluate'}
        </button>
      </div>

      <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
        <div style={{ display: 'flex', gap: 3, flexWrap: 'wrap' }}>
          {SEVERITY_PILLS.map(p => {
            const active = filters.severity === p.id
            const color = p.id === 'all' ? '#06b6d4' : SEVERITY_COLORS[p.id as AlertSeverity]
            return (
              <button
                key={p.id}
                onClick={() => setSeverityFilter(p.id)}
                style={{
                  padding: '3px 8px',
                  borderRadius: 3,
                  border: 'none',
                  cursor: 'pointer',
                  fontSize: 10,
                  fontFamily: 'ui-monospace, monospace',
                  background: active ? `${color}33` : 'rgba(55,65,81,0.2)',
                  color: active ? color : '#9ca3af',
                  fontWeight: active ? 600 : 400
                }}
              >
                {p.label}
              </button>
            )
          })}
        </div>
        <div style={{ display: 'flex', gap: 4 }}>
          <select
            value={filters.source}
            onChange={e => setSourceFilter(e.target.value as SourceFilter)}
            style={selectStyle}
          >
            <option value="all">All Sources</option>
            {ALL_SOURCES.map(src => (
              <option key={src} value={src}>{SOURCE_LABELS[src]}</option>
            ))}
          </select>
          <label style={{
            display: 'flex',
            alignItems: 'center',
            gap: 4,
            padding: '3px 8px',
            background: 'rgba(17,24,39,0.6)',
            border: '1px solid rgba(55,65,81,0.3)',
            borderRadius: 3,
            cursor: 'pointer',
            fontSize: 10,
            color: filters.unackOnly ? '#06b6d4' : '#9ca3af',
            fontFamily: 'ui-monospace, monospace'
          }}>
            <input
              type="checkbox"
              checked={filters.unackOnly}
              onChange={e => setUnackOnly(e.target.checked)}
              style={{ cursor: 'pointer', accentColor: '#06b6d4' }}
            />
            Unack
          </label>
        </div>
      </div>

      <div style={{ flex: 1, overflow: 'auto', display: 'flex', flexDirection: 'column', gap: 2 }}>
        {filtered.length === 0 ? (
          <div style={{ padding: 24, textAlign: 'center', color: '#4b5563', fontSize: 11 }}>
            {isLoading ? 'Loading alerts...' : 'No alerts match current filters'}
          </div>
        ) : (
          filtered.map(alert => {
            const isSelected = alert.id === selectedAlertId
            const sevColor = SEVERITY_COLORS[alert.severity]
            const srcColor = SOURCE_COLORS[alert.source]
            return (
              <div
                key={alert.id}
                onClick={() => selectAlert(alert.id)}
                style={{
                  display: 'flex',
                  gap: 6,
                  padding: '6px 8px 6px 4px',
                  borderRadius: 3,
                  cursor: 'pointer',
                  background: isSelected
                    ? 'rgba(6,182,212,0.12)'
                    : alert.acknowledged
                      ? 'transparent'
                      : 'rgba(17,24,39,0.4)',
                  border: isSelected
                    ? '1px solid rgba(6,182,212,0.4)'
                    : '1px solid transparent',
                  opacity: alert.acknowledged ? 0.6 : 1
                }}
              >
                <div style={{
                  width: 3,
                  borderRadius: 2,
                  background: sevColor,
                  flexShrink: 0,
                  alignSelf: 'stretch'
                }} />
                <div style={{ flex: 1, minWidth: 0, display: 'flex', flexDirection: 'column', gap: 2 }}>
                  <div style={{ display: 'flex', gap: 4, alignItems: 'center' }}>
                    <span style={{
                      fontSize: 8,
                      color: srcColor,
                      background: `${srcColor}1a`,
                      padding: '1px 4px',
                      borderRadius: 2,
                      textTransform: 'uppercase',
                      letterSpacing: '0.04em',
                      fontFamily: 'ui-monospace, monospace',
                      fontWeight: 600
                    }}>
                      {SOURCE_LABELS[alert.source]}
                    </span>
                    {!alert.acknowledged && (
                      <span style={{
                        fontSize: 8,
                        color: '#ef4444',
                        fontFamily: 'ui-monospace, monospace',
                        textTransform: 'uppercase',
                        fontWeight: 600,
                        letterSpacing: '0.04em'
                      }}>
                        New
                      </span>
                    )}
                    <span style={{
                      fontSize: 9,
                      color: '#6b7280',
                      fontFamily: 'ui-monospace, monospace',
                      marginLeft: 'auto'
                    }}>
                      {relativeTime(alert.ts)}
                    </span>
                  </div>
                  <div style={{
                    fontSize: 11,
                    color: '#e5e7eb',
                    overflow: 'hidden',
                    textOverflow: 'ellipsis',
                    whiteSpace: 'nowrap',
                    fontWeight: alert.acknowledged ? 400 : 500
                  }}>
                    {alert.title}
                  </div>
                  {alert.body && (
                    <div style={{
                      fontSize: 10,
                      color: '#9ca3af',
                      overflow: 'hidden',
                      textOverflow: 'ellipsis',
                      whiteSpace: 'nowrap'
                    }}>
                      {alert.body}
                    </div>
                  )}
                </div>
              </div>
            )
          })
        )}
      </div>
    </div>
  )
}

const panelStyle: CSSProperties = {
  background: 'rgba(17, 24, 39, 0.7)',
  backdropFilter: 'blur(24px)',
  WebkitBackdropFilter: 'blur(24px)',
  border: '1px solid rgba(55, 65, 81, 0.5)',
  borderRadius: 6,
  padding: 10,
  display: 'flex',
  flexDirection: 'column',
  gap: 8
}

const captionStyle: CSSProperties = {
  fontSize: 9,
  color: '#6b7280',
  textTransform: 'uppercase',
  letterSpacing: '0.08em',
  fontFamily: 'ui-monospace, monospace'
}

const monoValueStyle: CSSProperties = {
  fontSize: 11,
  fontFamily: 'ui-monospace, monospace'
}

const rowDividerStyle: CSSProperties = {
  display: 'flex',
  alignItems: 'baseline',
  gap: 8,
  padding: '6px 0',
  borderTop: '1px solid rgba(55,65,81,0.3)',
  borderBottom: '1px solid rgba(55,65,81,0.3)'
}

const selectStyle: CSSProperties = {
  flex: 1,
  padding: '3px 6px',
  borderRadius: 3,
  background: 'rgba(17,24,39,0.8)',
  border: '1px solid rgba(55,65,81,0.5)',
  color: '#e5e7eb',
  fontSize: 10,
  fontFamily: 'ui-monospace, monospace'
}

function btnStyle(disabled: boolean, color: string): CSSProperties {
  return {
    flex: 1,
    padding: '5px 8px',
    borderRadius: 3,
    border: 'none',
    cursor: disabled ? 'not-allowed' : 'pointer',
    fontSize: 10,
    fontFamily: 'ui-monospace, monospace',
    textTransform: 'uppercase',
    letterSpacing: '0.04em',
    background: disabled ? 'rgba(55,65,81,0.2)' : `${color}22`,
    color: disabled ? '#4b5563' : color,
    fontWeight: 600,
    transition: 'background 0.15s'
  }
}
