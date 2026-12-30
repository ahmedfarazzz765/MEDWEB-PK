import { useEffect, useState } from 'react'
import { listenPerformance } from '../firebase/ambassadorPerformance'
import { mergePerformance } from '../lib/ambassadorPerformance'

// Adds the private points/rating to an ambassador profile (owner or admin only).
export default function usePerformanceProfile(profile) {
  const id = profile?.id
  const [state, setState] = useState({})
  useEffect(() => {
    if (!id) return
    return listenPerformance(id, value => setState({ id, value }), () => setState({ id, value: null }))
  }, [id])
  if (!profile) return profile
  return mergePerformance(profile, state.id === id ? state.value : null)
}
