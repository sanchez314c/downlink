# DOWNLINK — Unified Satellite Operations Platform

## Architecture Plan v1.0

---

## Product Vision

**Downlink** is a desktop Electron app that unifies four currently-fragmented satellite tool silos into one mission control interface:

1. **Tracking** — real-time orbital positions, pass predictions, ground tracks
2. **Imagery** — browse/download/analyze satellite Earth observation data
3. **Data Catalog** — search across 10+ public satellite data APIs (STAC, CMR, etc.)
4. **Analysis** — band math, compositing, time-lapse generation, NDVI/NDWI/fire detection

No existing tool does this. Users currently bounce between GPredict + NASA Worldview + QGIS + SatDump. Downlink is the glue.

**Business angle:** Portfolio centerpiece. Demonstrates systems integration, data engineering, real-time visualization, and desktop app mastery. Zero competition in the "unified satellite desktop" space. Open-source with a pro tier is viable long-term.

---

## Tech Stack

| Layer | Choice | Why |
|-------|--------|-----|
| Runtime | Electron 35 (Chromium 134, Node 22.14) | Latest, service worker IPC support |
| Framework | React 19 + TypeScript | Standard |
| Bundler | Vite + electron-vite | Fast, proven Electron integration |
| 3D Globe | CesiumJS 1.x | Industry standard for satellite viz, CZML support |
| 2D Map | MapLibre GL JS | BSD-licensed, GPU-rendered vector tiles |
| Satellite Propagation | satellite.js v7 | SGP4/SDP4, pure JS, zero deps |
| GeoTIFF/COG | geotiff.js v3 | HTTP range streaming, band extraction |
| GDAL (native) | gdal-async v3.12 | Native binding, NOT WASM (per gdal3.js own docs) |
| HDF5 | h5wasm v0.10 | WASM-compiled HDF5 C lib |
| Image Processing | sharp v0.34 | Compositing, colormap rendering, PNG export |
| Projection | proj4 v2.20 | CRS transforms, pure JS |
| Video/Timelapse | fluent-ffmpeg + ffmpeg-static | H.264/WebM encode, bundled binary |
| Database | better-sqlite3 | Metadata, TLE cache, API responses |
| Tile Cache | PMTiles | Single-file tile archive, range-read compatible |
| STAC Client | @camptocamp/ogc-client | Best JS STAC API query lib |
| Styling | Tailwind CSS v4 | Utility-first, dark mode native |
| Design System | Neo-Noir Glass Monitor (/reporestyleneo) | Dark glass panels, mission control aesthetic |

### Python Sidecar (bundled via conda-pack)

Required for operations JS can't handle:

| Task | Tool |
|------|------|
| JP2 reading (Sentinel-2 primary format) | rasterio + GDAL |
| Raster warping/reprojection | gdalwarp |
| CRS-aware mosaicking | rasterio.merge |
| Dynamic tile serving | TiTiler (FastAPI) |
| NetCDF4 complex groups | xarray + netCDF4 |
| Atmospheric correction | ACOLITE |

Sidecar spawns at app boot on a random port, tears down on quit.

---

## Architecture

```
┌─────────────────────────────────────────────────────────┐
│ ELECTRON MAIN PROCESS                                   │
│                                                         │
│  ├── better-sqlite3 (TLE cache, metadata, API catalog)  │
│  ├── Python sidecar → TiTiler tile server (localhost:N)  │
│  ├── Python sidecar → GDAL worker (JP2/HDF/warp)        │
│  ├── Worker threads → gdal-async (GeoTIFF COG decode)    │
│  ├── Worker threads → satellite.js (orbit propagation)   │
│  ├── WebSocket/SSE clients → live feeds                  │
│  ├── STAC/CMR API clients → catalog search               │
│  └── IPC bridge ←→ Renderer                              │
│                                                         │
├─────────────────────────────────────────────────────────┤
│ RENDERER (Context Isolated)                             │
│                                                         │
│  ├── BrowserView A: CesiumJS 3D Globe                   │
│  │   └── Satellite positions, orbit paths, footprints   │
│  │                                                      │
│  ├── BrowserView B: MapLibre GL 2D Map                  │
│  │   └── Imagery overlays, analysis layers, heatmaps    │
│  │                                                      │
│  └── React UI Shell                                     │
│      ├── Satellite Catalog Panel                        │
│      ├── Data Search Panel (STAC/CMR)                   │
│      ├── Imagery Analysis Console                       │
│      ├── Pass Prediction Timeline                       │
│      ├── Band Math Calculator                           │
│      ├── Time-lapse Studio                              │
│      └── System Status Bar                              │
│                                                         │
├─────────────────────────────────────────────────────────┤
│ OFFLINE LAYER                                           │
│  ├── PMTiles basemap (regional or global)               │
│  ├── Filesystem COG cache (LRU, configurable GB cap)    │
│  ├── SQLite queue (replay API calls when online)        │
│  └── Service Worker tile intercept                      │
└─────────────────────────────────────────────────────────┘
```

### Memory Management
- V8 heap: `--max-old-space-size=8192` explicit
- CesiumJS tile cache: `tileCacheSize = 100`
- SharedArrayBuffer for raster pipelines (allocate once, reuse)
- Time-lapse frames render to disk (temp PNGs), not memory
- Monitor `process.memoryUsage()`, warn at 75% ceiling

### IPC Design
- `ipcMain.handle` / `ipcRenderer.invoke` (promise-based) for request/response
- Fire-and-forget events for streaming position updates
- Never block main process with sync ops
- CesiumJS + MapLibre in separate BrowserViews (never same GL context)

---

## Data Sources (Integrated at Launch)

### Tier 1 — Core (MVP)

| Source | Data | Auth | Protocol |
|--------|------|------|----------|
| CelesTrak | TLE orbital data, 47-50k objects | None | REST/JSON, 2h refresh |
| AWS Earth Search (element84) | Sentinel-2, Landsat, DEM | None | STAC 1.1 |
| NASA CMR-STAC | 60+ providers, all NASA data | Search: none; Download: Earthdata Login | STAC 1.0 |
| NOAA GOES (AWS) | GOES-16/17/18 near-real-time imagery | None | S3 direct, SSE notifications |
| NASA FIRMS | Active fire data, global | API key (free) | REST/GeoJSON |
| NASA Worldview/GIBS | 1200+ imagery layers | None | WMTS tiles |

### Tier 2 — Extended

| Source | Data | Auth | Protocol |
|--------|------|------|----------|
| Copernicus Data Space STAC | Sentinel-1/2/3/5P | CDSE account (free) | STAC 1.1, OData |
| Microsoft Planetary Computer | 100+ datasets | SAS token (free) | STAC 1.1 |
| USGS LandsatLook | Landsat Collection 2 | None | STAC |
| Space-Track.org | Full orbital catalog + metadata | Free account | REST |
| N2YO | Real-time positions, pass predictions | API key (free) | REST |
| NASA SDO | Solar imagery | None | FITS/JPEG |

### Tier 3 — Specialist

| Source | Data | Auth |
|--------|------|------|
| SatNOGS | Observation network data | None |
| JAXA G-Portal | ALOS, GCOM, Himawari | Account |
| ISRO Bhuvan | Indian satellite data | Account |
| Radiant MLHub | ML training datasets | API key |

---

## Feature Modules

### Module 1: Satellite Tracker (Core)

**Real-time 3D orbital visualization of all tracked objects.**

- Load full TLE catalog from CelesTrak (47-50k objects)
- SGP4/SDP4 propagation via satellite.js in Web Worker
- 3D globe rendering via CesiumJS with orbit path polylines
- Category filtering: Weather, EO, Comms, Stations, Science, Amateur, Debris
- Search by NORAD ID, name, international designator
- Click satellite → info panel (altitude, velocity, period, inclination, epoch age)
- Ground track projection (90+ min forward, antimeridian-aware split)
- Footprint/coverage circle visualization
- Satellite count badges per category
- Auto-refresh TLEs every 2 hours (CelesTrak rate limit aware)
- Performance target: 2-5k rendered entities (CesiumJS limit), full 50k searchable

### Module 2: Pass Predictor

**When can I see/receive a satellite from my location?**

- Set observer location (manual coords, city search, GPS if available)
- Compute visible passes for selected satellite(s)
- Three conditions: above horizon (>10deg), satellite sunlit, observer in darkness
- Sun shadow calculation (ECI sun position, shadow cone check)
- Timeline visualization of upcoming passes (horizontal bar chart)
- Pass details: AOS/LOS times, max elevation, azimuth, duration
- Visual vs radio pass distinction
- Exportable schedule (iCal, CSV)
- Notification system: alert N minutes before pass (Electron notification API)

### Module 3: Data Catalog Search

**Unified search across all satellite imagery providers.**

- Single search bar queries: STAC (Earth Search, CMR-STAC, Copernicus, Planetary Computer, LandsatLook)
- Filter by: bounding box (draw on map), date range, cloud cover %, collection, satellite
- Results as a list with thumbnail previews (quicklook assets)
- Click result → preview on map (COG streaming via geotiff.js, HTTP range requests)
- Download manager: queue downloads, track progress, resume interrupted
- Authentication manager: store API keys / Earthdata Login / CDSE tokens securely (Electron safeStorage)
- Provider status indicators (online/offline/rate-limited)
- Saved searches (persist to SQLite)

### Module 4: Imagery Viewer

**View, overlay, compare satellite imagery on the map.**

- Load GeoTIFF/COG from local file or remote URL
- Automatic georeferencing + projection handling (proj4)
- Overlay on CesiumJS globe or MapLibre 2D map
- Multi-layer management (opacity, visibility, z-order)
- Split-screen compare (side-by-side or swipe)
- Temporal slider: step through imagery dates for same area
- Pan-sharpen preview (combine high-res pan with multispectral)
- Metadata inspector: read all GeoTIFF tags, band info, CRS, resolution

### Module 5: Band Math & Analysis Console

**Spectral analysis tools built into the viewer.**

Pre-built indices with one-click application:

| Index | Formula | Use |
|-------|---------|-----|
| True Color | R/G/B bands | Natural appearance |
| False Color IR | NIR/Red/Green | Vegetation emphasis |
| NDVI | (NIR-Red)/(NIR+Red) | Vegetation health, -1 to 1 |
| NDWI | (Green-NIR)/(Green+NIR) | Water detection |
| NDSI | (Green-SWIR)/(Green+SWIR) | Snow/ice, >0.4 = snow |
| Urban Heat | TIR band + colormap | Thermal analysis |
| Fire Detection | SWIR2/SWIR1/Red | Active fire highlighting |
| Moisture Stress | (NIR-SWIR)/(NIR+SWIR) | Drought monitoring |

- Custom band math editor (formula input, any band combination)
- Colormap selector (viridis, magma, RdYlGn, custom)
- Histogram display per band
- Statistics panel: min, max, mean, stddev per region
- ROI (region of interest): draw polygon, compute stats within
- Export result as GeoTIFF or PNG with legend

### Module 6: Composite Builder

**Combine multiple satellite passes/scenes into unified images.**

- Multi-scene mosaicking (CRS-aware, via Python/rasterio sidecar)
- Cloud masking: use QA bands to exclude cloudy pixels
- Temporal compositing: median/mean/max composite over date range (cloud-free synthesis)
- Ortho-mosaic from overlapping scenes
- Progress indicator (heavy ops happen in Python subprocess)
- Output: COG format, auto-cached locally
- Preset recipes: "Best pixel over 30 days", "Greenest pixel (max NDVI)", "Most recent clear"

### Module 7: Time-Lapse Studio

**Generate animations from temporal satellite data.**

- Select area of interest on map
- Select date range and satellite/collection
- Auto-fetch all available scenes (STAC search)
- Process frames: apply band math, cloud mask, normalize
- Preview playback in-app (frame-by-frame, adjustable FPS)
- Export: H.264 MP4, WebM, or GIF (via fluent-ffmpeg)
- Annotations: date stamp overlay, scale bar, title
- Use cases: hurricane tracking, deforestation, urban growth, sea ice, wildfire spread
- Frame generation in Worker threads, encode via ffmpeg

### Module 8: GOES Real-Time Weather

**Near-real-time geostationary weather satellite imagery.**

- GOES-16 (East), GOES-18 (West) full-disk and CONUS
- Channels: visible, IR, water vapor, fire detection (bands 1-16)
- Auto-update: SSE subscription to AWS S3 notifications for new imagery
- Animation loop of last N hours (built-in for weather monitoring)
- Overlay on globe or 2D map, synced with tracked satellite positions
- Himawari-8/9 and MeteoSat integration (Tier 2)

### Module 9: NASA GIBS Layer Browser

**Access NASA's 1200+ global imagery layers.**

- Browse/search GIBS (Global Imagery Browse Services) layer catalog
- Toggle layers on/off on the map (WMTS tile protocol)
- Date picker per layer (most layers have temporal extent)
- Categories: atmosphere, biosphere, cryosphere, land surface, ocean, events
- Combine with own analysis (GIBS base + custom NDVI overlay)
- Pre-built "recipes": fire watch (FIRMS + VIIRS), vegetation (MODIS NDVI), aerosols

### Module 10: Active Fire Monitor

**Real-time global fire detection dashboard.**

- NASA FIRMS data feed (MODIS + VIIRS)
- Fire hotspots plotted on map with confidence coloring
- Filter by region, date range, confidence level
- Combine with GOES fire detection channel
- Alert zones: draw an AOI, get notified of new fires within it
- Time animation of fire progression
- Export fire data (GeoJSON, CSV, KML)

### Module 11: Settings & Credential Manager

- API key storage (Electron safeStorage, encrypted)
- Earthdata Login OAuth flow
- CDSE (Copernicus) token management
- Space-Track.org credentials
- Observer location (lat/lon/alt for pass predictions)
- Cache settings (max GB, auto-prune policy)
- Offline basemap management (download PMTiles regions)
- Theme: dark mode default (Neo-Noir Glass Monitor)
- Units: metric/imperial toggle
- Proxy settings (for corporate/restricted networks)
- Python sidecar status + config

---

## UI Layout

```
┌──────────────────────────────────────────────────────────────┐
│ TITLE BAR (frameless, custom)     [_] [□] [X]               │
├──────────────────────────────────────────────────────────────┤
│ TOOLBAR: [Tracker] [Catalog] [Imagery] [Analysis] [Weather] │
├──────┬───────────────────────────────────────────┬───────────┤
│      │                                           │           │
│  S   │                                           │  DETAIL   │
│  I   │          PRIMARY VIEW                     │  PANEL    │
│  D   │     (CesiumJS Globe / MapLibre 2D)        │           │
│  E   │                                           │  Satellite│
│  B   │          Tab: 3D Globe | 2D Map            │  Info     │
│  A   │                                           │  Search   │
│  R   │                                           │  Results  │
│      │                                           │  Band     │
│  Sat │                                           │  Math     │
│  List│                                           │  Metadata │
│  Cat.│                                           │           │
│  Fav │                                           │           │
│      │                                           │           │
├──────┴───────────────────────────────────────────┴───────────┤
│ BOTTOM PANEL (collapsible)                                   │
│ [Pass Timeline] [Download Queue] [Processing Jobs] [Console] │
├──────────────────────────────────────────────────────────────┤
│ STATUS BAR: [Online ●] [TLE: 2m ago] [Cache: 4.2GB/20GB]    │
│ [CPU] [Mem] [Python: Running] [Sats Tracked: 2,847]         │
└──────────────────────────────────────────────────────────────┘
```

- **Sidebar**: satellite list, category tree, favorites/recent
- **Primary View**: switchable 3D globe / 2D map (separate GL contexts)
- **Detail Panel**: contextual (satellite info, search results, band math controls)
- **Bottom Panel**: timeline, downloads, processing queue, debug console
- **Status Bar**: system health, connection status, cache usage, Python sidecar state

All panels resizable, collapsible, persist layout to localStorage.

---

## Project Structure

```
downlink/
├── package.json
├── electron-vite.config.ts
├── tsconfig.json
├── tailwind.config.ts
├── CLAUDE.md                    # Project-level directives
├── changelog.md
│
├── src/
│   ├── main/                    # Electron main process
│   │   ├── index.ts             # App entry, window creation
│   │   ├── ipc/                 # IPC handlers
│   │   │   ├── catalog.ts       # STAC/CMR search handlers
│   │   │   ├── tracking.ts      # TLE fetch, propagation dispatch
│   │   │   ├── imagery.ts       # File I/O, GDAL ops
│   │   │   ├── downloads.ts     # Download queue management
│   │   │   ├── settings.ts      # Config, credentials (safeStorage)
│   │   │   └── processing.ts    # Python sidecar communication
│   │   ├── workers/             # Worker threads
│   │   │   ├── propagator.ts    # satellite.js orbit propagation
│   │   │   ├── raster.ts        # GeoTIFF/COG processing
│   │   │   └── bandmath.ts      # Band math computation
│   │   ├── services/            # Backend services
│   │   │   ├── tle-manager.ts   # CelesTrak sync, SQLite cache
│   │   │   ├── stac-client.ts   # Unified STAC search
│   │   │   ├── goes-feed.ts     # GOES SSE real-time
│   │   │   ├── firms-client.ts  # NASA FIRMS fire data
│   │   │   ├── gibs-catalog.ts  # NASA GIBS layer catalog
│   │   │   ├── tile-server.ts   # Python TiTiler sidecar mgmt
│   │   │   └── download-queue.ts
│   │   ├── db/                  # Database
│   │   │   ├── schema.ts        # SQLite schema
│   │   │   ├── migrations/
│   │   │   └── queries.ts
│   │   └── python/              # Python sidecar scripts
│   │       ├── tile_server.py   # TiTiler setup
│   │       ├── gdal_worker.py   # JP2/HDF/warp operations
│   │       └── requirements.txt
│   │
│   ├── preload/
│   │   └── index.ts             # Context bridge API
│   │
│   └── renderer/                # React UI
│       ├── index.html
│       ├── main.tsx             # React root
│       ├── App.tsx
│       ├── components/
│       │   ├── layout/
│       │   │   ├── Titlebar.tsx
│       │   │   ├── Toolbar.tsx
│       │   │   ├── Sidebar.tsx
│       │   │   ├── DetailPanel.tsx
│       │   │   ├── BottomPanel.tsx
│       │   │   └── StatusBar.tsx
│       │   ├── globe/
│       │   │   ├── CesiumView.tsx    # 3D globe wrapper
│       │   │   ├── SatelliteEntity.ts
│       │   │   ├── OrbitPath.ts
│       │   │   └── Footprint.ts
│       │   ├── map/
│       │   │   ├── MapLibreView.tsx  # 2D map wrapper
│       │   │   └── ImageryLayer.ts
│       │   ├── tracker/
│       │   │   ├── SatelliteList.tsx
│       │   │   ├── SatelliteInfo.tsx
│       │   │   ├── CategoryTree.tsx
│       │   │   └── PassTimeline.tsx
│       │   ├── catalog/
│       │   │   ├── SearchBar.tsx
│       │   │   ├── SearchResults.tsx
│       │   │   ├── FilterPanel.tsx
│       │   │   └── ProviderStatus.tsx
│       │   ├── analysis/
│       │   │   ├── BandMathPanel.tsx
│       │   │   ├── IndexSelector.tsx
│       │   │   ├── ColormapPicker.tsx
│       │   │   ├── HistogramChart.tsx
│       │   │   └── ROITool.tsx
│       │   ├── composite/
│       │   │   ├── CompositeBuilder.tsx
│       │   │   ├── CloudMaskConfig.tsx
│       │   │   └── RecipeSelector.tsx
│       │   ├── timelapse/
│       │   │   ├── TimelapseStudio.tsx
│       │   │   ├── FramePreview.tsx
│       │   │   └── ExportConfig.tsx
│       │   ├── weather/
│       │   │   ├── GOESViewer.tsx
│       │   │   ├── ChannelSelector.tsx
│       │   │   └── AnimationLoop.tsx
│       │   ├── fire/
│       │   │   ├── FireMonitor.tsx
│       │   │   ├── AlertZones.tsx
│       │   │   └── FireTimeline.tsx
│       │   ├── settings/
│       │   │   ├── SettingsPanel.tsx
│       │   │   ├── CredentialManager.tsx
│       │   │   └── CacheManager.tsx
│       │   └── shared/
│       │       ├── GlassPanel.tsx
│       │       ├── LoadingState.tsx
│       │       ├── EmptyState.tsx
│       │       └── MicroInteractions.tsx
│       ├── hooks/
│       │   ├── useSatellite.ts
│       │   ├── useSTACSearch.ts
│       │   ├── useRasterData.ts
│       │   ├── usePassPrediction.ts
│       │   └── useGOESFeed.ts
│       ├── stores/              # Zustand state
│       │   ├── trackingStore.ts
│       │   ├── catalogStore.ts
│       │   ├── imageryStore.ts
│       │   └── uiStore.ts
│       └── lib/
│           ├── stac.ts          # STAC helpers
│           ├── bandmath.ts      # Client-side band math utils
│           ├── projections.ts   # proj4 wrappers
│           └── formats.ts       # Format detection, codec routing
│
├── resources/                   # Bundled assets
│   ├── icons/
│   ├── basemap/                 # Optional PMTiles basemap
│   └── python/                  # Bundled Python env (conda-pack)
│
└── tests/
    ├── unit/
    │   ├── propagator.test.ts
    │   ├── bandmath.test.ts
    │   ├── stac-client.test.ts
    │   └── tle-parser.test.ts
    ├── integration/
    │   ├── ipc.test.ts
    │   ├── sqlite.test.ts
    │   └── python-sidecar.test.ts
    └── e2e/
        └── app.spec.ts
```

---

## Implementation Phases

### Phase 1: Foundation (MVP)
**Goal: Track satellites on a 3D globe with basic data search.**

1. Electron 35 + React 19 + Vite + TypeScript scaffold
2. CesiumJS 3D globe in BrowserView (ion-free, community token or OSM basemap)
3. TLE loading from CelesTrak (JSON format, no auth)
4. satellite.js propagation in Worker thread
5. Satellite rendering on globe (positions, orbit paths, ground tracks)
6. Category filtering (Weather, EO, Comms, Stations, Science, Amateur)
7. Click-to-select with info panel (altitude, velocity, period, NORAD ID)
8. Observer location setting + basic pass prediction
9. better-sqlite3 for TLE caching
10. Neo-Noir Glass Monitor UI shell (frameless, dark glass panels)
11. Status bar with satellite count, TLE age, memory usage

### Phase 2: Data Catalog
**Goal: Search and preview satellite imagery from multiple providers.**

1. STAC client integration (@camptocamp/ogc-client)
2. Earth Search (element84) — Sentinel-2 + Landsat, no auth
3. NASA CMR-STAC — all NASA data
4. Unified search UI: bbox on map, date range, cloud filter
5. Result list with quicklook thumbnails
6. COG streaming preview on map (geotiff.js HTTP range)
7. Download manager with queue and progress tracking
8. Credential manager (Electron safeStorage)
9. MapLibre 2D view for imagery overlay

### Phase 3: Analysis
**Goal: Band math, indices, spectral analysis on loaded imagery.**

1. Band math engine (typed array ops in Worker thread)
2. Pre-built index library (NDVI, NDWI, NDSI, fire, urban heat, moisture)
3. Custom formula editor
4. Colormap rendering (viridis, magma, RdYlGn, etc.)
5. Histogram display per band
6. ROI polygon tool with zonal statistics
7. Export results (GeoTIFF, PNG + legend)
8. Python sidecar setup (TiTiler + GDAL worker)
9. JP2 support via Python sidecar (Sentinel-2 native format)

### Phase 4: Compositing & Time-Lapse
**Goal: Multi-scene composites and temporal animations.**

1. Composite builder UI
2. Cloud masking via QA bands
3. Temporal compositing (median/mean/max over date range)
4. Mosaic builder (Python/rasterio sidecar)
5. Time-lapse studio: fetch temporal stack, process, preview, export
6. ffmpeg integration (fluent-ffmpeg + ffmpeg-static)
7. Frame annotations (date stamp, scale bar)
8. Export: MP4, WebM, GIF

### Phase 5: Real-Time Weather & Fire
**Goal: Live geostationary weather feeds and fire monitoring.**

1. GOES-16/18 real-time feed (AWS S3 SSE)
2. Multi-channel viewer (16 bands)
3. Weather animation loop (last N hours)
4. NASA FIRMS fire data integration
5. Fire hotspot map with confidence coloring
6. Alert zones with Electron notifications
7. GIBS layer browser (1200+ NASA layers)

### Phase 6: Polish & Ship
**Goal: Offline capability, performance, distribution.**

1. PMTiles offline basemap
2. Service Worker tile caching
3. Offline queue (replay API calls on reconnect)
4. Performance optimization (sgp4.gl GPU for full catalog if needed)
5. Planetary Computer + Copernicus STAC integration
6. Split-screen compare mode
7. Keyboard shortcuts (mission control feel)
8. Cross-platform build (Linux, macOS, Windows)
9. Auto-updater
10. Installer/DMG/AppImage packaging

---

## Key Dependencies (package.json core)

```json
{
  "dependencies": {
    "cesium": "^1.124",
    "maplibre-gl": "^4.8",
    "satellite.js": "^7.0",
    "geotiff": "^3.0",
    "gdal-async": "^3.12",
    "h5wasm": "^0.10",
    "sharp": "^0.34",
    "proj4": "^2.20",
    "better-sqlite3": "^11",
    "@camptocamp/ogc-client": "^1",
    "fluent-ffmpeg": "^2.1",
    "ffmpeg-static": "^5",
    "zustand": "^5",
    "react": "^19",
    "react-dom": "^19",
    "tailwindcss": "^4"
  },
  "devDependencies": {
    "electron": "^35",
    "electron-vite": "^3",
    "typescript": "^5.7",
    "vitest": "^3",
    "@playwright/test": "^1.50",
    "vite": "^6"
  }
}
```

---

## Performance Targets

| Metric | Target |
|--------|--------|
| App startup to interactive globe | <3s |
| TLE catalog load (50k objects) | <1s |
| Propagate 5k objects at 1Hz | <50ms/tick |
| COG preview (first tile visible) | <500ms |
| Band math on single Landsat scene (7 bands) | <2s |
| Time-lapse export (30 frames, 1080p) | <3min |
| Memory ceiling (steady state) | <4GB |
| Memory ceiling (heavy processing) | <8GB |
| Offline app launch | <5s |
| SQLite query (TLE lookup by NORAD ID) | <1ms |

---

## Risk Register

| Risk | Impact | Mitigation |
|------|--------|------------|
| CesiumJS ion token / licensing confusion | Globe won't render | Use community imagery (OSM, natural earth), NOT ion-hosted assets. CesiumJS itself is Apache 2.0. |
| gdal-async native build fails cross-platform | No JP2/warp support | Fallback: Python-only GDAL via sidecar. Or prebuild binaries per platform. |
| Python sidecar adds install complexity | User friction | conda-pack bundles entire env. Extract on first run. ~500MB compressed. |
| CelesTrak rate limiting (strict 1 req/update cycle) | Stale TLEs | Cache locally, respect 2h cycle, batch all category downloads in one sweep. |
| Electron memory with large rasters | OOM crashes | Never load full files. COG streaming only. Process in worker, write to disk, display tiles. |
| CesiumJS + MapLibre GL context conflicts | Frame drops | Separate BrowserViews enforced. Never same renderer process for both. |
| STAC API inconsistencies across providers | Search failures | Normalize responses in stac-client.ts adapter. Test against all 5 providers. |

---

## What This ISN'T

- Not a GIS replacement (no vector editing, no full spatial SQL)
- Not an SDR decoder (SatDump exists, don't reinvent)
- Not a radio tracker (no Hamlib/rig control)
- Not trying to download the entire Landsat archive

This is the **mission control layer** that makes all public satellite data accessible from one interface, with enough processing power to actually do something useful with it.
