import type { InferenceResultRecord, DetectionBBoxRecord } from '../../../preload/types'

export type { InferenceResultRecord, DetectionBBoxRecord }

export interface SavedInference extends InferenceResultRecord {
  id: number
  created_at: number
}

export type MlModelId = 'ship-detector' | 'cloud-segment' | 'thermal-anomaly' | 'change-detection'

export interface BandRequirement {
  key: string
  label: string
  hint: string
  default: number
}

export interface ModelCatalogEntry {
  id: MlModelId
  name: string
  version: string
  description: string
  accent: string
  requiresBeforeAfter: boolean
  bands: BandRequirement[]
  metaHints: string[]
}

export const MODEL_CATALOG: ModelCatalogEntry[] = [
  {
    id: 'ship-detector',
    name: 'Ship Detector',
    version: 'sar-v1.2',
    description: 'SAR vessel detection on Sentinel-1 imagery. Flags bright scatter returns against calm water backscatter.',
    accent: '#06b6d4',
    requiresBeforeAfter: false,
    bands: [
      { key: 'band', label: 'VV Band', hint: 'Usually band 1', default: 1 }
    ],
    metaHints: ['vessel_count', 'mean_backscatter_db', 'water_mask_pct']
  },
  {
    id: 'cloud-segment',
    name: 'Cloud Segmentation',
    version: 'unet-v0.9',
    description: 'U-Net semantic segmentation of cloud cover across multispectral optical bands.',
    accent: '#9ca3af',
    requiresBeforeAfter: false,
    bands: [
      { key: 'blueBand', label: 'Blue', hint: 'Sentinel-2 B2', default: 2 },
      { key: 'redBand', label: 'Red', hint: 'Sentinel-2 B4', default: 4 },
      { key: 'nirBand', label: 'NIR', hint: 'Sentinel-2 B8', default: 8 }
    ],
    metaHints: ['cloud_cover_pct', 'clear_pct', 'thin_cirrus_pct']
  },
  {
    id: 'thermal-anomaly',
    name: 'Thermal Anomaly',
    version: 'tir-v1.0',
    description: 'Hot spot detection on thermal infrared bands. Flags active fires and industrial heat sources.',
    accent: '#ef4444',
    requiresBeforeAfter: false,
    bands: [
      { key: 'tirBand', label: 'TIR Band', hint: 'Landsat B10 / MODIS', default: 10 }
    ],
    metaHints: ['mean_brightness_k', 'max_brightness_k', 'hot_pixel_count']
  },
  {
    id: 'change-detection',
    name: 'Change Detection',
    version: 'siamese-v0.7',
    description: 'Siamese network differencing two epochs of the same AOI. Highlights new construction, deforestation, or shoreline shift.',
    accent: '#f97316',
    requiresBeforeAfter: true,
    bands: [
      { key: 'band', label: 'Analysis Band', hint: 'Shared band index', default: 1 }
    ],
    metaHints: ['changed_pixel_count', 'change_area_km2', 'mean_delta']
  }
]

export function getCatalogEntry(id: MlModelId): ModelCatalogEntry {
  const entry = MODEL_CATALOG.find(m => m.id === id)
  if (!entry) throw new Error(`Unknown ML model id: ${id}`)
  return entry
}

export function confidenceColor(confidence: number): string {
  if (confidence < 0.4) return '#ef4444'
  if (confidence < 0.7) return '#f59e0b'
  return '#22c55e'
}

export function classColor(cls: string): string {
  const key = cls.toLowerCase()
  if (key.includes('ship') || key.includes('vessel')) return '#06b6d4'
  if (key.includes('cloud')) return '#9ca3af'
  if (key.includes('fire') || key.includes('thermal') || key.includes('hot')) return '#ef4444'
  if (key.includes('change')) return '#f97316'
  return '#06b6d4'
}

export function truncateUrl(url: string, max = 38): string {
  if (url.length <= max) return url
  return url.slice(0, max / 2 - 1) + '...' + url.slice(-max / 2 + 2)
}

export function formatBBox(bbox: [number, number, number, number] | null | undefined): string {
  if (!bbox) return '-'
  return `[${bbox[0]}, ${bbox[1]}, ${bbox[2]}, ${bbox[3]}]`
}
