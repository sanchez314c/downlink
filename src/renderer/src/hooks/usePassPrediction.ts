import { useState, useCallback } from 'react'
import type { PassRecord, ObserverLocation } from '../../../preload/types.js'

interface UsePassPredictionResult {
  passes: PassRecord[]
  loading: boolean
  error: string | null
  compute: () => Promise<void>
}

export function usePassPrediction(
  noradId: number | null,
  observer: ObserverLocation | null,
  days: number
): UsePassPredictionResult {
  const [passes, setPasses] = useState<PassRecord[]>([])
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const compute = useCallback(async () => {
    if (!noradId || !observer) return
    setLoading(true)
    setError(null)
    try {
      const result = await window.api.passes.predict(noradId, observer, days)
      setPasses(result)
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Failed to compute passes')
    } finally {
      setLoading(false)
    }
  }, [noradId, observer, days])

  return { passes, loading, error, compute }
}
