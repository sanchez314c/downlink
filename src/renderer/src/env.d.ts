/// <reference types="vite/client" />

import type {
  IpcApi,
  TrackingApi,
  PassesApi,
  SettingsApi,
  WindowApi,
  SatelliteRecord,
  PositionData,
  PassRecord,
  ObserverLocation,
  CategoryCount,
  UpcomingPass
} from '../../preload/types.js'

declare global {
  interface Window {
    api: IpcApi
  }
}

export type {
  IpcApi,
  TrackingApi,
  PassesApi,
  SettingsApi,
  WindowApi,
  SatelliteRecord,
  PositionData,
  PassRecord,
  ObserverLocation,
  CategoryCount,
  UpcomingPass
}
