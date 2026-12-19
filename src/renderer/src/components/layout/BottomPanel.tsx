import { useState, useRef, useEffect } from 'react'
import ResizeHandle from '../shared/ResizeHandle'
import PassTimeline from '../tracker/PassTimeline'
import PassPredictor from '../tracker/PassPredictor'
import { useImageryStore } from '../../stores/imageryStore'
import type { DownloadJobRecord } from '../../../../preload/types'

interface BottomPanelProps {
  open: boolean
  onToggle: () => void
  height: number
  onResize: (delta: number) => void
}

type BottomTab = 'timeline' | 'predictor' | 'downloads' | 'console'

const MIN_HEIGHT = 80
const MAX_HEIGHT = 500

export default function BottomPanel({ open, onToggle, height, onResize }: BottomPanelProps) {
  const [activeTab, setActiveTab] = useState<BottomTab>('timeline')

  const handleResize = (delta: number) => {
    // Top edge drag: negative delta = taller (user drags up)
    const next = height - delta
    if (next >= MIN_HEIGHT && next <= MAX_HEIGHT) {
      onResize(-delta)
    }
  }

  const consoleRef = useRef<HTMLDivElement>(null)
  const [consoleLogs, setConsoleLogs] = useState<Array<{ level: 'info' | 'warn' | 'error' | 'muted'; text: string; ts: string }>>([
    { level: 'info', text: 'DOWNLINK v0.1.0 initializing...', ts: new Date().toTimeString().split(' ')[0] },
    { level: 'info', text: 'Backend services connected.', ts: new Date().toTimeString().split(' ')[0] },
    { level: 'info', text: 'TLE database: ready.', ts: new Date().toTimeString().split(' ')[0] },
    { level: 'muted', text: 'Waiting for satellite selection...', ts: new Date().toTimeString().split(' ')[0] },
  ])

  // Capture console.log/warn/error for display
  useEffect(() => {
    const origLog = console.log
    const origWarn = console.warn
    const origError = console.error

    const addLine = (level: 'info' | 'warn' | 'error', args: unknown[]) => {
      const text = args.map((a) => (typeof a === 'string' ? a : JSON.stringify(a))).join(' ')
      const ts = new Date().toTimeString().split(' ')[0]
      setConsoleLogs((prev) => [...prev.slice(-200), { level, text, ts }])
    }

    console.log = (...args: unknown[]) => { origLog.apply(console, args); addLine('info', args) }
    console.warn = (...args: unknown[]) => { origWarn.apply(console, args); addLine('warn', args) }
    console.error = (...args: unknown[]) => { origError.apply(console, args); addLine('error', args) }

    return () => {
      console.log = origLog
      console.warn = origWarn
      console.error = origError
    }
  }, [])

  // Auto-scroll console to bottom
  useEffect(() => {
    if (consoleRef.current && activeTab === 'console') {
      consoleRef.current.scrollTop = consoleRef.current.scrollHeight
    }
  }, [consoleLogs, activeTab])

  const downloads = useImageryStore(s => s.downloads)
  const cancelDownload = useImageryStore(s => s.cancelDownload)
  const loadDownloads = useImageryStore(s => s.loadDownloads)

  useEffect(() => {
    loadDownloads()
    const unsub = window.api.imagery.onDownloadProgress?.((job: DownloadJobRecord) => {
      useImageryStore.getState().updateDownloadProgress(job)
    })
    return () => { unsub?.() }
  }, []) // eslint-disable-line react-hooks/exhaustive-deps

  const activeDownloads = downloads.filter(d => d.status === 'downloading' || d.status === 'pending')

  const TABS: { id: BottomTab; label: string }[] = [
    { id: 'timeline', label: 'Pass Timeline' },
    { id: 'predictor', label: 'Pass Predictor' },
    { id: 'downloads', label: `Downloads${activeDownloads.length > 0 ? ` (${activeDownloads.length})` : ''}` },
    { id: 'console', label: 'Console' }
  ]

  return (
    <div
      style={{
        display: 'flex',
        flexDirection: 'column',
        flexShrink: 0,
        borderTop: '1px solid rgba(55, 65, 81, 0.4)',
        background: '#0d1421'
      }}
    >
      {/* Resize handle on top edge */}
      {open && <ResizeHandle direction="vertical" onResize={handleResize} />}

      {/* Tab header bar — always visible for collapse toggle */}
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          height: 36,
          borderBottom: open ? '1px solid rgba(55, 65, 81, 0.4)' : 'none',
          flexShrink: 0,
          paddingLeft: 8,
          gap: 0
        }}
      >
        {/* Collapse / expand chevron */}
        <button
          onClick={onToggle}
          title={open ? 'Collapse bottom panel' : 'Expand bottom panel'}
          style={{
            background: 'none',
            border: 'none',
            cursor: 'pointer',
            color: '#4b5563',
            display: 'flex',
            alignItems: 'center',
            padding: '4px 6px',
            borderRadius: 3,
            marginRight: 6,
            transition: 'color 0.15s ease'
          }}
          onMouseEnter={e => (e.currentTarget.style.color = '#9ca3af')}
          onMouseLeave={e => (e.currentTarget.style.color = '#4b5563')}
        >
          <svg
            width="12"
            height="12"
            viewBox="0 0 12 12"
            fill="currentColor"
            style={{
              transform: open ? 'rotate(0deg)' : 'rotate(180deg)',
              transition: 'transform 0.2s ease'
            }}
          >
            <path d="M6 8L1 3h10L6 8z" />
          </svg>
        </button>

        {/* Tab buttons */}
        {TABS.map(tab => {
          const isActive = activeTab === tab.id
          return (
            <button
              key={tab.id}
              onClick={() => {
                setActiveTab(tab.id)
                if (!open) onToggle()
              }}
              style={{
                height: 36,
                paddingLeft: 12,
                paddingRight: 12,
                background: 'none',
                border: 'none',
                borderBottom: isActive && open ? '2px solid #06b6d4' : '2px solid transparent',
                cursor: 'pointer',
                fontSize: 11,
                fontFamily: 'ui-sans-serif, system-ui, sans-serif',
                fontWeight: isActive ? 500 : 400,
                letterSpacing: '0.02em',
                color: isActive && open ? '#06b6d4' : '#6b7280',
                transition: 'all 0.15s ease'
              }}
              onMouseEnter={e => {
                if (!isActive || !open) e.currentTarget.style.color = '#9ca3af'
              }}
              onMouseLeave={e => {
                if (!isActive || !open) e.currentTarget.style.color = '#6b7280'
                else e.currentTarget.style.color = '#06b6d4'
              }}
            >
              {tab.label}
            </button>
          )
        })}

        {/* Right side: height info when open */}
        {open && (
          <span
            style={{
              marginLeft: 'auto',
              marginRight: 12,
              fontSize: 9,
              color: '#374151',
              fontFamily: 'ui-monospace, monospace',
              letterSpacing: '0.08em'
            }}
          >
            {height}px
          </span>
        )}
      </div>

      {/* Content */}
      {open && (
        <div style={{ height: height - 36, overflow: 'hidden', position: 'relative' }}>
          {activeTab === 'timeline' && (
            <div style={{ height: '100%', overflow: 'auto' }}>
              <PassTimeline />
            </div>
          )}

          {activeTab === 'predictor' && (
            <div style={{ height: '100%', overflow: 'auto' }}>
              <PassPredictor />
            </div>
          )}

          {activeTab === 'downloads' && (
            <div style={{ height: '100%', overflow: 'auto', padding: '8px 12px' }}>
              {downloads.length === 0 ? (
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', height: '100%', color: '#374151', fontSize: 11 }}>
                  No downloads yet
                </div>
              ) : (
                <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
                  {downloads.map(job => {
                    const statusColor = { pending: '#6b7280', downloading: '#06b6d4', completed: '#22c55e', failed: '#ef4444', paused: '#f59e0b', cancelled: '#6b7280' }[job.status]
                    const sizeMB = job.fileSize ? (job.fileSize / 1048576).toFixed(1) : '--'
                    return (
                      <div key={job.id} style={{
                        display: 'flex', alignItems: 'center', gap: 10, padding: '6px 8px', borderRadius: 4,
                        background: 'rgba(17,24,39,0.6)', border: '1px solid rgba(55,65,81,0.3)',
                      }}>
                        <div style={{ flex: 1, minWidth: 0 }}>
                          <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                            <span style={{ fontSize: 11, color: '#e5e7eb', fontWeight: 500, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                              {job.assetKey}
                            </span>
                            <span style={{ fontSize: 9, color: statusColor, textTransform: 'uppercase', fontFamily: 'monospace', flexShrink: 0 }}>
                              {job.status}
                            </span>
                          </div>
                          {job.status === 'downloading' && (
                            <div style={{ marginTop: 3, height: 3, borderRadius: 2, background: 'rgba(55,65,81,0.4)', overflow: 'hidden' }}>
                              <div style={{ height: '100%', width: `${Math.round(job.progress * 100)}%`, background: '#06b6d4', borderRadius: 2, transition: 'width 0.3s ease' }} />
                            </div>
                          )}
                          <div style={{ fontSize: 9, color: '#4b5563', marginTop: 2, fontFamily: 'monospace' }}>
                            {sizeMB} MB | {job.stacItemId.slice(0, 25)}
                          </div>
                        </div>
                        {(job.status === 'downloading' || job.status === 'pending') && (
                          <button
                            onClick={() => cancelDownload(job.id)}
                            style={{ flexShrink: 0, padding: '2px 6px', borderRadius: 3, border: 'none', background: 'rgba(239,68,68,0.15)', color: '#ef4444', fontSize: 10, cursor: 'pointer' }}
                          >
                            Cancel
                          </button>
                        )}
                      </div>
                    )
                  })}
                </div>
              )}
            </div>
          )}

          {activeTab === 'console' && (
            <div
              ref={consoleRef}
              style={{
                height: '100%',
                overflow: 'auto',
                padding: '8px 12px',
                fontFamily: 'ui-monospace, monospace',
                fontSize: 11,
                color: '#6b7280'
              }}
            >
              <div style={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
                {consoleLogs.map((log, i) => (
                  <ConsoleLine key={i} level={log.level} text={log.text} ts={log.ts} />
                ))}
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  )
}

function ConsoleLine({ level, text, ts }: { level: 'info' | 'warn' | 'error' | 'muted'; text: string; ts?: string }) {
  const color = {
    info: '#06b6d4',
    warn: '#f59e0b',
    error: '#ef4444',
    muted: '#374151'
  }[level]

  const prefix = {
    info: 'INF',
    warn: 'WRN',
    error: 'ERR',
    muted: '---'
  }[level]

  const timestamp = ts ?? new Date().toTimeString().split(' ')[0]

  return (
    <div style={{ display: 'flex', gap: 10, lineHeight: '18px' }}>
      <span style={{ color: '#374151', flexShrink: 0 }}>{timestamp}</span>
      <span style={{ color, flexShrink: 0 }}>{prefix}</span>
      <span style={{ color: '#9ca3af', wordBreak: 'break-all' }}>{text}</span>
    </div>
  )
}
