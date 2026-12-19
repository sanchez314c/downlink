import { getDb } from '../db/index.js'

interface GibsLayerDef {
  id: string
  title: string
  category: string
  format: 'png' | 'jpeg'
  tileMatrixSet: string
  resolution: string
  startDate?: string
  description?: string
}

const GIBS_LAYERS: GibsLayerDef[] = [
  { id: 'MODIS_Terra_CorrectedReflectance_TrueColor', title: 'MODIS True Color (Terra)', category: 'Land', format: 'jpeg', tileMatrixSet: '250m', resolution: '250m', startDate: '2000-02-24', description: 'Daily true color composite from Terra MODIS' },
  { id: 'MODIS_Aqua_CorrectedReflectance_TrueColor', title: 'MODIS True Color (Aqua)', category: 'Land', format: 'jpeg', tileMatrixSet: '250m', resolution: '250m', startDate: '2002-07-04', description: 'Daily true color composite from Aqua MODIS' },
  { id: 'VIIRS_SNPP_CorrectedReflectance_TrueColor', title: 'VIIRS True Color (Suomi NPP)', category: 'Land', format: 'jpeg', tileMatrixSet: '250m', resolution: '250m', startDate: '2015-11-24' },
  { id: 'VIIRS_NOAA20_CorrectedReflectance_TrueColor', title: 'VIIRS True Color (NOAA-20)', category: 'Land', format: 'jpeg', tileMatrixSet: '250m', resolution: '250m', startDate: '2018-01-01' },
  { id: 'VIIRS_NOAA21_CorrectedReflectance_TrueColor', title: 'VIIRS True Color (NOAA-21)', category: 'Land', format: 'jpeg', tileMatrixSet: '250m', resolution: '250m', startDate: '2023-02-07' },
  { id: 'MODIS_Terra_CorrectedReflectance_Bands721', title: 'MODIS False Color (7-2-1)', category: 'Land', format: 'jpeg', tileMatrixSet: '500m', resolution: '500m', startDate: '2000-02-24', description: 'Land/cloud/aerosol false color' },
  { id: 'MODIS_Terra_CorrectedReflectance_Bands367', title: 'MODIS False Color (3-6-7)', category: 'Land', format: 'jpeg', tileMatrixSet: '500m', resolution: '500m', startDate: '2000-02-24' },
  { id: 'MODIS_Terra_Cloud_Top_Temp_Day', title: 'Cloud Top Temperature (Day)', category: 'Atmosphere', format: 'png', tileMatrixSet: '2km', resolution: '2km', startDate: '2000-02-24', description: 'Daytime cloud top temperature from Terra MODIS' },
  { id: 'MODIS_Terra_Cloud_Top_Height_Day', title: 'Cloud Top Height (Day)', category: 'Atmosphere', format: 'png', tileMatrixSet: '2km', resolution: '2km', startDate: '2000-02-24' },
  { id: 'MODIS_Combined_MAIAC_L2G_AerosolOpticalDepth', title: 'Aerosol Optical Depth', category: 'Atmosphere', format: 'png', tileMatrixSet: '1km', resolution: '1km', startDate: '2000-02-24', description: 'Combined Terra+Aqua aerosol optical depth' },
  { id: 'MODIS_Terra_Aerosol_Optical_Depth_3km', title: 'Aerosol Optical Depth (3km)', category: 'Atmosphere', format: 'png', tileMatrixSet: '2km', resolution: '3km' },
  { id: 'MODIS_Terra_Cloud_Fraction_Day', title: 'Cloud Fraction (Day)', category: 'Atmosphere', format: 'png', tileMatrixSet: '2km', resolution: '2km', description: 'Fraction of pixels covered by cloud' },
  { id: 'MODIS_Terra_Cloud_Fraction_Night', title: 'Cloud Fraction (Night)', category: 'Atmosphere', format: 'png', tileMatrixSet: '2km', resolution: '2km' },
  { id: 'GHRSST_L4_MUR_Sea_Surface_Temperature', title: 'Sea Surface Temperature (MUR)', category: 'Ocean', format: 'png', tileMatrixSet: '1km', resolution: '1km', startDate: '2002-06-01', description: 'Multi-scale ultra-high resolution SST' },
  { id: 'MODIS_Terra_Sea_Ice', title: 'Sea Ice Extent (Terra)', category: 'Cryosphere', format: 'png', tileMatrixSet: '1km', resolution: '1km', description: 'Daily sea ice extent from MODIS' },
  { id: 'MODIS_Aqua_Sea_Ice', title: 'Sea Ice Extent (Aqua)', category: 'Cryosphere', format: 'png', tileMatrixSet: '1km', resolution: '1km' },
  { id: 'MODIS_Terra_Snow_Cover', title: 'Snow Cover (Terra)', category: 'Cryosphere', format: 'png', tileMatrixSet: '500m', resolution: '500m', description: 'Daily fractional snow cover' },
  { id: 'MODIS_Terra_NDVI_8Day', title: 'NDVI 8-Day (Terra)', category: 'Land', format: 'png', tileMatrixSet: '250m', resolution: '250m', description: 'Normalized difference vegetation index, 8-day composite' },
  { id: 'MODIS_Terra_EVI_8Day', title: 'EVI 8-Day (Terra)', category: 'Land', format: 'png', tileMatrixSet: '250m', resolution: '250m' },
  { id: 'MODIS_Terra_Land_Surface_Temp_Day', title: 'Land Surface Temp (Day)', category: 'Land', format: 'png', tileMatrixSet: '1km', resolution: '1km', description: 'Daytime land surface temperature' },
  { id: 'MODIS_Terra_Land_Surface_Temp_Night', title: 'Land Surface Temp (Night)', category: 'Land', format: 'png', tileMatrixSet: '1km', resolution: '1km' },
  { id: 'MODIS_Terra_Thermal_Anomalies_Day', title: 'Thermal Anomalies (Day)', category: 'Fires', format: 'png', tileMatrixSet: '1km', resolution: '1km', description: 'Active fire / thermal anomaly detections' },
  { id: 'MODIS_Terra_Thermal_Anomalies_Night', title: 'Thermal Anomalies (Night)', category: 'Fires', format: 'png', tileMatrixSet: '1km', resolution: '1km' },
  { id: 'MODIS_Aqua_Thermal_Anomalies_Day', title: 'Thermal Anomalies Aqua (Day)', category: 'Fires', format: 'png', tileMatrixSet: '1km', resolution: '1km' },
  { id: 'VIIRS_SNPP_Thermal_Anomalies_375m_Day', title: 'VIIRS Fire (375m Day)', category: 'Fires', format: 'png', tileMatrixSet: '375m', resolution: '375m' },
  { id: 'VIIRS_SNPP_Thermal_Anomalies_375m_Night', title: 'VIIRS Fire (375m Night)', category: 'Fires', format: 'png', tileMatrixSet: '375m', resolution: '375m' },
  { id: 'VIIRS_SNPP_DayNightBand_ENCC', title: 'Night Lights (VIIRS DNB)', category: 'Land', format: 'png', tileMatrixSet: '500m', resolution: '500m', description: 'Day-night band enhanced near-constant contrast' },
  { id: 'MODIS_Terra_Chlorophyll_A', title: 'Chlorophyll-a (Terra)', category: 'Ocean', format: 'png', tileMatrixSet: '1km', resolution: '1km', description: 'Ocean chlorophyll-a concentration' },
  { id: 'MODIS_Aqua_Chlorophyll_A', title: 'Chlorophyll-a (Aqua)', category: 'Ocean', format: 'png', tileMatrixSet: '1km', resolution: '1km' },
  { id: 'IMERG_Precipitation_Rate', title: 'Precipitation Rate (IMERG)', category: 'Atmosphere', format: 'png', tileMatrixSet: '2km', resolution: '10km', description: 'Half-hourly precipitation rate estimate' },
  { id: 'MODIS_Water_Mask', title: 'Water Mask', category: 'Land', format: 'png', tileMatrixSet: '250m', resolution: '250m', description: 'Static land/water classification' },
  { id: 'AMSRE_Sea_Ice_Concentration_12km', title: 'Sea Ice Concentration', category: 'Cryosphere', format: 'png', tileMatrixSet: '2km', resolution: '12km' },
  { id: 'MEaSUREs_Daily_Landscape_Freeze_Thaw', title: 'Freeze/Thaw State', category: 'Cryosphere', format: 'png', tileMatrixSet: '2km', resolution: '25km' },
  { id: 'MODIS_Terra_Brightness_Temp_Band31_Day', title: 'Brightness Temp Band 31 (Day)', category: 'Atmosphere', format: 'png', tileMatrixSet: '1km', resolution: '1km' },
  { id: 'MODIS_Terra_Water_Vapor_5km_Day', title: 'Water Vapor (Day)', category: 'Atmosphere', format: 'png', tileMatrixSet: '2km', resolution: '5km' },
]

const TILE_MATRIX_SETS: Record<string, string> = {
  '250m': 'EPSG4326_250m',
  '500m': 'EPSG4326_500m',
  '1km': 'EPSG4326_1km',
  '2km': 'EPSG4326_2km',
  '375m': 'EPSG4326_375m',
}

export function getGibsLayers() {
  return GIBS_LAYERS.map(l => ({
    ...l,
    tileMatrixSet: TILE_MATRIX_SETS[l.tileMatrixSet] || l.tileMatrixSet,
  }))
}

export function getGibsLayerUrl(layerId: string, date: string) {
  const layer = GIBS_LAYERS.find(l => l.id === layerId)
  if (!layer) throw new Error(`Unknown GIBS layer: ${layerId}`)

  const tms = TILE_MATRIX_SETS[layer.tileMatrixSet] || layer.tileMatrixSet
  return `https://gibs.earthdata.nasa.gov/wmts/epsg4326/best/${layerId}/default/${date}/${tms}/{z}/{y}/{x}.${layer.format}`
}

export function toggleFavoriteLayer(layerId: string, title: string) {
  const db = getDb()
  const existing = db.prepare('SELECT layer_id FROM weather_favorites WHERE layer_id = ?').get(layerId)
  if (existing) {
    db.prepare('DELETE FROM weather_favorites WHERE layer_id = ?').run(layerId)
    return false
  }
  db.prepare('INSERT INTO weather_favorites (layer_id, title) VALUES (?, ?)').run(layerId, title)
  return true
}

export function getFavoriteGibsLayers() {
  const db = getDb()
  const favs = db.prepare('SELECT * FROM weather_favorites ORDER BY added_at DESC').all() as Array<{ layer_id: string; title: string; added_at: number }>
  return favs.map(f => {
    const layer = GIBS_LAYERS.find(l => l.id === f.layer_id)
    return { ...f, layer: layer || null }
  })
}
