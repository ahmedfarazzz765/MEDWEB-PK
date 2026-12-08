import { useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { motion, AnimatePresence } from 'framer-motion'
import {
  CheckCircle, Clock, Search, X, FileText, ArrowRight,
  Vote as VoteIcon, Users, GraduationCap, ShieldCheck,
} from 'lucide-react'
import Navbar from '../components/Navbar'
import Footer from '../sections/Footer'
import SEO from '../components/SEO'
import UniversitySelect from '../components/UniversitySelect'
import WhatsAppGroups from '../components/ambassador/WhatsAppGroups'
import { AMB_DEPARTMENTS } from '../constants/ambassadorForms'
import { normalizeWhatsApp, normalizeEmail, whatsappHash, emailHash } from '../lib/ambCrypto'
import { effectiveUniversityId } from '../lib/universityMatch'
import { ambConfigService, ambBallotService, ambUniMapService, ambVotesService } from '../firebase/services'
import { sendAmbVoteReceivedEmail } from '../firebase/email'

const inputCls = 'w-full border border-gray-200 rounded-xl px-3.5 py-2.5 text-sm text-gray-800 focus:outline-none focus:ring-2 focus:ring-amb-green/30 focus:border-amb-green transition-all bg-gray-50'
const labelCls = 'block text-[11px] font-bold text-gray-500 uppercase tracking-wide mb-1'

// The 3 ballot posts voted on from this page (docs/ambassador-spec.md,
// "Voting page" step 2) — `pool` is the exact value stored on both the
// `ambBallot` candidate doc and the `ambVotes` doc, so it doubles as the
// vote's doc-id segment with no further mapping.
const TABS = [
  { pool: 'leadership', label: 'Campus Leadership', icon: VoteIcon, hint: 'President / Vice President' },
  { pool: 'gs', label: 'General Secretary', icon: Users, hint: 'Records & coordination' },
  { pool: 'dept', label: 'Department Head', icon: GraduationCap, hint: 'One per department' },
]

// NOTE: `universityOther` intentionally starts `undefined` (not `''`) —
// UniversitySelect.jsx only shows its free-text "Other" input once
// `universityOther !== undefined`, which `selectOther()` sets explicitly
// when the user picks "Other (not listed)". Starting it at `''` (as this
// used to) made the initial "nothing chosen yet" state indistinguishable
// from "chose Other, haven't typed anything", so the free-text box showed
// immediately instead of only after that explicit choice.
const emptyUni = () => ({ universityId: '', universityName: '' })

function votingWindowStatus(cfg) {
  if (!cfg) return { state: 'open' }
  const now = new Date()
  const start = cfg.votingStart ? new Date(cfg.votingStart) : null
  const end = cfg.votingEnd ? new Date(cfg.votingEnd) : null
  if (start && now < start) return { state: 'before', start }
  if (end && now > end) return { state: 'after', end }
  return { state: 'open' }
}

function usePrefersReducedMotion() {
  const [reduced, setReduced] = useState(false)
  useEffect(() => {
    if (typeof window === 'undefined' || !window.matchMedia) return
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)')
    setReduced(mq.matches)
    const handler = e => setReduced(e.matches)
    mq.addEventListener ? mq.addEventListener('change', handler) : mq.addListener(handler)
    return () => { mq.removeEventListener ? mq.removeEventListener('change', handler) : mq.removeListener(handler) }
  }, [])
  return reduced
}

// Shared vote-form body — used on the card's flipped back face (normal
// motion) AND inside the reduced-motion modal fallback, so the two never
// drift out of sync.
function VoteForm({ candidate, pool, voterUni, voterDept, profile, config, onCancel, onSubmit, submitting, error }) {
  const [name, setName] = useState(profile.name || '')
  const [whatsapp, setWhatsapp] = useState(profile.whatsapp || '')
  const [email, setEmail] = useState(profile.email || '')
  const [semester, setSemester] = useState(profile.semester || '')
  const [consent, setConsent] = useState(false)
  const [localError, setLocalError] = useState('')

  function handleSubmit() {
    if (!name.trim()) return setLocalError('Please enter your name.')
    if (!normalizeWhatsApp(whatsapp)) return setLocalError('Please enter a valid WhatsApp number (e.g. 0300-1234567).')
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return setLocalError('Please enter a valid email address.')
    if (!semester.trim()) return setLocalError('Please enter your semester/year.')
    if (!consent) return setLocalError('Please confirm you’ve joined a MEDWEB WhatsApp group.')
    setLocalError('')
    onSubmit({ name, whatsapp, email, semester })
  }

  return (
    <div className="flex flex-col h-full">
      <div className="flex items-center gap-2 mb-3">
        <img src={candidate.photo} alt="" className="w-10 h-10 rounded-full object-cover border border-white/40" />
        <div>
          <p className="text-sm font-bold text-white leading-tight">{candidate.name}</p>
          <p className="text-[11px] text-white/60">{candidate.candidateId}</p>
        </div>
      </div>

      <div className="space-y-2.5 flex-1 overflow-y-auto pr-0.5">
        <div className="grid grid-cols-2 gap-2">
          <div>
            <label className="block text-[10px] font-bold text-white/60 uppercase tracking-wide mb-1">University</label>
            <p className="text-xs text-white/80 bg-white/10 rounded-lg px-2.5 py-2 truncate">{voterUni.universityName || voterUni.universityOther}</p>
          </div>
          <div>
            <label className="block text-[10px] font-bold text-white/60 uppercase tracking-wide mb-1">Department</label>
            <p className="text-xs text-white/80 bg-white/10 rounded-lg px-2.5 py-2 truncate">{pool === 'dept' ? voterDept : (candidate.departmentLabel || candidate.departmentKey || '—')}</p>
          </div>
        </div>
        <input value={name} onChange={e => setName(e.target.value)} placeholder="Your full name" className="w-full rounded-lg px-3 py-2 text-sm bg-white/90 text-gray-800 outline-none" />
        <input value={whatsapp} onChange={e => setWhatsapp(e.target.value)} placeholder="Your WhatsApp number" className="w-full rounded-lg px-3 py-2 text-sm bg-white/90 text-gray-800 outline-none" />
        <input type="email" value={email} onChange={e => setEmail(e.target.value)} placeholder="Your email" className="w-full rounded-lg px-3 py-2 text-sm bg-white/90 text-gray-800 outline-none" />
        <input value={semester} onChange={e => setSemester(e.target.value)} placeholder="Semester / Year" className="w-full rounded-lg px-3 py-2 text-sm bg-white/90 text-gray-800 outline-none" />

        <div className="bg-white/10 rounded-xl p-3 mt-2">
          <WhatsAppGroups
            groups={config?.whatsappGroups}
            noticeText="Already joined one of our groups? You can ignore this. If you have not joined, your vote will be rejected."
          />
        </div>
        <label className="flex items-start gap-2 text-xs text-white/85 cursor-pointer pt-1">
          <input type="checkbox" checked={consent} onChange={e => setConsent(e.target.checked)} className="mt-0.5 accent-amb-gold" />
          <span>I have joined a MEDWEB WhatsApp group.</span>
        </label>

        {(localError || error) && <p className="text-amb-gold text-xs font-semibold">{localError || error}</p>}
      </div>

      <div className="flex items-center gap-2 mt-3 shrink-0">
        <button type="button" onClick={onCancel} className="px-4 py-2.5 rounded-xl text-xs font-semibold text-white/70 hover:bg-white/10 transition-colors">
          Back
        </button>
        <button
          type="button"
          onClick={handleSubmit}
          disabled={submitting}
          className="flex-1 py-2.5 rounded-xl text-xs font-bold text-amb-navy bg-amb-gold hover:bg-amb-gold/90 transition-colors disabled:opacity-60"
        >
          {submitting ? 'Submitting…' : 'Submit vote'}
        </button>
      </div>
    </div>
  )
}

// Initials-avatar gradient fallback for a candidate with no photo.
function CandidateAvatar({ candidate }) {
  if (candidate.photo) {
    return <img src={candidate.photo} alt={candidate.name} className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-105" />
  }
  const initials = (candidate.name || '?').trim().split(/\s+/).map(w => w[0]).slice(0, 2).join('').toUpperCase()
  return (
    <div
      className="w-full h-full flex items-center justify-center text-white text-5xl font-black transition-transform duration-500 group-hover:scale-105"
      style={{ background: 'linear-gradient(135deg, #0A1B3D, #64AC37)' }}
    >
      {initials || '?'}
    </div>
  )
}

function CandidateCard({
  candidate, pool, isFlipped, onFlip, onClose, onOpenPlan, reducedMotion,
  voted, votedForThisPool, voterUni, voterDept, profile, config, onSubmit,
  submitting, error,
}) {
  const showBack = isFlipped && !reducedMotion

  // Both faces are stacked in the SAME grid cell ([grid-area:1/1] on a
  // `grid` parent) instead of `absolute inset-0` on a fixed-height
  // container — the card's height then follows whichever face is taller
  // (front: photo + button; back: the full vote form) with no
  // `overflow:hidden` clipping either one.
  const frontFace = (
    <div
      className="group rounded-3xl bg-white overflow-hidden flex flex-col transition-all duration-300 hover:shadow-[0_16px_40px_rgba(10,27,61,0.18)] hover:-translate-y-1"
      style={{
        gridArea: '1 / 1',
        backfaceVisibility: 'hidden',
        border: '2px solid transparent',
        backgroundImage: 'linear-gradient(white, white), linear-gradient(135deg, #0A1B3D, #64AC37)',
        backgroundOrigin: 'border-box',
        backgroundClip: 'padding-box, border-box',
      }}
    >
      <div className="relative aspect-[4/5] overflow-hidden bg-gray-100">
        <CandidateAvatar candidate={candidate} />
        <div className="absolute inset-0 bg-gradient-to-t from-amb-navy/90 via-amb-navy/10 to-transparent" />
        <span className="absolute top-3 left-3 text-[10px] font-bold text-amb-navy bg-amb-gold px-2.5 py-1 rounded-full shadow tracking-wide">
          {candidate.candidateId}
        </span>
        {votedForThisPool && (
          <span className="absolute top-3 right-3 flex items-center gap-1 text-[10px] font-bold text-white bg-amb-green px-2.5 py-1 rounded-full shadow">
            <CheckCircle size={11} /> Voted
          </span>
        )}
        <div className="absolute bottom-0 left-0 right-0 p-4">
          <h3 className="font-bold text-white text-base leading-snug drop-shadow-sm">{candidate.name}</h3>
          <p className="text-xs text-white/75 mt-0.5">{candidate.departmentLabel || candidate.departmentKey || candidate.universityName}</p>
        </div>
      </div>
      <div className="p-3.5 flex flex-col gap-2.5">
        {candidate.plan && (
          <button type="button" onClick={() => onOpenPlan(candidate)} className="text-xs font-semibold text-amb-green self-start hover:underline flex items-center gap-1">
            <FileText size={12} /> Read plan
          </button>
        )}
        {votedForThisPool ? (
          <div className="text-center text-xs font-bold text-amb-green py-2.5 rounded-xl bg-amb-green/10 flex items-center justify-center gap-1.5">
            <CheckCircle size={14} /> Voted
          </div>
        ) : voted ? (
          <div className="text-center text-[11px] text-gray-400 py-2.5 rounded-xl bg-gray-50">You already voted for this post</div>
        ) : (
          <motion.button
            type="button"
            whileHover={{ scale: 1.02 }} whileTap={{ scale: 0.98 }}
            onClick={() => onFlip(candidate)}
            className="w-full py-2.5 rounded-xl text-xs font-bold text-white"
            style={{ background: 'linear-gradient(135deg, #0A1B3D, #64AC37)' }}
          >
            Vote for {candidate.name?.split(' ')[0] || 'this candidate'}
          </motion.button>
        )}
      </div>
    </div>
  )

  if (reducedMotion) return frontFace

  const backFace = (
    <div
      className="rounded-3xl p-4 flex flex-col"
      style={{
        gridArea: '1 / 1',
        backfaceVisibility: 'hidden',
        transform: 'rotateY(180deg)',
        background: 'linear-gradient(160deg, #0A1B3D, #15264d)',
      }}
    >
      <VoteForm
        candidate={candidate} pool={pool} voterUni={voterUni} voterDept={voterDept}
        profile={profile} config={config} onCancel={onClose} onSubmit={v => onSubmit(candidate, pool, v)}
        submitting={submitting} error={error}
      />
    </div>
  )

  return (
    <div className="relative" style={{ perspective: '1400px' }}>
      <div
        className="relative w-full grid transition-transform duration-500"
        style={{ transformStyle: 'preserve-3d', transform: showBack ? 'rotateY(180deg)' : 'rotateY(0deg)' }}
      >
        {frontFace}
        {backFace}
      </div>
    </div>
  )
}

export default function AmbassadorVote() {
  const [config, setConfig] = useState(null)
  const [configLoaded, setConfigLoaded] = useState(false)
  const [ballot, setBallot] = useState([])
  const [uniMap, setUniMap] = useState({})
  const reducedMotion = usePrefersReducedMotion()

  const [campusDone, setCampusDone] = useState(false)
  const [voterUni, setVoterUni] = useState(emptyUni())
  const [voterDept, setVoterDept] = useState('')
  const [campusError, setCampusError] = useState('')

  const [activeTab, setActiveTab] = useState('leadership')
  const [search, setSearch] = useState('')
  const [flippedId, setFlippedId] = useState(null)
  const [modalCandidate, setModalCandidate] = useState(null)
  const [planCandidate, setPlanCandidate] = useState(null)

  const [profile, setProfile] = useState({ name: '', whatsapp: '', email: '', semester: '' })
  const [votedPools, setVotedPools] = useState({}) // { [pool]: candidateId }
  const [submittingId, setSubmittingId] = useState(null)
  const [voteError, setVoteError] = useState('')
  const [showThankYou, setShowThankYou] = useState(false)

  useEffect(() => {
    const unsubCfg = ambConfigService.listen(cfg => { setConfig(cfg); setConfigLoaded(true) })
    const unsubBallot = ambBallotService.listen(setBallot)
    const unsubMap = ambUniMapService.listen(rows => {
      const map = {}
      rows.forEach(r => { map[r.id] = r })
      setUniMap(map)
    })
    return () => { unsubCfg?.(); unsubBallot?.(); unsubMap?.() }
  }, [])

  const voterEffectiveId = useMemo(
    () => effectiveUniversityId({ universityId: voterUni.universityId, universityOtherKey: voterUni.universityOtherKey }, uniMap),
    [voterUni, uniMap]
  )

  const candidatesForCampus = useMemo(() => {
    if (!voterEffectiveId) return []
    return ballot.filter(c => c.active !== false && c.universityId === voterEffectiveId)
  }, [ballot, voterEffectiveId])

  const listsByPool = useMemo(() => {
    const out = { leadership: [], gs: [], dept: [] }
    for (const c of candidatesForCampus) {
      if (c.pool === 'dept') {
        if (voterDept && c.departmentKey === voterDept) out.dept.push(c)
      } else if (out[c.pool]) {
        out[c.pool].push(c)
      }
    }
    return out
  }, [candidatesForCampus, voterDept])

  const availablePools = useMemo(() => TABS.map(t => t.pool).filter(p => listsByPool[p].length > 0), [listsByPool])
  const allDone = availablePools.length > 0 && availablePools.every(p => votedPools[p])

  useEffect(() => {
    if (!allDone) return
    const t = setTimeout(() => setShowThankYou(true), 1400)
    return () => clearTimeout(t)
  }, [allDone])

  const filteredList = useMemo(() => {
    const list = listsByPool[activeTab] || []
    const q = search.trim().toLowerCase()
    if (!q) return list
    return list.filter(c => (c.name || '').toLowerCase().includes(q) || (c.candidateId || '').toLowerCase().includes(q))
  }, [listsByPool, activeTab, search])

  function validateCampus() {
    if (!voterUni.universityId && !voterUni.universityOther) return 'Please select your university.'
    if (voterUni.universityOther && voterUni.universityOther.trim().length < 3) return 'Please type your university’s full name (min 3 characters).'
    if (!voterDept) return 'Please select your department.'
    return ''
  }

  function confirmCampus() {
    const msg = validateCampus()
    if (msg) { setCampusError(msg); return }
    setCampusError('')
    setCampusDone(true)
  }

  function handleFlip(candidate) {
    setVoteError('')
    if (reducedMotion) { setModalCandidate(candidate); return }
    setFlippedId(prev => (prev === candidate.id ? null : candidate.id))
  }
  function closeCard() { setFlippedId(null); setModalCandidate(null); setVoteError('') }

  async function submitVote(candidate, pool, values) {
    setSubmittingId(candidate.id)
    setVoteError('')
    try {
      const wa = normalizeWhatsApp(values.whatsapp)
      const em = normalizeEmail(values.email)
      const waHash = await whatsappHash(wa)
      const emHash = await emailHash(em)
      const electionId = config?.electionId || 'default'
      await ambVotesService.submit({
        electionId,
        pool,
        whatsappHash: waHash,
        emailHash: emHash,
        data: {
          candidateId: candidate.candidateId,
          candidateDocId: candidate.id,
          universityId: voterEffectiveId,
          universityName: voterUni.universityName || voterUni.universityOther || candidate.universityName || '',
          departmentKey: pool === 'dept' ? voterDept : (candidate.departmentKey || ''),
          voterName: values.name.trim(),
          whatsapp: wa,
          email: em,
          semester: values.semester.trim(),
        },
      })
      setProfile({ name: values.name, whatsapp: values.whatsapp, email: values.email, semester: values.semester })
      setVotedPools(prev => ({ ...prev, [pool]: candidate.candidateId }))
      setFlippedId(null)
      setModalCandidate(null)

      sendAmbVoteReceivedEmail({
        name: values.name.trim(),
        email: em,
        candidateName: candidate.name,
        whatsappGroups: config?.whatsappGroups,
      }).catch(e => console.error('Vote received email failed:', e))
    } catch (e) {
      console.error(e)
      setVoteError(e?.message || 'Something went wrong. Please try again.')
    } finally {
      setSubmittingId(null)
    }
  }

  const winStatus = votingWindowStatus(config)

  function Shell({ children }) {
    return (
      <div className="font-poppins bg-[#f7f9fc] min-h-screen">
        <SEO title="Vote" description="Cast your vote in the MEDWEB Ambassador election." noindex />
        <Navbar />
        {children}
        <Footer />
      </div>
    )
  }

  if (configLoaded && winStatus.state !== 'open') {
    return (
      <Shell>
        <div className="max-w-lg mx-auto px-4 py-24 text-center">
          <Clock size={40} className="text-amb-gold mx-auto mb-4" />
          <h1 className="text-xl font-bold text-amb-navy mb-2">
            {winStatus.state === 'before' ? 'Voting hasn’t opened yet' : 'Voting is closed'}
          </h1>
          <p className="text-gray-500 text-sm mb-6">
            {winStatus.state === 'before'
              ? `Voting opens on ${winStatus.start.toLocaleString(undefined, { dateStyle: 'medium', timeStyle: 'short' })}.`
              : `Voting closed on ${winStatus.end.toLocaleString(undefined, { dateStyle: 'medium', timeStyle: 'short' })}.`}
          </p>
          <Link to="/" className="text-amb-green font-semibold">Back to home</Link>
        </div>
      </Shell>
    )
  }

  if (showThankYou) {
    return (
      <Shell>
        <div className="max-w-lg mx-auto px-4 py-24 text-center">
          <motion.div initial={{ opacity: 0, scale: 0.95 }} animate={{ opacity: 1, scale: 1 }} className="bg-white rounded-3xl shadow-[0_8px_40px_rgba(0,0,0,0.06)] p-10">
            <div className="mb-6 text-left">
              <WhatsAppGroups
                groups={config?.whatsappGroups}
                variant="urgent"
                title="Join our WhatsApp groups now"
                noticeText="Otherwise your vote will be disqualified. Already joined one of our groups? You're all set — you can ignore this."
              />
            </div>
            <div className="w-20 h-20 rounded-full bg-amb-green/10 flex items-center justify-center mx-auto mb-6">
              <CheckCircle size={44} className="text-amb-green" />
            </div>
            <h1 className="text-2xl font-black text-amb-navy mb-2">Thank you for voting!</h1>
            <p className="text-gray-500 text-sm mb-6">
              Your vote has been recorded. Results are not public here — MEDWEB will announce results through official channels.
            </p>
            <Link to="/" className="inline-block px-8 py-3 rounded-xl text-sm font-bold text-white bg-amb-navy hover:bg-amb-navy/90 transition-colors">
              Back to home
            </Link>
          </motion.div>
        </div>
      </Shell>
    )
  }

  if (!campusDone) {
    return (
      <Shell>
        <div className="max-w-lg mx-auto px-4 py-14">
          <motion.div initial={{ opacity: 0, y: 24 }} animate={{ opacity: 1, y: 0 }} className="bg-white rounded-3xl shadow-[0_8px_40px_rgba(0,0,0,0.06)] overflow-hidden">
            <div className="px-7 pt-8 pb-6" style={{ background: 'linear-gradient(135deg, #0A1B3D, #123a66)' }}>
              <span className="inline-flex items-center gap-1.5 text-[11px] font-bold text-amb-navy bg-amb-gold px-3 py-1 rounded-full mb-3">
                <ShieldCheck size={12} /> Ambassador Election
              </span>
              <h1 className="text-white font-black text-xl leading-snug">Cast your vote</h1>
              <p className="text-white/70 text-sm mt-1">First, tell us your campus and department so we only show your candidates.</p>
            </div>
            <div className="px-7 py-8 space-y-5">
              <div>
                <label className={labelCls}>Your university</label>
                <UniversitySelect value={voterUni} onChange={setVoterUni} />
              </div>
              <div>
                <label className={labelCls}>Your department</label>
                <select value={voterDept} onChange={e => setVoterDept(e.target.value)} className={inputCls}>
                  <option value="">Select department</option>
                  {AMB_DEPARTMENTS.map(d => <option key={d} value={d}>{d}</option>)}
                </select>
              </div>
              {campusError && <p className="text-red-500 text-sm">{campusError}</p>}
              <motion.button
                whileHover={{ scale: 1.01 }} whileTap={{ scale: 0.98 }}
                onClick={confirmCampus}
                className="w-full flex items-center justify-center gap-2 py-3.5 rounded-xl font-bold text-sm text-white"
                style={{ background: 'linear-gradient(135deg, #0A1B3D, #64AC37)' }}
              >
                Continue <ArrowRight size={16} />
              </motion.button>
            </div>
          </motion.div>
        </div>
      </Shell>
    )
  }

  if (candidatesForCampus.length === 0) {
    return (
      <Shell>
        <div className="max-w-lg mx-auto px-4 py-24 text-center">
          <Users size={40} className="text-amb-gold mx-auto mb-4" />
          <h1 className="text-xl font-bold text-amb-navy mb-2">No candidates yet for your campus</h1>
          <p className="text-gray-500 text-sm mb-6">
            There are no approved candidates for {voterUni.universityName || voterUni.universityOther} yet. Please check back closer to the voting window.
          </p>
          <button onClick={() => setCampusDone(false)} className="text-amb-green font-semibold text-sm">Choose a different campus</button>
        </div>
      </Shell>
    )
  }

  return (
    <Shell>
      <div className="max-w-6xl mx-auto px-4 py-10 sm:py-14">
        <div className="flex flex-wrap items-center justify-between gap-3 mb-6">
          <div>
            <h1 className="text-xl sm:text-2xl font-black text-amb-navy">Vote for your campus ambassadors</h1>
            <p className="text-sm text-gray-500 mt-1">
              {voterUni.universityName || voterUni.universityOther} · {voterDept}
              <button onClick={() => setCampusDone(false)} className="ml-2 text-amb-green font-semibold hover:underline">Change</button>
            </p>
          </div>
          {availablePools.length > 0 && (
            <button
              onClick={() => setShowThankYou(true)}
              className={`text-xs font-bold px-4 py-2.5 rounded-xl transition-colors ${allDone ? 'bg-amb-green text-white' : 'bg-gray-100 text-gray-500 hover:bg-gray-200'}`}
            >
              {allDone ? 'All done — Finish voting' : 'Finish voting'}
            </button>
          )}
        </div>

        {/* Tabs */}
        <div className="flex gap-2 mb-6 overflow-x-auto pb-1">
          {TABS.map(t => {
            const count = listsByPool[t.pool]?.length || 0
            const done = !!votedPools[t.pool]
            return (
              <button
                key={t.pool}
                onClick={() => { setActiveTab(t.pool); setSearch('') }}
                className={`flex items-center gap-2 shrink-0 px-4 py-2.5 rounded-full text-sm font-semibold border transition-colors ${activeTab === t.pool ? 'bg-amb-navy text-white border-amb-navy shadow-sm' : 'bg-white text-gray-600 border-gray-200 hover:border-amb-green/40'}`}
              >
                <t.icon size={14} />
                {t.label}
                {count > 0 && <span className={`text-[10px] px-1.5 py-0.5 rounded-full ${activeTab === t.pool ? 'bg-white/20' : 'bg-gray-100'}`}>{count}</span>}
                {done && <CheckCircle size={13} className="text-amb-green" />}
              </button>
            )
          })}
        </div>

        {/* Search */}
        <div className="relative mb-6 max-w-sm">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" size={15} />
          <input
            value={search}
            onChange={e => setSearch(e.target.value)}
            placeholder="Search by name or candidate ID..."
            className="w-full border border-gray-200 rounded-xl pl-9 pr-8 py-2.5 text-sm bg-white focus:outline-none focus:ring-2 focus:ring-amb-green/30"
          />
          {search && (
            <button onClick={() => setSearch('')} className="absolute right-2.5 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600">
              <X size={14} />
            </button>
          )}
        </div>

        {listsByPool[activeTab].length === 0 ? (
          <div className="text-center py-16 text-gray-400 text-sm">
            No candidates for {TABS.find(t => t.pool === activeTab)?.label} {activeTab === 'dept' ? `in ${voterDept}` : 'at your campus'} yet.
          </div>
        ) : filteredList.length === 0 ? (
          <div className="text-center py-16 text-gray-400 text-sm">No candidates match “{search}”.</div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-5">
            {filteredList.map(c => (
              <div key={c.id}>
                <CandidateCard
                  candidate={c}
                  pool={activeTab}
                  isFlipped={flippedId === c.id}
                  onFlip={handleFlip}
                  onClose={closeCard}
                  onOpenPlan={setPlanCandidate}
                  reducedMotion={reducedMotion}
                  voted={!!votedPools[activeTab]}
                  votedForThisPool={votedPools[activeTab] === c.candidateId}
                  voterUni={voterUni}
                  voterDept={voterDept}
                  profile={profile}
                  config={config}
                  onSubmit={submitVote}
                  submitting={submittingId === c.id}
                  error={flippedId === c.id ? voteError : ''}
                />
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Plan modal */}
      <AnimatePresence>
        {planCandidate && (
          <motion.div
            initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
            className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-4"
            onClick={() => setPlanCandidate(null)}
          >
            <motion.div
              initial={{ opacity: 0, scale: 0.95 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0, scale: 0.95 }}
              className="bg-white rounded-2xl max-w-md w-full p-6 max-h-[80vh] overflow-y-auto"
              onClick={e => e.stopPropagation()}
            >
              <div className="flex items-center gap-3 mb-4">
                <img src={planCandidate.photo} alt="" className="w-12 h-12 rounded-full object-cover bg-gray-100" />
                <div>
                  <p className="font-bold text-amb-navy text-sm">{planCandidate.name}</p>
                  <p className="text-xs text-gray-400">{planCandidate.candidateId}</p>
                </div>
              </div>
              <p className="text-sm text-gray-600 whitespace-pre-wrap leading-relaxed">{planCandidate.plan || 'No plan provided.'}</p>
              <button onClick={() => setPlanCandidate(null)} className="mt-5 w-full py-2.5 rounded-xl text-sm font-bold text-white bg-amb-navy">Close</button>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Reduced-motion vote-form modal fallback */}
      <AnimatePresence>
        {modalCandidate && (
          <motion.div
            initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
            className="fixed inset-0 bg-black/60 z-50 flex items-center justify-center p-4"
          >
            <motion.div
              initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: 12 }}
              className="rounded-2xl max-w-md w-full p-5 max-h-[85vh] overflow-y-auto flex flex-col"
              style={{ background: 'linear-gradient(160deg, #0A1B3D, #15264d)' }}
            >
              <VoteForm
                candidate={modalCandidate}
                pool={activeTab}
                voterUni={voterUni}
                voterDept={voterDept}
                profile={profile}
                config={config}
                onCancel={closeCard}
                onSubmit={v => submitVote(modalCandidate, activeTab, v)}
                submitting={submittingId === modalCandidate.id}
                error={voteError}
              />
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </Shell>
  )
}
