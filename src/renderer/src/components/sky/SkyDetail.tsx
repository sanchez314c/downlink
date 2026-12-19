import { useSkyStore } from '@/stores/skyStore'
import {
  type SkySeverity,
  SEVERITY_COLORS,
  severityFromString,
  kpColor,
  flareColor,
  zhrColor,
  formatUTC,
  formatRelative
} from '@/types/sky'
import EmptyState from '@/components/shared/EmptyState'

function Field({ label, value, color }: { label: string; value: string | number | null; color?: string }) {
  return (
    <div style={{ padding: '6px 8px', background: 'rgba(17,24,39,0.5)', borderRadius: 3, border: '1px solid rgba(55,65,81,0.3)' }}>
      <div style={{ fontSize: 9, color: '#6b7280', textTransform: 'uppercase', letterSpacing: '0.05em', fontFamily: 'ui-monospace, monospace' }}>{label}</div>
      <div style={{ fontSize: 12, color: color ?? '#e5e7eb', fontFamily: 'ui-monospace, monospace', marginTop: 2, wordBreak: 'break-word' }}>
        {value ?? '--'}
      </div>
    </div>
  )
}

function SectionTitle({ children, color = '#06b6d4' }: { children: React.ReactNode; color?: string }) {
  return (
    <h3 style={{ margin: 0, fontSize: 11, color, fontWeight: 600, textTransform: 'uppercase', letterSpacing: '0.1em', fontFamily: 'ui-monospace, monospace' }}>
      {children}
    </h3>
  )
}

function SeverityPill({ severity }: { severity: SkySeverity | null }) {
  if (!severity) return null
  const color = SEVERITY_COLORS[severity]
  return (
    <span style={{
      display: 'inline-block',
      fontSize: 10,
      padding: '2px 8px',
      borderRadius: 3,
      background: `${color}22`,
      color,
      border: `1px solid ${color}66`,
      textTransform: 'uppercase',
      letterSpacing: '0.08em',
      fontFamily: 'ui-monospace, monospace',
      fontWeight: 700
    }}>{severity}</span>
  )
}

function AlertDetail() {
  const swAlerts = useSkyStore(s => s.swAlerts)
  const selectedAlertId = useSkyStore(s => s.selectedAlertId)

  const alert = swAlerts.find(a => a.id === selectedAlertId) ?? null

  if (!alert) {
    return (
      <EmptyState
        title="No alert selected"
        description="Select an SWPC alert from the sidebar to view full details."
      />
    )
  }

  const severity = severityFromString(alert.severity)

  return (
    <div style={{ padding: 12, display: 'flex', flexDirection: 'column', gap: 12, overflow: 'auto', height: '100%' }}>
      <div>
        <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 6 }}>
          <SeverityPill severity={severity} />
          <span style={{ fontSize: 11, color: '#9ca3af', fontFamily: 'ui-monospace, monospace', textTransform: 'uppercase' }}>{alert.type}</span>
        </div>
        <h2 style={{ margin: 0, fontSize: 16, color: '#e5e7eb', fontWeight: 600, fontFamily: 'ui-sans-serif, system-ui' }}>
          {alert.summary}
        </h2>
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 6 }}>
        <Field label="Started" value={`${formatUTC(alert.start_ts)}\n${formatRelative(alert.start_ts)}`} />
        <Field label="Ended" value={alert.end_ts ? `${formatUTC(alert.end_ts)}` : 'Active'} color={alert.end_ts ? '#e5e7eb' : '#22c55e'} />
        <Field label="Source" value={alert.source} color="#06b6d4" />
        <Field label="Region" value={alert.region} />
      </div>

      {alert.url && (
        <div>
          <SectionTitle>Source URL</SectionTitle>
          <a
            href={alert.url}
            target="_blank"
            rel="noreferrer"
            style={{ display: 'block', marginTop: 4, fontSize: 11, color: '#06b6d4', fontFamily: 'ui-monospace, monospace', wordBreak: 'break-all', textDecoration: 'none' }}
          >
            {alert.url}
          </a>
        </div>
      )}

      <div>
        <SectionTitle>Full Summary</SectionTitle>
        <p style={{ margin: '4px 0 0', fontSize: 12, color: '#d1d5db', lineHeight: 1.5 }}>{alert.summary}</p>
      </div>
    </div>
  )
}

function FlareDetail() {
  const flares = useSkyStore(s => s.flares)
  const selectedFlareTs = useSkyStore(s => s.selectedFlareTs)

  const flare = flares.find(f => f.ts === selectedFlareTs) ?? null

  if (!flare) {
    return (
      <EmptyState
        title="No flare selected"
        description="Select a solar flare event to view X-ray flux and classification."
      />
    )
  }

  const color = flareColor(flare.class_level)

  return (
    <div style={{ padding: 12, display: 'flex', flexDirection: 'column', gap: 12, overflow: 'auto', height: '100%' }}>
      <div>
        <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 6 }}>
          <span style={{
            fontSize: 18,
            padding: '4px 10px',
            borderRadius: 3,
            fontFamily: 'ui-monospace, monospace',
            fontWeight: 700,
            background: `${color}22`,
            color,
            border: `1px solid ${color}66`
          }}>{flare.class_level}</span>
          <span style={{ fontSize: 11, color: '#9ca3af', fontFamily: 'ui-monospace, monospace', textTransform: 'uppercase' }}>Solar Flare</span>
        </div>
        <h2 style={{ margin: 0, fontSize: 16, color: '#e5e7eb', fontWeight: 600 }}>
          Peak X-ray Flux {flare.flux.toExponential(2)} W/m²
        </h2>
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 6 }}>
        <Field label="Detected" value={`${formatUTC(flare.ts)}\n${formatRelative(flare.ts)}`} />
        <Field label="Current" value={flare.current} />
        <Field label="NOAA Scale" value={flare.noaa_scale} color="#06b6d4" />
        <Field label="Class" value={flare.class_level} color={color} />
      </div>

      <div>
        <SectionTitle>Classification</SectionTitle>
        <p style={{ margin: '4px 0 0', fontSize: 11, color: '#9ca3af', lineHeight: 1.5 }}>
          Class {flare.class_level.charAt(0)} flares{' '}
          {flare.class_level.charAt(0) === 'X' && 'are the strongest, often producing radio blackouts and radiation storms.'}
          {flare.class_level.charAt(0) === 'M' && 'are moderate events that can cause brief radio blackouts at the poles.'}
          {flare.class_level.charAt(0) === 'C' && 'are minor events with little effect on Earth.'}
          {flare.class_level.charAt(0) === 'B' && 'are background-level flares, common near solar minimum.'}
          {flare.class_level.charAt(0) === 'A' && 'are near-background flares, almost negligible.'}
        </p>
      </div>
    </div>
  )
}

function CmeDetail() {
  const cmes = useSkyStore(s => s.cmes)
  const selectedCmeId = useSkyStore(s => s.selectedCmeId)

  const cme = cmes.find(c => c.id === selectedCmeId) ?? null

  if (!cme) {
    return (
      <EmptyState
        title="No CME selected"
        description="Select a coronal mass ejection to view speed, width, and source location."
      />
    )
  }

  return (
    <div style={{ padding: 12, display: 'flex', flexDirection: 'column', gap: 12, overflow: 'auto', height: '100%' }}>
      <div>
        <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 6 }}>
          {cme.is_halo && (
            <span style={{
              fontSize: 11,
              padding: '3px 8px',
              borderRadius: 3,
              background: 'rgba(239,68,68,0.15)',
              color: '#ef4444',
              border: '1px solid rgba(239,68,68,0.4)',
              fontFamily: 'ui-monospace, monospace',
              fontWeight: 700,
              letterSpacing: '0.08em'
            }}>HALO</span>
          )}
          <span style={{ fontSize: 11, color: '#9ca3af', fontFamily: 'ui-monospace, monospace', textTransform: 'uppercase' }}>{cme.type}</span>
        </div>
        <h2 style={{ margin: 0, fontSize: 16, color: '#e5e7eb', fontWeight: 600 }}>
          Coronal Mass Ejection
        </h2>
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 6 }}>
        <Field label="Detected" value={`${formatUTC(cme.ts)}\n${formatRelative(cme.ts)}`} />
        <Field label="Speed" value={cme.speed !== null ? `${cme.speed} km/s` : null} color="#f97316" />
        <Field label="Half Angle" value={cme.half_angle !== null ? `${cme.half_angle}°` : null} />
        <Field label="Source" value={cme.source_location} color="#06b6d4" />
      </div>

      {cme.note && (
        <div>
          <SectionTitle>Analysis Note</SectionTitle>
          <p style={{ margin: '4px 0 0', fontSize: 11, color: '#d1d5db', lineHeight: 1.5 }}>{cme.note}</p>
        </div>
      )}

      <div>
        <SectionTitle>Source Link</SectionTitle>
        <a
          href={cme.link}
          target="_blank"
          rel="noreferrer"
          style={{ display: 'block', marginTop: 4, fontSize: 11, color: '#06b6d4', fontFamily: 'ui-monospace, monospace', wordBreak: 'break-all', textDecoration: 'none' }}
        >
          {cme.link}
        </a>
      </div>
    </div>
  )
}

function NeoDetail() {
  const neos = useSkyStore(s => s.neos)
  const selectedNeoId = useSkyStore(s => s.selectedNeoId)

  const neo = neos.find(n => n.id === selectedNeoId) ?? null

  if (!neo) {
    return (
      <EmptyState
        title="No NEO selected"
        description="Select a near-Earth object to view its physical properties and close-approach data."
      />
    )
  }

  const auDist = neo.approach_dist_km / 149_597_870.7
  const diameterRange = `${Math.round(neo.diameter_min_m)} - ${Math.round(neo.diameter_max_m)}`

  return (
    <div style={{ padding: 12, display: 'flex', flexDirection: 'column', gap: 12, overflow: 'auto', height: '100%' }}>
      <div>
        <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 6, flexWrap: 'wrap' }}>
          {neo.hazardous && (
            <span style={{
              fontSize: 10,
              padding: '2px 8px',
              borderRadius: 3,
              background: 'rgba(239,68,68,0.15)',
              color: '#ef4444',
              border: '1px solid rgba(239,68,68,0.4)',
              fontFamily: 'ui-monospace, monospace',
              fontWeight: 700,
              letterSpacing: '0.08em',
              textTransform: 'uppercase'
            }}>Potentially Hazardous</span>
          )}
          <span style={{ fontSize: 11, color: '#9ca3af', fontFamily: 'ui-monospace, monospace', textTransform: 'uppercase' }}>NEO</span>
        </div>
        <h2 style={{ margin: 0, fontSize: 16, color: '#e5e7eb', fontWeight: 600 }}>{neo.name}</h2>
        {neo.designation && (
          <div style={{ fontSize: 11, color: '#6b7280', fontFamily: 'ui-monospace, monospace', marginTop: 2 }}>
            {neo.designation}
          </div>
        )}
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 6 }}>
        <Field label="Diameter" value={`${diameterRange} m`} />
        <Field label="Hazardous" value={neo.hazardous ? 'YES' : 'No'} color={neo.hazardous ? '#ef4444' : '#22c55e'} />
        <Field label="Approach Time" value={`${formatUTC(neo.approach_ts)}\n${formatRelative(neo.approach_ts)}`} />
        <Field label="Velocity" value={`${neo.approach_vel_kms.toFixed(2)} km/s`} color="#f97316" />
        <Field label="Distance (km)" value={neo.approach_dist_km.toLocaleString()} />
        <Field label="Distance (LD)" value={`${neo.approach_dist_ld.toFixed(3)} LD`} color="#06b6d4" />
        <Field label="Distance (AU)" value={`${auDist.toFixed(5)} AU`} />
        <Field label="Lat / Lon" value={`${neo.lat.toFixed(2)}° / ${neo.lon.toFixed(2)}°`} />
      </div>

      <div>
        <SectionTitle color="#9ca3af">Reference</SectionTitle>
        <p style={{ margin: '4px 0 0', fontSize: 11, color: '#6b7280', lineHeight: 1.5 }}>
          LD = Lunar Distance (384,400 km). AU = Astronomical Unit (149.6M km). NEO designation {neo.designation ?? neo.id} from NASA CNEOS Small Body Database.
        </p>
      </div>
    </div>
  )
}

function ShowerDetail() {
  const meteorShowers = useSkyStore(s => s.meteorShowers)
  const selectedShowerId = useSkyStore(s => s.selectedShowerId)

  const shower = meteorShowers.find(m => m.id === selectedShowerId) ?? null

  if (!shower) {
    return (
      <EmptyState
        title="No shower selected"
        description="Select a meteor shower to view peak time, ZHR, radiant position, and parent body."
      />
    )
  }

  const color = zhrColor(shower.zhr)

  return (
    <div style={{ padding: 12, display: 'flex', flexDirection: 'column', gap: 12, overflow: 'auto', height: '100%' }}>
      <div>
        <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 6 }}>
          <span style={{
            fontSize: 11,
            padding: '3px 8px',
            borderRadius: 3,
            fontFamily: 'ui-monospace, monospace',
            fontWeight: 700,
            background: `${color}22`,
            color,
            border: `1px solid ${color}66`
          }}>ZHR {shower.zhr}</span>
          <span style={{ fontSize: 11, color: '#9ca3af', fontFamily: 'ui-monospace, monospace', textTransform: 'uppercase' }}>Meteor Shower</span>
        </div>
        <h2 style={{ margin: 0, fontSize: 16, color: '#e5e7eb', fontWeight: 600 }}>{shower.name}</h2>
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 6 }}>
        <Field label="Peak Time" value={`${formatUTC(shower.peak_ts)}\n${formatRelative(shower.peak_ts)}`} color="#06b6d4" />
        <Field label="ZHR" value={shower.zhr} color={color} />
        <Field label="Radiant RA" value={`${shower.radiant_ra.toFixed(2)}°`} />
        <Field label="Radiant Dec" value={`${shower.radiant_dec.toFixed(2)}°`} />
        <Field label="Parent Body" value={shower.parent_body} color="#06b6d4" />
        <Field label="Active" value={`${formatUTC(shower.start_ts).split(' ')[0]} to ${formatUTC(shower.end_ts).split(' ')[0]}`} />
      </div>

      <div>
        <SectionTitle color="#9ca3af">About ZHR</SectionTitle>
        <p style={{ margin: '4px 0 0', fontSize: 11, color: '#6b7280', lineHeight: 1.5 }}>
          Zenithal Hourly Rate is the theoretical number of meteors an observer would see under ideal conditions with the radiant at the zenith. Actual rates are typically lower.
        </p>
      </div>
    </div>
  )
}

function ExoDetail() {
  const exoplanets = useSkyStore(s => s.exoplanets)
  const selectedExoName = useSkyStore(s => s.selectedExoName)

  const exo = exoplanets.find(e => e.planet_name === selectedExoName) ?? null

  if (!exo) {
    return (
      <EmptyState
        title="No exoplanet selected"
        description="Select an exoplanet transit to view its orbital parameters and host star."
      />
    )
  }

  return (
    <div style={{ padding: 12, display: 'flex', flexDirection: 'column', gap: 12, overflow: 'auto', height: '100%' }}>
      <div>
        <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 6 }}>
          <span style={{ fontSize: 11, color: '#9ca3af', fontFamily: 'ui-monospace, monospace', textTransform: 'uppercase' }}>Exoplanet Transit</span>
        </div>
        <h2 style={{ margin: 0, fontSize: 16, color: '#e5e7eb', fontWeight: 600 }}>{exo.planet_name}</h2>
        <div style={{ fontSize: 11, color: '#6b7280', fontFamily: 'ui-monospace, monospace', marginTop: 2 }}>
          orbits {exo.host_name}
        </div>
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 6 }}>
        <Field label="Next Transit" value={`${formatUTC(exo.next_transit_ts)}\n${formatRelative(exo.next_transit_ts)}`} color="#06b6d4" />
        <Field label="Duration" value={`${exo.transit_duration_hrs.toFixed(2)} hrs`} />
        <Field label="Transit Depth" value={`${exo.transit_depth_pct.toFixed(3)}%`} color="#8b5cf6" />
        <Field label="Period" value={`${exo.period_days.toFixed(3)} days`} />
        <Field label="Discovery" value={exo.discovery_method} />
        <Field label="Distance" value={`${exo.distance_pc.toFixed(1)} pc`} />
        <Field label="RA" value={`${exo.ra_deg.toFixed(3)}°`} />
        <Field label="Dec" value={`${exo.dec_deg.toFixed(3)}°`} />
        <Field label="Equil. Temp" value={exo.equilibrium_temp_k !== null ? `${exo.equilibrium_temp_k} K` : null} color="#f97316" />
      </div>

      <div>
        <SectionTitle color="#9ca3af">Observation Notes</SectionTitle>
        <p style={{ margin: '4px 0 0', fontSize: 11, color: '#6b7280', lineHeight: 1.5 }}>
          Transit depth {exo.transit_depth_pct.toFixed(3)}% means the host star dims by that fraction during transit. Larger depth = easier to detect photometrically. Period {exo.period_days.toFixed(2)} days determines transit recurrence.
        </p>
      </div>
    </div>
  )
}

function AuroraDetail() {
  const aurora = useSkyStore(s => s.aurora)
  const kpPoints = useSkyStore(s => s.kpPoints)

  if (!aurora) {
    return (
      <EmptyState
        title="No aurora forecast"
        description="Aurora forecast data unavailable. Try refreshing from the sidebar."
      />
    )
  }

  const recentKp = kpPoints.slice(-24)
  const chartData = recentKp.length > 0 ? recentKp : []
  const maxKp = chartData.length > 0 ? Math.max(...chartData.map(k => k.kp), 8) : 8

  return (
    <div style={{ padding: 12, display: 'flex', flexDirection: 'column', gap: 12, overflow: 'auto', height: '100%' }}>
      <div>
        <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 6 }}>
          <span style={{ fontSize: 11, color: '#9ca3af', fontFamily: 'ui-monospace, monospace', textTransform: 'uppercase' }}>Aurora Forecast</span>
        </div>
        <h2 style={{ margin: 0, fontSize: 16, color: '#e5e7eb', fontWeight: 600 }}>
          Geomagnetic Activity
        </h2>
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 6 }}>
        <Field label="Kp Now" value={aurora.kp_now.toFixed(1)} color={kpColor(aurora.kp_now)} />
        <Field label="Kp +3h" value={aurora.kp_next_3h.toFixed(1)} color={kpColor(aurora.kp_next_3h)} />
        <Field label="Max 24h" value={aurora.kp_max_24h.toFixed(1)} color={kpColor(aurora.kp_max_24h)} />
        <Field label="Severity" value={aurora.severity} color="#06b6d4" />
        <Field label="Oval Latitude" value={`${aurora.aurora_oval_lat.toFixed(1)}°`} />
        <Field label="Visibility Lat" value={`${aurora.visibility_lat.toFixed(1)}°`} color="#22c55e" />
      </div>

      {chartData.length > 0 && (
        <div>
          <SectionTitle color="#9ca3af">Kp Timeline (last {chartData.length} samples)</SectionTitle>
          <div style={{
            display: 'flex',
            alignItems: 'flex-end',
            gap: 1,
            marginTop: 8,
            height: 80,
            padding: 8,
            background: 'rgba(17,24,39,0.5)',
            borderRadius: 3,
            border: '1px solid rgba(55,65,81,0.3)'
          }}>
            {chartData.map((p, i) => {
              const h = Math.max(4, (p.kp / maxKp) * 100)
              return (
                <div
                  key={i}
                  title={`Kp ${p.kp.toFixed(1)} @ ${formatUTC(p.ts)}`}
                  style={{
                    flex: 1,
                    minWidth: 2,
                    height: `${h}%`,
                    background: kpColor(p.kp),
                    borderRadius: '1px 1px 0 0',
                    opacity: 0.85
                  }}
                />
              )
            })}
          </div>
          <div style={{ display: 'flex', justifyContent: 'space-between', marginTop: 4, fontSize: 9, color: '#6b7280', fontFamily: 'ui-monospace, monospace' }}>
            <span>{formatUTC(chartData[0].ts).split(' ')[1]}</span>
            <span>{formatUTC(chartData[chartData.length - 1].ts).split(' ')[1]}</span>
          </div>
        </div>
      )}

      <div>
        <SectionTitle color="#9ca3af">Visibility</SectionTitle>
        <p style={{ margin: '4px 0 0', fontSize: 11, color: '#9ca3af', lineHeight: 1.5 }}>
          Aurora oval currently extends down to {aurora.visibility_lat.toFixed(0)}° latitude.
          Observers poleward of {Math.abs(aurora.visibility_lat).toFixed(0)}°{aurora.visibility_lat >= 0 ? 'N' : 'S'} may see visible aurora depending on local conditions, dark adaptation, and light pollution.
        </p>
      </div>
    </div>
  )
}

export default function SkyDetail() {
  const selectedTab = useSkyStore(s => s.selectedTab)
  const selectedAlertId = useSkyStore(s => s.selectedAlertId)
  const selectedFlareTs = useSkyStore(s => s.selectedFlareTs)
  const selectedCmeId = useSkyStore(s => s.selectedCmeId)
  const selectedNeoId = useSkyStore(s => s.selectedNeoId)
  const selectedShowerId = useSkyStore(s => s.selectedShowerId)
  const selectedExoName = useSkyStore(s => s.selectedExoName)

  if (selectedTab === 'spaceweather') {
    if (selectedAlertId !== null) return <AlertDetail />
    if (selectedFlareTs !== null) return <FlareDetail />
    if (selectedCmeId !== null) return <CmeDetail />
    return (
      <EmptyState
        title="No event selected"
        description="Select an alert, flare, or CME from the sidebar to view details."
      />
    )
  }

  if (selectedTab === 'neo') {
    if (selectedNeoId !== null) return <NeoDetail />
    return <EmptyState title="No NEO selected" description="Select a near-Earth object to view its properties." />
  }

  if (selectedTab === 'meteors') {
    if (selectedShowerId !== null) return <ShowerDetail />
    return <EmptyState title="No shower selected" description="Select a meteor shower to view its details." />
  }

  if (selectedTab === 'exoplanets') {
    if (selectedExoName !== null) return <ExoDetail />
    return <EmptyState title="No exoplanet selected" description="Select an exoplanet transit to view its parameters." />
  }

  return <AuroraDetail />
}
