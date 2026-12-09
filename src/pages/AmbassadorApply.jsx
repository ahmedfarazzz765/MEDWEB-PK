import { useEffect, useMemo, useState } from 'react'
import { useParams, useNavigate, Link } from 'react-router-dom'
import { motion, AnimatePresence } from 'framer-motion'
import { ArrowLeft, ArrowRight, CheckCircle, AlertTriangle, Clock } from 'lucide-react'
import Navbar from '../components/Navbar'
import Footer from '../sections/Footer'
import UniversitySelect from '../components/UniversitySelect'
import WhatsAppGroups from '../components/ambassador/WhatsAppGroups'
import RoleFields from '../components/ambassador/RoleFields'
import AmbassadorRules from '../components/ambassador/AmbassadorRules'
import { formatKarachiDisplay } from '../lib/karachiTime'
import { AMB_ROLES, AMB_DEPARTMENTS, getRoleBySlug } from '../constants/ambassadorForms'
import { resizeImageToDataUrl } from '../lib/imageResize'
import { normalizeWhatsApp, normalizeEmail, whatsappHash, emailHash, sha256Hex } from '../lib/ambCrypto'
import { ambConfigService, ambBlacklistService, ambApplicationsService } from '../firebase/services'
import { sendAmbApplicationReceivedEmail } from '../firebase/email'

const inputCls = 'w-full border border-gray-200 rounded-xl px-4 py-3 text-sm text-gray-800 focus:outline-none focus:ring-2 focus:ring-amb-green/30 focus:border-amb-green transition-all bg-gray-50'
const labelCls = 'block text-xs font-bold text-gray-500 uppercase tracking-wide mb-1.5'

function windowStatus(cfg) {
  if (!cfg) return { state: 'open' }
  const now = new Date()
  const open = cfg.applicationsOpen ? new Date(cfg.applicationsOpen) : null
  const close = cfg.applicationsClose ? new Date(cfg.applicationsClose) : null
  if (open && now < open) return { state: 'before', open }
  if (close && now > close) return { state: 'after', close }
  return { state: 'open' }
}

const emptyUni = () => ({ universityId: '', universityName: '', universityOther: '', universityOtherKey: '' })

export default function AmbassadorApply() {
  const { slug } = useParams()
  const navigate = useNavigate()
  const role = getRoleBySlug(slug)

  const [config, setConfig] = useState(null)
  const [configLoaded, setConfigLoaded] = useState(false)
  const [step, setStep] = useState(0)
  const [rulesAccepted, setRulesAccepted] = useState(false)
  const [error, setError] = useState('')
  const [status, setStatus] = useState('idle') // idle | submitting | success | rejected

  const [common, setCommon] = useState({
    fullName: '', gender: '', city: '', university: emptyUni(), campusNote: '',
    department: '', semester: '', whatsapp: '', email: '',
  })
  const [roleValues, setRoleValues] = useState({})
  const [otherPlatform, setOtherPlatform] = useState('')
  const [declaration, setDeclaration] = useState(false)
  const [photoBusy, setPhotoBusy] = useState(false)
  const [photoError, setPhotoError] = useState('')

  const [wantsSecond, setWantsSecond] = useState(false)
  const [secondSlug, setSecondSlug] = useState('')
  const [secondValues, setSecondValues] = useState({})

  const [consentWhatsapp, setConsentWhatsapp] = useState(false)
  const [volunteerAgreement, setVolunteerAgreement] = useState(false)
  const [accuracyDeclaration, setAccuracyDeclaration] = useState(false)
  const [displayConsent, setDisplayConsent] = useState(false)

  useEffect(() => {
    const unsub = ambConfigService.listen(cfg => { setConfig(cfg); setConfigLoaded(true) })
    return () => unsub?.()
  }, [])

  const secondRole = useMemo(() => getRoleBySlug(secondSlug), [secondSlug])
  const otherSecondRoles = useMemo(() => AMB_ROLES.filter(r => r.slug !== slug), [slug])

  if (!role) {
    return (
      <div className="font-poppins bg-[#f7f9fc] min-h-screen">
        <Navbar />
        <div className="max-w-lg mx-auto px-4 py-24 text-center">
          <h1 className="text-xl font-bold text-amb-navy mb-3">Role not found</h1>
          <Link to="/ambassador" className="text-amb-green font-semibold">Back to all roles</Link>
        </div>
        <Footer />
      </div>
    )
  }

  const winStatus = windowStatus(config)
  if (configLoaded && winStatus.state !== 'open') {
    return (
      <div className="font-poppins bg-[#f7f9fc] min-h-screen">
        <Navbar />
        <div className="max-w-lg mx-auto px-4 py-24 text-center">
          <Clock size={40} className="text-amb-gold mx-auto mb-4" />
          <h1 className="text-xl font-bold text-amb-navy mb-2">
            {winStatus.state === 'before' ? 'Opening soon' : 'Applications are closed'}
          </h1>
          <p className="text-gray-500 text-sm mb-6">
            {winStatus.state === 'before'
              ? `Applications open on ${formatKarachiDisplay(winStatus.open.toISOString())}.`
              : `Applications closed on ${winStatus.close.toLocaleDateString(undefined, { dateStyle: 'medium' })}.`}
          </p>
          <Link to="/ambassador" className="text-amb-green font-semibold">Back to all roles</Link>
        </div>
        <Footer />
      </div>
    )
  }

  if (!rulesAccepted) {
    return (
      <div className="font-poppins bg-[#f7f9fc] min-h-screen">
        <Navbar />
        <div className="max-w-3xl mx-auto px-4 py-10 sm:py-14">
          <Link to="/ambassador" className="inline-flex items-center gap-1.5 text-sm font-semibold text-gray-500 hover:text-amb-navy mb-5">
            <ArrowLeft size={15} /> All roles
          </Link>
          <AmbassadorRules role={role} onAccept={() => { setRulesAccepted(true); window.scrollTo({ top: 0 }) }} />
        </div>
        <Footer />
      </div>
    )
  }

  const steps = ['About you', `${role.title} details`, 'Second choice (optional)', 'Consent & submit']
  const setCommonField = (k, v) => setCommon(prev => ({ ...prev, [k]: v }))
  const setRoleField = (k, v) => setRoleValues(prev => ({ ...prev, [k]: v }))
  const setSecondField = (k, v) => setSecondValues(prev => ({ ...prev, [k]: v }))

  async function handlePhotoFile(file) {
    setPhotoError('')
    setPhotoBusy(true)
    try {
      const dataUrl = await resizeImageToDataUrl(file)
      setRoleField('photoDataUrl', dataUrl)
    } catch (e) {
      setPhotoError(e?.message || 'Could not process that photo.')
    } finally {
      setPhotoBusy(false)
    }
  }

  function validateStep(i) {
    if (i === 0) {
      if (!common.fullName.trim()) return 'Please enter your full name.'
      if (!common.gender) return 'Please select your gender.'
      if (!common.city.trim()) return 'Please enter your city.'
      if (!common.university.universityId && !common.university.universityOther) return 'Please select your university.'
      if (common.university.universityOther && common.university.universityOther.trim().length < 3) return 'Please type your university’s full name (min 3 characters).'
      if (!common.department) return 'Please select your department.'
      if (!common.semester.trim()) return 'Please enter your semester/year.'
      if (!normalizeWhatsApp(common.whatsapp)) return 'Please enter a valid WhatsApp number (e.g. 0300-1234567).'
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(common.email)) return 'Please enter a valid email address.'
      return ''
    }
    if (i === 1 && role.leadership) {
      if (!otherPlatform) return 'Please answer the question about other platforms.'
      if (otherPlatform === 'no') {
        if (!roleValues.plan || !roleValues.plan.trim()) return 'Please describe your plan.'
        if (!declaration) return 'Please confirm the declaration.'
        if (!roleValues.photoDataUrl) return 'Please upload your photo.'
      }
      return ''
    }
    if (i === 2 && wantsSecond) {
      if (!secondSlug) return 'Please choose a second-choice role, or turn this off.'
    }
    if (i === 3) {
      if (!consentWhatsapp) return 'Please confirm you’ve joined a MEDWEB WhatsApp group.'
      if (!volunteerAgreement) return 'Please accept the volunteer agreement.'
      if (!accuracyDeclaration) return 'Please confirm the accuracy declaration.'
    }
    return ''
  }

  function goNext() {
    const msg = validateStep(step)
    if (msg) { setError(msg); return }
    setError('')
    setStep(s => Math.min(s + 1, steps.length - 1))
  }
  function goBack() {
    setError('')
    setStep(s => Math.max(s - 1, 0))
  }

  async function handleSubmit() {
    const msg = validateStep(3)
    if (msg) { setError(msg); return }
    setError('')
    setStatus('submitting')
    try {
      const wa = normalizeWhatsApp(common.whatsapp)
      const em = normalizeEmail(common.email)
      const waHash = await whatsappHash(wa)
      const emHash = await emailHash(em)

      const blacklistedEmail = await ambBlacklistService.isHashBlacklisted(await sha256Hex(em))
      const blacklistedWa = await ambBlacklistService.isHashBlacklisted(await sha256Hex(wa))
      if (blacklistedEmail || blacklistedWa) {
        setStatus('idle')
        setError('This application cannot be submitted. If you believe this is a mistake, please contact MEDWEB directly.')
        return
      }

      const rejectedOtherPlatform = role.leadership && otherPlatform === 'yes'

      const data = {
        role: role.key,
        roleSlug: role.slug,
        roleTitle: role.title,
        fullName: common.fullName.trim(),
        gender: common.gender,
        city: common.city.trim(),
        universityId: common.university.universityId || '',
        universityName: common.university.universityName || '',
        universityOther: common.university.universityOther || '',
        universityOtherKey: common.university.universityOtherKey || '',
        campusNote: common.campusNote.trim(),
        department: common.department,
        semester: common.semester.trim(),
        whatsapp: wa,
        email: em,
        ...(!rejectedOtherPlatform ? roleValues : {}),
        ...(role.leadership ? { otherPlatform, declaration: otherPlatform === 'no' ? declaration : false } : {}),
        ...(wantsSecond && secondSlug ? {
          secondChoiceRole: secondRole?.key || '',
          secondChoiceSlug: secondSlug,
          secondChoiceTitle: secondRole?.title || '',
          secondChoiceFields: secondValues,
        } : {}),
        consentWhatsapp,
        volunteerAgreement,
        accuracyDeclaration,
        displayConsent,
        status: rejectedOtherPlatform ? 'rejected_other_platform' : 'received',
      }

      const appId = await ambApplicationsService.submit({ whatsappHash: waHash, emailHash: emHash, data })
      setStatus(rejectedOtherPlatform ? 'rejected' : 'success')
      window._ambLastAppId = appId
      window.scrollTo({ top: 0, behavior: 'smooth' })

      // Fire-and-forget: the submission already succeeded, so an email
      // failure (or a disabled Brevo config) must never block the success
      // screen the applicant is already looking at.
      if (!rejectedOtherPlatform) {
        sendAmbApplicationReceivedEmail({
          name: common.fullName.trim(),
          email: em,
          roleTitle: role.title,
          university: common.university.universityName || common.university.universityOther || '',
          whatsappGroups: config?.whatsappGroups,
        }).catch(e => console.error('Application received email failed:', e))
      }
    } catch (e) {
      console.error(e)
      setStatus('idle')
      setError(e?.message || 'Something went wrong. Please try again.')
    }
  }

  if (status === 'success' || status === 'rejected') {
    return (
      <div className="font-poppins bg-[#f7f9fc] min-h-screen">
        <Navbar />
        <div className="max-w-xl mx-auto px-4 py-16">
          <motion.div
            initial={{ opacity: 0, scale: 0.96 }} animate={{ opacity: 1, scale: 1 }}
            className="bg-white rounded-3xl shadow-[0_8px_40px_rgba(0,0,0,0.06)] p-8 sm:p-10 text-center"
          >
            {status === 'success' ? (
              <>
                <div className="w-20 h-20 rounded-full bg-amb-green/10 flex items-center justify-center mx-auto mb-6">
                  <CheckCircle size={44} className="text-amb-green" />
                </div>
                <h1 className="text-2xl font-black text-amb-navy mb-2">Application received!</h1>
                <p className="text-gray-500 mb-6">
                  Thank you, <span className="font-semibold text-amb-navy">{common.fullName}</span>. Your application
                  for <span className="font-semibold text-amb-navy">{role.title}</span> has been submitted.
                </p>
                <div className="mb-6"><WhatsAppGroups groups={config?.whatsappGroups} variant="success" /></div>
              </>
            ) : (
              <>
                <div className="w-20 h-20 rounded-full bg-red-50 flex items-center justify-center mx-auto mb-6">
                  <AlertTriangle size={40} className="text-red-500" />
                </div>
                <h1 className="text-2xl font-black text-amb-navy mb-2">Application not accepted</h1>
                <p className="text-gray-500 mb-6">
                  Leadership candidates must not hold an ambassador or representative post with any other platform or
                  organisation at the same time. We appreciate your interest and hope to see you apply for a
                  non-leadership role in the future.
                </p>
              </>
            )}
            <Link
              to="/ambassador"
              className="inline-block px-8 py-3 rounded-xl text-sm font-bold text-white bg-amb-navy hover:bg-amb-navy/90 transition-colors"
            >
              Back to all roles
            </Link>
          </motion.div>
        </div>
        <Footer />
      </div>
    )
  }

  return (
    <div className="font-poppins bg-[#f7f9fc] min-h-screen">
      <Navbar />
      <div className="max-w-2xl mx-auto px-4 py-10 sm:py-14">
        <button onClick={() => navigate('/ambassador')} className="flex items-center gap-2 text-sm text-gray-500 hover:text-amb-navy mb-6 transition-colors">
          <ArrowLeft size={16} /> All roles
        </button>

        <motion.div
          initial={{ opacity: 0, y: 24 }} animate={{ opacity: 1, y: 0 }}
          className="bg-white rounded-3xl shadow-[0_8px_40px_rgba(0,0,0,0.06)] overflow-hidden"
        >
          <div className="px-6 sm:px-10 pt-8 pb-6" style={{ background: 'linear-gradient(135deg, #0A1B3D, #123a66)' }}>
            <span className="inline-flex items-center gap-1.5 text-[11px] font-bold text-amb-navy bg-amb-gold px-3 py-1 rounded-full mb-3">
              Form {role.key} · {role.decision}
            </span>
            <h1 className="text-white font-black text-xl sm:text-2xl leading-snug">{role.title}</h1>
            <p className="text-white/70 text-sm mt-1">{role.subtitle}</p>

            {/* Progress bar */}
            <div className="flex items-center gap-1.5 mt-5">
              {steps.map((label, i) => (
                <div key={label} className={`h-1.5 flex-1 rounded-full transition-colors ${i <= step ? 'bg-amb-green' : 'bg-white/20'}`} />
              ))}
            </div>
            <p className="text-white/50 text-[11px] mt-2">Step {step + 1} of {steps.length}: {steps[step]}</p>
          </div>

          <div className="px-6 sm:px-10 py-8">
            <AnimatePresence mode="wait">
              <motion.div key={step} initial={{ opacity: 0, x: 16 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -16 }} transition={{ duration: 0.2 }} className="space-y-5">

                {step === 0 && (
                  <>
                    <div>
                      <label className={labelCls}>Full name</label>
                      <input value={common.fullName} onChange={e => setCommonField('fullName', e.target.value)} className={inputCls} placeholder="Your full name" />
                    </div>
                    <div>
                      <label className={labelCls}>Gender</label>
                      <div className="flex gap-2">
                        {['Female', 'Male'].map(g => (
                          <button key={g} type="button" onClick={() => setCommonField('gender', g)} className={`flex-1 text-sm px-4 py-2.5 rounded-xl border transition-colors ${common.gender === g ? 'bg-amb-green text-white border-amb-green font-semibold' : 'border-gray-200 text-gray-600'}`}>{g}</button>
                        ))}
                      </div>
                      <p className="text-xs text-gray-400 mt-1">Used only to form balanced campus leadership teams.</p>
                    </div>
                    <div>
                      <label className={labelCls}>City</label>
                      <input value={common.city} onChange={e => setCommonField('city', e.target.value)} className={inputCls} placeholder="Your city" />
                    </div>
                    <div>
                      <label className={labelCls}>University</label>
                      <UniversitySelect value={common.university} onChange={v => setCommonField('university', v)} />
                    </div>
                    <div>
                      <label className={labelCls}>Campus note <span className="text-gray-400 font-normal">(optional)</span></label>
                      <input value={common.campusNote} onChange={e => setCommonField('campusNote', e.target.value)} className={inputCls} placeholder="e.g. specific campus/branch" />
                    </div>
                    <div>
                      <label className={labelCls}>Department</label>
                      <select value={common.department} onChange={e => setCommonField('department', e.target.value)} className={inputCls}>
                        <option value="">Select department</option>
                        {AMB_DEPARTMENTS.map(d => <option key={d} value={d}>{d}</option>)}
                      </select>
                    </div>
                    <div>
                      <label className={labelCls}>Semester / Year</label>
                      <input value={common.semester} onChange={e => setCommonField('semester', e.target.value)} className={inputCls} placeholder="e.g. 5th Semester" />
                    </div>
                    <div>
                      <label className={labelCls}>WhatsApp number</label>
                      <input value={common.whatsapp} onChange={e => setCommonField('whatsapp', e.target.value)} className={inputCls} placeholder="03XX-XXXXXXX" />
                    </div>
                    <div>
                      <label className={labelCls}>Email</label>
                      <input type="email" value={common.email} onChange={e => setCommonField('email', e.target.value)} className={inputCls} placeholder="you@example.com" />
                    </div>
                  </>
                )}

                {step === 1 && (
                  <>
                    {role.leadership && (
                      <div className="space-y-4 pb-4 border-b border-gray-100">
                        <div>
                          <label className={labelCls}>Are you currently an ambassador, representative or office-bearer of any other platform/organisation?</label>
                          <div className="flex gap-2">
                            {['No', 'Yes'].map(opt => {
                              const v = opt.toLowerCase()
                              return (
                                <button key={opt} type="button" onClick={() => setOtherPlatform(v)} className={`flex-1 text-sm px-4 py-2.5 rounded-xl border transition-colors ${otherPlatform === v ? (v === 'yes' ? 'bg-red-500 text-white border-red-500 font-semibold' : 'bg-amb-green text-white border-amb-green font-semibold') : 'border-gray-200 text-gray-600'}`}>{opt}</button>
                              )
                            })}
                          </div>
                        </div>
                        {otherPlatform === 'yes' && (
                          <div className="bg-red-50 border border-red-200 rounded-xl p-4 text-sm text-red-700">
                            Leadership candidates must not hold a post elsewhere. You can still submit this application,
                            but it will be recorded as not accepted for this role.
                          </div>
                        )}
                        {otherPlatform === 'no' && (
                          <label className="flex items-start gap-2.5 text-sm text-gray-600 cursor-pointer">
                            <input type="checkbox" checked={declaration} onChange={e => setDeclaration(e.target.checked)} className="mt-0.5 accent-amb-green" />
                            <span>I confirm I do not hold an ambassador/representative post with any other platform. If this is found false, my candidacy will be cancelled and I may be barred from future MEDWEB programmes.</span>
                          </label>
                        )}
                      </div>
                    )}
                    {!(role.leadership && otherPlatform === 'yes') && (
                      <RoleFields roleKey={role.key} values={roleValues} setValue={setRoleField} onPhotoFile={handlePhotoFile} photoError={photoError} photoBusy={photoBusy} />
                    )}
                  </>
                )}

                {step === 2 && (
                  <>
                    <label className="flex items-start gap-2.5 text-sm text-gray-600 cursor-pointer">
                      <input type="checkbox" checked={wantsSecond} onChange={e => setWantsSecond(e.target.checked)} className="mt-0.5 accent-amb-green" />
                      <span>I’d also like to apply for a second-choice role.</span>
                    </label>
                    {wantsSecond && (
                      <>
                        <div>
                          <label className={labelCls}>Second-choice role</label>
                          <select value={secondSlug} onChange={e => { setSecondSlug(e.target.value); setSecondValues({}) }} className={inputCls}>
                            <option value="">Select a role</option>
                            {otherSecondRoles.map(r => <option key={r.slug} value={r.slug}>{r.key} — {r.title}</option>)}
                          </select>
                        </div>
                        {secondRole && (
                          <div className="bg-gray-50 rounded-2xl p-4 border border-gray-100">
                            <RoleFields roleKey={secondRole.key} values={secondValues} setValue={setSecondField} onPhotoFile={() => {}} />
                            {secondRole.leadership && (
                              <p className="text-xs text-gray-400 mt-2">Photo and declaration for your second choice aren’t required here — only for your primary application.</p>
                            )}
                          </div>
                        )}
                      </>
                    )}
                  </>
                )}

                {step === 3 && (
                  <>
                    <WhatsAppGroups groups={config?.whatsappGroups} />
                    <label className="flex items-start gap-2.5 text-sm text-gray-600 cursor-pointer">
                      <input type="checkbox" checked={consentWhatsapp} onChange={e => setConsentWhatsapp(e.target.checked)} className="mt-0.5 accent-amb-green" />
                      <span>I have joined at least one MEDWEB WhatsApp group.</span>
                    </label>
                    <label className="flex items-start gap-2.5 text-sm text-gray-600 cursor-pointer">
                      <input type="checkbox" checked={volunteerAgreement} onChange={e => setVolunteerAgreement(e.target.checked)} className="mt-0.5 accent-amb-green" />
                      <span>I understand this is an unpaid volunteer role and I agree to follow MEDWEB’s code of conduct.</span>
                    </label>
                    <label className="flex items-start gap-2.5 text-sm text-gray-600 cursor-pointer">
                      <input type="checkbox" checked={accuracyDeclaration} onChange={e => setAccuracyDeclaration(e.target.checked)} className="mt-0.5 accent-amb-green" />
                      <span>I declare that all information given in this application is accurate.</span>
                    </label>
                    <label className="flex items-start gap-2.5 text-sm text-gray-600 cursor-pointer">
                      <input type="checkbox" checked={displayConsent} onChange={e => setDisplayConsent(e.target.checked)} className="mt-0.5 accent-amb-green" />
                      <span>I consent to my name/photo being shown on the MEDWEB website if I am selected. <span className="text-gray-400">(optional)</span></span>
                    </label>
                  </>
                )}

              </motion.div>
            </AnimatePresence>

            {error && <p className="text-red-500 text-sm mt-5">{error}</p>}

            <div className="flex items-center gap-3 mt-8">
              {step > 0 && (
                <button onClick={goBack} className="px-5 py-3 rounded-xl text-sm font-semibold text-gray-500 hover:bg-gray-100 transition-colors">
                  Back
                </button>
              )}
              {step < steps.length - 1 ? (
                <motion.button
                  onClick={goNext}
                  whileHover={{ scale: 1.01 }} whileTap={{ scale: 0.98 }}
                  className="flex-1 flex items-center justify-center gap-2 py-3.5 rounded-xl font-bold text-sm text-white"
                  style={{ background: 'linear-gradient(135deg, #0A1B3D, #64AC37)' }}
                >
                  Continue <ArrowRight size={16} />
                </motion.button>
              ) : (
                <motion.button
                  onClick={handleSubmit}
                  disabled={status === 'submitting'}
                  whileHover={{ scale: 1.01 }} whileTap={{ scale: 0.98 }}
                  className="flex-1 py-3.5 rounded-xl font-bold text-sm text-white disabled:opacity-60"
                  style={{ background: 'linear-gradient(135deg, #0A1B3D, #64AC37)' }}
                >
                  {status === 'submitting' ? 'Submitting…' : 'Submit application'}
                </motion.button>
              )}
            </div>
          </div>
        </motion.div>
      </div>
      <Footer />
    </div>
  )
}
