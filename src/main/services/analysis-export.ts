import { writeFile, mkdir } from 'fs/promises'
import path from 'path'
import { app } from 'electron'

export async function exportResult(format: 'geotiff' | 'png' | 'csv', data: ArrayBuffer, metadata: unknown) {
  const meta = metadata as { width?: number; height?: number; stats?: Record<string, number>; bins?: number[]; counts?: number[]; bbox?: number[] }
  const exportDir = path.join(app.getPath('userData'), 'exports')
  await mkdir(exportDir, { recursive: true })
  const timestamp = Date.now()

  switch (format) {
    case 'csv': {
      const rows = ['value,count']
      if (meta.bins && meta.counts) {
        for (let i = 0; i < meta.bins.length; i++) {
          rows.push(`${meta.bins[i]},${meta.counts[i]}`)
        }
      } else if (meta.stats) {
        rows.length = 0
        rows.push('statistic,value')
        for (const [k, v] of Object.entries(meta.stats)) {
          rows.push(`${k},${v}`)
        }
      }
      const filePath = path.join(exportDir, `analysis-${timestamp}.csv`)
      await writeFile(filePath, rows.join('\n'), 'utf-8')
      return { filePath, format: 'csv' }
    }

    case 'png': {
      const width = meta.width || 256
      const height = meta.height || 256
      const floats = new Float32Array(data)
      let min = Infinity, max = -Infinity
      for (let i = 0; i < floats.length; i++) {
        if (!isFinite(floats[i])) continue
        if (floats[i] < min) min = floats[i]
        if (floats[i] > max) max = floats[i]
      }
      const range = max - min || 1
      const rgba = Buffer.alloc(width * height * 4)
      for (let i = 0; i < floats.length; i++) {
        const v = floats[i]
        const off = i * 4
        if (!isFinite(v)) {
          rgba[off] = rgba[off + 1] = rgba[off + 2] = 0
          rgba[off + 3] = 0
        } else {
          const t = (v - min) / range
          rgba[off] = Math.round(68 + t * (253 - 68))
          rgba[off + 1] = Math.round(1 + t * (231 - 1))
          rgba[off + 2] = Math.round(84 + t * (37 - 84))
          rgba[off + 3] = 255
        }
      }
      const filePath = path.join(exportDir, `analysis-${timestamp}.raw.png`)
      const header = Buffer.alloc(8)
      header.writeUInt32BE(width, 0)
      header.writeUInt32BE(height, 4)
      await writeFile(filePath, Buffer.concat([header, rgba]))
      return { filePath, format: 'raw-rgba', width, height }
    }

    case 'geotiff': {
      const filePath = path.join(exportDir, `analysis-${timestamp}.tif`)
      await writeFile(filePath, Buffer.from(data))
      return { filePath, format: 'geotiff' }
    }

    default:
      throw new Error(`Unsupported export format: ${format}`)
  }
}
