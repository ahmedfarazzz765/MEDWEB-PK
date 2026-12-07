import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { motion } from 'framer-motion'
import { ArrowRight, Users, ClipboardCheck, Clock } from 'lucide-react'
import Navbar from '../components/Navbar'
import Footer from '../sections/Footer'
import { ambConfigService } from '../firebase/services'
import { AMB_ROLES } from '../constants/ambassadorForms'

function windowStatus(cfg) {
  if (!cfg) return { state: 'open' } // no config yet → don't block applicants
  const now = new Date()
  const open = cfg.applicationsOpen ? new Date(cfg.applicationsOpen) : null
  const close = cfg.applicationsClose ? new Date(cfg.applicationsClose) : null
  if (open && now < open) return { state: 'before', open }
  if (close && now > close) return { state: 'after', close }
  return { state: 'open' }
}

export default function AmbassadorLanding() {
  const [config, setConfig] = useState(null)
  const [loaded, setLoaded] = useState(false)

  useEffect(() => {
    const unsub = ambConfigService.listen(cfg => { setConfig(cfg); setLoaded(true) })
    return () => unsub?.()
  }, [])

  const status = windowStatus(config)
  const closed = loaded && status.state !== 'open'

  return (
    <div className="font-poppins bg-[#f7f9fc] min-h-screen">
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
        {loaded && status.state !== 'open' && (
          <div className="bg-white border border-amb-gold/40 rounded-2xl shadow-lg px-5 py-4 mb-8 flex items-center gap-3 text-sm text-amb-navy">
            <Clock size={18} className="text-amb-gold shrink-0" />
            {status.state === 'before'
              ? <span>Applications open on <strong>{status.open.toLocaleDateString(undefined, { dateStyle: 'medium' })}</strong>.</span>
              : <span>Applications closed on <strong>{status.close.toLocaleDateString(undefined, { dateStyle: 'medium' })}</strong>.</span>}
          </div>
        )}

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
          {AMB_ROLES.map((role, i) => (
            <motion.div
              key={role.key}
              initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.05 * i }}
              className="bg-white rounded-2xl shadow-[0_8px_30px_rgba(0,0,0,0.06)] p-6 flex flex-col"
            >
              <div className="flex items-start justify-between mb-3">
                <span className="text-[11px] font-bold text-amb-green bg-amb-green/10 px-2.5 py-1 rounded-full">Form {role.key}</span>
                <span className="text-[11px] font-medium text-gray-400 flex items-center gap-1"><ClipboardCheck size={12} /> {role.decision}</span>
              </div>
              <h3 className="font-black text-lg text-amb-navy mb-0.5">{role.title}</h3>
              <p className="text-xs font-semibold text-amb-gold mb-3">{role.subtitle}</p>
              <p className="text-sm text-gray-500 flex-1 mb-5">{role.blurb}</p>
              {closed ? (
                <span className="inline-flex items-center justify-center gap-1.5 text-sm font-bold text-gray-400 bg-gray-100 rounded-xl px-4 py-2.5 cursor-not-allowed">
                  Applications closed
                </span>
              ) : (
                <Link
                  to={`/ambassador/apply/${role.slug}`}
                  className="inline-flex items-center justify-center gap-1.5 text-sm font-bold text-white bg-amb-navy hover:bg-amb-navy/90 transition-colors rounded-xl px-4 py-2.5"
                >
                  Apply now <ArrowRight size={15} />
                </Link>
              )}
            </motion.div>
          ))}
        </div>
      </div>

      <Footer />
    </div>
  )
}
