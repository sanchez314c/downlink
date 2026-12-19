import { useEffect, useRef } from 'react'
import type { Viewer } from 'cesium'
import { SkyOverlay } from '@/components/globe/SkyOverlay'
import { useSkyStore } from '@/stores/skyStore'
import { useUiStore } from '@/stores/uiStore'

export function useSkyGlobe(viewer: Viewer | null): void {
  const overlayRef = useRef<SkyOverlay | null>(null)

  const neos = useSkyStore(s => s.neos)
  const meteorShowers = useSkyStore(s => s.meteorShowers)
  const exoplanets = useSkyStore(s => s.exoplanets)
  const aurora = useSkyStore(s => s.aurora)
  const activeMode = useUiStore(s => s.activeMode)

  useEffect(() => {
    if (!viewer) return
    overlayRef.current = new SkyOverlay(viewer)
    return () => {
      overlayRef.current?.destroy()
      overlayRef.current = null
    }
  }, [viewer])

  useEffect(() => {
    overlayRef.current?.setNEOs(neos.map(n => ({
      id: n.id,
      name: n.name,
      lat: n.lat,
      lon: n.lon,
      approachTs: n.approach_ts,
      hazardous: n.hazardous
    })))
  }, [neos])

  useEffect(() => {
    overlayRef.current?.setMeteors(meteorShowers.map(m => ({
      id: m.id,
      name: m.name,
      ra: m.radiant_ra,
      dec: m.radiant_dec,
      zhr: m.zhr
    })))
  }, [meteorShowers])

  useEffect(() => {
    overlayRef.current?.setExoplanets(exoplanets.map(e => ({
      planetName: e.planet_name,
      hostName: e.host_name,
      ra: e.ra_deg,
      dec: e.dec_deg
    })))
  }, [exoplanets])

  useEffect(() => {
    if (!aurora) {
      overlayRef.current?.setAurora(null)
      return
    }
    overlayRef.current?.setAurora({
      visibilityLat: aurora.visibility_lat,
      ovalLat: aurora.aurora_oval_lat,
      kp: aurora.kp_now
    })
  }, [aurora])

  useEffect(() => {
    overlayRef.current?.setVisible((activeMode as string) === 'sky')
  }, [activeMode])
}
