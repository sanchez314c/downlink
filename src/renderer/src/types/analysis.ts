export interface SpectralIndex {
  id: string
  name: string
  formula: string
  description: string
  bands: Record<string, number>
  valueRange: [number, number]
}

export const SPECTRAL_INDICES: SpectralIndex[] = [
  { id: 'ndvi', name: 'NDVI', formula: '(B8 - B4) / (B8 + B4)', description: 'Vegetation health and density', bands: { NIR: 8, Red: 4 }, valueRange: [-1, 1] },
  { id: 'ndwi', name: 'NDWI', formula: '(B3 - B8) / (B3 + B8)', description: 'Water body detection', bands: { Green: 3, NIR: 8 }, valueRange: [-1, 1] },
  { id: 'ndbi', name: 'NDBI', formula: '(B11 - B8) / (B11 + B8)', description: 'Built-up area detection', bands: { SWIR1: 11, NIR: 8 }, valueRange: [-1, 1] },
  { id: 'savi', name: 'SAVI', formula: '1.5 * (B8 - B4) / (B8 + B4 + 0.5)', description: 'Soil-adjusted vegetation', bands: { NIR: 8, Red: 4 }, valueRange: [-1, 1] },
  { id: 'evi', name: 'EVI', formula: '2.5 * (B8 - B4) / (B8 + 6*B4 - 7.5*B2 + 1)', description: 'Enhanced vegetation', bands: { NIR: 8, Red: 4, Blue: 2 }, valueRange: [-1, 1] },
  { id: 'mndwi', name: 'MNDWI', formula: '(B3 - B11) / (B3 + B11)', description: 'Modified water detection', bands: { Green: 3, SWIR1: 11 }, valueRange: [-1, 1] },
  { id: 'nbr', name: 'NBR', formula: '(B8 - B12) / (B8 + B12)', description: 'Burn severity ratio', bands: { NIR: 8, SWIR2: 12 }, valueRange: [-1, 1] },
  { id: 'bsi', name: 'BSI', formula: '((B11 + B4) - (B8 + B2)) / ((B11 + B4) + (B8 + B2))', description: 'Bare soil detection', bands: { SWIR1: 11, Red: 4, NIR: 8, Blue: 2 }, valueRange: [-1, 1] },
]

export interface AnalysisResult {
  width: number
  height: number
  data: Float32Array
  bbox: [number, number, number, number]
  stats: ResultStats
  noDataValue: number
}

export interface ResultStats {
  min: number
  max: number
  mean: number
  stddev: number
  validPixels: number
  totalPixels: number
}

export interface HistogramData {
  bins: number[]
  counts: number[]
  binWidth: number
  min: number
  max: number
}

export interface ZonalStats {
  mean: number
  min: number
  max: number
  stddev: number
  count: number
  area: number
}

export interface AnalysisSession {
  id: number
  name: string
  stacItemId: string | null
  sourcePath: string | null
  indexType: string | null
  bandExpression: string | null
  colormap: string
  resultStats: string | null
  createdAt: number
}

export type ColormapName = 'viridis' | 'inferno' | 'magma' | 'plasma' | 'RdYlGn' | 'coolwarm'

export const COLORMAPS: { name: ColormapName; label: string }[] = [
  { name: 'viridis', label: 'Viridis' },
  { name: 'inferno', label: 'Inferno' },
  { name: 'magma', label: 'Magma' },
  { name: 'plasma', label: 'Plasma' },
  { name: 'RdYlGn', label: 'Red-Yellow-Green' },
  { name: 'coolwarm', label: 'Cool-Warm' },
]
