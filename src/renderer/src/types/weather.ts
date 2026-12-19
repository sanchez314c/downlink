export type GibsCategory = 'atmosphere' | 'ocean' | 'land' | 'cryosphere' | 'fires'

export interface GibsLayer {
  id: string
  title: string
  category: GibsCategory
  startDate?: string
  endDate?: string
  format: 'png' | 'jpeg'
  tileMatrixSet: string
  resolution: string
  description?: string
}

export interface FireHotspot {
  latitude: number
  longitude: number
  brightness: number
  scan: number
  track: number
  acq_date: string
  acq_time: string
  satellite: string
  instrument: string
  confidence: 'low' | 'nominal' | 'high'
  frp: number
}

export interface FireAlertZone {
  id: number
  name: string
  bbox: string
  active: boolean
  lastChecked: number | null
  createdAt: number
}

export interface WeatherLayerState {
  layerId: string
  opacity: number
  visible: boolean
  date: string
}
