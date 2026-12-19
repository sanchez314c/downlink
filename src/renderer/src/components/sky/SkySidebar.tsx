import { useEffect } from 'react'
import { useSkyStore } from '@/stores/skyStore'
import {
  type SkyTab,
  type SkySeverity,
  SEVERITY_COLORS,
  severityFromString,
  kpColor,
  flareColor,
  zhrColor,
  formatUTC,
  formatRelative
} from '@/types/sky'
import LoadingState from '@/components/shared/LoadingState'

const TABS: { id: SkyTab; label: string }[] = [
  { id: 'spaceweather', label: 'Space Wx' },
  { id: 'neo', label: 'NEO' },
  { id: 'meteors', label: 'Meteors' },
  { id: 'exoplanets', label: 'Exoplanets' },
  { id: 'aurora', label: 'Aurora' }
]

const PANEL_STYLE = {
  background: 'rgba(17,24,39,0.5)',
  border: '1px solid rgba(55,65,81,0.4)',
  borderRadius: 4
} as const

const SECTION_HEADER_STYLE = {
  fontSize: 9,
  color: '#9ca3af',
  textTransform: 'uppercase' as const,
  letterSpacing: '0.1em',
  fontFamily: 'ui-monospace, monospace'
}

const REFRESH_BTN_STYLE = {
  background: 'rgba(6,182,212,0.15)',
  border: '1px solid rgba(6,182,212,0.3)',
  color: '#06b6d4',
  fontSize: 9,
  padding: '2px 6px',
  borderRadius: 3,
  cursor: 'pointer',
  fontFamily: 'ui-monospace, monospace'
} as const

function SeverityBadge({ severity }: { severity: SkySeverity | null }) {
  if (!severity) return null
  const color = SEVERITY_COLORS[severity]
  return (
    <span style={{
      fontSize: 9,
      padding: '1px 5px',
      borderRadius: 2,
      background: `${color}22`,
      color,
      border: `1px solid ${color}55`,
      textTransform: 'uppercase',
      letterSpacing: '0.05em',
      fontFamily: 'ui-monospace, monospace',
      flexShrink: 0
    }}>{severity}</span>
  )
}

function SectionHeader({
  title,
  count,
  isLoading,
  onRefresh
}: { title: string; count: number; isLoading: boolean; onRefresh: () => void }) {
  return (
    <div style={{ display: 'flex', alignItems: 'center', gap: 6, padding: '6px 4px' }}>
      <span style={{ ...SECTION_HEADER_STYLE, flex: 1 }}>{title}</span>
      <span style={{ fontSize: 10, color: '#6b7280', fontFamily: 'ui-monospace, monospace' }}>{count}</span>
      <button onClick={onRefresh} disabled={isLoading} style={REFRESH_BTN_STYLE} title={`Refresh ${title}`}>
        {isLoading ? '...' : '↻'}
      </button>
    </div>
  )
}

function ListItem({
  selected,
  onClick,
  children
}: { selected: boolean; onClick: () => void; children: React.ReactNode }) {
  return (
    <button
      onClick={onClick}
      style={{
        display: 'block',
        width: '100%',
        textAlign: 'left',
        padding: '6px 8px',
        marginBottom: 2,
        borderRadius: 3,
        border: 'none',
        cursor: 'pointer',
        background: selected ? 'rgba(6,182,212,0.15)' : 'rgba(17,24,39,0.4)',
        borderLeft: selected ? '2px solid #06b6d4' : '2px solid transparent',
        transition: 'background 0.15s ease'
      }}
    >
      {children}
    </button>
  )
}

function SpaceWeatherSection() {
  const swAlerts = useSkyStore(s => s.swAlerts)
  const kpPoints = useSkyStore(s => s.kpPoints)
  const flares = useSkyStore(s => s.flares)
  const cmes = useSkyStore(s => s.cmes)
  const aurora = useSkyStore(s => s.aurora)
  const isLoading = useSkyStore(s => s.loading.spaceweather)
  const refresh = useSkyStore(s => s.refreshTab)
  const selectedAlertId = useSkyStore(s => s.selectedAlertId)
  const selectedFlareTs = useSkyStore(s => s.selectedFlareTs)
  const selectedCmeId = useSkyStore(s => s.selectedCmeId)
  const selectAlert = useSkyStore(s => s.selectAlert)
  const selectFlare = useSkyStore(s => s.selectFlare)
  const selectCme = useSkyStore(s => s.selectCme)

  const currentKp = kpPoints.length > 0 ? kpPoints[kpPoints.length - 1] : null

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
      {/* Kp big number */}
      <div style={{ ...PANEL_STYLE, padding: 10 }}>
        <SectionHeader title="Kp Index" count={kpPoints.length} isLoading={isLoading} onRefresh={() => refresh('spaceweather')} />
        <div style={{ display: 'flex', alignItems: 'baseline', gap: 8 }}>
          <span style={{
            fontSize: 36,
            fontWeight: 700,
            fontFamily: 'ui-monospace, monospace',
            color: currentKp ? kpColor(currentKp.kp) : '#4b5563'
          }}>
            {currentKp ? currentKp.kp.toFixed(1) : '--'}
          </span>
          <span style={{ fontSize: 10, color: '#6b7280', fontFamily: 'ui-monospace, monospace' }}>
            {currentKp?.noaa_scale ? `NOAA ${currentKp.noaa_scale}` : 'no scale'}
          </span>
        </div>
        {aurora && (
          <div style={{ fontSize: 10, color: '#9ca3af', marginTop: 4, fontFamily: 'ui-monospace, monospace' }}>
            visibility to {aurora.visibility_lat.toFixed(0)}° lat | next 3h {aurora.kp_next_3h.toFixed(1)}
          </div>
        )}
      </div>

      {/* SWPC Alerts */}
      <div style={{ ...PANEL_STYLE, padding: 4 }}>
        <SectionHeader title="SWPC Alerts" count={swAlerts.length} isLoading={isLoading} onRefresh={() => refresh('spaceweather')} />
        {swAlerts.length === 0 ? (
          <div style={{ padding: 8, fontSize: 10, color: '#4b5563' }}>No active alerts</div>
        ) : (
          swAlerts.slice(0, 50).map(a => {
            const sev = severityFromString(a.severity)
            return (
              <ListItem key={a.id} selected={selectedAlertId === a.id} onClick={() => selectAlert(a.id)}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 6, marginBottom: 2 }}>
                  <SeverityBadge severity={sev} />
                  <span style={{ fontSize: 10, color: '#9ca3af', fontFamily: 'ui-monospace, monospace' }}>{a.type}</span>
                  <span style={{ fontSize: 9, color: '#6b7280', marginLeft: 'auto' }}>{formatRelative(a.start_ts)}</span>
                </div>
                <div style={{ fontSize: 11, color: '#e5e7eb', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                  {a.summary}
                </div>
              </ListItem>
            )
          })
        )}
      </div>

      {/* Solar Flares */}
      <div style={{ ...PANEL_STYLE, padding: 4 }}>
        <SectionHeader title="Solar Flares" count={flares.length} isLoading={isLoading} onRefresh={() => refresh('spaceweather')} />
        {flares.length === 0 ? (
          <div style={{ padding: 8, fontSize: 10, color: '#4b5563' }}>No flares</div>
        ) : (
          flares.slice(0, 30).map((f, i) => (
            <ListItem key={`${f.ts}-${i}`} selected={selectedFlareTs === f.ts} onClick={() => selectFlare(f.ts)}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                <span style={{
                  fontSize: 10,
                  padding: '1px 5px',
                  borderRadius: 2,
                  fontFamily: 'ui-monospace, monospace',
                  fontWeight: 700,
                  background: `${flareColor(f.class_level)}22`,
                  color: flareColor(f.class_level),
                  border: `1px solid ${flareColor(f.class_level)}55`
                }}>{f.class_level}</span>
                <span style={{ fontSize: 11, color: '#e5e7eb', fontFamily: 'ui-monospace, monospace' }}>
                  {f.flux.toFixed(2e-6 < 1 ? 2 : 0)} sfu
                </span>
                <span style={{ fontSize: 9, color: '#6b7280', marginLeft: 'auto', fontFamily: 'ui-monospace, monospace' }}>
                  {formatRelative(f.ts)}
                </span>
              </div>
            </ListItem>
          ))
        )}
      </div>

      {/* CMEs */}
      <div style={{ ...PANEL_STYLE, padding: 4 }}>
        <SectionHeader title="CME Events" count={cmes.length} isLoading={isLoading} onRefresh={() => refresh('spaceweather')} />
        {cmes.length === 0 ? (
          <div style={{ padding: 8, fontSize: 10, color: '#4b5563' }}>No CMEs</div>
        ) : (
          cmes.slice(0, 30).map(c => (
            <ListItem key={c.id} selected={selectedCmeId === c.id} onClick={() => selectCme(c.id)}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                {c.is_halo && (
                  <span style={{
                    fontSize: 9,
                    padding: '1px 4px',
                    borderRadius: 2,
                    background: 'rgba(239,68,68,0.15)',
                    color: '#ef4444',
                    border: '1px solid rgba(239,68,68,0.4)',
                    fontFamily: 'ui-monospace, monospace',
                    fontWeight: 700
                  }}>HALO</span>
                )}
                <span style={{ fontSize: 10, color: '#9ca3af', fontFamily: 'ui-monospace, monospace' }}>{c.type}</span>
                {c.speed !== null && (
                  <span style={{ fontSize: 10, color: '#d1d5db', fontFamily: 'ui-monospace, monospace' }}>{c.speed} km/s</span>
                )}
                <span style={{ fontSize: 9, color: '#6b7280', marginLeft: 'auto' }}>{formatRelative(c.ts)}</span>
              </div>
              <div style={{ fontSize: 10, color: '#9ca3af', marginTop: 2, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                {c.note || c.source_location || 'No details'}
              </div>
            </ListItem>
          ))
        )}
      </div>
    </div>
  )
}

function NeoSection() {
  const neos = useSkyStore(s => s.neos)
  const isLoading = useSkyStore(s => s.loading.neo)
  const refresh = useSkyStore(s => s.refreshTab)
  const selectedNeoId = useSkyStore(s => s.selectedNeoId)
  const selectNeo = useSkyStore(s => s.selectNeo)

  const sorted = [...neos].sort((a, b) => a.approach_ts - b.approach_ts)

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
      <div style={{ ...PANEL_STYLE, padding: 4 }}>
        <SectionHeader title="Close Approaches (7d)" count={neos.length} isLoading={isLoading} onRefresh={() => refresh('neo')} />
        {isLoading && neos.length === 0 ? (
          <LoadingState message="Loading NEOs..." />
        ) : sorted.length === 0 ? (
          <div style={{ padding: 8, fontSize: 10, color: '#4b5563' }}>No close approaches</div>
        ) : (
          sorted.slice(0, 100).map(n => (
            <ListItem key={n.id} selected={selectedNeoId === n.id} onClick={() => selectNeo(n.id)}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 6, marginBottom: 2 }}>
                {n.hazardous && (
                  <span style={{
                    fontSize: 9,
                    padding: '1px 5px',
                    borderRadius: 2,
                    background: 'rgba(239,68,68,0.15)',
                    color: '#ef4444',
                    border: '1px solid rgba(239,68,68,0.4)',
                    fontFamily: 'ui-monospace, monospace',
                    fontWeight: 700
                  }}>HAZ</span>
                )}
                <span style={{ fontSize: 11, color: '#e5e7eb', flex: 1, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                  {n.name}
                </span>
                <span style={{ fontSize: 9, color: '#6b7280', fontFamily: 'ui-monospace, monospace' }}>{formatRelative(n.approach_ts)}</span>
              </div>
              <div style={{ display: 'flex', gap: 8, fontSize: 10, color: '#9ca3af', fontFamily: 'ui-monospace, monospace' }}>
                <span>{n.approach_dist_ld.toFixed(2)} LD</span>
                <span>{n.approach_vel_kms.toFixed(1)} km/s</span>
              </div>
            </ListItem>
          ))
        )}
      </div>
    </div>
  )
}

function MeteorsSection() {
  const meteorShowers = useSkyStore(s => s.meteorShowers)
  const isLoading = useSkyStore(s => s.loading.meteors)
  const refresh = useSkyStore(s => s.refreshTab)
  const selectedShowerId = useSkyStore(s => s.selectedShowerId)
  const selectShower = useSkyStore(s => s.selectShower)

  const sorted = [...meteorShowers].sort((a, b) => a.peak_ts - b.peak_ts)

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
      <div style={{ ...PANEL_STYLE, padding: 4 }}>
        <SectionHeader title="Peak Timeline" count={meteorShowers.length} isLoading={isLoading} onRefresh={() => refresh('meteors')} />
        {isLoading && meteorShowers.length === 0 ? (
          <LoadingState message="Loading meteor showers..." />
        ) : sorted.length === 0 ? (
          <div style={{ padding: 8, fontSize: 10, color: '#4b5563' }}>No active or upcoming showers</div>
        ) : (
          sorted.map(m => (
            <ListItem key={m.id} selected={selectedShowerId === m.id} onClick={() => selectShower(m.id)}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 6, marginBottom: 2 }}>
                <span style={{
                  fontSize: 9,
                  padding: '1px 5px',
                  borderRadius: 2,
                  fontFamily: 'ui-monospace, monospace',
                  fontWeight: 700,
                  background: `${zhrColor(m.zhr)}22`,
                  color: zhrColor(m.zhr),
                  border: `1px solid ${zhrColor(m.zhr)}55`
                }}>ZHR {m.zhr}</span>
                <span style={{ fontSize: 11, color: '#e5e7eb', flex: 1 }}>{m.name}</span>
              </div>
              <div style={{ display: 'flex', gap: 8, fontSize: 10, color: '#9ca3af', fontFamily: 'ui-monospace, monospace' }}>
                <span>peak {formatRelative(m.peak_ts)}</span>
                {m.parent_body && <span>{m.parent_body}</span>}
              </div>
              <div style={{ fontSize: 9, color: '#6b7280', fontFamily: 'ui-monospace, monospace', marginTop: 2 }}>
                active {formatUTC(m.start_ts).split(' ')[0]} to {formatUTC(m.end_ts).split(' ')[0]}
              </div>
            </ListItem>
          ))
        )}
      </div>
    </div>
  )
}

function ExoplanetsSection() {
  const exoplanets = useSkyStore(s => s.exoplanets)
  const isLoading = useSkyStore(s => s.loading.exoplanets)
  const refresh = useSkyStore(s => s.refreshTab)
  const selectedExoName = useSkyStore(s => s.selectedExoName)
  const selectExo = useSkyStore(s => s.selectExo)

  const sorted = [...exoplanets].sort((a, b) => a.next_transit_ts - b.next_transit_ts)

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
      <div style={{ ...PANEL_STYLE, padding: 4 }}>
        <SectionHeader title="Upcoming Transits" count={exoplanets.length} isLoading={isLoading} onRefresh={() => refresh('exoplanets')} />
        {isLoading && exoplanets.length === 0 ? (
          <LoadingState message="Loading exoplanets..." />
        ) : sorted.length === 0 ? (
          <div style={{ padding: 8, fontSize: 10, color: '#4b5563' }}>No observable transits</div>
        ) : (
          sorted.slice(0, 100).map(e => (
            <ListItem key={`${e.planet_name}-${e.host_name}`} selected={selectedExoName === e.planet_name} onClick={() => selectExo(e.planet_name)}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 6, marginBottom: 2 }}>
                <span style={{ fontSize: 11, color: '#e5e7eb', flex: 1 }}>{e.planet_name}</span>
                <span style={{ fontSize: 9, color: '#6b7280', fontFamily: 'ui-monospace, monospace' }}>{formatRelative(e.next_transit_ts)}</span>
              </div>
              <div style={{ display: 'flex', gap: 8, fontSize: 10, color: '#9ca3af', fontFamily: 'ui-monospace, monospace' }}>
                <span>{e.host_name}</span>
                <span>{e.transit_duration_hrs.toFixed(2)}h</span>
                <span>depth {e.transit_depth_pct.toFixed(2)}%</span>
              </div>
            </ListItem>
          ))
        )}
      </div>
    </div>
  )
}

function AuroraSection() {
  const aurora = useSkyStore(s => s.aurora)
  const kpPoints = useSkyStore(s => s.kpPoints)
  const isLoading = useSkyStore(s => s.loading.aurora)
  const refresh = useSkyStore(s => s.refreshTab)

  const recentKp = kpPoints.slice(-24)
  const maxKp24h = recentKp.length > 0 ? Math.max(...recentKp.map(k => k.kp)) : null

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
      <div style={{ ...PANEL_STYLE, padding: 4 }}>
        <SectionHeader title="Kp Forecast" count={kpPoints.length} isLoading={isLoading} onRefresh={() => refresh('aurora')} />
        {!aurora ? (
          <div style={{ padding: 8, fontSize: 10, color: '#4b5563' }}>No aurora forecast available</div>
        ) : (
          <div style={{ padding: 8, display: 'flex', flexDirection: 'column', gap: 8 }}>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 6 }}>
              <ForecastCell label="Kp Now" value={aurora.kp_now.toFixed(1)} color={kpColor(aurora.kp_now)} />
              <ForecastCell label="Kp +3h" value={aurora.kp_next_3h.toFixed(1)} color={kpColor(aurora.kp_next_3h)} />
              <ForecastCell label="Max 24h" value={(maxKp24h ?? aurora.kp_max_24h).toFixed(1)} color={kpColor(maxKp24h ?? aurora.kp_max_24h)} />
              <ForecastCell label="Oval Lat" value={`${aurora.aurora_oval_lat.toFixed(0)}°`} color="#22c55e" />
              <ForecastCell label="Visibility" value={`${aurora.visibility_lat.toFixed(0)}°`} color="#22c55e" />
              <ForecastCell label="NOAA Scale" value={aurora.severity ?? '--'} color="#06b6d4" />
            </div>
            <div style={{ fontSize: 10, color: '#9ca3af', fontFamily: 'ui-monospace, monospace', lineHeight: 1.5 }}>
              Aurora potentially visible down to {aurora.visibility_lat.toFixed(0)}° {aurora.visibility_lat >= 0 ? 'N' : 'S'} latitude.
              {' '}Current Kp {aurora.kp_now.toFixed(1)} ({kpColor(aurora.kp_now) === '#22c55e' ? 'quiet' : kpColor(aurora.kp_now) === '#eab308' ? 'unsettled' : kpColor(aurora.kp_now) === '#f97316' ? 'active' : 'storm'}).
            </div>
          </div>
        )}
      </div>
    </div>
  )
}

function ForecastCell({ label, value, color }: { label: string; value: string; color: string }) {
  return (
    <div style={{ padding: '6px 8px', background: 'rgba(17,24,39,0.6)', borderRadius: 3, border: '1px solid rgba(55,65,81,0.3)' }}>
      <div style={{ fontSize: 9, color: '#6b7280', textTransform: 'uppercase', letterSpacing: '0.05em', fontFamily: 'ui-monospace, monospace' }}>{label}</div>
      <div style={{ fontSize: 14, fontWeight: 600, color, fontFamily: 'ui-monospace, monospace' }}>{value}</div>
    </div>
  )
}

export default function SkySidebar() {
  const selectedTab = useSkyStore(s => s.selectedTab)
  const setTab = useSkyStore(s => s.setTab)
  const ensureTabLoaded = useSkyStore(s => s.ensureTabLoaded)
  const error = useSkyStore(s => s.error)
  const clearError = useSkyStore(s => s.clearError)

  useEffect(() => {
    void ensureTabLoaded(selectedTab)
  }, [selectedTab]) // eslint-disable-line react-hooks/exhaustive-deps

  return (
    <div style={{ display: 'flex', flexDirection: 'column', height: '100%' }}>
      {/* Tab bar */}
      <div style={{
        display: 'flex',
        gap: 2,
        padding: 6,
        borderBottom: '1px solid rgba(55,65,81,0.4)',
        flexShrink: 0
      }}>
        {TABS.map(t => {
          const active = selectedTab === t.id
          return (
            <button
              key={t.id}
              onClick={() => setTab(t.id)}
              style={{
                flex: 1,
                padding: '5px 4px',
                borderRadius: 3,
                border: 'none',
                cursor: 'pointer',
                background: active ? 'rgba(6,182,212,0.18)' : 'transparent',
                color: active ? '#06b6d4' : '#6b7280',
                fontSize: 10,
                fontFamily: 'ui-monospace, monospace',
                fontWeight: active ? 600 : 400,
                letterSpacing: '0.04em',
                borderBottom: active ? '2px solid #06b6d4' : '2px solid transparent',
                transition: 'all 0.15s ease'
              }}
            >
              {t.label}
            </button>
          )
        })}
      </div>

      {/* Error banner */}
      {error && (
        <div style={{
          padding: '6px 10px',
          background: 'rgba(239,68,68,0.1)',
          borderBottom: '1px solid rgba(239,68,68,0.3)',
          color: '#ef4444',
          fontSize: 10,
          fontFamily: 'ui-monospace, monospace',
          display: 'flex',
          alignItems: 'center',
          gap: 6
        }}>
          <span style={{ flex: 1 }}>{error}</span>
          <button onClick={clearError} style={{ background: 'none', border: 'none', color: '#ef4444', cursor: 'pointer', fontSize: 12 }}>×</button>
        </div>
      )}

      {/* Active tab content */}
      <div style={{ flex: 1, overflow: 'auto', padding: 8 }}>
        {selectedTab === 'spaceweather' && <SpaceWeatherSection />}
        {selectedTab === 'neo' && <NeoSection />}
        {selectedTab === 'meteors' && <MeteorsSection />}
        {selectedTab === 'exoplanets' && <ExoplanetsSection />}
        {selectedTab === 'aurora' && <AuroraSection />}
      </div>
    </div>
  )
}
