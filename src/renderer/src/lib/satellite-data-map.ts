interface SatelliteDataSource {
  provider: string
  collections: string[]
  label: string
  dataType: string
  resolution?: string
  description: string
}

const SATELLITE_DATA: Record<string, SatelliteDataSource[]> = {
  'SENTINEL-2A': [
    { provider: 'earth-search', collections: ['sentinel-2-l2a', 'sentinel-2-c1-l2a'], label: 'Sentinel-2 L2A', dataType: 'Multispectral Imagery', resolution: '10-60m', description: '13-band optical imagery, atmospherically corrected' },
  ],
  'SENTINEL-2B': [
    { provider: 'earth-search', collections: ['sentinel-2-l2a', 'sentinel-2-c1-l2a'], label: 'Sentinel-2 L2A', dataType: 'Multispectral Imagery', resolution: '10-60m', description: '13-band optical imagery, atmospherically corrected' },
  ],
  'SENTINEL-1A': [
    { provider: 'earth-search', collections: ['sentinel-1-grd'], label: 'Sentinel-1 GRD', dataType: 'SAR Radar', resolution: '10m', description: 'C-band synthetic aperture radar, ground range detected' },
  ],
  'SENTINEL-1B': [
    { provider: 'earth-search', collections: ['sentinel-1-grd'], label: 'Sentinel-1 GRD', dataType: 'SAR Radar', resolution: '10m', description: 'C-band synthetic aperture radar, ground range detected' },
  ],
  'LANDSAT 9': [
    { provider: 'earth-search', collections: ['landsat-c2-l2'], label: 'Landsat C2 L2', dataType: 'Multispectral Imagery', resolution: '30m', description: '11-band optical/thermal imagery' },
  ],
  'LANDSAT 8': [
    { provider: 'earth-search', collections: ['landsat-c2-l2'], label: 'Landsat C2 L2', dataType: 'Multispectral Imagery', resolution: '30m', description: '11-band optical/thermal imagery' },
  ],
  'TERRA': [
    { provider: 'cmr-stac', collections: ['MODIS'], label: 'MODIS Terra', dataType: 'Multispectral', resolution: '250m-1km', description: '36-band moderate resolution imaging. Land, ocean, atmosphere.' },
  ],
  'AQUA': [
    { provider: 'cmr-stac', collections: ['MODIS'], label: 'MODIS Aqua', dataType: 'Multispectral', resolution: '250m-1km', description: '36-band moderate resolution imaging. Ocean color, SST, atmosphere.' },
  ],
  'SUOMI NPP': [
    { provider: 'cmr-stac', collections: ['VIIRS'], label: 'VIIRS', dataType: 'Multispectral', resolution: '375m-750m', description: 'Visible/infrared imaging radiometer. Day/night band, fires.' },
  ],
  'NOAA 20 (JPSS-1)': [
    { provider: 'cmr-stac', collections: ['VIIRS'], label: 'VIIRS', dataType: 'Multispectral', resolution: '375m-750m', description: 'Visible/infrared imaging. Successor to MODIS.' },
  ],
  'NOAA 21 (JPSS-2)': [
    { provider: 'cmr-stac', collections: ['VIIRS'], label: 'VIIRS', dataType: 'Multispectral', resolution: '375m-750m', description: 'Latest JPSS visible/infrared imaging.' },
  ],
  'ICESAT-2': [
    { provider: 'cmr-stac', collections: [], label: 'ICESat-2', dataType: 'Lidar Altimetry', resolution: 'Point', description: 'Photon-counting laser altimeter. Ice sheet, vegetation height, ocean.' },
  ],
  'GPM-CORE': [
    { provider: 'cmr-stac', collections: [], label: 'GPM', dataType: 'Precipitation Radar', resolution: '5km', description: 'Global precipitation measurement. Dual-frequency radar + microwave.' },
  ],
  'ALOS-2': [
    { provider: 'cmr-stac', collections: [], label: 'PALSAR-2', dataType: 'SAR Radar', resolution: '3-100m', description: 'L-band synthetic aperture radar. Forest, disaster monitoring.' },
  ],
  'GOES 16': [
    { provider: 'cmr-stac', collections: [], label: 'GOES-East ABI', dataType: 'Geostationary Imagery', resolution: '0.5-2km', description: '16-band imager. Weather, lightning, fire. Real-time every 5-15 min.' },
  ],
  'GOES 18': [
    { provider: 'cmr-stac', collections: [], label: 'GOES-West ABI', dataType: 'Geostationary Imagery', resolution: '0.5-2km', description: '16-band imager. Pacific/western hemisphere weather.' },
  ],
  'CLOUDSAT': [
    { provider: 'cmr-stac', collections: [], label: 'CloudSat CPR', dataType: 'Cloud Radar', resolution: '1.4km', description: '94 GHz cloud profiling radar. Vertical cloud structure.' },
  ],
  'ISS (ZARYA)': [
    { provider: 'cmr-stac', collections: [], label: 'ISS Instruments', dataType: 'Various', description: 'Multiple Earth-observing instruments. ECOSTRESS (thermal), OCO-3 (CO2), DESIS (hyperspectral).' },
  ],
}

const NAME_ALIASES: Record<string, string> = {
  'SENTINEL-2A': 'SENTINEL-2A',
  'SENTINEL-2B': 'SENTINEL-2B',
  'SENTINEL 2A': 'SENTINEL-2A',
  'SENTINEL 2B': 'SENTINEL-2B',
  'SENTINEL-1A': 'SENTINEL-1A',
  'SENTINEL-1B': 'SENTINEL-1B',
  'LANDSAT-9': 'LANDSAT 9',
  'L9': 'LANDSAT 9',
  'LANDSAT-8': 'LANDSAT 8',
  'L8': 'LANDSAT 8',
  'TERRA (EOS AM-1)': 'TERRA',
  'AQUA (EOS PM-1)': 'AQUA',
  'NPP': 'SUOMI NPP',
  'JPSS-1': 'NOAA 20 (JPSS-1)',
  'JPSS-2': 'NOAA 21 (JPSS-2)',
  'ICESAT-2 (43613)': 'ICESAT-2',
  'GPM': 'GPM-CORE',
  'GOES-16': 'GOES 16',
  'GOES-18': 'GOES 18',
  'ISS': 'ISS (ZARYA)',
  'ZARYA': 'ISS (ZARYA)',
}

export function getSatelliteDataSources(satName: string): SatelliteDataSource[] {
  const upper = satName.toUpperCase().trim()
  const key = NAME_ALIASES[upper] ?? upper
  return SATELLITE_DATA[key] ?? []
}

export function hasDownloadableData(satName: string): boolean {
  return getSatelliteDataSources(satName).length > 0
}

export type { SatelliteDataSource }
