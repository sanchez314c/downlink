import { BrowserWindow } from 'electron'
import { registerWindowHandlers } from './window.js'
import { registerTrackingHandlers } from './tracking.js'
import { registerPassHandlers } from './passes.js'
import { registerSettingsHandlers } from './settings.js'
import { registerCatalogHandlers } from './catalog.js'
import { registerImageryHandlers } from './imagery.js'
import { registerAnalysisHandlers } from './analysis.js'
import { registerWeatherHandlers } from './weather.js'
import { registerTelemetryHandlers } from './telemetry.js'
import { registerMaritimeHandlers } from './maritime.js'
import { registerAviationHandlers } from './aviation.js'
import { registerSeismicHandlers } from './seismic.js'
import { registerSkyHandlers } from './sky.js'
import { registerMissionHandlers } from './mission.js'
import { registerAlertsHandlers } from './alerts.js'
import { registerAnalyticsHandlers } from './analytics.js'
import { registerOplogHandlers } from './oplog.js'
import { registerMlHandlers } from './ml.js'

export function registerAllIpcHandlers(mainWindow: BrowserWindow): void {
  registerWindowHandlers(mainWindow)
  registerTrackingHandlers()
  registerPassHandlers()
  registerSettingsHandlers()
  registerCatalogHandlers()
  registerImageryHandlers(mainWindow)
  registerAnalysisHandlers()
  registerWeatherHandlers()
  registerTelemetryHandlers()
  registerMaritimeHandlers()
  registerAviationHandlers()
  registerSeismicHandlers()
  registerSkyHandlers()
  registerMissionHandlers()
  registerAlertsHandlers(() => mainWindow)
  registerAnalyticsHandlers()
  registerOplogHandlers()
  registerMlHandlers()
}
