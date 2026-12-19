import { useState, useEffect, useCallback, useRef } from 'react'
import Titlebar from './components/layout/Titlebar'
import Toolbar from './components/layout/Toolbar'
import Sidebar from './components/layout/Sidebar'
import DetailPanel from './components/layout/DetailPanel'
import BottomPanel from './components/layout/BottomPanel'
import StatusBar from './components/layout/StatusBar'
import { CesiumView } from './components/globe/CesiumView'
import SatelliteList from './components/tracker/SatelliteList'
import SatelliteInfo from './components/tracker/SatelliteInfo'
import CategoryTree from './components/tracker/CategoryTree'
import CatalogSidebar from './components/catalog/CatalogSidebar'
import CatalogDetail from './components/catalog/CatalogDetail'
import ImageryControls from './components/imagery/ImageryControls'
import ImageryDetail from './components/imagery/ImageryDetail'
import AnalysisSidebar from './components/analysis/AnalysisSidebar'
import AnalysisDetail from './components/analysis/AnalysisDetail'
import WeatherSidebar from './components/weather/WeatherSidebar'
import WeatherDetail from './components/weather/WeatherDetail'
import TelemetrySidebar from './components/telemetry/TelemetrySidebar'
import TelemetryDetail from './components/telemetry/TelemetryDetail'
import MaritimeSidebar from './components/maritime/MaritimeSidebar'
import MaritimeDetail from './components/maritime/MaritimeDetail'
import AviationSidebar from './components/aviation/AviationSidebar'
import AviationDetail from './components/aviation/AviationDetail'
import SeismicSidebar from './components/seismic/SeismicSidebar'
import SeismicDetail from './components/seismic/SeismicDetail'
import SkySidebar from './components/sky/SkySidebar'
import SkyDetail from './components/sky/SkyDetail'
import MissionSidebar from './components/mission/MissionSidebar'
import MissionDetail from './components/mission/MissionDetail'
import AlertsSidebar from './components/alerts/AlertsSidebar'
import AlertsDetail from './components/alerts/AlertsDetail'
import MlSidebar from './components/ml/MlSidebar'
import MlDetail from './components/ml/MlDetail'
import AnalyticsSidebar from './components/analytics/AnalyticsSidebar'
import AnalyticsDetail from './components/analytics/AnalyticsDetail'
import OplogSidebar from './components/oplog/OplogSidebar'
import OplogDetail from './components/oplog/OplogDetail'
import SettingsPanel from './components/settings/SettingsPanel'
import { useSatellite } from './hooks/useSatellite'
import { useWeatherGlobe } from './hooks/useWeatherGlobe'
import { useCatalogGlobe } from './hooks/useCatalogGlobe'
import { useTelemetryGlobe } from './hooks/useTelemetryGlobe'
import { useMaritimeGlobe } from './hooks/useMaritimeGlobe'
import { useAviationGlobe } from './hooks/useAviationGlobe'
import { useSeismicGlobe } from './hooks/useSeismicGlobe'
import { useSkyGlobe } from './hooks/useSkyGlobe'
import { useMissionGlobe } from './hooks/useMissionGlobe'
import { useAlertsGlobe } from './hooks/useAlertsGlobe'
import { useOplogGlobe } from './hooks/useOplogGlobe'
import { useTrackingStore } from './stores/trackingStore'
import { useUiStore } from './stores/uiStore'
import { useSettingsStore } from './stores/settingsStore'
import type { Viewer } from 'cesium'

export default function App() {
  const [viewer, setViewer] = useState<Viewer | null>(null)
  const [settingsOpen, setSettingsOpen] = useState(false)

  const { selectedId: globeSelectedId, selectSatellite: globeSelectSatellite } = useSatellite(viewer)
  useWeatherGlobe(viewer)
  useCatalogGlobe(viewer)
  useTelemetryGlobe(viewer)
  useMaritimeGlobe(viewer)
  useAviationGlobe(viewer)
  useSeismicGlobe(viewer)
  useSkyGlobe(viewer)
  useMissionGlobe(viewer)
  useAlertsGlobe(viewer)
  useOplogGlobe(viewer)

  const activeMode = useUiStore((s) => s.activeMode)
  const setMode = useUiStore((s) => s.setMode)
  const sidebarOpen = useUiStore((s) => s.sidebarOpen)
  const toggleSidebar = useUiStore((s) => s.toggleSidebar)
  const sidebarWidth = useUiStore((s) => s.sidebarWidth)
  const setSidebarWidth = useUiStore((s) => s.setSidebarWidth)
  const detailPanelOpen = useUiStore((s) => s.detailPanelOpen)
  const toggleDetailPanel = useUiStore((s) => s.toggleDetailPanel)
  const detailPanelWidth = useUiStore((s) => s.detailPanelWidth)
  const setDetailPanelWidth = useUiStore((s) => s.setDetailPanelWidth)
  const bottomPanelOpen = useUiStore((s) => s.bottomPanelOpen)
  const toggleBottomPanel = useUiStore((s) => s.toggleBottomPanel)
  const bottomPanelHeight = useUiStore((s) => s.bottomPanelHeight)
  const setBottomPanelHeight = useUiStore((s) => s.setBottomPanelHeight)

  const satellites = useTrackingStore((s) => s.satellites)
  const tleLastUpdated = useTrackingStore((s) => s.tleLastUpdated)
  const storeSelectedId = useTrackingStore((s) => s.selectedId)
  const storeSelectSatellite = useTrackingStore((s) => s.selectSatellite)
  const updatePositions = useTrackingStore((s) => s.updatePositions)
  const loadSatellites = useTrackingStore((s) => s.loadSatellites)
  const loadCategories = useTrackingStore((s) => s.loadCategories)
  const loadFavorites = useTrackingStore((s) => s.loadFavorites)

  const loadSettings = useSettingsStore((s) => s.loadSettings)

  const initDone = useRef(false)
  useEffect(() => {
    if (initDone.current) return
    initDone.current = true
    loadSettings()
    loadSatellites()
    loadCategories()
    loadFavorites()
    // Initialize alert engine with default rules
    window.api.alerts.ensureDefaults().catch((err) => console.error('[App] alerts init failed:', err))
  }, []) // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    const unsubscribe = window.api.tracking.onPositionUpdate((positions) => {
      updatePositions(positions)
    })
    return unsubscribe
  }, [updatePositions])

  useEffect(() => {
    if (globeSelectedId !== storeSelectedId) {
      storeSelectSatellite(globeSelectedId)
    }
  }, [globeSelectedId]) // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    if (storeSelectedId !== globeSelectedId) {
      globeSelectSatellite(storeSelectedId)
    }
  }, [storeSelectedId]) // eslint-disable-line react-hooks/exhaustive-deps

  const handleSidebarResize = useCallback((delta: number) => {
    setSidebarWidth(Math.max(180, Math.min(480, sidebarWidth + delta)))
  }, [sidebarWidth, setSidebarWidth])

  const handleDetailResize = useCallback((delta: number) => {
    setDetailPanelWidth(Math.max(200, Math.min(560, detailPanelWidth + delta)))
  }, [detailPanelWidth, setDetailPanelWidth])

  const handleBottomResize = useCallback((delta: number) => {
    setBottomPanelHeight(Math.max(80, Math.min(500, bottomPanelHeight + delta)))
  }, [bottomPanelHeight, setBottomPanelHeight])

  const tleAge = tleLastUpdated
    ? (() => {
        const diff = Date.now() - tleLastUpdated
        const hours = Math.floor(diff / 3_600_000)
        const mins = Math.floor((diff % 3_600_000) / 60_000)
        if (hours === 0) return `${mins}m ago`
        if (hours < 24) return `${hours}h ${mins}m ago`
        return new Date(tleLastUpdated).toLocaleDateString()
      })()
    : 'Never'

  const renderSidebarContent = () => {
    switch (activeMode) {
      case 'tracker':
        return (
          <div style={{ display: 'flex', flexDirection: 'column', height: '100%' }}>
            <CategoryTree />
            <div style={{ flex: 1, overflow: 'hidden', minHeight: 0 }}>
              <SatelliteList />
            </div>
          </div>
        )
      case 'catalog':
        return <CatalogSidebar />
      case 'imagery':
        return <ImageryControls />
      case 'analysis':
        return <AnalysisSidebar />
      case 'weather':
        return <WeatherSidebar />
      case 'telemetry':
        return <TelemetrySidebar />
      case 'maritime':
        return <MaritimeSidebar />
      case 'aviation':
        return <AviationSidebar />
      case 'seismic':
        return <SeismicSidebar />
      case 'sky':
        return <SkySidebar />
      case 'mission':
        return <MissionSidebar />
      case 'alerts':
        return <AlertsSidebar />
      case 'ml':
        return <MlSidebar />
      case 'analytics':
        return <AnalyticsSidebar />
      case 'oplog':
        return <OplogSidebar />
      default:
        return null
    }
  }

  const renderDetailContent = () => {
    switch (activeMode) {
      case 'tracker':
        return <SatelliteInfo />
      case 'catalog':
        return <CatalogDetail />
      case 'imagery':
        return <ImageryDetail />
      case 'analysis':
        return <AnalysisDetail />
      case 'weather':
        return <WeatherDetail />
      case 'telemetry':
        return <TelemetryDetail />
      case 'maritime':
        return <MaritimeDetail />
      case 'aviation':
        return <AviationDetail />
      case 'seismic':
        return <SeismicDetail />
      case 'sky':
        return <SkyDetail />
      case 'mission':
        return <MissionDetail />
      case 'alerts':
        return <AlertsDetail />
      case 'ml':
        return <MlDetail />
      case 'analytics':
        return <AnalyticsDetail />
      case 'oplog':
        return <OplogDetail />
      default:
        return null
    }
  }

  return (
    <div
      style={{
        display: 'flex',
        flexDirection: 'column',
        width: '100vw',
        height: '100vh',
        background: '#0a0e17',
        overflow: 'hidden',
        userSelect: 'none'
      }}
    >
      <Titlebar />
      <Toolbar activeMode={activeMode} onModeChange={setMode} />

      <div style={{ flex: 1, display: 'flex', flexDirection: 'row', overflow: 'hidden', minHeight: 0 }}>
        <Sidebar open={sidebarOpen} onToggle={toggleSidebar} width={sidebarWidth} onResize={handleSidebarResize}>
          {renderSidebarContent()}
        </Sidebar>

        <div style={{ flex: 1, minWidth: 0, height: '100%', background: '#0a0e17', position: 'relative', overflow: 'hidden' }}>
          <CesiumView onViewerReady={setViewer} />
          <button
            onClick={() => setSettingsOpen(true)}
            title="Settings"
            style={{
              position: 'absolute', top: 12, right: 12, width: 32, height: 32, borderRadius: 6,
              background: 'rgba(17,24,39,0.75)', border: '1px solid rgba(55,65,81,0.5)',
              backdropFilter: 'blur(8px)', cursor: 'pointer', display: 'flex', alignItems: 'center',
              justifyContent: 'center', color: '#6b7280', transition: 'all 0.15s ease', zIndex: 20
            }}
            onMouseEnter={(e) => { e.currentTarget.style.color = '#06b6d4'; e.currentTarget.style.borderColor = 'rgba(6,182,212,0.4)' }}
            onMouseLeave={(e) => { e.currentTarget.style.color = '#6b7280'; e.currentTarget.style.borderColor = 'rgba(55,65,81,0.5)' }}
          >
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
              <circle cx="12" cy="12" r="3" />
              <path d="M19.4 15a1.65 1.65 0 00.33 1.82l.06.06a2 2 0 010 2.83 2 2 0 01-2.83 0l-.06-.06a1.65 1.65 0 00-1.82-.33 1.65 1.65 0 00-1 1.51V21a2 2 0 01-2 2 2 2 0 01-2-2v-.09A1.65 1.65 0 009 19.4a1.65 1.65 0 00-1.82.33l-.06.06a2 2 0 01-2.83 0 2 2 0 010-2.83l.06-.06A1.65 1.65 0 004.68 15a1.65 1.65 0 00-1.51-1H3a2 2 0 01-2-2 2 2 0 012-2h.09A1.65 1.65 0 004.6 9a1.65 1.65 0 00-.33-1.82l-.06-.06a2 2 0 010-2.83 2 2 0 012.83 0l.06.06A1.65 1.65 0 009 4.68a1.65 1.65 0 001-1.51V3a2 2 0 012-2 2 2 0 012 2v.09a1.65 1.65 0 001 1.51 1.65 1.65 0 001.82-.33l.06-.06a2 2 0 012.83 0 2 2 0 010 2.83l-.06.06A1.65 1.65 0 0019.32 9a1.65 1.65 0 001.51 1H21a2 2 0 012 2 2 2 0 01-2 2h-.09a1.65 1.65 0 00-1.51 1z" />
            </svg>
          </button>
        </div>

        <DetailPanel open={detailPanelOpen} onToggle={toggleDetailPanel} width={detailPanelWidth} onResize={handleDetailResize}>
          {renderDetailContent()}
        </DetailPanel>
      </div>

      <BottomPanel open={bottomPanelOpen} onToggle={toggleBottomPanel} height={bottomPanelHeight} onResize={handleBottomResize} />

      <StatusBar activeMode={activeMode} satCount={satellites.length} tleAge={tleAge} />

      <SettingsPanel open={settingsOpen} onClose={() => setSettingsOpen(false)} />
    </div>
  )
}
