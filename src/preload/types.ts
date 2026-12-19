export interface SatelliteRecord {
  norad_id: number
  name: string
  intl_designator: string | null
  category: string
  tle_line1: string
  tle_line2: string
  epoch_ms: number | null
  period_min: number | null
  inclination: number | null
  eccentricity: number | null
}

export interface PositionData {
  noradId: number
  lat: number
  lon: number
  alt: number
  velocity: number
}

export interface PassRecord {
  aos: number
  los: number
  maxElevation: number
  azimuthAos: number
  azimuthLos: number
  duration: number
  isVisible: boolean
}

export interface ObserverLocation {
  lat: number
  lon: number
  alt: number
}

export interface CategoryCount {
  category: string
  count: number
}

export interface UpcomingPass extends PassRecord {
  noradId: number
  name: string
}

export interface TrackingApi {
  loadTLEs(): Promise<number>
  getSatellites(category?: string): Promise<SatelliteRecord[]>
  searchSatellites(query: string): Promise<SatelliteRecord[]>
  getSatelliteById(noradId: number): Promise<SatelliteRecord | null>
  toggleFavorite(noradId: number): Promise<boolean>
  getFavorites(): Promise<number[]>
  getCategories(): Promise<CategoryCount[]>
  onPositionUpdate(callback: (positions: PositionData[]) => void): () => void
}

export interface PassesApi {
  predict(noradId: number, observer: ObserverLocation, days: number): Promise<PassRecord[]>
  getUpcoming(observer: ObserverLocation): Promise<UpcomingPass[]>
}

export interface SettingsApi {
  get(key: string): Promise<unknown>
  set(key: string, value: unknown): Promise<void>
  getAll(): Promise<Record<string, unknown>>
  getObserverLocation(): Promise<ObserverLocation | null>
  setObserverLocation(loc: ObserverLocation): Promise<void>
}

export interface WindowApi {
  minimize(): void
  maximize(): void
  close(): void
  isMaximized(): Promise<boolean>
  onMaximizeChange(callback: (maximized: boolean) => void): () => void
}

// --- Catalog types ---

export interface StacSearchParams {
  provider: string
  collections?: string[]
  bbox?: { west: number; south: number; east: number; north: number }
  datetime?: { start: string; end: string }
  maxCloudCover?: number
  query?: string
  limit?: number
  nextToken?: string
}

export interface StacItemRecord {
  id: string
  collection: string
  provider: string
  geometry: string
  properties: string
  assets: string
  bbox: string | null
  datetime_ms: number | null
  cloud_cover: number | null
}

export interface StacSearchResultRecord {
  items: StacItemRecord[]
  totalMatched?: number
  nextToken?: string
}

export interface StacCollectionRecord {
  id: string
  title: string
  description: string
  provider: string
}

export interface StacProviderRecord {
  id: string
  name: string
  url: string
  status: 'connected' | 'error' | 'unknown'
}

export interface CatalogApi {
  search(params: StacSearchParams): Promise<StacSearchResultRecord>
  getItem(provider: string, itemId: string): Promise<StacItemRecord | null>
  getCollections(provider: string): Promise<StacCollectionRecord[]>
  getProviders(): Promise<StacProviderRecord[]>
  getSearchHistory(): Promise<unknown[]>
  clearCache(): Promise<void>
}

// --- Imagery types ---

export interface CogMetadataRecord {
  url: string
  width: number
  height: number
  bandCount: number
  dataType: string
  noDataValue: number | null
  bbox: [number, number, number, number]
  crs: string
}

export interface BandStatsRecord {
  band: number
  min: number
  max: number
  mean: number
  stddev: number
}

export type DownloadStatus = 'pending' | 'downloading' | 'paused' | 'completed' | 'failed' | 'cancelled'

export interface DownloadJobRecord {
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

export interface ImageryApi {
  loadCog(url: string): Promise<CogMetadataRecord>
  readTile(url: string, bands: number[], window?: { x: number; y: number; w: number; h: number }): Promise<ArrayBuffer>
  getBandStats(url: string, bands: number[]): Promise<BandStatsRecord[]>
  getThumbnail(url: string): Promise<string>
  download(stacItemId: string, assetKey: string, url: string): Promise<number>
  getDownloads(): Promise<DownloadJobRecord[]>
  cancelDownload(jobId: number): Promise<void>
  getLocalFiles(): Promise<string[]>
  onDownloadProgress(callback: (job: DownloadJobRecord) => void): () => void
}

// --- Analysis types ---

export interface AnalysisResultRecord {
  width: number
  height: number
  data: ArrayBuffer
  bbox: [number, number, number, number]
  stats: { min: number; max: number; mean: number; stddev: number; validPixels: number; totalPixels: number }
  noDataValue: number
}

export interface HistogramRecord {
  bins: number[]
  counts: number[]
  binWidth: number
  min: number
  max: number
}

export interface ZonalStatsRecord {
  mean: number
  min: number
  max: number
  stddev: number
  count: number
  area: number
}

export interface SpectralIndexRecord {
  id: string
  name: string
  formula: string
  description: string
  bands: Record<string, number>
  valueRange: [number, number]
}

export interface AnalysisSessionRecord {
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

export interface AnalysisApi {
  computeIndex(cogUrl: string, indexId: string): Promise<AnalysisResultRecord>
  computeExpression(cogUrl: string, expression: string): Promise<AnalysisResultRecord>
  getHistogram(cogUrl: string, band: number): Promise<HistogramRecord>
  getZonalStats(cogUrl: string, band: number, geometry: string): Promise<ZonalStatsRecord>
  listIndices(): Promise<SpectralIndexRecord[]>
  saveSession(session: Omit<AnalysisSessionRecord, 'id' | 'createdAt'>): Promise<number>
  getSessions(): Promise<AnalysisSessionRecord[]>
  exportResult(format: 'geotiff' | 'png' | 'csv', data: ArrayBuffer, metadata: unknown): Promise<string>
}

// --- Weather types ---

export interface GibsLayerRecord {
  id: string
  title: string
  category: string
  startDate?: string
  endDate?: string
  format: string
  tileMatrixSet: string
  resolution: string
  description?: string
}

export interface FireHotspotRecord {
  latitude: number
  longitude: number
  brightness: number
  scan: number
  track: number
  acq_date: string
  acq_time: string
  satellite: string
  instrument: string
  confidence: string
  frp: number
}

export interface FireAlertZoneRecord {
  id: number
  name: string
  bbox: string
  active: boolean
  lastChecked: number | null
  createdAt: number
}

export interface WeatherApi {
  getGibsLayers(): Promise<GibsLayerRecord[]>
  getGibsLayerUrl(layerId: string, date: string): Promise<string>
  getFireHotspots(bbox: string, days: number, source?: string): Promise<FireHotspotRecord[]>
  getAlertZones(): Promise<FireAlertZoneRecord[]>
  addAlertZone(name: string, bbox: string): Promise<number>
  removeAlertZone(zoneId: number): Promise<void>
  toggleFavoriteLayer(layerId: string, title: string): Promise<boolean>
  getFavorites(): Promise<GibsLayerRecord[]>
}

// --- Telemetry (SatNOGS) types ---

export interface TelemetryObservationRecord {
  id: number
  norad_id: number
  sat_name: string | null
  station_id: number
  station_name: string | null
  station_lat: number | null
  station_lon: number | null
  start_ts: number
  end_ts: number | null
  status: string
  vetted_status: string
  observation_text: string | null
  waterfall_url: string | null
  demod_data_url: string | null
  payload: string | null
}

export interface TelemetrySatelliteRecord {
  norad_id: number
  name: string
  names: string
  status: string
  launched: string | null
  deployed: string | null
  decayed: string | null
  telemetries: string[]
}

export interface TelemetryStationRecord {
  id: number
  name: string
  lat: number
  lng: number
  altitude: number
  min_horizon: number
  antenna: string[]
  status: string
  last_seen: number | null
  owner: string | null
}

export interface TelemetryPacketRecord {
  id: number
  norad_id: number
  telemetry: string
  timestamp: number
  station: { id: number; name: string; lat: number; lng: number }
  observation_id: number
}

export interface TelemetryApi {
  getRecentObservations(limit?: number, noradId?: number): Promise<TelemetryObservationRecord[]>
  getObservationDetail(obsId: number): Promise<TelemetryObservationRecord | null>
  getObservableSatellites(): Promise<TelemetrySatelliteRecord[]>
  getStations(known?: boolean): Promise<TelemetryStationRecord[]>
  getTelemetry(noradId: number, limit?: number): Promise<TelemetryPacketRecord[]>
  getCached(noradId?: number, limit?: number): Promise<TelemetryObservationRecord[]>
}

// --- Maritime (AIS) types ---

export interface AisVesselRecord {
  mmsi: number
  imo: number | null
  name: string | null
  callsign: string | null
  ship_type: number | null
  lat: number
  lon: number
  course: number | null
  heading: number | null
  speed: number | null
  nav_status: number | null
  destination: string | null
  eta: string | null
  length: number | null
  width: number | null
  draught: number | null
  last_ts: number
}

export interface AisDensityRecord {
  grid_lat: number
  grid_lon: number
  count: number
  avg_speed: number
}

export interface MaritimeApi {
  getVessels(bbox?: { west: number; south: number; east: number; north: number }): Promise<{ vessels: AisVesselRecord[]; source: 'aishub' | 'simulated' }>
  getCached(bbox?: { west: number; south: number; east: number; north: number }, shipType?: number, minSpeed?: number): Promise<AisVesselRecord[]>
  getHistory(mmsi: number, limit?: number): Promise<Array<{ lat: number; lon: number; course: number | null; speed: number | null; ts: number }>>
  getDensity(gridSize?: number): Promise<AisDensityRecord[]>
  shipTypeLabel(code: number): Promise<string>
}

// --- Aviation (OpenSky ADS-B) types ---

export interface AircraftRecord {
  icao: string
  callsign: string | null
  origin_country: string
  lat: number
  lon: number
  baro_altitude: number | null
  geo_altitude: number | null
  velocity: number | null
  heading: number | null
  vertical_rate: number | null
  on_ground: boolean
  squawk: string | null
  spi: boolean
  position_source: number
  last_ts: number
}

export interface AviationApi {
  getAll(bbox?: { south: number; west: number; north: number; east: number }): Promise<{ aircraft: AircraftRecord[]; source: 'opensky' | 'cache' }>
  getCached(): Promise<AircraftRecord[]>
  getTrack(icao: string, time?: number): Promise<Array<{ lat: number; lon: number; alt: number | null; ts: number; heading: number | null; velocity: number | null }>>
  getCountryStats(): Promise<Array<{ country: string; count: number; avg_alt: number }>>
}

// --- Seismic (USGS) types ---

export interface EarthquakeRecord {
  id: string
  magnitude: number
  magnitude_type: string | null
  place: string | null
  time: number
  updated: number | null
  url: string | null
  felt: number | null
  tsunami: boolean
  sig: number | null
  type: string | null
  title: string | null
  alert_level: string | null
  lat: number
  lon: number
  depth: number
}

export interface SeismicStatsRecord {
  total: number
  last24h: number
  lastHour: number
  largest24h: EarthquakeRecord | null
}

export interface SeismicApi {
  getFeed(level?: string, period?: string): Promise<EarthquakeRecord[]>
  query(params: { startTime: string; endTime: string; minMagnitude?: number; maxMagnitude?: number; bbox?: { south: number; west: number; north: number; east: number }; limit?: number }): Promise<EarthquakeRecord[]>
  getDetail(eventId: string): Promise<EarthquakeRecord | null>
  getCached(minMag?: number, since?: number, limit?: number): Promise<EarthquakeRecord[]>
  getStats(): Promise<SeismicStatsRecord>
  getSignificant(days?: number, minMag?: number): Promise<EarthquakeRecord[]>
}

// --- Sky (Space weather + Astronomy) types ---

export interface KpPointRecord { ts: number; kp: number; observed: number | null; predicted: number | null; noaa_scale: string | null }
export interface SolarFlareRecord { ts: number; class_level: string; flux: number; current: string; noaa_scale: string | null }
export interface CmeEventRecord { id: string; ts: number; note: string; type: string; speed: number | null; half_angle: number | null; is_halo: boolean; source_location: string | null; link: string }
export interface SolarWindRecord { ts: number; density: number | null; speed: number | null; temperature: number | null; bt: number | null; bz: number | null }
export interface SolarRegionRecord { id: string; label: string; lat: number; lon: number; area: number | null; mcintosh: string | null; spots: number | null; mag_class: string | null }
export interface SpaceWeatherEventRecord { id: number; type: string; severity: string | null; start_ts: number; end_ts: number | null; summary: string; source: string; url: string | null; region: string | null }
export interface NeoRecord { id: string; name: string; designation: string | null; diameter_min_m: number; diameter_max_m: number; hazardous: boolean; approach_ts: number; approach_dist_km: number; approach_dist_ld: number; approach_vel_kms: number; lat: number; lon: number }
export interface MeteorShowerRecord { id: string; name: string; peak_ts: number; start_ts: number; end_ts: number; zhr: number; radiant_ra: number; radiant_dec: number; parent_body: string | null }
export interface ExoplanetRecord { planet_name: string; host_name: string; ra_deg: number; dec_deg: number; discovery_method: string; period_days: number; transit_depth_pct: number; transit_duration_hrs: number; next_transit_ts: number; distance_pc: number; equilibrium_temp_k: number | null }
export interface AuroraForecastRecord { kp_now: number; kp_next_3h: number; kp_max_24h: number; aurora_oval_lat: number; severity: string | null; visibility_lat: number }

export interface SkyApi {
  getKp(): Promise<KpPointRecord[]>
  getFlares(days?: number): Promise<SolarFlareRecord[]>
  getCmes(days?: number): Promise<CmeEventRecord[]>
  getSolarWind(): Promise<SolarWindRecord[]>
  getRegions(): Promise<SolarRegionRecord[]>
  getAlerts(): Promise<SpaceWeatherEventRecord[]>
  getNEOs(days?: number): Promise<NeoRecord[]>
  getCachedNEOs(): Promise<NeoRecord[]>
  getMeteorShowers(): Promise<MeteorShowerRecord[]>
  getExoplanets(): Promise<ExoplanetRecord[]>
  getAurora(): Promise<AuroraForecastRecord>
}

// --- Mission Ops types ---

export interface MissionTaskRecord {
  id: number
  name: string
  norad_id: number | null
  aoi: string
  start_ts: number | null
  end_ts: number | null
  status: string
  priority: number
  constraints: string | null
  notes: string | null
  created_at: number
}

export interface CoverageWindowRecord {
  id: number
  norad_id: number
  sensor: string
  aoi: string
  aos_ts: number
  los_ts: number
  max_elevation: number
  off_nadir: number
  sun_elevation: number
  created_at: number
}

export interface LinkBudgetRecord {
  name: string
  norad_id: number | null
  band: string
  frequency_ghz: number
  tx_power_dbw: number
  tx_gain_dbi: number
  rx_gain_dbi: number
  bandwidth_hz: number
  system_temp_k: number
  range_km: number
  eirp_dbw: number
  fspl_db: number
  cno_dbhz: number
  cn0_required_dbhz: number
  margin_db: number
  data_rate_bps: number
  notes: string | null
}

export interface SensorFootprintRecord {
  norad_id: number
  ts: number
  lat: number
  lon: number
  alt_km: number
  swath_km: number
  footprint_points: Array<{ lat: number; lon: number }>
}

export interface MissionApi {
  getTasks(status?: string): Promise<MissionTaskRecord[]>
  createTask(input: Omit<MissionTaskRecord, 'id' | 'created_at'>): Promise<MissionTaskRecord>
  updateTask(id: number, patch: Partial<MissionTaskRecord>): Promise<void>
  deleteTask(id: number): Promise<void>
  computeCoverage(args: {
    tleLine1: string
    tleLine2: string
    noradId: number
    observer: { lat: number; lon: number; alt: number }
    days: number
    minElevation: number
    sensor?: string
    aoiLabel?: string
  }): Promise<CoverageWindowRecord[]>
  getCoverage(noradId?: number, future?: boolean): Promise<CoverageWindowRecord[]>
  computeLink(params: {
    name: string
    norad_id?: number
    band: string
    frequency_ghz: number
    tx_power_dbw: number
    tx_gain_dbi: number
    rx_gain_dbi: number
    bandwidth_hz: number
    system_temp_k: number
    range_km: number
    data_rate_bps: number
    required_eb_no_db?: number
    notes?: string
  }): Promise<LinkBudgetRecord>
  saveLink(result: LinkBudgetRecord): Promise<number>
  getSavedLinks(): Promise<Array<{ id: number; name: string; norad_id: number | null; band: string; margin_db: number; created_at: number }>>
  computeFootprint(params: {
    norad_id: number
    tleLine1: string
    tleLine2: string
    halfAngleDeg: number
    altitudeOffsetKm: number
  }): Promise<SensorFootprintRecord>
}

// --- Alerts types ---

export type AlertSeverity = 'info' | 'advisory' | 'warning' | 'critical'
export type AlertSource = 'seismic' | 'spaceweather' | 'fire' | 'ais' | 'aircraft' | 'satellite' | 'mission' | 'system'

export interface AlertRuleRecord {
  id: number
  name: string
  enabled: boolean
  source: AlertSource
  condition: string
  threshold: number | null
  severity: AlertSeverity
  cooldown_min: number
  last_fired: number | null
  created_at: number
}

export interface AlertRecord {
  id: number
  rule_id: number | null
  source: AlertSource
  severity: AlertSeverity
  title: string
  body: string | null
  geometry: string | null
  ts: number
  acknowledged: boolean
  created_at: number
}

export interface AlertStatsRecord {
  total: number
  unack: number
  by_severity: Record<AlertSeverity, number>
  by_source: Record<AlertSource, number>
  last24h: number
}

export interface AlertsApi {
  getRules(): Promise<AlertRuleRecord[]>
  createRule(input: Omit<AlertRuleRecord, 'id' | 'created_at' | 'last_fired'>): Promise<AlertRuleRecord>
  updateRule(id: number, patch: Partial<AlertRuleRecord>): Promise<void>
  deleteRule(id: number): Promise<void>
  get(limit?: number, unackOnly?: boolean): Promise<AlertRecord[]>
  ack(id: number): Promise<void>
  ackAll(): Promise<void>
  clear(beforeTs?: number): Promise<void>
  evaluate(): Promise<Array<{ rule_id: number; fired: boolean; matched_count: number; alerts_created: AlertRecord[] }>>
  ensureDefaults(): Promise<void>
  stats(): Promise<AlertStatsRecord>
  onNewAlerts(callback: (alerts: Array<{ id: number; source: string; severity: string; title: string; ts: number }>) => void): () => void
}

// --- Analytics (Time-Series) types ---

export interface TimeSeriesPointRecord { metric: string; ts: number; value: number; tags?: Record<string, string> }
export interface TimeSeriesResultRecord {
  metric: string
  points: Array<{ ts: number; value: number; count: number }>
  stats: { min: number; max: number; mean: number; stddev: number; count: number; first_ts: number; last_ts: number }
}
export interface MetricMetaRecord { metric: string; count: number; first_ts: number; last_ts: number; min: number; max: number; mean: number }
export interface CorrelationRecord { metric_a: string; metric_b: string; pearson_r: number; count: number; lag_ms: number }

export interface AnalyticsApi {
  ingest(points: TimeSeriesPointRecord | TimeSeriesPointRecord[]): Promise<number>
  query(q: { metric: string; start_ts: number; end_ts: number; tags?: Record<string, string>; interval_sec?: number; agg?: 'avg' | 'min' | 'max' | 'sum' | 'count' }): Promise<TimeSeriesResultRecord>
  listMetrics(): Promise<MetricMetaRecord[]>
  correlate(metricA: string, metricB: string, startTs: number, endTs: number, windowMs?: number): Promise<CorrelationRecord>
  deleteMetric(metric: string): Promise<void>
  prune(maxAgeMs: number): Promise<number>
}

// --- Operator Log types ---

export interface OperatorEntryRecord {
  id: number
  ts: number
  category: string
  severity: 'info' | 'warn' | 'critical'
  title: string
  body: string | null
  evidence_path: string | null
  geometry: string | null
  tags: string | null
  pinned: boolean
}

export interface BriefExportRecord {
  markdown: string
  json: string
  entries: OperatorEntryRecord[]
}

export interface OplogApi {
  get(filters?: { category?: string; since?: number; pinnedOnly?: boolean; tag?: string }): Promise<OperatorEntryRecord[]>
  add(input: Omit<OperatorEntryRecord, 'id' | 'ts'>): Promise<OperatorEntryRecord>
  update(id: number, patch: Partial<OperatorEntryRecord>): Promise<void>
  delete(id: number): Promise<void>
  pin(id: number, pinned: boolean): Promise<void>
  export(filters?: { category?: string; since?: number }): Promise<BriefExportRecord>
}

// --- ML Inference types ---

export interface DetectionBBoxRecord {
  bbox: [number, number, number, number]
  geo_bbox?: [number, number, number, number]
  confidence: number
  class: string
}

export interface InferenceResultRecord {
  model_name: string
  model_version: string
  source_url: string
  bbox: [number, number, number, number] | null
  detections: DetectionBBoxRecord[]
  confidence_mean: number
  process_ms: number
  thumbnail?: string
  meta: Record<string, unknown>
}

export interface MlApi {
  detectShips(url: string, band?: number): Promise<InferenceResultRecord>
  cloudSegment(url: string, blueBand: number, redBand: number, nirBand: number): Promise<InferenceResultRecord>
  thermalAnomaly(url: string, tirBand: number): Promise<InferenceResultRecord>
  changeDetection(urlBefore: string, urlAfter: string, band: number): Promise<InferenceResultRecord>
  getRecent(limit?: number): Promise<Array<InferenceResultRecord & { id: number; created_at: number }>>
  delete(id: number): Promise<void>
}

// --- Combined API ---

export interface IpcApi {
  tracking: TrackingApi
  passes: PassesApi
  settings: SettingsApi
  window: WindowApi
  catalog: CatalogApi
  imagery: ImageryApi
  analysis: AnalysisApi
  weather: WeatherApi
  telemetry: TelemetryApi
  maritime: MaritimeApi
  aviation: AviationApi
  seismic: SeismicApi
  sky: SkyApi
  mission: MissionApi
  alerts: AlertsApi
  analytics: AnalyticsApi
  oplog: OplogApi
  ml: MlApi
}
