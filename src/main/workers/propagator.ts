import { parentPort } from 'worker_threads'
import {
  twoline2satrec,
  propagate,
  gstime,
  eciToGeodetic,
  eciToEcf,
  degreesLat,
  degreesLong
} from 'satellite.js'

interface SatelliteInput {
  noradId: number
  tleLine1: string
  tleLine2: string
}

interface PositionOutput {
  noradId: number
  lat: number     // degrees
  lon: number     // degrees
  alt: number     // km
  velocity: number  // km/s
}

interface SetSatellitesMsg {
  type: 'setSatellites'
  satellites: SatelliteInput[]
}

interface StopMsg {
  type: 'stop'
}

type WorkerMessage = SetSatellitesMsg | StopMsg

// SatRec type from satellite.js
type SatRec = ReturnType<typeof twoline2satrec>

const activeSatellites = new Map<number, SatRec>()
let propagationInterval: NodeJS.Timeout | null = null

function startPropagation(): void {
  if (propagationInterval) clearInterval(propagationInterval)

  propagationInterval = setInterval(() => {
    const now = new Date()
    const gmst = gstime(now)
    const positions: PositionOutput[] = []

    for (const [noradId, satrec] of activeSatellites) {
      try {
        const pv = propagate(satrec, now)

        if (typeof pv.position === 'boolean' || !pv.position) continue

        const posEci = pv.position as { x: number; y: number; z: number }
        const geo = eciToGeodetic(posEci, gmst)

        let velocity = 0
        if (pv.velocity && typeof pv.velocity !== 'boolean') {
          const vel = pv.velocity as { x: number; y: number; z: number }
          velocity = Math.sqrt(vel.x ** 2 + vel.y ** 2 + vel.z ** 2)
        }

        positions.push({
          noradId,
          lat: degreesLat((geo as { latitude: number }).latitude),
          lon: degreesLong((geo as { longitude: number }).longitude),
          alt: (geo as { height: number }).height,
          velocity: Math.round(velocity * 100) / 100
        })
      } catch {
        // Satellite propagation error (decayed orbit, bad TLE), skip silently
      }
    }

    if (positions.length > 0) {
      parentPort?.postMessage({ type: 'positions', positions })
    }
  }, 1000) // 1 Hz
}

parentPort?.on('message', (msg: WorkerMessage) => {
  if (msg.type === 'setSatellites') {
    activeSatellites.clear()
    for (const sat of msg.satellites) {
      try {
        const satrec = twoline2satrec(sat.tleLine1, sat.tleLine2)
        activeSatellites.set(sat.noradId, satrec)
      } catch {
        // Bad TLE, skip
      }
    }
    console.log(`[Propagator] Loaded ${activeSatellites.size} satellites`)
    startPropagation()
  } else if (msg.type === 'stop') {
    if (propagationInterval) {
      clearInterval(propagationInterval)
      propagationInterval = null
    }
    activeSatellites.clear()
  }
})

// Graceful exit
process.on('exit', () => {
  if (propagationInterval) clearInterval(propagationInterval)
})
