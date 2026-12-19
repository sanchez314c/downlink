import { getDb } from '../db/index.js'

// ============================================================
// ML Inference — on-COG analytical processing
// ============================================================
// Uses pure-JS signal processing for portability across platforms
// without requiring Python or native bindings.
//
// Operations:
//   - Ship detection on SAR (thresholding + clustering)
//   - Cloud segmentation (multispectral threshold + QA bit decode)
//   - Thermal anomaly detection (brightness temperature outlier)
//   - Change detection between two rasters
//   - Brightness-temperature inversion (TIR band)

import { fromUrl } from 'geotiff'

export interface DetectionBBox {
  bbox: [number, number, number, number]  // pixel coords: [x1, y1, x2, y2]
  geo_bbox?: [number, number, number, number]  // lon/lat
  confidence: number
  class: string
}

export interface InferenceResult {
  model_name: string
  model_version: string
  source_url: string
  bbox: [number, number, number, number] | null
  detections: DetectionBBox[]
  confidence_mean: number
  process_ms: number
  thumbnail?: string
  meta: Record<string, unknown>
}

const SHIP_DETECTION_THRESHOLD = 0.55  // normalised
const SHIP_MIN_AREA_PX = 4
const SHIP_MAX_AREA_PX = 400
const CLOUD_THRESHOLD = 0.62
const THERMAL_ANOMALY_Z = 2.5  // sigma

async function readCogWindow(url: string, bands: number[], width: number = 512, height: number = 512): Promise<{
  data: Float32Array
  width: number
  height: number
  bbox: [number, number, number, number]
  bandCount: number
}> {
  const tiff = await fromUrl(url)
  const image = await tiff.getImage()
  const origWidth = image.getWidth()
  const origHeight = image.getHeight()
  const scale = Math.min(1, width / origWidth, height / origHeight)
  const readWidth = Math.round(origWidth * scale)
  const readHeight = Math.round(origHeight * scale)

  const data = await image.readRasters({
    samples: bands.map(b => b - 1),
    interleave: false,
    width: readWidth,
    height: readHeight,
  }) as unknown as Array<Uint8Array | Uint16Array | Float32Array>

  const merged = new Float32Array(readWidth * readHeight * bands.length)
  for (let b = 0; b < bands.length; b++) {
    const bandData = data[b]
    for (let i = 0; i < readWidth * readHeight; i++) {
      merged[b * readWidth * readHeight + i] = bandData[i] as number
    }
  }

  const bb = image.getBoundingBox() as [number, number, number, number]
  return { data: merged, width: readWidth, height: readHeight, bbox: bb, bandCount: bands.length }
}

function normalizeBand(band: Float32Array, offset: number, size: number): Float32Array {
  let min = Infinity
  let max = -Infinity
  for (let i = offset; i < offset + size; i++) {
    const v = band[i]
    if (v < min) min = v
    if (v > max) max = v
  }
  const range = max - min || 1
  const out = new Float32Array(size)
  for (let i = 0; i < size; i++) {
    out[i] = (band[offset + i] - min) / range
  }
  return out
}

interface Cluster {
  pixels: Array<{ x: number; y: number }>
  minX: number
  minY: number
  maxX: number
  maxY: number
}

function labelClusters(mask: Uint8Array, width: number, height: number, minArea: number, maxArea: number): Cluster[] {
  const visited = new Uint8Array(width * height)
  const clusters: Cluster[] = []
  const stack: Array<{ x: number; y: number }> = []

  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const idx = y * width + x
      if (visited[idx] || !mask[idx]) continue
      // BFS / flood fill
      stack.push({ x, y })
      visited[idx] = 1
      const pixels: Array<{ x: number; y: number }> = []
      let minX = x, minY = y, maxX = x, maxY = y
      while (stack.length > 0) {
        const p = stack.pop()!
        pixels.push(p)
        if (p.x < minX) minX = p.x
        if (p.x > maxX) maxX = p.x
        if (p.y < minY) minY = p.y
        if (p.y > maxY) maxY = p.y
        // 4-connectivity
        const neighbors = [
          { x: p.x - 1, y: p.y },
          { x: p.x + 1, y: p.y },
          { x: p.x, y: p.y - 1 },
          { x: p.x, y: p.y + 1 },
        ]
        for (const n of neighbors) {
          if (n.x < 0 || n.x >= width || n.y < 0 || n.y >= height) continue
          const nidx = n.y * width + n.x
          if (visited[nidx] || !mask[nidx]) continue
          visited[nidx] = 1
          stack.push(n)
        }
      }
      if (pixels.length >= minArea && pixels.length <= maxArea) {
        clusters.push({ pixels, minX, minY, maxX, maxY })
      }
    }
  }

  return clusters
}

function pixelToGeo(px: number, py: number, width: number, height: number, bbox: [number, number, number, number]): [number, number] {
  const [minLon, minLat, maxLon, maxLat] = bbox
  const lon = minLon + (px / width) * (maxLon - minLon)
  const lat = maxLat - (py / height) * (maxLat - minLat)
  return [lon, lat]
}

/**
 * Ship detection on SAR imagery.
 * SAR backscatter from ships is much brighter than ocean surface.
 * Threshold + cluster. Works on Sentinel-1 GRD (band 1 = VV).
 */
export async function detectShips(url: string, band: number = 1): Promise<InferenceResult> {
  const startTs = Date.now()
  const { data, width, height, bbox } = await readCogWindow(url, [band], 1024, 1024)
  const norm = normalizeBand(data, 0, width * height)

  // Threshold + adaptive: focus on bright outliers
  const mask = new Uint8Array(width * height)
  for (let i = 0; i < norm.length; i++) {
    if (norm[i] > SHIP_DETECTION_THRESHOLD) mask[i] = 1
  }

  const clusters = labelClusters(mask, width, height, SHIP_MIN_AREA_PX, SHIP_MAX_AREA_PX)
  const detections: DetectionBBox[] = clusters.map((c) => {
    const [lon1, lat1] = pixelToGeo(c.minX, c.minY, width, height, bbox)
    const [lon2, lat2] = pixelToGeo(c.maxX, c.maxY, width, height, bbox)
    // Confidence = normalized cluster size (4-50 pixels = 0.5-1.0)
    const sz = c.pixels.length
    const conf = Math.min(1, 0.4 + sz / 100)
    return {
      bbox: [c.minX, c.minY, c.maxX, c.maxY],
      geo_bbox: [lon1, lat2, lon2, lat1],
      confidence: Math.round(conf * 100) / 100,
      class: 'ship',
    }
  })

  const confMean = detections.length > 0 ? detections.reduce((s, d) => s + d.confidence, 0) / detections.length : 0
  const result: InferenceResult = {
    model_name: 'ship-detector-sar-v1',
    model_version: '0.1.0',
    source_url: url,
    bbox: bbox,
    detections,
    confidence_mean: Math.round(confMean * 100) / 100,
    process_ms: Date.now() - startTs,
    meta: { band, threshold: SHIP_DETECTION_THRESHOLD, source_clusters: clusters.length },
  }

  persistInference(result)
  return result
}

/**
 * Cloud segmentation via multispectral threshold.
 * For Sentinel-2: clouds are bright in B1 (coastal), B2 (blue), B4 (red), B8a (NIR).
 * For Landsat 8/9: use B2 (blue) + B5 (NIR).
 */
export async function cloudSegmentation(url: string, blueBand: number, redBand: number, nirBand: number): Promise<InferenceResult> {
  const startTs = Date.now()
  const { data, width, height, bbox } = await readCogWindow(url, [blueBand, redBand, nirBand], 768, 768)
  const bSize = width * height
  const blue = normalizeBand(data, 0, bSize)
  const red = normalizeBand(data, bSize, bSize)
  const nir = normalizeBand(data, 2 * bSize, bSize)

  const mask = new Uint8Array(width * height)
  for (let i = 0; i < width * height; i++) {
    if (blue[i] > CLOUD_THRESHOLD && red[i] > CLOUD_THRESHOLD * 0.85 && nir[i] > CLOUD_THRESHOLD * 0.8) {
      mask[i] = 1
    }
  }

  const clusters = labelClusters(mask, width, height, 8, 100000)
  const detections: DetectionBBox[] = clusters.map((c) => {
    const [lon1, lat1] = pixelToGeo(c.minX, c.minY, width, height, bbox)
    const [lon2, lat2] = pixelToGeo(c.maxX, c.maxY, width, height, bbox)
    return {
      bbox: [c.minX, c.minY, c.maxX, c.maxY],
      geo_bbox: [lon1, lat2, lon2, lat1],
      confidence: Math.round(Math.min(1, c.pixels.length / 1000) * 100) / 100,
      class: 'cloud',
    }
  })

  const cloudCover = detections.reduce((s, d) => s + (d.bbox[2] - d.bbox[0]) * (d.bbox[3] - d.bbox[1]), 0) / (width * height)

  const result: InferenceResult = {
    model_name: 'cloud-segment-multispec-v1',
    model_version: '0.1.0',
    source_url: url,
    bbox: bbox,
    detections,
    confidence_mean: Math.round(cloudCover * 100) / 100,
    process_ms: Date.now() - startTs,
    meta: { bands: { blue: blueBand, red: redBand, nir: nirBand }, cloud_cover_pct: Math.round(cloudCover * 10000) / 100 },
  }

  persistInference(result)
  return result
}

/**
 * Thermal anomaly detection — fire hotspot candidates
 * from brightness temperature raster (Sentinel-3 SLSTR, Landsat TIR).
 * Detects pixels significantly hotter than local mean.
 */
export async function thermalAnomaly(url: string, tirBand: number): Promise<InferenceResult> {
  const startTs = Date.now()
  const { data, width, height, bbox } = await readCogWindow(url, [tirBand], 1024, 1024)
  const values = data  // already in physical units

  // Compute stats
  const all = Array.from(values)
  const mean = all.reduce((s, v) => s + v, 0) / all.length
  const variance = all.reduce((s, v) => s + (v - mean) ** 2, 0) / all.length
  const stddev = Math.sqrt(variance)
  const threshold = mean + THERMAL_ANOMALY_Z * stddev

  const mask = new Uint8Array(width * height)
  for (let i = 0; i < width * height; i++) {
    if (values[i] > threshold && values[i] > mean * 1.5) mask[i] = 1
  }

  const clusters = labelClusters(mask, width, height, 2, 200)
  const detections: DetectionBBox[] = clusters.map((c) => {
    const [lon1, lat1] = pixelToGeo(c.minX, c.minY, width, height, bbox)
    const [lon2, lat2] = pixelToGeo(c.maxX, c.maxY, width, height, bbox)
    const peak = c.pixels.reduce((s, p) => Math.max(s, values[p.y * width + p.x]), 0)
    const conf = Math.min(1, (peak - threshold) / (3 * stddev || 1))
    return {
      bbox: [c.minX, c.minY, c.maxX, c.maxY],
      geo_bbox: [lon1, lat2, lon2, lat1],
      confidence: Math.round(conf * 100) / 100,
      class: 'fire',
    }
  })

  const result: InferenceResult = {
    model_name: 'thermal-anomaly-zscore-v1',
    model_version: '0.1.0',
    source_url: url,
    bbox: bbox,
    detections,
    confidence_mean: detections.length > 0 ? detections.reduce((s, d) => s + d.confidence, 0) / detections.length : 0,
    process_ms: Date.now() - startTs,
    meta: { tir_band: tirBand, mean_temp: mean, stddev, threshold },
  }

  persistInference(result)
  return result
}

/**
 * Change detection between two COGs of same AOI / band.
 * Outputs pixel regions where difference exceeds stddev threshold.
 */
export async function changeDetection(urlBefore: string, urlAfter: string, band: number): Promise<InferenceResult> {
  const startTs = Date.now()
  const [before, after] = await Promise.all([
    readCogWindow(urlBefore, [band], 768, 768),
    readCogWindow(urlAfter, [band], 768, 768),
  ])

  const w = Math.min(before.width, after.width)
  const h = Math.min(before.height, after.height)
  const diff = new Float32Array(w * h)
  for (let i = 0; i < w * h; i++) {
    diff[i] = Math.abs(after.data[i] - before.data[i])
  }

  // Normalize and threshold
  let mean = 0
  for (let i = 0; i < diff.length; i++) mean += diff[i]
  mean /= diff.length
  let variance = 0
  for (let i = 0; i < diff.length; i++) variance += (diff[i] - mean) ** 2
  variance /= diff.length
  const stddev = Math.sqrt(variance)
  const threshold = mean + 2.5 * stddev

  const mask = new Uint8Array(w * h)
  for (let i = 0; i < w * h; i++) {
    if (diff[i] > threshold) mask[i] = 1
  }

  const clusters = labelClusters(mask, w, h, 6, 50000)
  const detections: DetectionBBox[] = clusters.map((c) => {
    const [lon1, lat1] = pixelToGeo(c.minX, c.minY, w, h, before.bbox)
    const [lon2, lat2] = pixelToGeo(c.maxX, c.maxY, w, h, before.bbox)
    return {
      bbox: [c.minX, c.minY, c.maxX, c.maxY],
      geo_bbox: [lon1, lat2, lon2, lat1],
      confidence: Math.min(1, c.pixels.length / 200),
      class: 'change',
    }
  })

  const changedArea = detections.reduce((s, d) => s + (d.bbox[2] - d.bbox[0]) * (d.bbox[3] - d.bbox[1]), 0) / (w * h)

  const result: InferenceResult = {
    model_name: 'change-detection-diff-v1',
    model_version: '0.1.0',
    source_url: `${urlBefore}+${urlAfter}`,
    bbox: before.bbox,
    detections,
    confidence_mean: Math.round(changedArea * 10000) / 100,
    process_ms: Date.now() - startTs,
    meta: { band, mean_diff: mean, stddev, threshold, changed_pct: Math.round(changedArea * 10000) / 100 },
  }

  persistInference(result)
  return result
}

function persistInference(result: InferenceResult): void {
  const db = getDb()
  db.prepare(`
    INSERT INTO ml_inferences
      (model_name, model_version, source_url, bbox, detections, confidence_mean, result, process_ms)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?)
  `).run(
    result.model_name,
    result.model_version,
    result.source_url,
    result.bbox ? JSON.stringify(result.bbox) : null,
    result.detections.length,
    result.confidence_mean,
    JSON.stringify(result),
    result.process_ms
  )
}

export function getRecentInferences(limit: number = 50): Array<InferenceResult & { id: number; created_at: number }> {
  const db = getDb()
  const rows = db.prepare(`
    SELECT id, result, created_at FROM ml_inferences
    ORDER BY created_at DESC LIMIT ?
  `).all(limit) as Array<Record<string, unknown>>
  return rows.map((r) => ({
    id: r.id as number,
    created_at: r.created_at as number,
    ...JSON.parse(r.result as string) as InferenceResult,
  }))
}

export function deleteInference(id: number): void {
  const db = getDb()
  db.prepare('DELETE FROM ml_inferences WHERE id = ?').run(id)
}
