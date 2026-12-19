# DOWNLINK — Build Plan (IMPLEMENT.md)

## Context

Building a unified satellite operations platform as an Electron desktop app. The satellite tools market is fragmented into 4 silos (tracking, imagery, signal, GIS) with zero unified desktop solutions. Downlink bridges all four. This is Phase 1: Foundation MVP — real-time satellite tracking on a 3D globe with pass prediction.

**Project location:** `/home/user/RAID/Development/Projects/portfolio/00-ACTIVE/downlink/`

**Reusable patterns from ListerAI** (`/home/user/RAID/Development/Projects/portfolio/00-ACTIVE/lister-ai/`):
- Electron 35.2.1 + React 19.1.0 + electron-vite 3.1.0 + Vite 6.3.3 + TS 5.8.3 + Tailwind 4.1.4
- IPC domain pattern: `window.api.<domain>.<method>()` → `ipcRenderer.invoke('domain:method')`
- Preload: generic `invoke<T>()` + `onEvent<T>()` helpers
- Window: frameless, transparent, centered on primary display, CSP headers, context isolation
- Config: `electron.vite.config.ts` with externalized native deps, separate main/preload/renderer builds
- Build: `electron-builder.yml` for AppImage/exe/dmg
- DB: `better-sqlite3` in main process only, accessed via IPC

---

## Phase 1: Foundation MVP — Satellite Tracker

### Wave 1: Scaffold + Backend (Sequential, 1 agent)

**Agent A: Project Scaffold + Backend Core**

Must complete before any other wave. Creates full project structure, installs deps, implements backend.

**Files created:**

Config layer:
- `package.json` — all Phase 1 deps (cesium, satellite.js, better-sqlite3, sharp, proj4, geotiff, zustand, react 19, tailwindcss 4, electron 35, electron-vite 3, vitest)
- `electron.vite.config.ts` — three-build config, externalize better-sqlite3/sharp, Tailwind plugin, `@/` alias
- `electron-builder.yml` — appId `com.downlink.app`, AppImage/exe/dmg targets, asar unpack native modules
- `tsconfig.json` — root composite
- `tsconfig.node.json` — main + preload (CommonJS, ESNext)
- `tsconfig.web.json` — renderer (ESNext, React JSX, DOM libs, `@/*` alias)
- `tailwind.config.ts` — dark mode class, custom Neo-Noir color palette
- `.gitignore` — node_modules, dist, out, *.db, .env, resources/python/env/
- `run-source-linux.sh` — auto-install deps, `npx electron-vite dev`
- `CLAUDE.md` — project-level directives

Main process:
- `src/main/index.ts` — app lifecycle, `app.setName('downlink')`, Linux transparency flag, `--max-old-space-size=8192`, frameless window creation, CSP headers (dev/prod with CelesTrak/NASA/AWS connect-src), ready-to-show, zoom persistence, context menu, IPC handler registration, TLE auto-refresh timer, graceful shutdown
- `src/main/ipc/index.ts` — `registerAllIpcHandlers(mainWindow)` dispatcher
- `src/main/ipc/tracking.ts` — handlers: `tracking:getTLEs`, `tracking:getCategories`, `tracking:searchSatellites`, `tracking:getSatelliteById`, `tracking:getPositions`, `tracking:toggleFavorite`, `tracking:getFavorites`
- `src/main/ipc/passes.ts` — handlers: `passes:predict`, `passes:getUpcoming`
- `src/main/ipc/settings.ts` — handlers: `settings:get`, `settings:set`, `settings:getAll`, `settings:getObserverLocation`, `settings:setObserverLocation`
- `src/main/ipc/window.ts` — handlers: minimize, maximize, close, isMaximized, onMaximizeChange

Database:
- `src/main/db/index.ts` — `getDb()`, `getRawDb()`, `closeDb()` using better-sqlite3, WAL mode, DB path in userData
- `src/main/db/schema.sql` — tables: `satellites` (norad_id PK, name, intl_designator, category, tle_line1, tle_line2, epoch, updated_at), `settings` (key PK, value JSON), `favorites` (norad_id PK, added_at), `pass_cache` (id, norad_id, observer_hash, aos, los, max_el, azimuth, computed_at)
- `src/main/db/queries.ts` — prepared statements for all CRUD ops

Services:
- `src/main/services/tle-manager.ts` — CelesTrak JSON API client, fetches by GROUP (stations, weather, resource, starlink, gps-ops, etc.), parses GP JSON format, upserts into SQLite, respects 2h rate limit, batch download all categories, last-update timestamp tracking
- `src/main/services/pass-predictor.ts` — compute passes for a satellite from observer location, satellite.js look angles + sun shadow check, returns AOS/LOS/max-el/azimuth/duration

Workers:
- `src/main/workers/propagator.ts` — Web Worker, receives satellite TLE array, runs satellite.js SGP4/SDP4 propagation at 1Hz, posts position arrays (lat, lon, alt, velocity) back to main, handles add/remove satellite commands

Preload:
- `src/preload/index.ts` — context bridge with typed API: `window.api.tracking.*`, `window.api.passes.*`, `window.api.settings.*`, `window.api.window.*`
- `src/preload/types.ts` — TypeScript interfaces for all IPC API shapes

Resources:
- `resources/icon.png` — placeholder 512x512 icon

**Verification:** `npm install` succeeds, `npx electron-vite dev` launches Electron window (blank renderer OK at this stage)

---

### Wave 2: Frontend Foundation (3 parallel agents, after Wave 1)

**Agent F1: UI Shell + Layout Components**

Neo-Noir Glass Monitor design. All layout components, shared primitives, Tailwind base styles.

**Files created:**
- `src/renderer/index.html` — root HTML, Cesium CSS import, dark background
- `src/renderer/src/main.tsx` — React 19 root render
- `src/renderer/src/App.tsx` — top-level layout: Titlebar → Toolbar → main area (Sidebar + PrimaryView + DetailPanel) → BottomPanel → StatusBar
- `src/renderer/src/assets/main.css` — Tailwind `@import`, Neo-Noir glass variables (--glass-bg, --glass-border, --accent-cyan, --accent-red, --surface-dark), scrollbar styling
- `src/renderer/src/components/layout/Titlebar.tsx` — frameless window controls (min/max/close via `window.api.window.*`), app title "DOWNLINK", maximize state tracking, drag region
- `src/renderer/src/components/layout/Toolbar.tsx` — mode tabs: Tracker, Catalog (disabled P2), Imagery (disabled P3), Analysis (disabled P3), Weather (disabled P5). Active tab state via uiStore
- `src/renderer/src/components/layout/Sidebar.tsx` — left panel, resizable width, collapsible. Renders children based on active mode
- `src/renderer/src/components/layout/DetailPanel.tsx` — right panel, resizable width, collapsible. Context-dependent content
- `src/renderer/src/components/layout/BottomPanel.tsx` — collapsible bottom panel with tabs: Pass Timeline, Console. Fixed height with drag-to-resize
- `src/renderer/src/components/layout/StatusBar.tsx` — bottom bar: online indicator, TLE freshness ("2m ago"), satellite count, memory usage (via performance.memory), mode label
- `src/renderer/src/components/shared/GlassPanel.tsx` — reusable glass morphism container (backdrop-blur, bg-opacity, border-subtle, rounded corners). Props: title, collapsible, className
- `src/renderer/src/components/shared/LoadingState.tsx` — centered spinner + message, glass panel variant
- `src/renderer/src/components/shared/EmptyState.tsx` — centered icon + title + description
- `src/renderer/src/components/shared/ResizeHandle.tsx` — drag handle for resizable panels (horizontal + vertical variants)

**Verification:** App renders full layout shell with all panels visible, resize handles work, titlebar controls work

---

**Agent F2: CesiumJS 3D Globe + Satellite Rendering**

CesiumJS integration, ion-free basemap, satellite entity management, orbit paths.

**Files created:**
- `src/renderer/src/components/globe/CesiumView.tsx` — CesiumJS Viewer wrapper, ion-free config (no `Ion.defaultAccessToken`), OpenStreetMap or Natural Earth imagery provider, dark globe theme (atmosphere, skyBox disabled for dark UI feel), Earth at night overlay option, clock set to real-time, resize observer for container, cleanup on unmount
- `src/renderer/src/components/globe/SatelliteLayer.ts` — manages CesiumJS entity collection for satellites, add/remove/update satellite points with label + billboard, color by category, click handler → emits selected satellite ID, scales point size by zoom level
- `src/renderer/src/components/globe/OrbitPath.ts` — renders orbit polyline for selected satellite, propagates 90min forward in 30s steps, converts ECI→geodetic→Cartesian3, handles antimeridian crossing (split polyline at +/-180), fading opacity along path
- `src/renderer/src/components/globe/GroundTrack.ts` — projects orbit path onto globe surface as a polyline, same propagation as OrbitPath but altitude clamped to ground
- `src/renderer/src/components/globe/Footprint.ts` — renders satellite footprint circle, radius computed from altitude: `R_earth * arccos(R_earth / (R_earth + alt))`, semi-transparent fill with category color border
- `src/renderer/src/components/globe/CameraControls.ts` — fly-to-satellite, fly-to-location, home view (Earth overview), orbital view (track satellite)
- `src/renderer/src/hooks/useSatellite.ts` — hook that connects propagator data (via IPC) to CesiumJS entities. Fetches TLE data on mount, starts propagation, updates entity positions at 1Hz via requestAnimationFrame + IPC stream
- `src/renderer/src/lib/cesium-config.ts` — CesiumJS build-time config: `CESIUM_BASE_URL` for Vite (workers/assets path), imagery provider setup, terrain provider (Cesium World Terrain if ion token provided, else ellipsoid)

**CesiumJS Vite integration notes:**
- Must configure `vite-plugin-cesium` or manually copy Cesium Workers/Assets to public dir
- `CESIUM_BASE_URL` env var needed for web workers
- Add `cesium` to Vite `optimizeDeps.exclude`

**Verification:** Globe renders in the primary view area, can rotate/zoom, dark appearance matches Neo-Noir theme

---

**Agent F3: Tracker UI + Zustand Stores + Hooks**

All tracker panel components, state management, pass prediction UI.

**Files created:**

Stores:
- `src/renderer/src/stores/trackingStore.ts` — Zustand store: `satellites: Map<number, SatelliteData>`, `selectedId: number | null`, `activeCategories: Set<string>`, `searchQuery: string`, `favorites: Set<number>`, `tleLastUpdated: Date | null`, `isLoading: boolean`. Actions: `loadSatellites()`, `selectSatellite(id)`, `toggleCategory(cat)`, `setSearch(q)`, `toggleFavorite(id)`, `updatePositions(positions[])`. Derived: `filteredSatellites` (by category + search)
- `src/renderer/src/stores/uiStore.ts` — Zustand store: `activeMode: 'tracker' | 'catalog' | 'imagery' | 'analysis' | 'weather'`, `sidebarOpen: boolean`, `sidebarWidth: number`, `detailPanelOpen: boolean`, `detailPanelWidth: number`, `bottomPanelOpen: boolean`, `bottomPanelHeight: number`, `bottomPanelTab: string`. Actions: `setMode()`, `toggle*()`, `set*Width/Height()`
- `src/renderer/src/stores/settingsStore.ts` — Zustand store: `observerLocation: { lat, lon, alt } | null`, `units: 'metric' | 'imperial'`, `tleRefreshInterval: number`, `cacheMaxGB: number`. Actions: `loadSettings()`, `setObserverLocation()`, `setUnits()`. Persist to main via IPC on change.

Types:
- `src/renderer/src/types/satellite.ts` — `SatelliteData` (norad_id, name, intl_designator, category, tle_line1, tle_line2, epoch, position?: {lat, lon, alt, velocity}), `SatelliteCategory` enum, `PassData` (norad_id, aos, los, max_elevation, azimuth_aos, azimuth_los, duration, is_visible), `ObserverLocation`

Tracker components:
- `src/renderer/src/components/tracker/SatelliteList.tsx` — virtualized list (react-window or manual virtual scroll), shows satellite name + NORAD ID + category badge + altitude, click to select, favorite star toggle, search input at top, category filter chips, satellite count. Connects to trackingStore filtered list.
- `src/renderer/src/components/tracker/SatelliteInfo.tsx` — detail panel content for selected satellite. Shows: name, NORAD ID, international designator, category, altitude (km), velocity (km/s), orbital period (min), inclination (deg), eccentricity, epoch age, TLE lines (monospace), ground coordinates (lat/lon). Live-updating values via store subscription.
- `src/renderer/src/components/tracker/CategoryTree.tsx` — collapsible category sections: Space Stations (icon), Weather, Earth Observation, Communications, Navigation (GPS/GLONASS/Galileo), Science, Amateur/CubeSats, Debris. Each shows count badge. Toggle all satellites in category visible/hidden.
- `src/renderer/src/components/tracker/PassTimeline.tsx` — horizontal timeline visualization for bottom panel. Shows upcoming passes as colored bars on a 24h timeline. Bar height = max elevation. Color = visual vs radio. Click pass → details tooltip (AOS, LOS, max el, duration). Requires observer location set.
- `src/renderer/src/components/tracker/PassPredictor.tsx` — observer location input (lat/lon/alt manual entry + "Use IP location" button), satellite selector (from favorites or search), prediction range (1-7 days), compute button, results table (sortable by time/elevation). Connects to `passes:predict` IPC.

Settings:
- `src/renderer/src/components/settings/SettingsPanel.tsx` — modal or slide-out panel. Sections: Observer Location (lat/lon/alt inputs, save), Units (metric/imperial toggle), TLE Refresh (interval selector), Cache (usage display, max GB slider, clear button). Reads/writes via settingsStore.

Hooks:
- `src/renderer/src/hooks/usePassPrediction.ts` — given norad_id + observer location + days, calls `passes:predict` IPC, returns `PassData[]` with loading state

**Verification:** Satellite list renders with category filtering and search, selecting a satellite shows info panel, pass predictor computes passes when observer location is set

---

### Wave 3: Integration + Wiring (1 agent, after Wave 2)

**Agent I1: Full Data Flow Wiring**

Connects all pieces: CelesTrak → SQLite → Worker → IPC → Zustand → CesiumJS. This agent reads all files from previous waves and wires the integration points.

**Tasks:**
1. Wire `src/main/index.ts` app.whenReady to:
   - Initialize DB
   - Register IPC handlers
   - Start TLE auto-refresh (immediate first fetch + 2h interval)
   - Spawn propagator worker
   - Create window

2. Wire propagator worker lifecycle:
   - Main process spawns worker on app ready
   - When TLEs loaded, send satellite data to worker
   - Worker posts positions back at 1Hz
   - Main process forwards positions to renderer via IPC stream event `tracking:positionUpdate`

3. Wire renderer data flow:
   - App.tsx mounts → trackingStore.loadSatellites() → IPC `tracking:getTLEs` → populates store
   - Set up position update listener → `window.api.tracking.onPositionUpdate(positions => trackingStore.updatePositions(positions))`
   - CesiumView subscribes to trackingStore → updates entity positions
   - SatelliteList subscribes to trackingStore → renders list
   - Click satellite in list → trackingStore.selectSatellite(id) → CesiumView flies to satellite → DetailPanel shows SatelliteInfo

4. Wire status bar live data:
   - TLE last-updated timestamp from trackingStore
   - Active satellite count from trackingStore
   - Memory usage via `performance.memory` polled every 5s
   - Online status via `navigator.onLine`

5. Wire pass predictor:
   - Observer location from settingsStore
   - Selected satellite from trackingStore
   - Compute passes via IPC → render in PassTimeline + PassPredictor

6. Fix any integration issues, ensure the full loop works

**Verification:** 
- App launches, globe renders
- TLEs auto-fetch from CelesTrak on startup
- Satellites appear as dots on globe within 5s of launch
- Clicking a satellite in the list flies the camera to it
- Orbit path renders for selected satellite
- Pass predictor works when observer location is set
- Status bar shows live data
- No console errors

---

### Wave 4: Tests + Launch Script (1 agent, after Wave 3)

**Agent T1: Tests + Polish**

**Files created:**
- `tests/unit/tle-parser.test.ts` — parse CelesTrak JSON GP format, validate fields, edge cases (missing fields, stale epoch)
- `tests/unit/propagator.test.ts` — satellite.js SGP4 propagation for known ISS TLE, verify position within tolerance, test velocity calculation, orbital period
- `tests/unit/pass-predictor.test.ts` — compute ISS pass from known location, verify AOS/LOS times, elevation angles
- `tests/unit/stores.test.ts` — trackingStore: load, select, filter, search, favorites. uiStore: mode switching, panel toggles.
- `vitest.config.ts` — Vitest config for unit tests

**Also:**
- Verify `run-source-linux.sh` works end-to-end
- Fix any remaining bugs from integration
- Ensure clean console (no warnings/errors)

---

## Phases 2-6 (Outlined, detailed at execution time)

### Phase 2: Data Catalog
STAC client → Earth Search + CMR-STAC → unified search UI → COG preview → download manager → credential manager → MapLibre 2D view

### Phase 3: Analysis
Band math engine → pre-built indices (NDVI, NDWI, etc.) → custom formula editor → colormap rendering → histogram → ROI tool → export → Python sidecar (TiTiler + GDAL)

### Phase 4: Compositing + Time-Lapse
Composite builder → cloud masking → temporal compositing → mosaic builder → time-lapse studio → ffmpeg integration → frame annotations → export

### Phase 5: Weather + Fire
GOES real-time feed → multi-channel viewer → weather animation → FIRMS fire data → fire hotspot map → alert zones → GIBS layer browser

### Phase 6: Polish + Ship
PMTiles offline basemap → Service Worker caching → offline queue → performance optimization → Copernicus/PC STAC → split-screen compare → keyboard shortcuts → cross-platform build → auto-updater → packaging

---

## Verification Plan (Phase 1 Complete)

1. `run-source-linux.sh` launches app cleanly
2. Globe renders with dark Neo-Noir theme
3. TLEs fetch from CelesTrak on startup (check SQLite: `SELECT COUNT(*) FROM satellites`)
4. Satellites render on globe as categorized colored dots
5. Category tree toggles satellite visibility
6. Search filters satellite list in real-time
7. Clicking satellite → camera flies to it, orbit path renders, info panel populates
8. Setting observer location → pass predictor computes upcoming passes
9. Pass timeline renders in bottom panel
10. Status bar shows: online, TLE age, satellite count, memory
11. All unit tests pass: `npx vitest run`
12. No console errors or unhandled promise rejections
13. Memory steady state < 1GB (globe + 3k satellites)

---

## Sub-Agent Execution Order

```
Wave 1: Agent A (scaffold + backend)     — SEQUENTIAL, must complete first
         ↓
Wave 2: Agent F1 (UI shell)              — PARALLEL
        Agent F2 (CesiumJS globe)         — PARALLEL
        Agent F3 (tracker UI + stores)    — PARALLEL
         ↓
Wave 3: Agent I1 (integration wiring)    — SEQUENTIAL, needs all Wave 2
         ↓
Wave 4: Agent T1 (tests + polish)        — SEQUENTIAL, needs Wave 3
```

Total: 6 sub-agents, 4 waves. Waves 2 is fully parallel (3 agents concurrent).
