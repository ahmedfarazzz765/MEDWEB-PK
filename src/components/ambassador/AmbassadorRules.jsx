import { useState } from 'react'
import { motion } from 'framer-motion'
import { AlertTriangle, ArrowRight, BookOpen } from 'lucide-react'
import { AMB_COMMON_RULES, AMB_ROLE_RULES } from '../../constants/ambassadorRules'

// Gate shown before the application wizard: the applicant must read the
// selection / voting rules for the post and tick the box to continue.
export default function AmbassadorRules({ role, onAccept }) {
  const [checked, setChecked] = useState(false)
  const rules = AMB_ROLE_RULES[role.slug]

  return (
    <div className="bg-white rounded-3xl shadow-[0_12px_50px_rgba(10,27,61,0.10)] overflow-hidden">
      <div className="px-6 sm:px-10 pt-8 pb-6" style={{ background: 'linear-gradient(135deg, #0A1B3D, #123a66)' }}>
        <span className="inline-flex items-center gap-1.5 text-[11px] font-bold text-amb-navy bg-amb-gold px-3 py-1 rounded-full mb-3">
          Form {role.key} · {role.title}
        </span>
        <h1 className="text-white font-black text-2xl sm:text-3xl leading-snug flex items-center gap-2">
          <BookOpen size={26} className="text-amb-gold shrink-0" /> Rules for this post
        </h1>
      </div>

      <div className="px-6 sm:px-10 py-8">
        <div className="flex items-start gap-3 bg-amber-50 border border-amber-300 rounded-2xl px-4 py-4 mb-7">
          <AlertTriangle size={22} className="text-amber-600 shrink-0 mt-0.5" />
          <p className="text-amb-navy font-black text-lg sm:text-xl leading-snug">
            Kindly read it carefully. <span className="font-bold text-base">Please read every rule below once before you fill the form.</span>
          </p>
        </div>

        <h2 className="font-black text-lg text-amb-navy mb-3">{rules.heading}</h2>
        <ol className="space-y-2.5 mb-8">
          {rules.points.map((t, i) => (
            <li key={i} className="flex gap-3 text-sm text-gray-700 leading-relaxed">
              <span className="shrink-0 w-6 h-6 rounded-full bg-amb-navy text-white text-xs font-bold flex items-center justify-center">{i + 1}</span>
              <span>{t}</span>
            </li>
          ))}
        </ol>

        <h2 className="font-black text-lg text-amb-navy mb-3">Rules for all posts</h2>
        <ul className="space-y-2 mb-8">
          {AMB_COMMON_RULES.map((t, i) => (
            <li key={i} className="flex gap-2.5 text-sm text-gray-700 leading-relaxed">
              <span className="text-amb-green font-black">•</span><span>{t}</span>
            </li>
          ))}
        </ul>

        <label className="flex items-start gap-3 cursor-pointer bg-gray-50 border border-gray-200 rounded-xl px-4 py-3.5 mb-5">
          <input type="checkbox" checked={checked} onChange={e => setChecked(e.target.checked)} className="mt-1 w-4 h-4 accent-[#64AC37]" />
          <span className="text-sm font-semibold text-amb-navy">I have read and understood all the rules above, including how this post is selected.</span>
        </label>

        <motion.button
          whileTap={{ scale: 0.98 }}
          disabled={!checked}
          onClick={onAccept}
          className="w-full inline-flex items-center justify-center gap-2 text-sm font-bold text-white bg-amb-navy hover:bg-amb-green disabled:opacity-40 disabled:cursor-not-allowed transition-colors rounded-xl px-5 py-3.5"
        >
          Continue to the form <ArrowRight size={16} />
        </motion.button>
      </div>
    </div>
  )
}
