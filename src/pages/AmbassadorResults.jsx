import { useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { motion } from 'framer-motion'
import { Trophy, Clock, Crown } from 'lucide-react'
import Navbar from '../components/Navbar'
import Footer from '../sections/Footer'
import SEO from '../components/SEO'
import { ambConfigService, ambResultsService } from '../firebase/services'

// Public results page (docs/ambassador-spec.md "Counting rules" +
// Collections' `resultsPublished`). Shows ONLY what the admin Results
// screen published via buildPublicWinners() — name, photo, candidateId,
// post, university. Never vote counts, rejection reasons, or anything else
// from the admin-only computation. Gated on `ambConfig/election
// .resultsPublished` (public-read field) so unpublishing immediately hides
// this page's content again, even though `ambResults/latest` itself still
// exists in Firestore (public read; harmless since it only ever holds the
// same winners-only shape).
export default function AmbassadorResults() {
  const [config, setConfig] = useState(null)
  const [results, setResults] = useState(null)
  const [loaded, setLoaded] = useState(false)

  useEffect(() => {
    const unsubCfg = ambConfigService.listen(setConfig)
    const unsubRes = ambResultsService.listen(r => { setResults(r); setLoaded(true) })
    return () => { unsubCfg?.(); unsubRes?.() }
  }, [])

  const byUniversity = useMemo(() => {
    const groups = new Map()
    ;(results?.winners || []).forEach(w => {
      if (!groups.has(w.universityId)) groups.set(w.universityId, { universityName: w.universityName, winners: [] })
      groups.get(w.universityId).winners.push(w)
    })
    return Array.from(groups.values()).sort((a, b) => a.universityName.localeCompare(b.universityName))
  }, [results])

  const published = !!config?.resultsPublished

  return (
    <div className="font-poppins bg-[#f7f9fc] min-h-screen">
      <SEO title="Ambassador Election Results" description="MEDWEB 2027 Ambassador Programme — election winners." noindex />
      <Navbar />

      <div className="max-w-5xl mx-auto px-4 py-14">
        <div className="text-center mb-10">
          <span className="inline-flex items-center gap-1.5 text-[11px] font-bold text-amb-navy bg-amb-gold px-3 py-1 rounded-full mb-3">
            <Trophy size={12} /> MEDWEB 2027 Ambassador Programme
          </span>
          <h1 className="text-2xl sm:text-3xl font-black text-amb-navy">Election Results</h1>
        </div>

        {!loaded ? (
          <div className="text-center py-24 text-gray-400">Loading…</div>
        ) : !published ? (
          <div className="max-w-lg mx-auto text-center py-16">
            <Clock size={40} className="text-amb-gold mx-auto mb-4" />
            <h2 className="text-lg font-bold text-amb-navy mb-2">Results haven't been published yet</h2>
            <p className="text-gray-500 text-sm mb-6">Check back soon — MEDWEB will announce results here once finalized.</p>
            <Link to="/" className="text-amb-green font-semibold">Back to home</Link>
          </div>
        ) : byUniversity.length === 0 ? (
          <div className="text-center py-16 text-gray-400 text-sm">No winners to show yet.</div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-6">
            {byUniversity.map((group, i) => (
              <motion.div
                key={group.universityName}
                initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: i * 0.05 }}
                className="bg-white rounded-3xl shadow-[0_8px_40px_rgba(0,0,0,0.06)] p-6"
              >
                <div className="flex items-center gap-2 mb-4">
                  <Crown size={16} className="text-amb-gold" />
                  <h3 className="font-bold text-amb-navy text-sm">{group.universityName}</h3>
                </div>
                <div className="space-y-3">
                  {group.winners.map((w, j) => (
                    <div key={j} className="flex items-center gap-3">
                      {w.photo
                        ? <img src={w.photo} alt={w.name} className="w-11 h-11 rounded-full object-cover shrink-0" />
                        : <div className="w-11 h-11 rounded-full bg-gray-100 flex items-center justify-center text-gray-300 font-bold shrink-0">{(w.name || '?')[0]}</div>}
                      <div className="min-w-0">
                        <p className="text-sm font-bold text-amb-navy truncate">{w.name}</p>
                        <p className="text-[11px] text-gray-400 truncate">{w.post} · {w.candidateId}</p>
                      </div>
                    </div>
                  ))}
                </div>
              </motion.div>
            ))}
          </div>
        )}
      </div>

      <Footer />
    </div>
  )
}
