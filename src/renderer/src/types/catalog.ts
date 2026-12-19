export interface BBox {
  west: number
  south: number
  east: number
  north: number
}

export interface DateRange {
  start: string
  end: string
}

export interface StacProvider {
  id: string
  name: string
  url: string
  status: 'connected' | 'error' | 'unknown'
}

export interface StacCollection {
  id: string
  title: string
  description: string
  provider: string
  extent: {
    spatial: { bbox: number[][] }
    temporal: { interval: (string | null)[][] }
  }
}

export interface StacAsset {
  href: string
  type: string
  title?: string
  roles?: string[]
  'eo:bands'?: Array<{ name: string; common_name?: string; center_wavelength?: number }>
}

// Local Geometry types — avoids relying on @types/geojson namespace exports
// which differ across versions. We only need the structural shape.
export type Geometry = {
  type: string
  coordinates: number | number[] | number[][] | number[][][]
  [key: string]: unknown
}

export interface StacItem {
  id: string
  collection: string
  provider: string
  geometry: Geometry
  bbox: number[]
  properties: {
    datetime: string
    'eo:cloud_cover'?: number
    'view:sun_elevation'?: number
    platform?: string
    instruments?: string[]
    [key: string]: unknown
  }
  assets: Record<string, StacAsset>
}

export interface StacSearchParams {
  provider: string
  collections?: string[]
  bbox?: BBox
  datetime?: DateRange
  maxCloudCover?: number
  query?: string
  limit?: number
  nextToken?: string
}

export interface StacSearchResult {
  items: StacItem[]
  totalMatched?: number
  nextToken?: string
}

export interface StacSearchRecord {
  id: number
  provider: string
  collection: string | null
  bbox: string | null
  datetime_range: string | null
  query_params: string | null
  result_count: number | null
  created_at: number
}
