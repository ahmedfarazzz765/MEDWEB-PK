import { Link } from 'react-router-dom'
import { motion } from 'framer-motion'
import {
  ArrowRight, Users, ClipboardCheck, Clock, Crown, FileText,
  GraduationCap, Camera, PenTool, Share2, UserPlus,
} from 'lucide-react'
import Navbar from '../components/Navbar'
import Footer from '../sections/Footer'
import SEO from '../components/SEO'
import useAmbElection from '../hooks/useAmbElection'
import { AMB_ROLES } from '../constants/ambassadorForms'
import LaunchCountdown from '../components/ambassador/LaunchCountdown'

// Used only as a placeholder icon on a brand-gradient tile when the admin
// hasn't uploaded a thumbnail yet for that role (Election Settings →
// `ambConfig/election.roleThumbs.<key>`) — never shown over a real photo.
const ROLE_ICONS = {
  A: Crown, B: FileText, C: GraduationCap, D: UserPlus, E: Camera, F: PenTool, G: Share2,
}

function RoleThumb({ role, src }) {
  if (src) {
    return (
      <img
        src={src}
        alt={role.title}
        className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-105"
      />
    )
  }
  const Icon = ROLE_ICONS[role.key] || Users
  return (
    <div
      className="w-full h-full flex items-center justify-center transition-transform duration-500 group-hover:scale-105"
      style={{ background: 'linear-gradient(135deg, #0A1B3D, #64AC37)' }}
    >
      <Icon size={44} className="text-white/85" strokeWidth={1.6} />
    </div>
  )
}

export default function AmbassadorLanding() {
  const { status, loaded, applicationsOpen, applicationsClose, config } = useAmbElection()
  // 'none' (no election config doc, or one with no dates set at all) keeps
  // the old pre-hook behavior of this specific page: don't block applicants
  // just because nothing's been configured yet. Only a real upcoming/closed/
  // voting/results status should ever disable the Apply buttons here.
  const closed = loaded && status !== 'open' && status !== 'none'
  const roleThumbs = config?.roleThumbs || {}

  return (
    <div className="font-poppins bg-[#f7f9fc] min-h-screen">
      <SEO title="Ambassador Programme" description="Apply to MEDWEB-PK's nationwide student Ambassador Programme — leadership, campus, and media roles for healthcare students across Pakistan." path="/ambassador" />
      <Navbar />

      <div className="relative overflow-hidden" style={{ background: 'linear-gradient(135deg, #0A1B3D, #123a66)' }}>
        <div className="max-w-5xl mx-auto px-4 pt-16 pb-20 sm:pt-20 sm:pb-24 text-center relative z-10">
          <motion.span
            initial={{ opacity: 0, y: -10 }} animate={{ opacity: 1, y: 0 }}
            className="inline-flex items-center gap-1.5 text-[11px] font-bold text-amb-navy bg-amb-gold px-3 py-1.5 rounded-full mb-5"
          >
            <Users size={12} /> MEDWEB Ambassador Programme 2027
          </motion.span>
          <motion.h1
            initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.05 }}
            className="text-white font-black text-3xl sm:text-5xl leading-tight mb-4"
          >
            Lead MEDWEB on your campus
          </motion.h1>
          <motion.p
            initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.1 }}
            className="text-white/70 text-sm sm:text-base max-w-2xl mx-auto"
          >
            Seven roles, one mission. Pick the one that fits you, apply in a few minutes, and join a nationwide
            network of student volunteers building Pakistan's largest healthcare-education community.
          </motion.p>
        </div>
      </div>

      <div className="max-w-5xl mx-auto px-4 -mt-10 relative z-10 pb-20">
        {status === 'upcoming' && applicationsOpen && <LaunchCountdown openMs={applicationsOpen} />}

        {closed && status !== 'upcoming' && (
          <div className="bg-white border border-amb-gold/40 rounded-2xl shadow-lg px-5 py-4 mb-8 flex items-center gap-3 text-sm text-amb-navy">
            <Clock size={18} className="text-amb-gold shrink-0" />
            {status === 'upcoming' && applicationsOpen
              ? <span>Applications open on <strong>{new Date(applicationsOpen).toLocaleDateString(undefined, { dateStyle: 'medium' })}</strong>.</span>
              : status === 'applications_closed' && applicationsClose
                ? <span>Applications closed on <strong>{new Date(applicationsClose).toLocaleDateString(undefined, { dateStyle: 'medium' })}</strong>.</span>
                : <span>Applications aren't open right now.</span>}
          </div>
        )}

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-6">
          {AMB_ROLES.map((role, i) => (
            <motion.div
              key={role.key}
              initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.05 * i }}
              whileHover={{ y: -4 }}
              className="group bg-white rounded-2xl shadow-[0_8px_30px_rgba(0,0,0,0.06)] hover:shadow-[0_16px_40px_rgba(10,27,61,0.14)] overflow-hidden flex flex-col transition-shadow duration-300"
            >
              <div className="relative w-full aspect-video overflow-hidden bg-amb-navy">
                <RoleThumb role={role} src={roleThumbs[role.key]} />
                <span className="absolute top-3 left-3 text-[11px] font-bold text-amb-navy bg-white/95 backdrop-blur px-2.5 py-1 rounded-full shadow-sm">
                  Form {role.key}
                </span>
              </div>

              <div className="p-6 flex flex-col flex-1">
                <span className="text-[11px] font-medium text-gray-400 flex items-center gap-1 mb-2">
                  <ClipboardCheck size={12} /> {role.decision}
                </span>
                <h3 className="font-black text-lg text-amb-navy mb-0.5">{role.title}</h3>
                <p className="text-xs font-semibold text-amb-gold mb-3">{role.subtitle}</p>
                <p className="text-sm text-gray-500 flex-1 mb-5">{role.blurb}</p>
                {closed ? (
                  <span className="inline-flex items-center justify-center gap-1.5 text-sm font-bold text-gray-400 bg-gray-100 rounded-xl px-4 py-2.5 cursor-not-allowed">
                    {status === 'upcoming' ? 'Opening soon' : status === 'applications_closed' ? 'Applications closed' : 'Not open right now'}
                  </span>
                ) : (
                  <Link
                    to={`/ambassador/apply/${role.slug}`}
                    className="inline-flex items-center justify-center gap-1.5 text-sm font-bold text-white bg-amb-navy hover:bg-amb-green transition-colors rounded-xl px-4 py-2.5"
                  >
                    Apply now <ArrowRight size={15} />
                  </Link>
                )}
              </div>
            </motion.div>
          ))}
        </div>
      </div>

      <Footer />
    </div>
  )
}
