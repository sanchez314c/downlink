import { contextBridge, ipcRenderer, IpcRendererEvent } from 'electron'
import type {
  IpcApi,
  SatelliteRecord,
  PositionData,
  PassRecord,
  ObserverLocation,
  CategoryCount,
  UpcomingPass,
  StacSearchParams,
  StacSearchResultRecord,
  StacItemRecord,
  StacCollectionRecord,
  StacProviderRecord,
  CogMetadataRecord,
  BandStatsRecord,
  DownloadJobRecord,
  AnalysisResultRecord,
  HistogramRecord,
  ZonalStatsRecord,
  SpectralIndexRecord,
  AnalysisSessionRecord,
  GibsLayerRecord,
  FireHotspotRecord,
  FireAlertZoneRecord,
  TelemetryObservationRecord,
  TelemetrySatelliteRecord,
  TelemetryStationRecord,
  TelemetryPacketRecord,
  AisVesselRecord,
  AisDensityRecord,
  AircraftRecord,
  EarthquakeRecord,
  SeismicStatsRecord,
  KpPointRecord,
  SolarFlareRecord,
  CmeEventRecord,
  SolarWindRecord,
  SolarRegionRecord,
  SpaceWeatherEventRecord,
  NeoRecord,
  MeteorShowerRecord,
  ExoplanetRecord,
  AuroraForecastRecord,
  MissionTaskRecord,
  CoverageWindowRecord,
  LinkBudgetRecord,
  SensorFootprintRecord,
  AlertRuleRecord,
  AlertRecord,
  AlertStatsRecord,
  TimeSeriesPointRecord,
  TimeSeriesResultRecord,
  MetricMetaRecord,
  CorrelationRecord,
  OperatorEntryRecord,
  BriefExportRecord,
  InferenceResultRecord
} from './types.js'

function invoke<T>(channel: string, ...args: unknown[]): Promise<T> {
  return ipcRenderer.invoke(channel, ...args)
}

function onEvent<T>(channel: string, callback: (value: T) => void): () => void {
  const listener = (_event: IpcRendererEvent, value: T): void => {
    callback(value)
  }
  ipcRenderer.on(channel, listener)
  return () => {
    ipcRenderer.removeListener(channel, listener)
  }
}

const api: IpcApi = {
  tracking: {
    loadTLEs: () => invoke<number>('tracking:loadTLEs'),
    getSatellites: (category?: string) => invoke<SatelliteRecord[]>('tracking:getSatellites', category),
    searchSatellites: (query: string) => invoke<SatelliteRecord[]>('tracking:searchSatellites', query),
    getSatelliteById: (noradId: number) => invoke<SatelliteRecord | null>('tracking:getSatelliteById', noradId),
    toggleFavorite: (noradId: number) => invoke<boolean>('tracking:toggleFavorite', noradId),
    getFavorites: () => invoke<number[]>('tracking:getFavorites'),
    getCategories: () => invoke<CategoryCount[]>('tracking:getCategories'),
    onPositionUpdate: (callback: (positions: PositionData[]) => void) =>
      onEvent<PositionData[]>('tracking:positionUpdate', callback)
  },

  passes: {
    predict: (noradId: number, observer: ObserverLocation, days: number) =>
      invoke<PassRecord[]>('passes:predict', noradId, observer, days),
    getUpcoming: (observer: ObserverLocation) =>
      invoke<UpcomingPass[]>('passes:getUpcoming', observer)
  },

  settings: {
    get: (key: string) => invoke<unknown>('settings:get', key),
    set: (key: string, value: unknown) => invoke<void>('settings:set', key, value),
    getAll: () => invoke<Record<string, unknown>>('settings:getAll'),
    getObserverLocation: () => invoke<ObserverLocation | null>('settings:getObserverLocation'),
    setObserverLocation: (loc: ObserverLocation) => invoke<void>('settings:setObserverLocation', loc)
  },

  window: {
    minimize: () => { ipcRenderer.invoke('window:minimize') },
    maximize: () => { ipcRenderer.invoke('window:maximize') },
    close: () => { ipcRenderer.invoke('window:close') },
    isMaximized: () => invoke<boolean>('window:isMaximized'),
    onMaximizeChange: (callback: (maximized: boolean) => void) =>
      onEvent<boolean>('window:maximizeChanged', callback)
  },

  catalog: {
    search: (params: StacSearchParams) => invoke<StacSearchResultRecord>('catalog:search', params),
    getItem: (provider: string, itemId: string) => invoke<StacItemRecord | null>('catalog:getItem', provider, itemId),
    getCollections: (provider: string) => invoke<StacCollectionRecord[]>('catalog:getCollections', provider),
    getProviders: () => invoke<StacProviderRecord[]>('catalog:getProviders'),
    getSearchHistory: () => invoke<unknown[]>('catalog:getSearchHistory'),
    clearCache: () => invoke<void>('catalog:clearCache')
  },

  imagery: {
    loadCog: (url: string) => invoke<CogMetadataRecord>('imagery:loadCog', url),
    readTile: (url: string, bands: number[], window?: { x: number; y: number; w: number; h: number }) =>
      invoke<ArrayBuffer>('imagery:readTile', url, bands, window),
    getBandStats: (url: string, bands: number[]) => invoke<BandStatsRecord[]>('imagery:getBandStats', url, bands),
    getThumbnail: (url: string) => invoke<string>('imagery:getThumbnail', url),
    download: (stacItemId: string, assetKey: string, url: string) =>
      invoke<number>('imagery:download', stacItemId, assetKey, url),
    getDownloads: () => invoke<DownloadJobRecord[]>('imagery:getDownloads'),
    cancelDownload: (jobId: number) => invoke<void>('imagery:cancelDownload', jobId),
    getLocalFiles: () => invoke<string[]>('imagery:getLocalFiles'),
    onDownloadProgress: (callback: (job: DownloadJobRecord) => void) =>
      onEvent<DownloadJobRecord>('imagery:downloadProgress', callback)
  },

  analysis: {
    computeIndex: (cogUrl: string, indexId: string) =>
      invoke<AnalysisResultRecord>('analysis:computeIndex', cogUrl, indexId),
    computeExpression: (cogUrl: string, expression: string) =>
      invoke<AnalysisResultRecord>('analysis:computeExpression', cogUrl, expression),
    getHistogram: (cogUrl: string, band: number) => invoke<HistogramRecord>('analysis:getHistogram', cogUrl, band),
    getZonalStats: (cogUrl: string, band: number, geometry: string) =>
      invoke<ZonalStatsRecord>('analysis:getZonalStats', cogUrl, band, geometry),
    listIndices: () => invoke<SpectralIndexRecord[]>('analysis:listIndices'),
    saveSession: (session: Omit<AnalysisSessionRecord, 'id' | 'createdAt'>) =>
      invoke<number>('analysis:saveSession', session),
    getSessions: () => invoke<AnalysisSessionRecord[]>('analysis:getSessions'),
    exportResult: (format: 'geotiff' | 'png' | 'csv', data: ArrayBuffer, metadata: unknown) =>
      invoke<string>('analysis:exportResult', format, data, metadata)
  },

  weather: {
    getGibsLayers: () => invoke<GibsLayerRecord[]>('weather:getGibsLayers'),
    getGibsLayerUrl: (layerId: string, date: string) => invoke<string>('weather:getGibsLayerUrl', layerId, date),
    getFireHotspots: (bbox: string, days: number, source?: string) =>
      invoke<FireHotspotRecord[]>('weather:getFireHotspots', bbox, days, source),
    getAlertZones: () => invoke<FireAlertZoneRecord[]>('weather:getAlertZones'),
    addAlertZone: (name: string, bbox: string) => invoke<number>('weather:addAlertZone', name, bbox),
    removeAlertZone: (zoneId: number) => invoke<void>('weather:removeAlertZone', zoneId),
    toggleFavoriteLayer: (layerId: string, title: string) =>
      invoke<boolean>('weather:toggleFavoriteLayer', layerId, title),
    getFavorites: () => invoke<GibsLayerRecord[]>('weather:getFavorites')
  },

  telemetry: {
    getRecentObservations: (limit?: number, noradId?: number) =>
      invoke<TelemetryObservationRecord[]>('telemetry:getRecentObservations', limit, noradId),
    getObservationDetail: (obsId: number) =>
      invoke<TelemetryObservationRecord | null>('telemetry:getObservationDetail', obsId),
    getObservableSatellites: () =>
      invoke<TelemetrySatelliteRecord[]>('telemetry:getObservableSatellites'),
    getStations: (known?: boolean) =>
      invoke<TelemetryStationRecord[]>('telemetry:getStations', known),
    getTelemetry: (noradId: number, limit?: number) =>
      invoke<TelemetryPacketRecord[]>('telemetry:getTelemetry', noradId, limit),
    getCached: (noradId?: number, limit?: number) =>
      invoke<TelemetryObservationRecord[]>('telemetry:getCached', noradId, limit)
  },

  maritime: {
    getVessels: (bbox?: { west: number; south: number; east: number; north: number }) =>
      invoke<{ vessels: AisVesselRecord[]; source: 'aishub' | 'simulated' }>('maritime:getVessels', bbox),
    getCached: (bbox?: { west: number; south: number; east: number; north: number }, shipType?: number, minSpeed?: number) =>
      invoke<AisVesselRecord[]>('maritime:getCached', bbox, shipType, minSpeed),
    getHistory: (mmsi: number, limit?: number) =>
      invoke<Array<{ lat: number; lon: number; course: number | null; speed: number | null; ts: number }>>('maritime:getHistory', mmsi, limit),
    getDensity: (gridSize?: number) =>
      invoke<AisDensityRecord[]>('maritime:getDensity', gridSize),
    shipTypeLabel: (code: number) =>
      invoke<string>('maritime:shipTypeLabel', code)
  },

  aviation: {
    getAll: (bbox?: { south: number; west: number; north: number; east: number }) =>
      invoke<{ aircraft: AircraftRecord[]; source: 'opensky' | 'cache' }>('aviation:getAll', bbox),
    getCached: () => invoke<AircraftRecord[]>('aviation:getCached'),
    getTrack: (icao: string, time?: number) =>
      invoke<Array<{ lat: number; lon: number; alt: number | null; ts: number; heading: number | null; velocity: number | null }>>('aviation:getTrack', icao, time),
    getCountryStats: () =>
      invoke<Array<{ country: string; count: number; avg_alt: number }>>('aviation:getCountryStats')
  },

  seismic: {
    getFeed: (level?: string, period?: string) =>
      invoke<EarthquakeRecord[]>('seismic:getFeed', level, period),
    query: (params: { startTime: string; endTime: string; minMagnitude?: number; maxMagnitude?: number; bbox?: { south: number; west: number; north: number; east: number }; limit?: number }) =>
      invoke<EarthquakeRecord[]>('seismic:query', params),
    getDetail: (eventId: string) =>
      invoke<EarthquakeRecord | null>('seismic:getDetail', eventId),
    getCached: (minMag?: number, since?: number, limit?: number) =>
      invoke<EarthquakeRecord[]>('seismic:getCached', minMag, since, limit),
    getStats: () => invoke<SeismicStatsRecord>('seismic:getStats'),
    getSignificant: (days?: number, minMag?: number) =>
      invoke<EarthquakeRecord[]>('seismic:getSignificant', days, minMag)
  },

  sky: {
    getKp: () => invoke<KpPointRecord[]>('sky:getKp'),
    getFlares: (days?: number) => invoke<SolarFlareRecord[]>('sky:getFlares', days),
    getCmes: (days?: number) => invoke<CmeEventRecord[]>('sky:getCmes', days),
    getSolarWind: () => invoke<SolarWindRecord[]>('sky:getSolarWind'),
    getRegions: () => invoke<SolarRegionRecord[]>('sky:getRegions'),
    getAlerts: () => invoke<SpaceWeatherEventRecord[]>('sky:getAlerts'),
    getNEOs: (days?: number) => invoke<NeoRecord[]>('sky:getNEOs', days),
    getCachedNEOs: () => invoke<NeoRecord[]>('sky:getCachedNEOs'),
    getMeteorShowers: () => invoke<MeteorShowerRecord[]>('sky:getMeteorShowers'),
    getExoplanets: () => invoke<ExoplanetRecord[]>('sky:getExoplanets'),
    getAurora: () => invoke<AuroraForecastRecord>('sky:getAurora')
  },

  mission: {
    getTasks: (status?: string) => invoke<MissionTaskRecord[]>('mission:getTasks', status),
    createTask: (input: Omit<MissionTaskRecord, 'id' | 'created_at'>) =>
      invoke<MissionTaskRecord>('mission:createTask', input),
    updateTask: (id: number, patch: Partial<MissionTaskRecord>) =>
      invoke<void>('mission:updateTask', id, patch),
    deleteTask: (id: number) => invoke<void>('mission:deleteTask', id),
    computeCoverage: (args: {
      tleLine1: string
      tleLine2: string
      noradId: number
      observer: { lat: number; lon: number; alt: number }
      days: number
      minElevation: number
      sensor?: string
      aoiLabel?: string
    }) => invoke<CoverageWindowRecord[]>('mission:computeCoverage', args),
    getCoverage: (noradId?: number, future?: boolean) =>
      invoke<CoverageWindowRecord[]>('mission:getCoverage', noradId, future),
    computeLink: (params: {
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
    }) => invoke<LinkBudgetRecord>('mission:computeLink', params),
    saveLink: (result: LinkBudgetRecord) => invoke<number>('mission:saveLink', result),
    getSavedLinks: () =>
      invoke<Array<{ id: number; name: string; norad_id: number | null; band: string; margin_db: number; created_at: number }>>('mission:getSavedLinks'),
    computeFootprint: (params: {
      norad_id: number
      tleLine1: string
      tleLine2: string
      halfAngleDeg: number
      altitudeOffsetKm: number
    }) => invoke<SensorFootprintRecord>('mission:computeFootprint', params)
  },

  alerts: {
    getRules: () => invoke<AlertRuleRecord[]>('alerts:getRules'),
    createRule: (input: Omit<AlertRuleRecord, 'id' | 'created_at' | 'last_fired'>) =>
      invoke<AlertRuleRecord>('alerts:createRule', input),
    updateRule: (id: number, patch: Partial<AlertRuleRecord>) =>
      invoke<void>('alerts:updateRule', id, patch),
    deleteRule: (id: number) => invoke<void>('alerts:deleteRule', id),
    get: (limit?: number, unackOnly?: boolean) =>
      invoke<AlertRecord[]>('alerts:get', limit, unackOnly),
    ack: (id: number) => invoke<void>('alerts:ack', id),
    ackAll: () => invoke<void>('alerts:ackAll'),
    clear: (beforeTs?: number) => invoke<void>('alerts:clear', beforeTs),
    evaluate: () =>
      invoke<Array<{ rule_id: number; fired: boolean; matched_count: number; alerts_created: AlertRecord[] }>>('alerts:evaluate'),
    ensureDefaults: () => invoke<void>('alerts:ensureDefaults'),
    stats: () => invoke<AlertStatsRecord>('alerts:stats'),
    onNewAlerts: (callback: (alerts: Array<{ id: number; source: string; severity: string; title: string; ts: number }>) => void) =>
      onEvent('alerts:newAlerts', callback)
  },

  analytics: {
    ingest: (points: TimeSeriesPointRecord | TimeSeriesPointRecord[]) =>
      invoke<number>('analytics:ingest', points),
    query: (q: { metric: string; start_ts: number; end_ts: number; tags?: Record<string, string>; interval_sec?: number; agg?: 'avg' | 'min' | 'max' | 'sum' | 'count' }) =>
      invoke<TimeSeriesResultRecord>('analytics:query', q),
    listMetrics: () => invoke<MetricMetaRecord[]>('analytics:listMetrics'),
    correlate: (metricA: string, metricB: string, startTs: number, endTs: number, windowMs?: number) =>
      invoke<CorrelationRecord>('analytics:correlate', metricA, metricB, startTs, endTs, windowMs),
    deleteMetric: (metric: string) => invoke<void>('analytics:deleteMetric', metric),
    prune: (maxAgeMs: number) => invoke<number>('analytics:prune', maxAgeMs)
  },

  oplog: {
    get: (filters?: { category?: string; since?: number; pinnedOnly?: boolean; tag?: string }) =>
      invoke<OperatorEntryRecord[]>('oplog:get', filters),
    add: (input: Omit<OperatorEntryRecord, 'id' | 'ts'>) =>
      invoke<OperatorEntryRecord>('oplog:add', input),
    update: (id: number, patch: Partial<OperatorEntryRecord>) =>
      invoke<void>('oplog:update', id, patch),
    delete: (id: number) => invoke<void>('oplog:delete', id),
    pin: (id: number, pinned: boolean) => invoke<void>('oplog:pin', id, pinned),
    export: (filters?: { category?: string; since?: number }) =>
      invoke<BriefExportRecord>('oplog:export', filters)
  },

  ml: {
    detectShips: (url: string, band?: number) =>
      invoke<InferenceResultRecord>('ml:detectShips', url, band),
    cloudSegment: (url: string, blueBand: number, redBand: number, nirBand: number) =>
      invoke<InferenceResultRecord>('ml:cloudSegment', url, blueBand, redBand, nirBand),
    thermalAnomaly: (url: string, tirBand: number) =>
      invoke<InferenceResultRecord>('ml:thermalAnomaly', url, tirBand),
    changeDetection: (urlBefore: string, urlAfter: string, band: number) =>
      invoke<InferenceResultRecord>('ml:changeDetection', urlBefore, urlAfter, band),
    getRecent: (limit?: number) =>
      invoke<Array<InferenceResultRecord & { id: number; created_at: number }>>('ml:getRecent', limit),
    delete: (id: number) => invoke<void>('ml:delete', id)
  }
}

contextBridge.exposeInMainWorld('api', api)
