import { getDb } from '../db/index.js'

export interface Earthquake {
  id: string
  magnitude: number
  magnitude_type: string | null
  place: string | null
  time: number
  updated: number | null
  url: string | null
  felt: number | null
  tsunami: boolean
  sig: number | null
  type: string | null
  title: string | null
  alert_level: string | null
  lat: number
  lon: number
  depth: number
}

const USGS_FEED = 'https://earthquake.usgs.gov/earthquakes/feed/v1.0/summary'
const USGS_DETAIL = 'https://earthquake.usgs.gov/earthquakes/feed/v1.0/detail'

export type FeedLevel = 'significant' | 'all' | 'm45' | 'm25' | 'm1'
export type FeedPeriod = 'hour' | 'day' | 'week' | 'month'

function upsertQuake(q: Earthquake): void {
  const db = getDb()
  db.prepare(`
    INSERT INTO earthquakes (
      id, magnitude, magnitude_type, place, time, updated, url, felt, tsunami, sig,
      type, title, alert_level, lat, lon, depth
    ) VALUES (
      @id, @magnitude, @magnitude_type, @place, @time, @updated, @url, @felt, @tsunami, @sig,
      @type, @title, @alert_level, @lat, @lon, @depth
    )
    ON CONFLICT(id) DO UPDATE SET
      magnitude=excluded.magnitude, magnitude_type=excluded.magnitude_type, place=excluded.place,
      time=excluded.time, updated=excluded.updated, url=excluded.url, felt=excluded.felt,
      tsunami=excluded.tsunami, sig=excluded.sig, type=excluded.type, title=excluded.title,
      alert_level=excluded.alert_level, lat=excluded.lat, lon=excluded.lon, depth=excluded.depth
  `).run({ ...q, tsunami: q.tsunami ? 1 : 0 })
}

export async function getQuakeFeed(level: FeedLevel = 'all', period: FeedPeriod = 'day'): Promise<Earthquake[]> {
  const url = `${USGS_FEED}/${level}_${period}.geojson`
  const resp = await fetch(url, {
    headers: { 'User-Agent': 'Downlink/0.2.0' },
    signal: AbortSignal.timeout(20_000)
  })
  if (!resp.ok) throw new Error(`USGS feed HTTP ${resp.status}`)

  const data = await resp.json() as {
    features?: Array<{
      id: string
      properties: Record<string, unknown>
      geometry: { coordinates: [number, number, number] }
    }>
  }
  if (!data.features) return []

  const quakes: Earthquake[] = data.features.map((f) => {
    const props = f.properties
    const coords = f.geometry.coordinates
    return {
      id: f.id,
      magnitude: (props.mag as number) ?? 0,
      magnitude_type: (props.magType as string) || null,
      place: (props.place as string) || null,
      time: (props.time as number) || 0,
      updated: (props.updated as number) || null,
      url: (props.url as string) || null,
      felt: props.felt !== null && props.felt !== undefined ? (props.felt as number) : null,
      tsunami: Boolean(props.tsunami),
      sig: (props.sig as number) || null,
      type: (props.type as string) || null,
      title: (props.title as string) || null,
      alert_level: (props.alert as string) || null,
      lon: coords[0],
      lat: coords[1],
      depth: coords[2],
    }
  })

  for (const q of quakes) {
    try { upsertQuake(q) } catch { /* skip */ }
  }

  return quakes
}

export async function queryQuakes(params: {
  startTime: string
  endTime: string
  minMagnitude?: number
  maxMagnitude?: number
  bbox?: { south: number; west: number; north: number; east: number }
  limit?: number
}): Promise<Earthquake[]> {
  const url = new URL('https://earthquake.usgs.gov/fdsnws/event/1/query')
  url.searchParams.set('format', 'geojson')
  url.searchParams.set('starttime', params.startTime)
  url.searchParams.set('endtime', params.endTime)
  if (params.minMagnitude !== undefined) url.searchParams.set('minmagnitude', String(params.minMagnitude))
  if (params.maxMagnitude !== undefined) url.searchParams.set('maxmagnitude', String(params.maxMagnitude))
  if (params.bbox) {
    url.searchParams.set('minlatitude', String(params.bbox.south))
    url.searchParams.set('maxlatitude', String(params.bbox.north))
    url.searchParams.set('minlongitude', String(params.bbox.west))
    url.searchParams.set('maxlongitude', String(params.bbox.east))
  }
  url.searchParams.set('limit', String(params.limit || 500))
  url.searchParams.set('orderby', 'time')

  const resp = await fetch(url, {
    headers: { 'User-Agent': 'Downlink/0.2.0' },
    signal: AbortSignal.timeout(30_000)
  })
  if (!resp.ok) throw new Error(`USGS query HTTP ${resp.status}`)

  const data = await resp.json() as { features?: Array<{ id: string; properties: Record<string, unknown>; geometry: { coordinates: [number, number, number] } }> }
  if (!data.features) return []

  const quakes: Earthquake[] = data.features.map((f) => {
    const props = f.properties
    const coords = f.geometry.coordinates
    return {
      id: f.id,
      magnitude: (props.mag as number) ?? 0,
      magnitude_type: (props.magType as string) || null,
      place: (props.place as string) || null,
      time: (props.time as number) || 0,
      updated: (props.updated as number) || null,
      url: (props.url as string) || null,
      felt: props.felt !== null && props.felt !== undefined ? (props.felt as number) : null,
      tsunami: Boolean(props.tsunami),
      sig: (props.sig as number) || null,
      type: (props.type as string) || null,
      title: (props.title as string) || null,
      alert_level: (props.alert as string) || null,
      lon: coords[0],
      lat: coords[1],
      depth: coords[2],
    }
  })

  for (const q of quakes) {
    try { upsertQuake(q) } catch { /* skip */ }
  }
  return quakes
}

export async function getQuakeDetail(eventId: string): Promise<Earthquake | null> {
  const url = `${USGS_DETAIL}/${eventId}.geojson`
  const resp = await fetch(url, {
    headers: { 'User-Agent': 'Downlink/0.2.0' },
    signal: AbortSignal.timeout(15_000)
  })
  if (!resp.ok) return null

  const data = await resp.json() as { id: string; properties: Record<string, unknown>; geometry: { coordinates: [number, number, number] } }
  const props = data.properties
  const coords = data.geometry.coordinates
  const q: Earthquake = {
    id: data.id,
    magnitude: (props.mag as number) ?? 0,
    magnitude_type: (props.magType as string) || null,
    place: (props.place as string) || null,
    time: (props.time as number) || 0,
    updated: (props.updated as number) || null,
    url: (props.url as string) || null,
    felt: props.felt !== null && props.felt !== undefined ? (props.felt as number) : null,
    tsunami: Boolean(props.tsunami),
    sig: (props.sig as number) || null,
    type: (props.type as string) || null,
    title: (props.title as string) || null,
    alert_level: (props.alert as string) || null,
    lon: coords[0],
    lat: coords[1],
    depth: coords[2],
  }
  return q
}

export function getCachedQuakes(minMag: number = 0, since: number = 0, limit: number = 500): Earthquake[] {
  const db = getDb()
  const rows = db.prepare(`
    SELECT * FROM earthquakes WHERE magnitude >= ? AND time >= ?
    ORDER BY time DESC LIMIT ?
  `).all(minMag, since, limit) as Array<Record<string, unknown>>
  return rows.map((r) => ({
    id: r.id as string,
    magnitude: r.magnitude as number,
    magnitude_type: r.magnitude_type as string | null,
    place: r.place as string | null,
    time: r.time as number,
    updated: r.updated as number | null,
    url: r.url as string | null,
    felt: r.felt as number | null,
    tsunami: Boolean(r.tsunami),
    sig: r.sig as number | null,
    type: r.type as string | null,
    title: r.title as string | null,
    alert_level: r.alert_level as string | null,
    lat: r.lat as number,
    lon: r.lon as number,
    depth: r.depth as number,
  }))
}

export function getSignificantEvents(days: number = 30, minMag: number = 6.0): Earthquake[] {
  const cutoff = Date.now() - days * 86400000
  return getCachedQuakes(minMag, cutoff, 200)
}

export function getQuakeStats(): { total: number; last24h: number; lastHour: number; largest24h: Earthquake | null } {
  const db = getDb()
  const now = Date.now()
  const day = now - 86400000
  const hour = now - 3600000
  const total = (db.prepare('SELECT COUNT(*) AS c FROM earthquakes').get() as { c: number }).c
  const last24h = (db.prepare('SELECT COUNT(*) AS c FROM earthquakes WHERE time >= ?').get(day) as { c: number }).c
  const lastHour = (db.prepare('SELECT COUNT(*) AS c FROM earthquakes WHERE time >= ?').get(hour) as { c: number }).c
  const largestRow = db.prepare('SELECT * FROM earthquakes WHERE time >= ? ORDER BY magnitude DESC LIMIT 1').get(day) as Record<string, unknown> | undefined
  let largest24h: Earthquake | null = null
  if (largestRow) {
    largest24h = {
      id: largestRow.id as string,
      magnitude: largestRow.magnitude as number,
      magnitude_type: largestRow.magnitude_type as string | null,
      place: largestRow.place as string | null,
      time: largestRow.time as number,
      updated: largestRow.updated as number | null,
      url: largestRow.url as string | null,
      felt: largestRow.felt as number | null,
      tsunami: Boolean(largestRow.tsunami),
      sig: largestRow.sig as number | null,
      type: largestRow.type as string | null,
      title: largestRow.title as string | null,
      alert_level: largestRow.alert_level as string | null,
      lat: largestRow.lat as number,
      lon: largestRow.lon as number,
      depth: largestRow.depth as number,
    }
  }
  return { total, last24h, lastHour, largest24h }
}
