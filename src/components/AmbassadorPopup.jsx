import { useEffect, useMemo, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { AnimatePresence, motion } from 'framer-motion'
import { X, Pin, Users } from 'lucide-react'
import useAmbElection from '../hooks/useAmbElection'
import { AMB_ROLES } from '../constants/ambassadorForms'
import {
  getWebinarPopupOpen, subscribeWebinarPopupOpen,
  getCoursePopupOpen, subscribeCoursePopupOpen,
} from '../lib/popupStore'

const DISMISS_KEY = 'medweb_amb_popup_dismissed'
const DISMISS_HOURS = 24

function fmt(ms) {
  return ms ? new Date(ms).toLocaleDateString(undefined, { month: 'short', day: 'numeric' }) : ''
}

// Site-entry popup for the MEDWEB 2027 Ambassador Programme — same
// pin/frame/sway styling as WebinarAnnouncementPopup.jsx and
// CoursePopup.jsx, shown only while applications or voting are live.
// Queues behind both of those (via src/lib/popupStore.js) so at most one
// modal popup is ever on screen at once, and shows ~3s after the status
// is known to be worth announcing — slightly later than the other two so
// it naturally falls last in the queue even when neither is showing.
export default function AmbassadorPopup() {
  const navigate = useNavigate()
  const { status, applicationsClose, config } = useAmbElection()
  const [show, setShow] = useState(false)
  const triedRef = useRef(false)

  const electionId = config?.electionId || ''
  const dismissKeyValue = `${status}:${electionId}`
  const relevant = status === 'open' || status === 'voting'

  const thumb = useMemo(() => {
    const roleThumbs = config?.roleThumbs || {}
    const withThumb = AMB_ROLES.find(r => roleThumbs[r.key])
    return withThumb ? roleThumbs[withThumb.key] : null
  }, [config])

  useEffect(() => {
    triedRef.current = false
    if (!relevant) return
    let dismissed = null
    try { dismissed = JSON.parse(localStorage.getItem(DISMISS_KEY) || 'null') } catch { /* ignore */ }
    if (dismissed && dismissed.key === dismissKeyValue && Date.now() - dismissed.at < DISMISS_HOURS * 60 * 60 * 1000) return

    let unsubW = null
    let unsubC = null
    const tryShow = () => {
      if (triedRef.current) return
      if (!getWebinarPopupOpen() && !getCoursePopupOpen()) {
        triedRef.current = true
        setShow(true)
      }
    }
    const t = setTimeout(() => {
      tryShow()
      if (!triedRef.current) {
        unsubW = subscribeWebinarPopupOpen(open => { if (!open) tryShow() })
        unsubC = subscribeCoursePopupOpen(open => { if (!open) tryShow() })
      }
    }, 3000)
    return () => { clearTimeout(t); unsubW?.(); unsubC?.() }
  }, [relevant, dismissKeyValue])

  const dismiss = () => {
    setShow(false)
    try { localStorage.setItem(DISMISS_KEY, JSON.stringify({ key: dismissKeyValue, at: Date.now() })) } catch { /* ignore */ }
  }

  const handleGo = () => {
    dismiss()
    navigate(status === 'voting' ? '/vote' : '/ambassador')
  }

  if (!relevant) return null

  const tag = status === 'voting' ? 'VOTING IS LIVE' : 'APPLICATIONS OPEN'
  const line = status === 'voting'
    ? 'Cast your vote for your campus leadership.'
    : `Lead MEDWEB on your campus — 7 roles, apply before ${fmt(applicationsClose)}.`
  const ctaLabel = status === 'voting' ? 'Vote Now' : 'Apply Now'

  return (
    <AnimatePresence>
      {show && (
        <motion.div
          className="fixed inset-0 z-[70] flex items-center justify-center p-4"
          style={{ background: 'rgba(11,18,32,0.6)', backdropFilter: 'blur(6px)' }}
          initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
          onMouseDown={e => { if (e.target === e.currentTarget) dismiss() }}
        >
          <motion.div
            className="w-full max-w-[340px]"
            initial={{ opacity: 0, scale: 0.85, y: 16 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.85, y: 16 }}
            transition={{ type: 'spring', stiffness: 300, damping: 26 }}
            onMouseDown={e => e.stopPropagation()}
          >
            <motion.div
              className="relative pt-3"
              style={{ transformOrigin: 'top center' }}
              animate={{ rotate: [-2, 2, -2] }}
              transition={{ duration: 3.6, repeat: Infinity, ease: 'easeInOut' }}
              whileHover={{ rotate: 0 }}
            >
              <div className="absolute top-0 left-1/2 -translate-x-1/2 z-20 flex flex-col items-center">
                <div className="w-7 h-7 rounded-full flex items-center justify-center shadow-md ring-2 ring-white" style={{ background: 'linear-gradient(180deg, #64AC37, #0A1B3D)' }}>
                  <Pin size={13} className="text-white" fill="currentColor" style={{ transform: 'rotate(-45deg)' }} />
                </div>
                <div className="w-5 h-1.5 rounded-full bg-black/20 blur-[2px] -mt-0.5" />
              </div>

              <button
                onClick={dismiss}
                aria-label="Close"
                className="absolute top-1 -right-2 z-20 w-7 h-7 rounded-full bg-white shadow-lg border border-gray-100 flex items-center justify-center text-gray-500 hover:text-red-500 transition-colors"
              >
                <X size={14} />
              </button>

              <div className="rounded-[26px] bg-white p-2 shadow-[0_20px_45px_rgba(0,0,0,0.35)]">
                <div className="bg-white rounded-2xl shadow-sm border border-gray-100 flex flex-col overflow-hidden w-full">
                  <div className="relative w-full aspect-video overflow-hidden bg-amb-navy">
                    {thumb ? (
                      <img src={thumb} alt="" className="w-full h-full object-cover" />
                    ) : (
                      <div className="w-full h-full flex items-center justify-center" style={{ background: 'linear-gradient(135deg, #0A1B3D, #64AC37)' }}>
                        <Users size={40} className="text-white/85" strokeWidth={1.6} />
                      </div>
                    )}
                    <span className="absolute top-3 left-3 inline-flex items-center gap-1.5 text-[10px] font-bold text-white bg-black/30 backdrop-blur px-2.5 py-1 rounded-full">
                      <span className="relative flex h-1.5 w-1.5">
                        <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-amb-green opacity-75" />
                        <span className="relative inline-flex rounded-full h-1.5 w-1.5 bg-amb-green" />
                      </span>
                      {tag}
                    </span>
                  </div>

                  <div className="p-5 flex flex-col gap-3">
                    <h3 className="font-black text-[#1a1a1a] text-[15px] leading-snug">MEDWEB Ambassador Programme 2027</h3>
                    <p className="text-xs text-gray-500 leading-relaxed">{line}</p>

                    <div className="flex items-center gap-2 mt-1">
                      <button
                        onClick={handleGo}
                        className="flex-1 py-2.5 rounded-xl font-bold text-xs text-white transition-all hover:opacity-90 active:scale-95 text-center"
                        style={{ background: 'linear-gradient(135deg, #0A1B3D, #64AC37)' }}
                      >
                        {ctaLabel} →
                      </button>
                      <button
                        onClick={dismiss}
                        className="py-2.5 px-3 rounded-xl font-semibold text-xs text-gray-400 hover:text-gray-600 transition-colors"
                      >
                        Maybe later
                      </button>
                    </div>
                  </div>
                </div>
              </div>
            </motion.div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  )
}
