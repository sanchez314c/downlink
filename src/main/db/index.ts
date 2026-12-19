import Database from 'better-sqlite3'
import path from 'path'
import { app } from 'electron'

let db: Database.Database | null = null

function initSchema(database: Database.Database): void {
  database.exec(`
    CREATE TABLE IF NOT EXISTS satellites (
      norad_id INTEGER PRIMARY KEY,
      name TEXT NOT NULL,
      intl_designator TEXT,
      category TEXT NOT NULL DEFAULT 'unknown',
      tle_line1 TEXT NOT NULL,
      tle_line2 TEXT NOT NULL,
      epoch_ms INTEGER,
      period_min REAL,
      inclination REAL,
      eccentricity REAL,
      updated_at INTEGER NOT NULL DEFAULT (unixepoch())
    );

    CREATE TABLE IF NOT EXISTS settings (
      key TEXT PRIMARY KEY,
      value TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS favorites (
      norad_id INTEGER PRIMARY KEY,
      added_at INTEGER NOT NULL DEFAULT (unixepoch())
    );

    CREATE INDEX IF NOT EXISTS idx_satellites_category ON satellites(category);
    CREATE INDEX IF NOT EXISTS idx_satellites_name ON satellites(name);

    CREATE TABLE IF NOT EXISTS stac_searches (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      provider TEXT NOT NULL,
      collection TEXT,
      bbox TEXT,
      datetime_range TEXT,
      query_params TEXT,
      result_count INTEGER,
      created_at INTEGER NOT NULL DEFAULT (unixepoch() * 1000)
    );

    CREATE TABLE IF NOT EXISTS stac_items (
      id TEXT PRIMARY KEY,
      collection TEXT NOT NULL,
      provider TEXT NOT NULL,
      geometry TEXT NOT NULL,
      properties TEXT NOT NULL,
      assets TEXT NOT NULL,
      bbox TEXT,
      datetime_ms INTEGER,
      cloud_cover REAL,
      created_at INTEGER NOT NULL DEFAULT (unixepoch() * 1000)
    );

    CREATE TABLE IF NOT EXISTS imagery_downloads (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      stac_item_id TEXT NOT NULL,
      asset_key TEXT NOT NULL,
      url TEXT NOT NULL,
      local_path TEXT,
      file_size INTEGER,
      status TEXT NOT NULL DEFAULT 'pending',
      progress REAL DEFAULT 0,
      error TEXT,
      created_at INTEGER NOT NULL DEFAULT (unixepoch() * 1000),
      completed_at INTEGER
    );

    CREATE TABLE IF NOT EXISTS analysis_sessions (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      stac_item_id TEXT,
      source_path TEXT,
      index_type TEXT,
      band_expression TEXT,
      colormap TEXT DEFAULT 'viridis',
      result_stats TEXT,
      created_at INTEGER NOT NULL DEFAULT (unixepoch() * 1000)
    );

    CREATE TABLE IF NOT EXISTS weather_favorites (
      layer_id TEXT PRIMARY KEY,
      title TEXT NOT NULL,
      added_at INTEGER NOT NULL DEFAULT (unixepoch() * 1000)
    );

    CREATE TABLE IF NOT EXISTS fire_alert_zones (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      bbox TEXT NOT NULL,
      active INTEGER DEFAULT 1,
      last_checked INTEGER,
      created_at INTEGER NOT NULL DEFAULT (unixepoch() * 1000)
    );

    CREATE INDEX IF NOT EXISTS idx_stac_items_collection ON stac_items(collection);
    CREATE INDEX IF NOT EXISTS idx_stac_items_datetime ON stac_items(datetime_ms);
    CREATE INDEX IF NOT EXISTS idx_imagery_downloads_status ON imagery_downloads(status);

    -- ============================================================
    -- DOWNLINK v0.2 — Palantir-tier expansion
    -- ============================================================

    -- Telemetry: SatNOGS observations + decoded frames
    CREATE TABLE IF NOT EXISTS telemetry_observations (
      id INTEGER PRIMARY KEY,
      norad_id INTEGER NOT NULL,
      sat_name TEXT,
      station_id INTEGER,
      station_name TEXT,
      station_lat REAL,
      station_lon REAL,
      start_ts INTEGER NOT NULL,
      end_ts INTEGER,
      status TEXT,
      vetted_status TEXT,
      observation_text TEXT,
      waterfall_url TEXT,
      demod_data_url TEXT,
      payload TEXT,
      created_at INTEGER NOT NULL DEFAULT (unixepoch() * 1000)
    );
    CREATE INDEX IF NOT EXISTS idx_telem_obs_norad ON telemetry_observations(norad_id);
    CREATE INDEX IF NOT EXISTS idx_telem_obs_start ON telemetry_observations(start_ts);

    CREATE TABLE IF NOT EXISTS telemetry_packets (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      norad_id INTEGER NOT NULL,
      source TEXT NOT NULL,
      frame TEXT NOT NULL,
      decoded TEXT,
      received_at INTEGER NOT NULL,
      created_at INTEGER NOT NULL DEFAULT (unixepoch() * 1000)
    );
    CREATE INDEX IF NOT EXISTS idx_telem_pkts_norad ON telemetry_packets(norad_id);
    CREATE INDEX IF NOT EXISTS idx_telem_pkts_recv ON telemetry_packets(received_at);

    -- Maritime AIS
    CREATE TABLE IF NOT EXISTS ais_positions (
      mmsi INTEGER PRIMARY KEY,
      imo INTEGER,
      name TEXT,
      callsign TEXT,
      ship_type INTEGER,
      lat REAL NOT NULL,
      lon REAL NOT NULL,
      course REAL,
      heading REAL,
      speed REAL,
      nav_status INTEGER,
      destination TEXT,
      eta TEXT,
      length REAL,
      width REAL,
      draught REAL,
      last_ts INTEGER NOT NULL,
      updated_at INTEGER NOT NULL DEFAULT (unixepoch() * 1000)
    );
    CREATE INDEX IF NOT EXISTS idx_ais_type ON ais_positions(ship_type);
    CREATE INDEX IF NOT EXISTS idx_ais_ts ON ais_positions(last_ts);

    CREATE TABLE IF NOT EXISTS ais_history (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      mmsi INTEGER NOT NULL,
      lat REAL NOT NULL,
      lon REAL NOT NULL,
      course REAL,
      speed REAL,
      ts INTEGER NOT NULL
    );
    CREATE INDEX IF NOT EXISTS idx_ais_hist_mmsi ON ais_history(mmsi);
    CREATE INDEX IF NOT EXISTS idx_ais_hist_ts ON ais_history(ts);

    -- Aviation ADS-B
    CREATE TABLE IF NOT EXISTS aircraft_positions (
      icao TEXT PRIMARY KEY,
      callsign TEXT,
      origin_country TEXT,
      lat REAL NOT NULL,
      lon REAL NOT NULL,
      baro_altitude REAL,
      geo_altitude REAL,
      velocity REAL,
      heading REAL,
      vertical_rate REAL,
      on_ground INTEGER DEFAULT 0,
      squawk TEXT,
      spi INTEGER DEFAULT 0,
      position_source INTEGER DEFAULT 0,
      last_ts INTEGER NOT NULL,
      updated_at INTEGER NOT NULL DEFAULT (unixepoch() * 1000)
    );
    CREATE INDEX IF NOT EXISTS idx_aircraft_ts ON aircraft_positions(last_ts);
    CREATE INDEX IF NOT EXISTS idx_aircraft_country ON aircraft_positions(origin_country);

    CREATE TABLE IF NOT EXISTS aircraft_history (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      icao TEXT NOT NULL,
      lat REAL NOT NULL,
      lon REAL NOT NULL,
      altitude REAL,
      velocity REAL,
      heading REAL,
      ts INTEGER NOT NULL
    );
    CREATE INDEX IF NOT EXISTS idx_aircraft_hist_icao ON aircraft_history(icao);
    CREATE INDEX IF NOT EXISTS idx_aircraft_hist_ts ON aircraft_history(ts);

    -- Seismic (USGS)
    CREATE TABLE IF NOT EXISTS earthquakes (
      id TEXT PRIMARY KEY,
      magnitude REAL NOT NULL,
      magnitude_type TEXT,
      place TEXT,
      time INTEGER NOT NULL,
      updated INTEGER,
      url TEXT,
      felt INTEGER,
      tsunami INTEGER DEFAULT 0,
      sig INTEGER,
      type TEXT,
      title TEXT,
      alert_level TEXT,
      lat REAL NOT NULL,
      lon REAL NOT NULL,
      depth REAL NOT NULL,
      created_at INTEGER NOT NULL DEFAULT (unixepoch() * 1000)
    );
    CREATE INDEX IF NOT EXISTS idx_quakes_mag ON earthquakes(magnitude);
    CREATE INDEX IF NOT EXISTS idx_quakes_time ON earthquakes(time);
    CREATE INDEX IF NOT EXISTS idx_quakes_tsunami ON earthquakes(tsunami);

    -- Space weather (NOAA SWPC)
    CREATE TABLE IF NOT EXISTS space_weather_events (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      type TEXT NOT NULL,
      severity TEXT,
      start_ts INTEGER NOT NULL,
      end_ts INTEGER,
      summary TEXT,
      source TEXT,
      url TEXT,
      region TEXT,
      raw TEXT,
      created_at INTEGER NOT NULL DEFAULT (unixepoch() * 1000)
    );
    CREATE INDEX IF NOT EXISTS idx_sw_type ON space_weather_events(type);
    CREATE INDEX IF NOT EXISTS idx_sw_start ON space_weather_events(start_ts);

    CREATE TABLE IF NOT EXISTS aurora_kp (
      ts INTEGER PRIMARY KEY,
      kp REAL NOT NULL,
      observed REAL,
      predicted REAL,
      noaa_scale TEXT
    );

    CREATE TABLE IF NOT EXISTS solar_indices (
      ts INTEGER PRIMARY KEY,
      f107 REAL,
      sunspot_number REAL,
      a_index REAL,
      k_index REAL,
      xray_class TEXT,
      proton_flux REAL,
      electron_flux REAL
    );

    -- Astronomy: near-Earth objects
    CREATE TABLE IF NOT EXISTS near_earth_objects (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      designation TEXT,
      diameter_min_m REAL,
      diameter_max_m REAL,
      hazardous INTEGER DEFAULT 0,
      approach_ts INTEGER NOT NULL,
      approach_dist_km REAL,
      approach_dist_ld REAL,
      approach_vel_kms REAL,
      lat REAL,
      lon REAL,
      created_at INTEGER NOT NULL DEFAULT (unixepoch() * 1000)
    );
    CREATE INDEX IF NOT EXISTS idx_neo_approach ON near_earth_objects(approach_ts);
    CREATE INDEX IF NOT EXISTS idx_neo_hazardous ON near_earth_objects(hazardous);

    CREATE TABLE IF NOT EXISTS meteor_showers (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      peak_ts INTEGER,
      start_ts INTEGER,
      end_ts INTEGER,
      zhr INTEGER,
      radiant_ra REAL,
      radiant_dec REAL,
      parent_body TEXT,
      created_at INTEGER NOT NULL DEFAULT (unixepoch() * 1000)
    );

    CREATE TABLE IF NOT EXISTS exoplanet_transits (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      planet_name TEXT NOT NULL,
      host_name TEXT,
      ra_deg REAL,
      dec_deg REAL,
      discovery_method TEXT,
      period_days REAL,
      transit_depth_pct REAL,
      transit_duration_hrs REAL,
      next_transit_ts INTEGER,
      distance_pc REAL,
      equilibrium_temp_k REAL,
      created_at INTEGER NOT NULL DEFAULT (unixepoch() * 1000)
    );
    CREATE INDEX IF NOT EXISTS idx_exo_next ON exoplanet_transits(next_transit_ts);

    -- Mission ops
    CREATE TABLE IF NOT EXISTS mission_tasks (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      norad_id INTEGER,
      aoi TEXT NOT NULL,
      start_ts INTEGER,
      end_ts INTEGER,
      status TEXT DEFAULT 'pending',
      priority INTEGER DEFAULT 5,
      constraints TEXT,
      notes TEXT,
      created_at INTEGER NOT NULL DEFAULT (unixepoch() * 1000)
    );
    CREATE INDEX IF NOT EXISTS idx_tasks_status ON mission_tasks(status);

    CREATE TABLE IF NOT EXISTS coverage_windows (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      norad_id INTEGER NOT NULL,
      sensor TEXT,
      aoi TEXT NOT NULL,
      aos_ts INTEGER NOT NULL,
      los_ts INTEGER NOT NULL,
      max_elevation REAL,
      off_nadir REAL,
      sun_elevation REAL,
      created_at INTEGER NOT NULL DEFAULT (unixepoch() * 1000)
    );
    CREATE INDEX IF NOT EXISTS idx_cov_norad ON coverage_windows(norad_id);
    CREATE INDEX IF NOT EXISTS idx_cov_aos ON coverage_windows(aos_ts);

    CREATE TABLE IF NOT EXISTS link_budgets (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      norad_id INTEGER,
      band TEXT,
      frequency_ghz REAL,
      tx_power_dbw REAL,
      tx_gain_dbi REAL,
      rx_gain_dbi REAL,
      bandwidth_hz REAL,
      system_temp_k REAL,
      range_km REAL,
      eirp_dbw REAL,
      cno_dbhz REAL,
      margin_db REAL,
      data_rate_bps REAL,
      notes TEXT,
      created_at INTEGER NOT NULL DEFAULT (unixepoch() * 1000)
    );

    -- Alert engine
    CREATE TABLE IF NOT EXISTS alert_rules (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      enabled INTEGER DEFAULT 1,
      source TEXT NOT NULL,
      condition TEXT NOT NULL,
      threshold REAL,
      severity TEXT DEFAULT 'info',
      cooldown_min INTEGER DEFAULT 60,
      last_fired INTEGER,
      created_at INTEGER NOT NULL DEFAULT (unixepoch() * 1000)
    );

    CREATE TABLE IF NOT EXISTS alerts (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      rule_id INTEGER,
      source TEXT NOT NULL,
      severity TEXT NOT NULL,
      title TEXT NOT NULL,
      body TEXT,
      geometry TEXT,
      ts INTEGER NOT NULL,
      acknowledged INTEGER DEFAULT 0,
      created_at INTEGER NOT NULL DEFAULT (unixepoch() * 1000)
    );
    CREATE INDEX IF NOT EXISTS idx_alerts_ts ON alerts(ts);
    CREATE INDEX IF NOT EXISTS idx_alerts_ack ON alerts(acknowledged);

    -- ML inference results
    CREATE TABLE IF NOT EXISTS ml_inferences (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      model_name TEXT NOT NULL,
      model_version TEXT,
      source_url TEXT,
      bbox TEXT,
      detections INTEGER DEFAULT 0,
      confidence_mean REAL,
      result TEXT NOT NULL,
      thumbnail_path TEXT,
      process_ms INTEGER,
      created_at INTEGER NOT NULL DEFAULT (unixepoch() * 1000)
    );
    CREATE INDEX IF NOT EXISTS idx_ml_model ON ml_inferences(model_name);
    CREATE INDEX IF NOT EXISTS idx_ml_created ON ml_inferences(created_at);

    -- Generic time-series
    CREATE TABLE IF NOT EXISTS time_series (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      metric TEXT NOT NULL,
      ts INTEGER NOT NULL,
      value REAL NOT NULL,
      tags TEXT
    );
    CREATE INDEX IF NOT EXISTS idx_ts_metric ON time_series(metric, ts);
    CREATE INDEX IF NOT EXISTS idx_ts_ts ON time_series(ts);

    -- Operator log / story
    CREATE TABLE IF NOT EXISTS operator_log (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      ts INTEGER NOT NULL DEFAULT (unixepoch() * 1000),
      category TEXT,
      severity TEXT DEFAULT 'info',
      title TEXT NOT NULL,
      body TEXT,
      evidence_path TEXT,
      geometry TEXT,
      tags TEXT,
      pinned INTEGER DEFAULT 0
    );
    CREATE INDEX IF NOT EXISTS idx_oplog_ts ON operator_log(ts);
    CREATE INDEX IF NOT EXISTS idx_oplog_cat ON operator_log(category);

    -- Pipeline jobs (cross-module processing)
    CREATE TABLE IF NOT EXISTS pipeline_jobs (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      module TEXT NOT NULL,
      kind TEXT NOT NULL,
      status TEXT DEFAULT 'pending',
      params TEXT,
      result TEXT,
      error TEXT,
      started_at INTEGER,
      completed_at INTEGER,
      created_at INTEGER NOT NULL DEFAULT (unixepoch() * 1000)
    );
    CREATE INDEX IF NOT EXISTS idx_jobs_status ON pipeline_jobs(status);
    CREATE INDEX IF NOT EXISTS idx_jobs_module ON pipeline_jobs(module);
  `)
}

export function getDb(): Database.Database {
  if (!db) {
    const dbPath = path.join(app.getPath('userData'), 'downlink.db')
    db = new Database(dbPath)
    db.pragma('journal_mode = WAL')
    db.pragma('foreign_keys = ON')
    initSchema(db)
  }
  return db
}

export function closeDb(): void {
  if (db) {
    db.close()
    db = null
  }
}
