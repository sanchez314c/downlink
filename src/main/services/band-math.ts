import { fromUrl } from 'geotiff'
import { getDb } from '../db/index.js'

interface IndexDef {
  id: string
  name: string
  description: string
  formula: string
  bandA: number
  bandB: number
  compute: (a: number, b: number) => number
}

const INDICES: IndexDef[] = [
  { id: 'ndvi', name: 'NDVI', description: 'Vegetation health (NIR-Red)/(NIR+Red)', formula: '(B4-B3)/(B4+B3)', bandA: 4, bandB: 3, compute: (a, b) => (a - b) / (a + b || 1) },
  { id: 'ndwi', name: 'NDWI', description: 'Water index (Green-NIR)/(Green+NIR)', formula: '(B2-B4)/(B2+B4)', bandA: 2, bandB: 4, compute: (a, b) => (a - b) / (a + b || 1) },
  { id: 'ndbi', name: 'NDBI', description: 'Built-up index (SWIR1-NIR)/(SWIR1+NIR)', formula: '(B5-B4)/(B5+B4)', bandA: 5, bandB: 4, compute: (a, b) => (a - b) / (a + b || 1) },
  { id: 'savi', name: 'SAVI', description: 'Soil-adjusted vegetation', formula: '1.5*(B4-B3)/(B4+B3+0.5)', bandA: 4, bandB: 3, compute: (a, b) => 1.5 * (a - b) / (a + b + 0.5 || 1) },
  { id: 'evi', name: 'EVI', description: 'Enhanced vegetation index', formula: '2.5*(B4-B3)/(B4+6*B3-7.5*B1+1)', bandA: 4, bandB: 3, compute: (a, b) => 2.5 * (a - b) / (a + 6 * b + 1 || 1) },
  { id: 'mndwi', name: 'MNDWI', description: 'Modified water index (Green-SWIR1)/(Green+SWIR1)', formula: '(B2-B5)/(B2+B5)', bandA: 2, bandB: 5, compute: (a, b) => (a - b) / (a + b || 1) },
  { id: 'nbr', name: 'NBR', description: 'Burn ratio (NIR-SWIR2)/(NIR+SWIR2)', formula: '(B4-B6)/(B4+B6)', bandA: 4, bandB: 6, compute: (a, b) => (a - b) / (a + b || 1) },
  { id: 'bsi', name: 'BSI', description: 'Bare soil index', formula: '((B5+B3)-(B4+B1))/((B5+B3)+(B4+B1))', bandA: 5, bandB: 4, compute: (a, b) => (a - b) / (a + b || 1) },
]

const cogCache = new Map<string, Awaited<ReturnType<typeof fromUrl>>>()

async function getCog(url: string) {
  if (cogCache.has(url)) return cogCache.get(url)!
  const tiff = await fromUrl(url)
  cogCache.set(url, tiff)
  if (cogCache.size > 10) {
    const oldest = cogCache.keys().next().value
    if (oldest) cogCache.delete(oldest)
  }
  return tiff
}

function computeStats(data: Float32Array) {
  let min = Infinity, max = -Infinity, sum = 0, count = 0
  for (let i = 0; i < data.length; i++) {
    const v = data[i]
    if (!isFinite(v)) continue
    if (v < min) min = v
    if (v > max) max = v
    sum += v
    count++
  }
  const mean = count > 0 ? sum / count : 0
  let variance = 0
  for (let i = 0; i < data.length; i++) {
    const v = data[i]
    if (!isFinite(v)) continue
    variance += (v - mean) ** 2
  }
  return { min, max, mean, stddev: count > 0 ? Math.sqrt(variance / count) : 0, validCount: count }
}

export async function computeIndex(cogUrl: string, indexId: string) {
  const index = INDICES.find(i => i.id === indexId)
  if (!index) throw new Error(`Unknown index: ${indexId}`)

  const tiff = await getCog(cogUrl)
  const image = await tiff.getImage()
  const bandCount = image.getSamplesPerPixel()
  const maxBand = Math.max(index.bandA, index.bandB)
  if (maxBand > bandCount) throw new Error(`COG has ${bandCount} bands, index "${index.id}" needs band ${maxBand}`)

  const w = image.getWidth()
  const h = image.getHeight()
  const scale = Math.min(1, 512 / Math.max(w, h))
  const ow = Math.round(w * scale)
  const oh = Math.round(h * scale)

  const rasters = await image.readRasters({
    samples: [index.bandA - 1, index.bandB - 1],
    width: ow,
    height: oh,
  })
  const bandAData = rasters[0] as Float32Array | Uint16Array
  const bandBData = rasters[1] as Float32Array | Uint16Array

  const result = new Float32Array(ow * oh)
  for (let i = 0; i < result.length; i++) {
    const a = bandAData[i]
    const b = bandBData[i]
    if (a === 0 && b === 0) {
      result[i] = NaN
    } else {
      result[i] = index.compute(a, b)
    }
  }

  const bbox = image.getBoundingBox() as [number, number, number, number]
  return {
    data: result.buffer,
    width: ow,
    height: oh,
    stats: computeStats(result),
    bbox,
  }
}

export async function computeExpression(cogUrl: string, expression: string) {
  const tiff = await getCog(cogUrl)
  const image = await tiff.getImage()
  const bandCount = image.getSamplesPerPixel()

  const bandRefs = expression.match(/B(\d+)/g) || []
  const bandIndices = [...new Set(bandRefs.map(r => parseInt(r.slice(1))))]
  const maxBand = Math.max(...bandIndices)
  if (maxBand > bandCount) throw new Error(`COG has ${bandCount} bands, expression needs band ${maxBand}`)

  const w = image.getWidth()
  const h = image.getHeight()
  const scale = Math.min(1, 512 / Math.max(w, h))
  const ow = Math.round(w * scale)
  const oh = Math.round(h * scale)

  const rasters = await image.readRasters({
    samples: bandIndices.map(b => b - 1),
    width: ow,
    height: oh,
  })

  const bandMap = new Map<number, Float32Array | Uint16Array>()
  bandIndices.forEach((b, i) => bandMap.set(b, rasters[i] as Float32Array | Uint16Array))

  const result = new Float32Array(ow * oh)
  for (let i = 0; i < result.length; i++) {
    let expr = expression
    for (const [band, data] of bandMap) {
      expr = expr.replace(new RegExp(`B${band}`, 'g'), String(data[i]))
    }
    try {
      result[i] = Function(`"use strict"; return (${expr})`)() as number
    } catch {
      result[i] = NaN
    }
  }

  const bbox = image.getBoundingBox() as [number, number, number, number]
  return {
    data: result.buffer,
    width: ow,
    height: oh,
    stats: computeStats(result),
    bbox,
  }
}

export async function getHistogram(cogUrl: string, band: number) {
  const tiff = await getCog(cogUrl)
  const image = await tiff.getImage()
  if (band > image.getSamplesPerPixel()) throw new Error(`Band ${band} exceeds band count`)

  const w = image.getWidth()
  const h = image.getHeight()
  const scale = Math.min(1, 256 / Math.max(w, h))

  const rasters = await image.readRasters({
    samples: [band - 1],
    width: Math.round(w * scale),
    height: Math.round(h * scale),
  })
  const data = rasters[0] as Float32Array | Uint16Array

  let min = Infinity, max = -Infinity
  for (let i = 0; i < data.length; i++) {
    const v = data[i]
    if (!isFinite(v) || v === 0) continue
    if (v < min) min = v
    if (v > max) max = v
  }
  if (!isFinite(min)) return { bins: [], counts: [], min: 0, max: 0 }

  const binCount = 256
  const range = max - min || 1
  const bins = new Array(binCount).fill(0).map((_, i) => min + (i / binCount) * range)
  const counts = new Array(binCount).fill(0)

  for (let i = 0; i < data.length; i++) {
    const v = data[i]
    if (!isFinite(v) || v === 0) continue
    const idx = Math.min(binCount - 1, Math.floor(((v - min) / range) * binCount))
    counts[idx]++
  }

  return { bins, counts, min, max }
}

export async function getZonalStats(cogUrl: string, band: number, geometry: string) {
  const geom = JSON.parse(geometry)
  const tiff = await getCog(cogUrl)
  const image = await tiff.getImage()

  const [imgMinX, imgMinY, imgMaxX, imgMaxY] = image.getBoundingBox()
  const w = image.getWidth()
  const h = image.getHeight()

  let coords: number[][] = []
  if (geom.type === 'Polygon') coords = geom.coordinates[0]
  else if (geom.type === 'MultiPolygon') coords = geom.coordinates[0][0]
  else if (geom.bbox) coords = [[geom.bbox[0], geom.bbox[1]], [geom.bbox[2], geom.bbox[3]]]

  if (coords.length === 0) throw new Error('Cannot parse geometry for zonal stats')

  const geoMinX = Math.min(...coords.map(c => c[0]))
  const geoMinY = Math.min(...coords.map(c => c[1]))
  const geoMaxX = Math.max(...coords.map(c => c[0]))
  const geoMaxY = Math.max(...coords.map(c => c[1]))

  const pxPerDegX = w / (imgMaxX - imgMinX)
  const pxPerDegY = h / (imgMaxY - imgMinY)

  const winX = Math.max(0, Math.floor((geoMinX - imgMinX) * pxPerDegX))
  const winY = Math.max(0, Math.floor((imgMaxY - geoMaxY) * pxPerDegY))
  const winW = Math.min(w - winX, Math.ceil((geoMaxX - geoMinX) * pxPerDegX))
  const winH = Math.min(h - winY, Math.ceil((geoMaxY - geoMinY) * pxPerDegY))

  if (winW <= 0 || winH <= 0) throw new Error('Geometry does not overlap image')

  const rasters = await image.readRasters({
    samples: [band - 1],
    window: [winX, winY, winX + winW, winY + winH],
  })
  const data = rasters[0] as Float32Array | Uint16Array
  const stats = computeStats(new Float32Array(data))
  let sum = 0
  for (let i = 0; i < data.length; i++) {
    if (isFinite(data[i])) sum += data[i]
  }

  return { ...stats, sum, count: stats.validCount }
}

export function listIndices() {
  return INDICES.map(({ id, name, description, formula, bandA, bandB }) => ({ id, name, description, formula, bandA, bandB }))
}

export function saveSession(session: { name: string; stacItemId?: string; sourcePath?: string; indexType?: string; bandExpression?: string; colormap?: string; resultStats?: string }) {
  const db = getDb()
  const result = db.prepare(
    `INSERT INTO analysis_sessions (name, stac_item_id, source_path, index_type, band_expression, colormap, result_stats) VALUES (?, ?, ?, ?, ?, ?, ?)`
  ).run(session.name, session.stacItemId || null, session.sourcePath || null, session.indexType || null, session.bandExpression || null, session.colormap || 'viridis', session.resultStats || null)
  return result.lastInsertRowid as number
}

export function getSessions() {
  const db = getDb()
  return db.prepare('SELECT * FROM analysis_sessions ORDER BY created_at DESC LIMIT 50').all()
}
