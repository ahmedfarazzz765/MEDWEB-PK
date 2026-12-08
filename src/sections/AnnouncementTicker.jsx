import { useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { Megaphone, ExternalLink, X } from 'lucide-react'
import { useSiteData } from '../hooks/useSiteData'
import { isAnnouncementActive } from '../lib/announcements'
import InfiniteMarquee from '../components/InfiniteMarquee'
import useAmbElection from '../hooks/useAmbElection'

const AMB_DISMISS_KEY = 'medweb_amb_ticker_dismissed'

function formatDate(ms) {
  return ms ? new Date(ms).toLocaleDateString(undefined, { month: 'short', day: 'numeric' }) : ''
}

// Ambassador Programme 2027 promo item — prepended into the SAME ticker as
// real announcements (not a second strip) whenever applications or voting
// are live. Dismissible on its own (sessionStorage, keyed by status +
// electionId so a later status change like open → voting shows again)
// without hiding real announcement items underneath it.
function useAmbTickerItem() {
  const { status, applicationsClose, config } = useAmbElection()
  const electionId = config?.electionId || ''
  const dismissKeyValue = `${status}:${electionId}`
  const [dismissed, setDismissed] = useState(() => {
    try { return sessionStorage.getItem(AMB_DISMISS_KEY) === dismissKeyValue } catch { return false }
  })

  const item = useMemo(() => {
    if (status === 'open') {
      return { __amb: true, href: '/ambassador', label: `APPLICATIONS OPEN — MEDWEB Ambassador Programme 2027 — Apply before ${formatDate(applicationsClose)}` }
    }
    if (status === 'voting') {
      return { __amb: true, href: '/vote', label: 'VOTING IS LIVE — Cast your vote' }
    }
    return null
  }, [status, applicationsClose])

  const dismiss = () => {
    setDismissed(true)
    try { sessionStorage.setItem(AMB_DISMISS_KEY, dismissKeyValue) } catch { /* ignore */ }
  }

  return { item: dismissed ? null : item, dismiss }
}

// Slim, unobtrusive replacement for the old large banner card — a
// continuously-scrolling text ticker of active announcement titles, sat
// just under the Navbar. Reuses the same InfiniteMarquee mechanism as
// every other carousel on the site (seamless CSS-driven loop,
// pause-on-hover built in) instead of a bespoke scroll implementation.
export default function AnnouncementTicker() {
  const { announcements, loading } = useSiteData()
  const navigate = useNavigate()
  const { item: ambItem, dismiss: dismissAmb } = useAmbTickerItem()
  const announcementItems = loading ? [] : announcements.filter(isAnnouncementActive)
  const items = ambItem ? [ambItem, ...announcementItems] : announcementItems

  if (items.length === 0) return null

  const handleActivate = a => {
    if (a.__amb) { navigate(a.href); return }
    if (a.linkType === 'external' && a.externalUrl) {
      window.open(a.externalUrl, '_blank', 'noopener,noreferrer')
    } else if (a.slug) {
      navigate(`/announcements/${a.slug}`)
    }
  }

  return (
    <div
      className="relative z-10 flex items-stretch overflow-hidden"
      style={{ background: 'linear-gradient(90deg, #0c1f45, #1655c3)' }}
    >
      {/* Static label — anchors the strip, doesn't scroll */}
      <div className="hidden sm:flex items-center gap-1.5 pl-4 pr-3 py-2 shrink-0 bg-black/15">
        <Megaphone size={13} className="text-[#7ee08a] shrink-0" />
        <span className="text-[11px] font-black uppercase tracking-wider text-white whitespace-nowrap">Announcements</span>
      </div>

      <InfiniteMarquee
        items={items}
        pauseOnHover
        gap={0}
        pxPerSecond={45}
        className="flex-1 min-w-0 py-2"
        itemClassName=""
        keyFn={(a, i) => (a.__amb ? 'amb' : a.id) || i}
        renderItem={a => (
          <button
            onClick={() => handleActivate(a)}
            className={`flex items-center gap-2 text-xs sm:text-[13px] font-semibold whitespace-nowrap px-4 transition-colors ${a.__amb ? 'text-[#95d348] hover:text-white' : 'text-white/95 hover:text-white'}`}
          >
            {a.__amb && <span className="relative flex h-2 w-2 shrink-0">
              <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-[#95d348] opacity-75" />
              <span className="relative inline-flex rounded-full h-2 w-2 bg-[#95d348]" />
            </span>}
            {a.__amb ? a.label : a.title}
            {a.linkType === 'external' && <ExternalLink size={11} className="opacity-70" />}
            {!a.__amb && <span className="text-[#7ee08a] ml-2" aria-hidden="true">•</span>}
          </button>
        )}
      />

      {ambItem && (
        <button
          onClick={dismissAmb}
          aria-label="Dismiss Ambassador Programme announcement"
          className="shrink-0 flex items-center justify-center w-8 bg-black/15 text-white/70 hover:text-white transition-colors"
        >
          <X size={13} />
        </button>
      )}
    </div>
  )
}
