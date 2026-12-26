import { useEffect, useState } from 'react'
import { siteDataService } from '../firebase/services'

// One shared real-time Firestore subscription per browser tab. The public
// document is rebuilt when an admin publishes changes. Do not let a local
// storage TTL suppress fresh server data, even on a page already open.
const EMPTY = {
  courses: [], webinars: [], blogs: [], announcements: [], site: {},
  ambassadors: [], testimonials: [], team: [], teamCategories: [], advisory: [],
  blogCategories: [], sectionVisibility: {}, news: [],
}

let currentData = null
let unsubscribe = null
let generation = 0
let refreshPromise = null
const listeners = new Set()

function publish(data) {
  const next = data || EMPTY
  // A manual refresh can resolve after a newer live snapshot. Never replace
  // the newer version with an older cached result.
  if (currentData && Number(next.updatedAt) && Number(currentData.updatedAt)
      && Number(next.updatedAt) <= Number(currentData.updatedAt)) return currentData
  if (currentData === next) return currentData
  currentData = next
  for (const listener of listeners) listener(currentData)
  return currentData
}

function startListening() {
  if (unsubscribe) return
  const activeGeneration = ++generation
  unsubscribe = siteDataService.listen(data => {
    if (activeGeneration === generation) publish(data)
  }, error => {
    if (activeGeneration !== generation) return
    console.error('Public content listener failed:', error)
    // Preserve the last successful data and allow a manual refresh or
    // later mount to try again. The SDK reconnects transient network errors.
    if (!currentData) publish(EMPTY)
  })
}

function stopListening() {
  generation += 1
  if (unsubscribe) unsubscribe()
  unsubscribe = null
  currentData = null
  refreshPromise = null
}

export function useSiteData() {
  const [data, setData] = useState(currentData)

  useEffect(() => {
    listeners.add(setData)
    if (currentData) setData(currentData)
    startListening()
    return () => {
      listeners.delete(setData)
      if (!listeners.size) stopListening()
    }
  }, [])

  const d = data || EMPTY
  return {
    courses: d.courses || [], webinars: d.webinars || [], blogs: d.blogs || [], announcements: d.announcements || [], site: d.site || {},
    ambassadors: d.ambassadors || [], testimonials: d.testimonials || [], team: d.team || [], teamCategories: d.teamCategories || [],
    advisory: d.advisory || [], blogCategories: d.blogCategories || [], sectionVisibility: d.sectionVisibility || {}, news: d.news || [],
    loading: !data,
  }
}

// Manual public-cache rebuild callers can still explicitly re-read the
// server. The live subscription updates other active visitors separately.
export function refreshSiteData() {
  if (refreshPromise) return refreshPromise
  const activeGeneration = generation
  const task = siteDataService.get().then(data => {
    if (activeGeneration === generation) return publish(data)
    return data
  }).finally(() => {
    if (refreshPromise === task) refreshPromise = null
  })
  refreshPromise = task
  return task
}
