import { useState, type CSSProperties } from 'react'
import { useAlertsStore } from '../../stores/alertsStore'
import {
  SEVERITY_COLORS,
  SEVERITY_LABELS,
  SEVERITY_LEVELS,
  SOURCE_COLORS,
  SOURCE_LABELS,
  ALL_SOURCES,
  relativeTime,
  utcTime,
  parseGeometry,
  type AlertSeverity,
  type AlertSource,
  type AlertRule
} from '../../types/alerts'

export default function AlertsDetail() {
  const detailView = useAlertsStore(s => s.detailView)
  const setDetailView = useAlertsStore(s => s.setDetailView)

  return (
    <div style={{ display: 'flex', flexDirection: 'column', height: '100%' }}>
      <div style={{
        display: 'flex',
        gap: 2,
        padding: 4,
        borderBottom: '1px solid rgba(55,65,81,0.4)',
        flexShrink: 0
      }}>
        <button
          onClick={() => setDetailView('alert')}
          style={tabStyle(detailView === 'alert')}
        >
          Alert Detail
        </button>
        <button
          onClick={() => setDetailView('rules')}
          style={tabStyle(detailView === 'rules')}
        >
          Manage Rules
        </button>
      </div>
      <div style={{ flex: 1, overflow: 'auto' }}>
        {detailView === 'alert' ? <AlertDetail /> : <RulesManager />}
      </div>
    </div>
  )
}

function AlertDetail() {
  const selectedAlertId = useAlertsStore(s => s.selectedAlertId)
  const alerts = useAlertsStore(s => s.alerts)
  const rules = useAlertsStore(s => s.rules)
  const ackAlert = useAlertsStore(s => s.ackAlert)

  const alert = alerts.find(a => a.id === selectedAlertId) ?? null

  if (!alert) {
    return (
      <div style={{ padding: 24, textAlign: 'center', color: '#4b5563', fontSize: 12 }}>
        Select an alert from the feed to view details
      </div>
    )
  }

  const sevColor = SEVERITY_COLORS[alert.severity]
  const srcColor = SOURCE_COLORS[alert.source]
  const geometry = parseGeometry(alert.geometry)
  const relatedRule = alert.rule_id != null
    ? rules.find(r => r.id === alert.rule_id) ?? null
    : null

  const handleAck = () => void ackAlert(alert.id)

  const rows: Array<[string, string]> = [
    ['Time (UTC)', utcTime(alert.ts)],
    ['Relative', relativeTime(alert.ts)],
    ['Source', SOURCE_LABELS[alert.source]],
    ['Severity', SEVERITY_LABELS[alert.severity]],
    ['Rule ID', alert.rule_id != null ? String(alert.rule_id) : 'manual'],
    ['Acknowledged', alert.acknowledged ? 'Yes' : 'No'],
    ['Alert ID', String(alert.id)]
  ]

  return (
    <div style={{ padding: 12, display: 'flex', flexDirection: 'column', gap: 12 }}>
      <div>
        <div style={{ display: 'flex', gap: 6, alignItems: 'center', marginBottom: 6 }}>
          <span style={badgeStyle(sevColor)}>
            {SEVERITY_LABELS[alert.severity]}
          </span>
          <span style={badgeStyle(srcColor)}>
            {SOURCE_LABELS[alert.source]}
          </span>
        </div>
        <h3 style={{
          margin: 0,
          fontSize: 14,
          color: '#e5e7eb',
          fontWeight: 600,
          lineHeight: 1.3
        }}>
          {alert.title}
        </h3>
      </div>

      {alert.body && (
        <div>
          <div style={labelStyle}>Description</div>
          <p style={{
            margin: '4px 0 0',
            fontSize: 11,
            color: '#d1d5db',
            lineHeight: 1.5,
            whiteSpace: 'pre-wrap'
          }}>
            {alert.body}
          </p>
        </div>
      )}

      {geometry && (
        <div>
          <div style={labelStyle}>Geometry</div>
          <pre style={{
            margin: '4px 0 0',
            padding: 8,
            background: 'rgba(10,14,23,0.6)',
            border: '1px solid rgba(55,65,81,0.3)',
            borderRadius: 3,
            fontSize: 10,
            color: '#9ca3af',
            fontFamily: 'ui-monospace, monospace',
            overflow: 'auto',
            maxHeight: 140
          }}>
{JSON.stringify(geometry, null, 2)}
          </pre>
        </div>
      )}

      <div>
        <div style={labelStyle}>Metadata</div>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 0, marginTop: 4 }}>
          {rows.map(([k, v]) => (
            <div key={k} style={{
              display: 'flex',
              justifyContent: 'space-between',
              padding: '4px 0',
              borderBottom: '1px solid rgba(55,65,81,0.2)'
            }}>
              <span style={{ fontSize: 10, color: '#6b7280', fontFamily: 'ui-monospace, monospace' }}>{k}</span>
              <span style={{ fontSize: 10, color: '#d1d5db', fontFamily: 'ui-monospace, monospace' }}>{v}</span>
            </div>
          ))}
        </div>
      </div>

      {relatedRule && (
        <div>
          <div style={labelStyle}>Related Rule</div>
          <div style={{
            marginTop: 4,
            padding: 8,
            background: 'rgba(17,24,39,0.6)',
            border: '1px solid rgba(55,65,81,0.3)',
            borderRadius: 3,
            display: 'flex',
            flexDirection: 'column',
            gap: 2
          }}>
            <div style={{ fontSize: 11, color: '#e5e7eb' }}>{relatedRule.name}</div>
            <div style={{ fontSize: 10, color: '#9ca3af', fontFamily: 'ui-monospace, monospace' }}>
              {relatedRule.condition}{relatedRule.threshold != null ? ` (${relatedRule.threshold})` : ''}
            </div>
            <div style={{ fontSize: 9, color: '#6b7280', fontFamily: 'ui-monospace, monospace' }}>
              Cooldown {relatedRule.cooldown_min} min | Last fired {relatedRule.last_fired ? relativeTime(relatedRule.last_fired) : 'never'}
            </div>
          </div>
        </div>
      )}

      <div style={{ display: 'flex', gap: 6 }}>
        <button
          onClick={handleAck}
          disabled={alert.acknowledged}
          style={{
            flex: 1,
            padding: '7px 12px',
            borderRadius: 3,
            border: 'none',
            cursor: alert.acknowledged ? 'default' : 'pointer',
            fontSize: 11,
            fontFamily: 'ui-monospace, monospace',
            textTransform: 'uppercase',
            fontWeight: 600,
            background: alert.acknowledged ? 'rgba(55,65,81,0.2)' : 'rgba(6,182,212,0.2)',
            color: alert.acknowledged ? '#4b5563' : '#06b6d4'
          }}
        >
          {alert.acknowledged ? 'Acknowledged' : 'Acknowledge'}
        </button>
      </div>
    </div>
  )
}

function RulesManager() {
  const rules = useAlertsStore(s => s.rules)
  const selectedRuleId = useAlertsStore(s => s.selectedRuleId)
  const selectRule = useAlertsStore(s => s.selectRule)
  const toggleRule = useAlertsStore(s => s.toggleRule)
  const deleteRule = useAlertsStore(s => s.deleteRule)
  const updateRule = useAlertsStore(s => s.updateRule)

  return (
    <div style={{ padding: 12, display: 'flex', flexDirection: 'column', gap: 10 }}>
      <div style={{ ...labelStyle, fontSize: 10 }}>
        Rules ({rules.length})
      </div>
      <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
        {rules.length === 0 ? (
          <div style={{ padding: 16, textAlign: 'center', color: '#4b5563', fontSize: 11 }}>
            No rules defined. Use the form below to add one.
          </div>
        ) : (
          rules.map(rule => (
            <RuleCard
              key={rule.id}
              rule={rule}
              selected={rule.id === selectedRuleId}
              onSelect={() => selectRule(rule.id)}
              onToggle={(enabled) => void toggleRule(rule.id, enabled)}
              onDelete={() => void deleteRule(rule.id)}
              onEdit={() => void updateRule(rule.id, { name: rule.name })}
            />
          ))
        )}
      </div>
      <NewRuleForm />
    </div>
  )
}

function RuleCard(props: {
  rule: AlertRule
  selected: boolean
  onSelect: () => void
  onToggle: (enabled: boolean) => void
  onDelete: () => void
  onEdit: () => void
}) {
  const { rule, selected, onSelect, onToggle, onDelete, onEdit } = props
  const srcColor = SOURCE_COLORS[rule.source as AlertSource]
  const sevColor = SEVERITY_COLORS[rule.severity as AlertSeverity]

  return (
    <div onClick={onSelect} style={{
      padding: 8,
      borderRadius: 3,
      cursor: 'pointer',
      background: selected ? 'rgba(6,182,212,0.08)' : 'rgba(17,24,39,0.4)',
      border: selected ? '1px solid rgba(6,182,212,0.4)' : '1px solid rgba(55,65,81,0.3)',
      display: 'flex',
      flexDirection: 'column',
      gap: 4,
      opacity: rule.enabled ? 1 : 0.6
    }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
        <button
          onClick={(e) => { e.stopPropagation(); onToggle(!rule.enabled) }}
          style={{
            padding: 0,
            width: 26,
            height: 14,
            borderRadius: 7,
            border: 'none',
            cursor: 'pointer',
            background: rule.enabled ? srcColor : 'rgba(55,65,81,0.6)',
            position: 'relative',
            transition: 'background 0.2s',
            flexShrink: 0
          }}
          aria-label={rule.enabled ? 'Disable rule' : 'Enable rule'}
        >
          <span style={{
            position: 'absolute',
            top: 2,
            left: rule.enabled ? 14 : 2,
            width: 10,
            height: 10,
            borderRadius: '50%',
            background: '#e5e7eb',
            transition: 'left 0.2s'
          }} />
        </button>
        <span style={{
          fontSize: 11,
          color: '#e5e7eb',
          fontWeight: 500,
          flex: 1,
          overflow: 'hidden',
          textOverflow: 'ellipsis',
          whiteSpace: 'nowrap'
        }}>
          {rule.name}
        </span>
        <button
          onClick={(e) => { e.stopPropagation(); onEdit() }}
          style={{
            padding: '2px 6px',
            borderRadius: 2,
            border: '1px solid rgba(55,65,81,0.4)',
            background: 'transparent',
            color: '#9ca3af',
            cursor: 'pointer',
            fontSize: 9,
            fontFamily: 'ui-monospace, monospace'
          }}
          aria-label="Edit rule"
        >
          EDIT
        </button>
        <button
          onClick={(e) => { e.stopPropagation(); onDelete() }}
          style={{
            padding: '2px 6px',
            borderRadius: 2,
            border: '1px solid rgba(239,68,68,0.3)',
            background: 'transparent',
            color: '#ef4444',
            cursor: 'pointer',
            fontSize: 9,
            fontFamily: 'ui-monospace, monospace'
          }}
          aria-label="Delete rule"
        >
          DEL
        </button>
      </div>
      <div style={{ display: 'flex', gap: 6, alignItems: 'center' }}>
        <span style={{
          fontSize: 8,
          color: srcColor,
          fontFamily: 'ui-monospace, monospace',
          textTransform: 'uppercase'
        }}>
          {SOURCE_LABELS[rule.source as AlertSource]}
        </span>
        <span style={{
          fontSize: 8,
          color: sevColor,
          fontFamily: 'ui-monospace, monospace',
          textTransform: 'uppercase'
        }}>
          {SEVERITY_LABELS[rule.severity as AlertSeverity]}
        </span>
        <span style={{
          fontSize: 9,
          color: '#9ca3af',
          fontFamily: 'ui-monospace, monospace',
          overflow: 'hidden',
          textOverflow: 'ellipsis',
          whiteSpace: 'nowrap',
          flex: 1
        }}>
          {rule.condition}{rule.threshold != null ? ` ${rule.threshold}` : ''}
        </span>
        <span style={{
          fontSize: 8,
          color: '#6b7280',
          fontFamily: 'ui-monospace, monospace'
        }}>
          {rule.cooldown_min}m
        </span>
      </div>
    </div>
  )
}

function NewRuleForm() {
  const createRule = useAlertsStore(s => s.createRule)
  const [name, setName] = useState('')
  const [source, setSource] = useState<AlertSource>('seismic')
  const [condition, setCondition] = useState('')
  const [threshold, setThreshold] = useState('')
  const [severity, setSeverity] = useState<AlertSeverity>('warning')
  const [cooldown, setCooldown] = useState('30')
  const [submitting, setSubmitting] = useState(false)

  const canSubmit = name.trim().length > 0 && condition.trim().length > 0 && !submitting

  const handleSubmit = async () => {
    if (!canSubmit) return
    setSubmitting(true)
    try {
      await createRule({
        name: name.trim(),
        enabled: true,
        source,
        condition: condition.trim(),
        threshold: threshold.trim() === '' ? null : Number(threshold),
        severity,
        cooldown_min: Number(cooldown) || 0
      })
      setName('')
      setCondition('')
      setThreshold('')
      setSeverity('warning')
      setCooldown('30')
    } catch (err) {
      console.error('[Alerts] create rule failed:', err)
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <div style={{
      padding: 10,
      background: 'rgba(10,14,23,0.6)',
      border: '1px solid rgba(55,65,81,0.3)',
      borderRadius: 3,
      display: 'flex',
      flexDirection: 'column',
      gap: 6
    }}>
      <div style={labelStyle}>New Rule</div>
      <input
        placeholder="Rule name"
        value={name}
        onChange={e => setName(e.target.value)}
        style={inputStyle}
      />
      <div style={{ display: 'flex', gap: 4 }}>
        <select
          value={source}
          onChange={e => setSource(e.target.value as AlertSource)}
          style={{ ...inputStyle, flex: 1 }}
        >
          {ALL_SOURCES.map(s => (
            <option key={s} value={s}>{SOURCE_LABELS[s]}</option>
          ))}
        </select>
        <select
          value={severity}
          onChange={e => setSeverity(e.target.value as AlertSeverity)}
          style={{ ...inputStyle, flex: 1 }}
        >
          {SEVERITY_LEVELS.map(s => (
            <option key={s} value={s}>{SEVERITY_LABELS[s]}</option>
          ))}
        </select>
      </div>
      <input
        placeholder="Condition (e.g. magnitude_gte)"
        value={condition}
        onChange={e => setCondition(e.target.value)}
        style={inputStyle}
      />
      <div style={{ display: 'flex', gap: 4 }}>
        <input
          placeholder="Threshold"
          type="number"
          value={threshold}
          onChange={e => setThreshold(e.target.value)}
          style={{ ...inputStyle, flex: 1 }}
        />
        <input
          placeholder="Cooldown (min)"
          type="number"
          value={cooldown}
          onChange={e => setCooldown(e.target.value)}
          style={{ ...inputStyle, flex: 1 }}
        />
      </div>
      <button
        onClick={handleSubmit}
        disabled={!canSubmit}
        style={{
          padding: '6px 10px',
          borderRadius: 3,
          border: 'none',
          cursor: canSubmit ? 'pointer' : 'not-allowed',
          fontSize: 10,
          fontFamily: 'ui-monospace, monospace',
          textTransform: 'uppercase',
          fontWeight: 600,
          background: canSubmit ? 'rgba(6,182,212,0.25)' : 'rgba(55,65,81,0.2)',
          color: canSubmit ? '#06b6d4' : '#4b5563'
        }}
      >
        {submitting ? 'Creating' : 'Add Rule'}
      </button>
    </div>
  )
}

const labelStyle: CSSProperties = {
  fontSize: 9,
  color: '#6b7280',
  textTransform: 'uppercase',
  letterSpacing: '0.08em',
  fontFamily: 'ui-monospace, monospace'
}

const inputStyle: CSSProperties = {
  padding: '5px 8px',
  borderRadius: 3,
  background: 'rgba(17,24,39,0.8)',
  border: '1px solid rgba(55,65,81,0.5)',
  color: '#e5e7eb',
  fontSize: 10,
  fontFamily: 'ui-monospace, monospace'
}

function badgeStyle(color: string): CSSProperties {
  return {
    fontSize: 9,
    color,
    background: `${color}1a`,
    padding: '2px 6px',
    borderRadius: 2,
    textTransform: 'uppercase',
    fontWeight: 700,
    fontFamily: 'ui-monospace, monospace',
    letterSpacing: '0.04em'
  }
}

function tabStyle(active: boolean): CSSProperties {
  return {
    flex: 1,
    padding: '6px 8px',
    borderRadius: 3,
    border: 'none',
    cursor: 'pointer',
    fontSize: 10,
    fontFamily: 'ui-monospace, monospace',
    textTransform: 'uppercase',
    letterSpacing: '0.04em',
    fontWeight: active ? 700 : 400,
    background: active ? 'rgba(6,182,212,0.18)' : 'transparent',
    color: active ? '#06b6d4' : '#6b7280'
  }
}
