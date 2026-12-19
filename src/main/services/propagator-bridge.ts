import type { Worker } from 'worker_threads'
import { getDb } from '../db/index.js'

let worker: Worker | null = null

export function setWorkerRef(w: Worker | null) {
  worker = w
}

export function pushSatellitesToWorker() {
  if (!worker) return
  const db = getDb()
  const rows = db.prepare('SELECT norad_id, tle_line1, tle_line2 FROM satellites').all() as Array<{ norad_id: number; tle_line1: string; tle_line2: string }>
  if (rows.length === 0) return
  worker.postMessage({
    type: 'setSatellites',
    satellites: rows.map(r => ({ noradId: r.norad_id, tleLine1: r.tle_line1, tleLine2: r.tle_line2 }))
  })
  console.log(`[Propagator] Pushed ${rows.length} satellites to worker`)
}
