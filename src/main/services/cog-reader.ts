import { fromUrl } from 'geotiff'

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

export async function loadCog(url: string) {
  const tiff = await getCog(url)
  const image = await tiff.getImage()
  const bbox = image.getBoundingBox() as [number, number, number, number]
  const bitsPerSample: number[] = (image.getBitsPerSample?.() || []) as number[]
  const sampleSize = bitsPerSample[0] ?? 16

  return {
    url,
    width: image.getWidth(),
    height: image.getHeight(),
    bandCount: image.getSamplesPerPixel(),
    dataType: sampleSize <= 8 ? 'uint8' : sampleSize <= 16 ? 'uint16' : 'float32',
    noDataValue: (image.getGDALNoData?.() ?? null) as number | null,
    bbox,
    crs: 'EPSG:4326',
  }
}

export async function readTile(url: string, bands: number[], window?: { x: number; y: number; w: number; h: number }) {
  const tiff = await getCog(url)
  const image = await tiff.getImage()

  const readOptions: Record<string, unknown> = {
    samples: bands.map(b => b - 1),
    interleave: true,
  }
  if (window) {
    readOptions.window = [window.x, window.y, window.x + window.w, window.y + window.h]
  } else {
    const w = image.getWidth()
    const h = image.getHeight()
    const scale = Math.min(1, 512 / Math.max(w, h))
    readOptions.width = Math.round(w * scale)
    readOptions.height = Math.round(h * scale)
  }

  const rasters = await image.readRasters(readOptions)
  const data = rasters[0] as ArrayLike<number>
  return (data as unknown as ArrayBuffer)
}

export async function getBandStats(url: string, bands: number[]) {
  const tiff = await getCog(url)
  const image = await tiff.getImage()
  const w = image.getWidth()
  const h = image.getHeight()
  const scale = Math.min(1, 256 / Math.max(w, h))

  const results = []
  for (const band of bands) {
    const rasters = await image.readRasters({
      samples: [band - 1],
      width: Math.round(w * scale),
      height: Math.round(h * scale),
    })
    const data = rasters[0] as Float32Array | Uint16Array
    let min = Infinity, max = -Infinity, sum = 0, count = 0
    for (let i = 0; i < data.length; i++) {
      const v = data[i]
      if (isNaN(v) || v === 0) continue
      if (v < min) min = v
      if (v > max) max = v
      sum += v
      count++
    }
    const mean = count > 0 ? sum / count : 0
    let variance = 0
    for (let i = 0; i < data.length; i++) {
      const v = data[i]
      if (isNaN(v) || v === 0) continue
      variance += (v - mean) ** 2
    }
    results.push({ band, min, max, mean, stddev: count > 0 ? Math.sqrt(variance / count) : 0 })
  }
  return results
}

export async function getThumbnail(url: string) {
  const tiff = await getCog(url)
  const image = await tiff.getImage()
  const w = image.getWidth()
  const h = image.getHeight()
  const scale = Math.min(1, 128 / Math.max(w, h))
  const tw = Math.round(w * scale)
  const th = Math.round(h * scale)

  const bandCount = image.getSamplesPerPixel()
  const samples = bandCount >= 3 ? [0, 1, 2] : [0]
  const rasters = await image.readRasters({ samples, width: tw, height: th })

  return `data:image/raw;bands=${samples.length};width=${tw};height=${th};encoding=base64`
}
