import { getSetting, setSetting, upsertSatellitesBatch, getSatelliteCount } from '../db/queries.js'
import type { SatelliteRow } from '../db/queries.js'

const TWO_HOURS_MS = 2 * 60 * 60 * 1000

// CelesTrak GP API endpoint — use TLE text format (3-line groups)
// GP JSON format does NOT include TLE_LINE1/TLE_LINE2 fields
const CELESTRAK_BASE = 'https://celestrak.org/NORAD/elements/gp.php'

const CATEGORIES: Record<string, string> = {
  'Space Stations': 'stations',
  'Weather': 'weather',
  'Science': 'science',
  'Amateur': 'amateur',
  'Navigation': 'gps-ops',
  'Earth Observation': 'resource',
  'Communications': 'active',
  'Starlink': 'starlink'
}

const PRIORITY_CATEGORIES = ['Space Stations', 'Weather', 'Science', 'Amateur']
const BACKGROUND_CATEGORIES = ['Navigation', 'Earth Observation', 'Communications', 'Starlink']

let refreshInterval: NodeJS.Timeout | null = null

function parseTleEpoch(line1: string): number | null {
  // TLE epoch: cols 19-32 of line 1: YYDDD.DDDDDDDD
  const epochStr = line1.substring(18, 32).trim()
  const year2 = parseInt(epochStr.substring(0, 2), 10)
  const dayFrac = parseFloat(epochStr.substring(2))
  if (isNaN(year2) || isNaN(dayFrac)) return null
  const year = year2 < 57 ? 2000 + year2 : 1900 + year2
  const jan1 = new Date(Date.UTC(year, 0, 1))
  return jan1.getTime() + (dayFrac - 1) * 86400000
}

function parseTleMeanMotion(line2: string): number {
  return parseFloat(line2.substring(52, 63).trim()) || 0
}

function parseTleInclination(line2: string): number {
  return parseFloat(line2.substring(8, 16).trim()) || 0
}

function parseTleEccentricity(line2: string): number {
  // Eccentricity has implied leading decimal: "0001285" → 0.0001285
  return parseFloat('0.' + line2.substring(26, 33).trim()) || 0
}

function parseNoradId(line1: string): number {
  return parseInt(line1.substring(2, 7).trim(), 10) || 0
}

function parseIntlDesignator(line1: string): string | null {
  const raw = line1.substring(9, 17).trim()
  return raw || null
}

function parseTleText(text: string, categoryName: string): Omit<SatelliteRow, 'updated_at'>[] {
  const lines = text.split('\n').map(l => l.trimEnd()).filter(l => l.length > 0)
  const satellites: Omit<SatelliteRow, 'updated_at'>[] = []

  let i = 0
  while (i < lines.length - 2) {
    // Detect 3-line group: name, line1 (starts with "1 "), line2 (starts with "2 ")
    if (lines[i + 1]?.startsWith('1 ') && lines[i + 2]?.startsWith('2 ')) {
      const name = lines[i].trim()
      const line1 = lines[i + 1]
      const line2 = lines[i + 2]
      const noradId = parseNoradId(line1)
      const meanMotion = parseTleMeanMotion(line2)

      if (noradId > 0) {
        satellites.push({
          norad_id: noradId,
          name,
          intl_designator: parseIntlDesignator(line1),
          category: categoryName,
          tle_line1: line1,
          tle_line2: line2,
          epoch_ms: parseTleEpoch(line1),
          period_min: meanMotion > 0 ? (24 * 60) / meanMotion : null,
          inclination: parseTleInclination(line2),
          eccentricity: parseTleEccentricity(line2),
        })
      }
      i += 3
    } else {
      i++
    }
  }

  return satellites
}

async function fetchCategory(categoryName: string, groupId: string): Promise<number> {
  const url = `${CELESTRAK_BASE}?GROUP=${groupId}&FORMAT=tle`
  console.log(`[TLE] Fetching ${categoryName} (${groupId})...`)

  const response = await fetch(url, {
    headers: { 'User-Agent': 'Downlink/0.1.0 (satellite tracking app)' },
    signal: AbortSignal.timeout(30_000)
  })

  if (!response.ok) {
    throw new Error(`CelesTrak returned ${response.status} for ${groupId}`)
  }

  const text = await response.text()
  const satellites = parseTleText(text, categoryName)

  if (satellites.length > 0) {
    upsertSatellitesBatch(satellites)
  }

  console.log(`[TLE] ${categoryName}: stored ${satellites.length} satellites`)
  return satellites.length
}

async function fetchPriorityCategories(): Promise<number> {
  let total = 0
  for (const name of PRIORITY_CATEGORIES) {
    const groupId = CATEGORIES[name]
    try {
      const count = await fetchCategory(name, groupId)
      total += count
      // Brief pause between requests to be a good citizen
      await new Promise(resolve => setTimeout(resolve, 500))
    } catch (err) {
      console.error(`[TLE] Failed to fetch ${name}:`, err)
    }
  }
  return total
}

async function fetchBackgroundCategories(): Promise<void> {
  // Small delay before starting background fetch
  await new Promise(resolve => setTimeout(resolve, 2000))
  for (const name of BACKGROUND_CATEGORIES) {
    const groupId = CATEGORIES[name]
    try {
      await fetchCategory(name, groupId)
      await new Promise(resolve => setTimeout(resolve, 1000))
    } catch (err) {
      console.error(`[TLE] Failed to fetch ${name}:`, err)
    }
  }
  console.log('[TLE] Background fetch complete.')
}

export async function initTleManager(): Promise<number> {
  const lastFetchedRaw = getSetting('tle_last_fetched_at')
  const lastFetchedAt = lastFetchedRaw ? parseInt(lastFetchedRaw, 10) : 0
  const now = Date.now()
  const stale = (now - lastFetchedAt) > TWO_HOURS_MS
  const empty = getSatelliteCount() === 0

  if (!stale && !empty) {
    console.log('[TLE] Data is fresh, skipping fetch.')
    return 0
  }

  if (empty) {
    console.log('[TLE] Database empty, forcing fetch...')
  }

  console.log('[TLE] Fetching priority categories...')
  const count = await fetchPriorityCategories()
  setSetting('tle_last_fetched_at', String(Date.now()))

  // Fetch remaining categories in background
  fetchBackgroundCategories().catch(err => {
    console.error('[TLE] Background fetch error:', err)
  })

  return count
}

export function startTleRefreshSchedule(): void {
  if (refreshInterval) {
    clearInterval(refreshInterval)
  }
  // Refresh every 2 hours
  refreshInterval = setInterval(async () => {
    console.log('[TLE] Scheduled refresh starting...')
    try {
      await fetchPriorityCategories()
      setSetting('tle_last_fetched_at', String(Date.now()))
      fetchBackgroundCategories().catch(err => {
        console.error('[TLE] Background refresh error:', err)
      })
    } catch (err) {
      console.error('[TLE] Scheduled refresh failed:', err)
    }
  }, TWO_HOURS_MS)
}

export function stopTleRefreshSchedule(): void {
  if (refreshInterval) {
    clearInterval(refreshInterval)
    refreshInterval = null
  }
}
