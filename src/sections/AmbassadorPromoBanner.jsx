import { Link } from 'react-router-dom'
import { motion } from 'framer-motion'
import { ArrowRight, Clock3 } from 'lucide-react'
import useAmbElection from '../hooks/useAmbElection'
import { formatKarachiDisplay } from '../lib/karachiTime'
import { AMB_ROLES } from '../constants/ambassadorForms'

// Status → the small pulsing tag's label + dot colour. 'none' never
// reaches render (handled below), so it has no entry here.
const STATUS_META = {
  open: { tag: 'APPLICATIONS OPEN', dot: '#64AC37' },
  upcoming: { tag: 'OPENING SOON', dot: '#C9A94E' },
  voting: { tag: 'VOTING OPEN', dot: '#ef4444' },
  results: { tag: 'RESULTS OUT', dot: '#64AC37' },
  applications_closed: { tag: 'APPLICATIONS CLOSED', dot: '#9ca3af' },
}

function fmt(ms) {
  return ms ? new Date(ms).toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' }) : ''
}

function PulseDot({ color }) {
  return (
    <span className="relative inline-flex h-2 w-2 shrink-0" aria-hidden="true">
      <span className="animate-ping absolute inline-flex h-full w-full rounded-full opacity-75" style={{ background: color }} />
      <span className="relative inline-flex rounded-full h-2 w-2" style={{ background: color }} />
    </span>
  )
}

// Home-page banner for the MEDWEB 2027 Ambassador Programme, placed just
// above the (unrelated, older) Ambassadors referral-program section. Reads
// its status from the shared src/hooks/useAmbElection.js hook — renders
// nothing at all for status 'none' (no election configured, or the read
// hasn't resolved yet), exactly like every other promo surface built on
// that hook.
export default function AmbassadorPromoBanner() {
  const { status, applicationsOpen, applicationsClose, daysLeft, config } = useAmbElection()
  if (status === 'none') return null

  const meta = STATUS_META[status]
  const roleThumbs = config?.roleThumbs || {}
  const thumbRoles = AMB_ROLES.filter(r => roleThumbs[r.key])

  let subtext = ''
  let primary = { label: 'Learn More', to: '/ambassador' }
  let secondary = null

  if (status === 'open') {
    subtext = `7 roles · apply in minutes · closes ${fmt(applicationsClose)}`
    primary = { label: 'Apply Now', to: '/ambassador' }
    secondary = { label: 'View Roles', to: '/ambassador' }
  } else if (status === 'upcoming') {
    subtext = `Applications open on ${formatKarachiDisplay(new Date(applicationsOpen).toISOString())}`
  } else if (status === 'voting') {
    subtext = 'Cast your vote for your campus leadership.'
    primary = { label: 'Vote Now', to: '/vote' }
  } else if (status === 'results') {
    subtext = 'Winners have been announced.'
    primary = { label: 'See Winners', to: '/ambassador/results' }
  } else if (status === 'applications_closed') {
    subtext = 'Applications for this cycle have closed.'
  }

  return (
    <section className="px-4 py-8 sm:py-10">
      <motion.div
        initial={{ opacity: 0, y: 20 }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true }}
        className="max-w-7xl mx-auto relative overflow-hidden rounded-3xl p-6 sm:p-10"
        style={{ background: 'linear-gradient(135deg, #0A1B3D, #123a66 55%, #1f5c3f)' }}
      >
        <div className="absolute -top-20 -right-20 w-64 h-64 rounded-full blur-3xl opacity-30 pointer-events-none" style={{ background: '#64AC37' }} />
        <div className="absolute -bottom-24 -left-10 w-72 h-72 rounded-full blur-3xl opacity-20 pointer-events-none" style={{ background: '#C9A94E' }} />

        <div className="relative z-10 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-6">
          <div>
            <span className="inline-flex items-center gap-2 text-[11px] font-bold text-white bg-white/10 border border-white/15 px-3 py-1.5 rounded-full mb-4">
              <PulseDot color={meta.dot} /> {meta.tag}
            </span>
            <h2 className="text-white font-black text-2xl sm:text-3xl leading-tight mb-2">MEDWEB Ambassador Programme 2027</h2>
            <p className="text-white/70 text-sm sm:text-base flex flex-wrap items-center gap-2">
              <span>{subtext}</span>
              {status === 'open' && daysLeft != null && (
                <span className="inline-flex items-center gap-1 text-[11px] font-bold text-amb-navy bg-amb-gold px-2.5 py-1 rounded-full">
                  <Clock3 size={11} /> {daysLeft} day{daysLeft === 1 ? '' : 's'} left
                </span>
              )}
            </p>

            <div className="flex flex-wrap items-center gap-3 mt-5">
              <Link
                to={primary.to}
                className="inline-flex items-center gap-1.5 text-sm font-bold text-amb-navy bg-white hover:bg-white/90 transition-colors rounded-xl px-5 py-3"
              >
                {primary.label} <ArrowRight size={15} />
              </Link>
              {secondary && (
                <Link
                  to={secondary.to}
                  className="inline-flex items-center gap-1.5 text-sm font-bold text-white border border-white/30 hover:bg-white/10 transition-colors rounded-xl px-5 py-3"
                >
                  {secondary.label}
                </Link>
              )}
            </div>
          </div>

          {thumbRoles.length > 0 && (
            <div className="flex items-center -space-x-3 shrink-0 pl-3">
              {thumbRoles.slice(0, 7).map(r => (
                <div
                  key={r.key}
                  title={r.title}
                  className="w-14 h-14 rounded-full ring-2 ring-white/25 overflow-hidden shrink-0 shadow-lg hover:z-10 hover:scale-110 transition-transform"
                >
                  <img src={roleThumbs[r.key]} alt={r.title} className="w-full h-full object-cover" />
                </div>
              ))}
            </div>
          )}
        </div>
      </motion.div>
    </section>
  )
}
