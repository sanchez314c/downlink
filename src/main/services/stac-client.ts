import { getDb } from '../db/index.js'

interface StacSearchParams {
  provider: string
  collections?: string[]
  bbox?: { west: number; south: number; east: number; north: number }
  datetime?: { start: string; end: string }
  maxCloudCover?: number
  query?: string
  limit?: number
  nextToken?: string
}

const PROVIDERS = [
  { id: 'earth-search', name: 'Earth Search (Element84)', url: 'https://earth-search.aws.element84.com/v1' },
  { id: 'cmr-stac', name: 'NASA CMR-STAC', url: 'https://cmr.earthdata.nasa.gov/stac' },
]

export async function searchStac(params: StacSearchParams) {
  const provider = PROVIDERS.find(p => p.id === params.provider)
  if (!provider) throw new Error(`Unknown provider: ${params.provider}`)

  const searchUrl = `${provider.url}/search`
  const body: Record<string, unknown> = {
    limit: params.limit || 20,
  }
  if (params.collections?.length) body.collections = params.collections
  if (params.bbox) body.bbox = [params.bbox.west, params.bbox.south, params.bbox.east, params.bbox.north]
  if (params.datetime) body.datetime = `${params.datetime.start}T00:00:00Z/${params.datetime.end}T23:59:59Z`
  if (params.maxCloudCover != null) {
    body.query = { 'eo:cloud_cover': { lte: params.maxCloudCover } }
  }
  if (params.nextToken) body.token = params.nextToken

  const response = await fetch(searchUrl, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
    signal: AbortSignal.timeout(30_000),
  })

  if (!response.ok) throw new Error(`STAC search failed: ${response.status}`)
  const data = await response.json() as {
    features?: Array<Record<string, unknown>>
    numberMatched?: number
    links?: Array<{ rel: string; body?: Record<string, unknown> }>
  }

  const items = (data.features || []).map((f: Record<string, unknown>) => ({
    id: f.id as string,
    collection: f.collection as string,
    provider: params.provider,
    geometry: JSON.stringify(f.geometry),
    properties: JSON.stringify(f.properties),
    assets: JSON.stringify(f.assets),
    bbox: f.bbox ? JSON.stringify(f.bbox) : null,
    datetime_ms: f.properties && (f.properties as Record<string, unknown>).datetime
      ? new Date((f.properties as Record<string, unknown>).datetime as string).getTime()
      : null,
    cloud_cover: f.properties ? ((f.properties as Record<string, unknown>)['eo:cloud_cover'] as number | undefined) ?? null : null,
  }))

  const db = getDb()
  db.prepare(`INSERT INTO stac_searches (provider, collection, bbox, datetime_range, query_params, result_count)
    VALUES (?, ?, ?, ?, ?, ?)`).run(
    params.provider,
    params.collections?.[0] || null,
    params.bbox ? JSON.stringify(params.bbox) : null,
    params.datetime ? JSON.stringify(params.datetime) : null,
    JSON.stringify(params),
    data.numberMatched ?? items.length,
  )

  const upsert = db.prepare(`INSERT OR REPLACE INTO stac_items (id, collection, provider, geometry, properties, assets, bbox, datetime_ms, cloud_cover) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`)
  const tx = db.transaction((rows: typeof items) => { for (const r of rows) upsert.run(r.id, r.collection, r.provider, r.geometry, r.properties, r.assets, r.bbox, r.datetime_ms, r.cloud_cover) })
  tx(items)

  const nextLinks = (data.links || []) as Array<{ rel: string; body?: Record<string, unknown>; href?: string }>
  const nextLink = nextLinks.find((l) => l.rel === 'next')

  return {
    items,
    totalMatched: data.numberMatched ?? undefined,
    nextToken: nextLink?.body?.token as string | undefined,
  }
}

export async function getStacItem(provider: string, itemId: string) {
  const db = getDb()
  return db.prepare('SELECT * FROM stac_items WHERE id = ? AND provider = ?').get(itemId, provider) || null
}

export async function getCollections(providerId: string) {
  const provider = PROVIDERS.find(p => p.id === providerId)
  if (!provider) return []

  try {
    const resp = await fetch(`${provider.url}/collections`, { signal: AbortSignal.timeout(15_000) })
    if (!resp.ok) return []
    const data = await resp.json() as { collections?: Array<Record<string, unknown>> }
    return (data.collections || []).map((c: Record<string, unknown>) => ({
      id: c.id,
      title: c.title || c.id,
      description: (c.description as string || '').slice(0, 200),
      provider: providerId,
    }))
  } catch {
    return []
  }
}

export function getProviders() {
  return PROVIDERS.map(p => ({ ...p, status: 'connected' as const }))
}

export function getSearchHistory() {
  const db = getDb()
  return db.prepare('SELECT * FROM stac_searches ORDER BY created_at DESC LIMIT 20').all()
}

export function clearStacCache() {
  const db = getDb()
  const weekAgo = Date.now() - 7 * 86400000
  db.prepare('DELETE FROM stac_items WHERE created_at < ?').run(weekAgo)
}
