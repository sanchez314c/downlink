# Downlink Changelog

## 2026-06-22 - Palantir-Tier Expansion (v0.2.0)

Master Control absorbed Opus-era v0.1.0 (Tracker + Catalog + Imagery + Analysis + Weather) and expanded it into a unified satellite operations platform. 10 new modules added, ~24,000 LOC, 10 new external data sources, ML inference pipeline, alert engine, time-series analytics, mission ops console, operator log/story builder.

### Foundation
- Fixed all 12 pre-existing typecheck errors (CesiumJS types, satellite.js v7 API, preload cross-imports, GeoJSON namespace, GlassPanel style prop)
- DB schema expanded from 9 tables to 30 tables (+21 new covering telemetry/AIS/aircraft/earthquakes/space-weather/NEO/meteor/exoplanet/mission/alerts/ML/analytics/operator-log/pipeline-jobs)
- uiStore ActiveMode union extended to 15 modes
- Toolbar updated with all 15 mode entries + icons
- StatusBar mode labels for all 15 modes
- DetailPanel MODE_TITLES for all 15 modes
- App.tsx rewired to render all 15 sidebar/detail combinations and mount all 10 globe overlay hooks
- Background alert evaluator fires every 5 minutes, broadcasts new alerts via IPC

### New Modules (10)

**Telemetry (SatNOGS)**
- Real-time satellite observations from global ground station network
- Decoded telemetry packets
- Observatory satellite catalog
- Service: `src/main/services/satnogs-client.ts` (247 LOC)
- Sources: db.satnogs.org (free, no auth)

**Maritime (AIS)**
- Global ship traffic with realistic simulator fallback when no AISHub key
- Ship type classification (tanker/cargo/passenger/fishing/other)
- Track history per vessel
- Density heatmap (grid aggregations)
- Service: `src/main/services/ais-client.ts` (313 LOC)
- Sources: AISHub (optional user key) + simulator using 40 real major ports + great-circle routing

**Aviation (ADS-B)**
- Global aircraft positions via OpenSky Network
- Full kinematics (altitude, velocity, heading, vertical rate, squawk)
- Per-country stats
- Aircraft tracks (4D history)
- Service: `src/main/services/opensky-client.ts` (167 LOC)
- Sources: opensky-network.org (free anonymous, optional auth for higher rate limits)

**Seismic (USGS)**
- Real-time earthquake feed (M1+ / M2.5+ / M4.5+ / significant)
- Query by time/magnitude/bbox
- Detail with felt count, tsunami flag, PAGER alert level
- Stats: total, 24h, hour, largest 24h
- Service: `src/main/services/usgs-client.ts` (233 LOC)
- Sources: earthquake.usgs.gov (free)

**Sky (Space Weather + Astronomy)**
- NOAA SWPC: Kp index forecast, solar flares (X/M class detection), CME catalog, solar wind (density/speed/Bz), active regions, alerts
- NASA NeoWS: 7-day near-Earth object feed with close approach data
- IMO meteor shower calendar (11 major showers, year-rolled)
- TESS exoplanet transits (16 bright transiting systems with next-transit prediction)
- Aurora forecast (oval latitude derived from Kp)
- Service: `src/main/services/sky-client.ts` (630 LOC)
- Sources: services.swpc.noaa.gov, api.nasa.gov (DEMO_KEY works)

**Mission Ops**
- Tasking planner (CRUD with status/priority/constraints)
- Coverage window computation (SGP4 propagation over AOI)
- ITU-R link budget calculator (EIRP, FSPL, C/N0, margin)
- Sensor footprint projection (off-nadir geometry, horizon-limited)
- Service: `src/main/services/mission-ops.ts` (354 LOC)
- All algorithms in-process, no external API

**Alert Engine**
- Rule-based + anomaly detection
- Background evaluator (5-min interval)
- 7 default rules seeded on first run (M5+ quake, M6+ quake, tsunami, G3+ storm, X-class flare, hazardous NEO, high-confidence fire)
- Per-rule cooldown to prevent alert storms
- Real-time IPC broadcast of new alerts to renderer
- Service: `src/main/services/alert-engine.ts` (287 LOC)

**ML Inference (Pure-JS, no Python sidecar)**
- Ship detection on SAR (threshold + cluster labeling)
- Cloud segmentation (multispectral threshold)
- Thermal anomaly detection (z-score on brightness temperature)
- Change detection (diff + stddev threshold between two COGs)
- Service: `src/main/services/ml-inference.ts` (419 LOC)
- Works on any COG URL via HTTP range reads (geotiff.js)

**Time-Series Analytics**
- Generic metric storage (SQLite)
- Query with optional interval aggregation (avg/min/max/sum/count)
- Pearson correlation between two metrics with bucket alignment
- Prune by age
- Service: `src/main/services/timeseries.ts` (194 LOC)

**Operator Log / Story Builder**
- Mission narrative entries (observation/event/alert/decision/note/intel)
- Markdown body rendering (headers, bullets, code fences, links, bold, italic)
- Geo-pinned entries (GeoJSON Point/Polygon)
- Pin/bookmark important entries
- Markdown brief export (grouped by day, severity marked)
- Service: `src/main/services/operator-log.ts` (191 LOC)

### IPC + Preload
- 10 new IPC handler files in `src/main/ipc/`
- Preload types extended with full type-safe API for all 10 modules
- Preload bridge exposes `window.api.{telemetry, maritime, aviation, seismic, sky, mission, alerts, analytics, oplog, ml}`

### Renderer
- 10 new module folders under `src/renderer/src/components/`
- 10 new globe overlay classes under `src/renderer/src/components/globe/`
- 10 new Zustand stores
- 10 new hooks (9 globe hooks + 1 standalone for ML)
- Total renderer LOC added: ~13,000

### Build Verification
- `npx tsc -p tsconfig.node.json --noEmit`: 0 errors
- `npx tsc -p tsconfig.web.json --noEmit`: 0 errors
- `npx electron-vite build`: success (19 main chunks, 182 renderer modules, 1.7MB renderer bundle including CesiumJS)
- Smoke test: app launches, fetches 239 priority satellites from CelesTrak, no startup errors

### File Counts
- 157 TypeScript/TSX files (up from ~80)
- 27,971 total LOC (up from 3,697 - 7.5x expansion)

---



### Created
- `src/renderer/src/types/alerts.ts` (118 lines) - Severity/source color maps, label maps, geometry parser, relativeTime/utcTime helpers, re-exports of preload AlertRecord/AlertRuleRecord/AlertStatsRecord.
- `src/renderer/src/stores/alertsStore.ts` (304 lines) - Zustand store. Holds alerts/rules/stats/unackCount, severity/source/unackOnly filters, selectedAlertId, selectedRuleId, detailView. init() runs ensureDefaults + refresh, refresh() runs loadAlerts + loadRules + loadStats in parallel. Optimistic ack/ackAll with rollback on failure. onNewAlerts() bumps flashKey and refreshes. getFilteredAlerts() applies client side filters and sorts reverse chron.
- `src/renderer/src/hooks/useAlertsGlobe.ts` (41 lines) - Hook constructing AlertsOverlay, syncs alerts (filtered to those with geometry), selectedAlertId, and visibility gated by activeMode === 'alerts'.
- `src/renderer/src/components/globe/AlertsOverlay.ts` (220 lines) - Cesium overlay. Parses GeoJSON Point geometry, draws point + ellipse per alert. Severity drives radius (12k/20k/30k/45k m) and pixel size (5/7/9/12). Critical unacked alerts get pulsing CallbackProperty ellipse. Acknowledged alerts dimmed to alpha 0.3. Click handler maps entity back to alert id and fires onSelect callback. setSelected attaches floating label.
- `src/renderer/src/components/alerts/AlertsSidebar.tsx` (441 lines) - Top stats panel (total, last24h, unack big number, severity breakdown bars, 4x2 source count grid). Action row (Ack All, Refresh, Evaluate). Filter row (severity pills, source dropdown, unack toggle). Reverse chron alert feed with severity color bar, source badge, New indicator, relative time, title + body preview, dimmed style for acknowledged.
- `src/renderer/src/components/alerts/AlertsDetail.tsx` (547 lines) - Tabs: Alert Detail / Manage Rules. Alert detail shows severity + source badges, full title, body, geometry JSON preview, metadata table, related rule card, ack button. Rules Manager lists rules with enable/disable toggle, edit, delete. New Rule form: name, source, severity, condition, threshold, cooldown.

### Integration Needs
App.tsx still needs `mode === 'alerts'` wiring to render `<AlertsSidebar />` in the sidebar slot, `<AlertsDetail />` in the detail panel, and call `useAlertsGlobe(viewer)` alongside the other mode globe hooks. The pre-existing `App.tsx(200,18)` ActiveMode vs AppMode error is unrelated to this work and predates it.

### Verification
`npx tsc -p tsconfig.web.json --noEmit` reports zero errors in any alerts file. Only remaining project error is the pre-existing App.tsx StatusBar prop mismatch.
