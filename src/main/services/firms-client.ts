import { getDb } from '../db/index.js'

interface FireHotspot {
  latitude: number
  longitude: number
  brightness: number
  scan: number
  track: number
  acq_date: string
  acq_time: string
  satellite: string
  confidence: string
  frp: number
  daynight: string
}

function getMapKey(): string {
  const db = getDb()
  const row = db.prepare("SELECT value FROM settings WHERE key = 'firms_map_key'").get() as { value: string } | undefined
  return row?.value || 'e7e3c76ac55b4c8993403880e3143ef8'
}

export async function getFireHotspots(bbox: string, days: number = 1, source?: string): Promise<FireHotspot[]> {
  const mapKey = getMapKey()
  const src = source || 'VIIRS_NOAA20_NRT'
  const clampedDays = Math.min(10, Math.max(1, days))
  const url = `https://firms.modaps.eosdis.nasa.gov/api/area/csv/${mapKey}/${src}/${bbox}/${clampedDays}`

  const response = await fetch(url, { signal: AbortSignal.timeout(30_000) })
  if (!response.ok) {
    if (response.status === 401 || response.status === 403) {
      throw new Error('FIRMS API key invalid or expired. Set a valid key in Settings.')
    }
    throw new Error(`FIRMS API error: ${response.status}`)
  }

  const text = await response.text()
  const lines = text.trim().split('\n')
  if (lines.length < 2) return []

  const headers = lines[0].split(',').map(h => h.trim().toLowerCase())
  const latIdx = headers.indexOf('latitude')
  const lonIdx = headers.indexOf('longitude')
  const briIdx = headers.indexOf('brightness')
  const scanIdx = headers.indexOf('scan')
  const trackIdx = headers.indexOf('track')
  const dateIdx = headers.indexOf('acq_date')
  const timeIdx = headers.indexOf('acq_time')
  const satIdx = headers.indexOf('satellite')
  const confIdx = headers.indexOf('confidence')
  const frpIdx = headers.indexOf('frp')
  const dnIdx = headers.indexOf('daynight')

  const hotspots: FireHotspot[] = []
  for (let i = 1; i < lines.length; i++) {
    const cols = lines[i].split(',')
    if (cols.length < headers.length) continue
    hotspots.push({
      latitude: parseFloat(cols[latIdx]),
      longitude: parseFloat(cols[lonIdx]),
      brightness: parseFloat(cols[briIdx]) || 0,
      scan: parseFloat(cols[scanIdx]) || 0,
      track: parseFloat(cols[trackIdx]) || 0,
      acq_date: cols[dateIdx] || '',
      acq_time: cols[timeIdx] || '',
      satellite: cols[satIdx] || '',
      confidence: cols[confIdx] || '',
      frp: parseFloat(cols[frpIdx]) || 0,
      daynight: cols[dnIdx] || '',
    })
  }

  return hotspots
}

export function getAlertZones() {
  const db = getDb()
  return db.prepare('SELECT * FROM fire_alert_zones ORDER BY created_at DESC').all()
}

export function addAlertZone(name: string, bbox: string) {
  const db = getDb()
  const result = db.prepare('INSERT INTO fire_alert_zones (name, bbox) VALUES (?, ?)').run(name, bbox)
  return result.lastInsertRowid as number
}

export function removeAlertZone(zoneId: number) {
  const db = getDb()
  db.prepare('DELETE FROM fire_alert_zones WHERE id = ?').run(zoneId)
}
