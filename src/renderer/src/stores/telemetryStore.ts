import { create } from 'zustand'
import type {
  TelemetryObservation,
  TelemetrySatellite,
  TelemetryStation,
  TelemetryStatus,
} from '../types/telemetry'
import { normalizeStatus } from '../types/telemetry'

export type TelemetryStatusFilter = 'all' | TelemetryStatus

interface TelemetryState {
  observations: TelemetryObservation[]
  satellites: TelemetrySatellite[]
  stations: TelemetryStation[]
  selectedObservation: TelemetryObservation | null
  isLoadingObservations: boolean
  isLoadingSatellites: boolean
  isLoadingStations: boolean
  statusFilter: TelemetryStatusFilter
  searchQuery: string
  lastError: string | null

  loadObservations: (limit?: number, noradId?: number) => Promise<void>
  loadSatellites: () => Promise<void>
  loadStations: (known?: boolean) => Promise<void>
  selectObservation: (id: number | null) => void
  setStatusFilter: (filter: TelemetryStatusFilter) => void
  setSearchQuery: (q: string) => void
  getFilteredObservations: () => TelemetryObservation[]
}

function mapObservation(o: {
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
}): TelemetryObservation {
  return {
    id: o.id,
    noradId: o.norad_id,
    satName: o.sat_name,
    stationId: o.station_id,
    stationName: o.station_name,
    stationLat: o.station_lat,
    stationLon: o.station_lon,
    startTs: o.start_ts,
    endTs: o.end_ts,
    status: normalizeStatus(o.status),
    vettedStatus: o.vetted_status,
    observationText: o.observation_text,
    waterfallUrl: o.waterfall_url,
    demodDataUrl: o.demod_data_url,
    payload: o.payload,
  }
}

export const useTelemetryStore = create<TelemetryState>()((set, get) => ({
  observations: [],
  satellites: [],
  stations: [],
  selectedObservation: null,
  isLoadingObservations: false,
  isLoadingSatellites: false,
  isLoadingStations: false,
  statusFilter: 'all',
  searchQuery: '',
  lastError: null,

  loadObservations: async (limit = 50, noradId) => {
    set({ isLoadingObservations: true, lastError: null })
    try {
      const raw = await window.api.telemetry.getRecentObservations(limit, noradId)
      const observations = raw.map(mapObservation)
      set({ observations, isLoadingObservations: false })
    } catch (err) {
      console.error('[Telemetry] Failed to load observations:', err)
      set({ isLoadingObservations: false, lastError: err instanceof Error ? err.message : String(err) })
    }
  },

  loadSatellites: async () => {
    set({ isLoadingSatellites: true, lastError: null })
    try {
      const raw = await window.api.telemetry.getObservableSatellites()
      const satellites: TelemetrySatellite[] = raw.map(s => ({
        noradId: s.norad_id,
        name: s.name,
        names: s.names,
        status: s.status,
        launched: s.launched,
        deployed: s.deployed,
        decayed: s.decayed,
        telemetries: s.telemetries,
      }))
      set({ satellites, isLoadingSatellites: false })
    } catch (err) {
      console.error('[Telemetry] Failed to load satellites:', err)
      set({ isLoadingSatellites: false, lastError: err instanceof Error ? err.message : String(err) })
    }
  },

  loadStations: async (known) => {
    set({ isLoadingStations: true, lastError: null })
    try {
      const raw = await window.api.telemetry.getStations(known)
      const stations: TelemetryStation[] = raw.map(st => ({
        id: st.id,
        name: st.name,
        lat: st.lat,
        lng: st.lng,
        altitude: st.altitude,
        minHorizon: st.min_horizon,
        antenna: st.antenna,
        status: st.status,
        lastSeen: st.last_seen,
        owner: st.owner,
      }))
      set({ stations, isLoadingStations: false })
    } catch (err) {
      console.error('[Telemetry] Failed to load stations:', err)
      set({ isLoadingStations: false, lastError: err instanceof Error ? err.message : String(err) })
    }
  },

  selectObservation: (id) => {
    if (id === null) {
      set({ selectedObservation: null })
      return
    }
    const obs = get().observations.find(o => o.id === id)
    set({ selectedObservation: obs ?? null })
  },

  setStatusFilter: (filter) => set({ statusFilter: filter }),
  setSearchQuery: (q) => set({ searchQuery: q }),

  getFilteredObservations: () => {
    const { observations, statusFilter, searchQuery } = get()
    let result = observations
    if (statusFilter !== 'all') {
      result = result.filter(o => o.status === statusFilter)
    }
    const q = searchQuery.trim().toLowerCase()
    if (q) {
      result = result.filter(o =>
        (o.satName?.toLowerCase().includes(q) ?? false) ||
        String(o.noradId).includes(q)
      )
    }
    return result
  },
}))
