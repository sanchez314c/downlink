# Downlink — Project Directives

## Stack
Electron 35 + React 19 + TypeScript + Vite (electron-vite) + Tailwind 4 + satellite.js 7 + better-sqlite3 + CesiumJS + Zustand + chart.js

## Architecture
- Main process: Node.js, owns DB + API clients + worker threads
- Preload: context bridge, typed IPC API via `window.api.*` (15 domains)
- Renderer: React SPA, Zustand state, CesiumJS 3D globe (10 overlay classes)

## 15 Operating Modes (Toolbar tabs)
1. **Tracker** — satellite catalog, real-time positions, pass prediction
2. **Catalog** — STAC search across Element84 + NASA CMR
3. **Imagery** — COG viewer, layer management
4. **Analysis** — band math, spectral indices, histograms
5. **Weather** — GIBS layers, FIRMS fire hotspots, alert zones
6. **Telemetry** — SatNOGS observations + decoded frames
7. **Maritime** — AIS global ship traffic (simulator or AISHub)
8. **Aviation** — OpenSky ADS-B global aircraft
9. **Seismic** — USGS earthquake feed + query
10. **Sky** — NOAA SWPC space weather + NASA NeoWS + IMO meteors + TESS exoplanets + aurora
11. **Mission** — tasking planner + coverage windows + link budget + sensor footprints
12. **Alerts** — rule-based alert engine with real-time evaluation
13. **ML** — ship detection, cloud segmentation, thermal anomaly, change detection
14. **Analytics** — time-series storage + correlation
15. **Operator** — mission log + markdown brief export

## Key Rules
- `app.setName('downlink')` MUST be first call after imports in main/index.ts
- better-sqlite3 runs in main process ONLY, never renderer
- All IPC via domain:method pattern (tracking:getSatellites, alerts:evaluate, etc.)
- CelesTrak rate limit: 1 request per 2h update cycle per dataset — fetch sequentially, not parallel
- Worker threads for propagation (not web workers — needs Node APIs)
- Context isolation ON, node integration OFF, sandbox OFF
- satellite.js v7 API: `sunPos(jday(date))` returns `{rsun, rtasc, decl}` — pass `jday(date)` not `date`
- better-sqlite3 `.all()` returns `unknown[]` — cast through `Array<Record<string, unknown>>` before mapping

## satellite.js v7 API
```ts
import { twoline2satrec, propagate, gstime, eciToGeodetic, eciToEcf, ecfToLookAngles, degreesLong, degreesLat, sunPos, jday } from 'satellite.js'
```

## Design System
Neo-Noir Glass Monitor: dark backgrounds (#0a0e17), glass panels (backdrop-blur, semi-transparent), cyan/red accents, monospace data displays. NO emojis. NO em-dashes.

## Free Data Sources (no API key required for basic use)
- CelesTrak (TLE)
- SatNOGS (observations + telemetry)
- OpenSky Network (aircraft, anonymous OK)
- USGS Earthquakes
- NOAA SWPC (space weather)
- NASA NeoWS (DEMO_KEY works)
- NASA GIBS (imagery layers)
- NASA FIRMS (fire data, free key default)
- Element84 Earth Search (STAC)
- NASA CMR-STAC

## Optional User-Provided Keys (Settings panel)
- AISHub username + API key (for real AIS data)
- OpenSky username + password (for higher rate limits)
- NASA API key (replaces DEMO_KEY for higher NeoWS quota)
- FIRMS map key (default works, user key removes rate limit)

## ML Inference (Pure JS, no Python sidecar)
- All inference runs in main process via geotiff.js HTTP range reads
- Models: ship-detector-sar, cloud-segment-multispec, thermal-anomaly-zscore, change-detection-diff
- Results persisted to ml_inferences table with full JSON

## Background Services
- TLE refresh: every 2 hours
- Alert evaluator: every 5 minutes (broadcasts new alerts via IPC)
- Optional auto-refresh per module (maritime 60s, etc.)

## CelesTrak JSON API
```
GET https://celestrak.org/NORAD/elements/gp.php?GROUP=<group>&FORMAT=tle
```

## Launch
```bash
./run-source-linux.sh
# or
npm run dev
```

## Build
```bash
npm run build
```

## Typecheck
```bash
npx tsc -p tsconfig.node.json --noEmit  # main + preload
npx tsc -p tsconfig.web.json --noEmit   # renderer
```
