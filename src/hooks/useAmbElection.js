import { useEffect, useMemo, useState } from 'react'
import { ambConfigService } from '../firebase/services'

// Shared status hook for the MEDWEB 2027 Ambassador Programme's site-wide
// promo surfaces (home banner, top ticker, nav dot, popup) — every one of
// them needs the same `ambConfig/election` read and the same open/close
// window math that src/pages/AmbassadorLanding.jsx already had inline, so
// it's centralized here instead of being re-fetched/re-derived per
// component. Module-level cache + a single one-shot read: the first
// mounted consumer pays for exactly one `get()`; every later consumer (or
// later mount of the same one) reuses the cached result instead of
// re-reading Firestore.
let cachedConfig // undefined = not loaded yet, null = loaded but doc missing/unreadable
let loadPromise = null
const listeners = new Set()

function ensureLoaded() {
  if (loadPromise) return loadPromise
  loadPromise = ambConfigService.get()
    .then(cfg => { cachedConfig = cfg || null })
    .catch(() => { cachedConfig = null })
    .then(() => listeners.forEach(fn => fn(cachedConfig)))
  return loadPromise
}

function parseMs(v) {
  if (!v) return null
  const t = new Date(v).getTime()
  return isNaN(t) ? null : t
}

// Single source of truth for "where are we in the election" — mirrors
// AmbassadorLanding.jsx's old local `windowStatus()`, plus voting/results.
// Silent-fails to 'none' (not loaded, doc missing, or nothing configured)
// so every consumer's own "render nothing" check is just `status === 'none'`.
function computeStatus(cfg) {
  if (!cfg) return { status: 'none' }

  const now = Date.now()
  const applicationsOpen = parseMs(cfg.applicationsOpen)
  const applicationsClose = parseMs(cfg.applicationsClose)
  const votingStart = parseMs(cfg.votingStart)
  const votingEnd = parseMs(cfg.votingEnd)
  const dates = { applicationsOpen, applicationsClose, votingStart, votingEnd }
  const daysLeft = target => (target ? Math.max(0, Math.ceil((target - now) / 86400000)) : null)

  if (cfg.resultsPublished) {
    return { status: 'results', ...dates, daysLeft: null }
  }
  if (votingStart && votingEnd && now >= votingStart && now <= votingEnd) {
    return { status: 'voting', ...dates, daysLeft: daysLeft(votingEnd) }
  }
  if (applicationsOpen && now < applicationsOpen) {
    return { status: 'upcoming', ...dates, daysLeft: daysLeft(applicationsOpen) }
  }
  if (applicationsClose && now > applicationsClose) {
    return { status: 'applications_closed', ...dates, daysLeft: null }
  }
  if (applicationsOpen || applicationsClose) {
    return { status: 'open', ...dates, daysLeft: daysLeft(applicationsClose) }
  }
  // No dates configured at all on an otherwise-existing config doc — treat
  // as nothing to announce rather than guessing "open forever".
  return { status: 'none', ...dates, daysLeft: null }
}

export default function useAmbElection() {
  const [config, setConfig] = useState(cachedConfig)

  useEffect(() => {
    if (cachedConfig !== undefined) { setConfig(cachedConfig); return }
    const listener = cfg => setConfig(cfg)
    listeners.add(listener)
    ensureLoaded()
    return () => listeners.delete(listener)
  }, [])

  // `loaded` lets a consumer distinguish "still reading Firestore" (status
  // is 'none' too, but nothing should render as closed/etc. yet) from "read
  // finished and there's genuinely nothing configured" — AmbassadorLanding's
  // old inline logic had exactly this `loaded` guard before this hook
  // existed, so it's kept here rather than dropped.
  const loaded = config !== undefined
  return useMemo(() => ({ ...computeStatus(config), loaded, config: config || null }), [config, loaded])
}
