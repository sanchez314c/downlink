export interface CogMetadata {
  url: string
  width: number
  height: number
  bandCount: number
  dataType: string
  noDataValue: number | null
  bbox: [number, number, number, number]
  crs: string
  overviewCount: number
}

export interface BandStats {
  band: number
  min: number
  max: number
  mean: number
  stddev: number
}

export interface BandConfig {
  red: number
  green: number
  blue: number
}

export interface StretchConfig {
  type: 'linear' | 'percentile' | 'histogram'
  min?: number
  max?: number
  percentileLow?: number
  percentileHigh?: number
}

export interface ImageryLayer {
  id: string
  name: string
  url: string
  metadata: CogMetadata | null
  bandConfig: BandConfig
  stretch: StretchConfig
  opacity: number
  visible: boolean
  stacItemId?: string
}

export type DownloadStatus = 'pending' | 'downloading' | 'paused' | 'completed' | 'failed' | 'cancelled'

export interface DownloadJob {
  id: number
  stacItemId: string
  assetKey: string
  url: string
  localPath: string | null
  fileSize: number | null
  status: DownloadStatus
  progress: number
  error: string | null
  createdAt: number
  completedAt: number | null
}

export interface BandPreset {
  name: string
  label: string
  bands: BandConfig
  description: string
}

export const BAND_PRESETS: BandPreset[] = [
  { name: 'trueColor', label: 'True Color', bands: { red: 4, green: 3, blue: 2 }, description: 'Natural colors (B4, B3, B2)' },
  { name: 'falseColor', label: 'False Color', bands: { red: 8, green: 4, blue: 3 }, description: 'Vegetation in red (B8, B4, B3)' },
  { name: 'swir', label: 'SWIR', bands: { red: 12, green: 8, blue: 4 }, description: 'Geology & moisture (B12, B8, B4)' },
  { name: 'agriculture', label: 'Agriculture', bands: { red: 11, green: 8, blue: 2 }, description: 'Crop health (B11, B8, B2)' },
  { name: 'urban', label: 'Urban', bands: { red: 12, green: 11, blue: 4 }, description: 'Built areas (B12, B11, B4)' },
]
