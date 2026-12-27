import { isCardIssued, isLetterIssued } from '../lib/ambassadorDocuments'
import { useState } from 'react'
import { Link } from 'react-router-dom'
import AmbassadorLayout from './AmbassadorLayout'
import useAmbassador from './useAmbassador'
import CourseReferralPanel from '../components/CourseReferralPanel'
import { settingsService } from '../firebase/services'
import { displayAppointmentRole } from '../lib/ambassadorAppointments'
import { downloadAmbassadorLetter } from '../lib/ambassadorLetterGenerator'

const titles = { profile: 'My Profile', card: 'Ambassador Card', 'referral-link': 'Referral Links', referrals: 'My Referrals' }

export default function AmbassadorAccountPage({ navKey }) {
  const ambassador = useAmbassador()
  const [message, setMessage] = useState('')
  const [busy, setBusy] = useState(false)
  if (!ambassador) return <div className="min-h-screen grid place-items-center text-sm text-gray-500">{ambassador === undefined ? 'Loading…' : 'Session expired — please sign in again.'}</div>

  const fields = [
    ['Name', ambassador.name], ['Ambassador code', ambassador.ambCode || ambassador.referralCode],
    ['Assigned role', displayAppointmentRole(ambassador)], ['University', ambassador.university], ['Degree programme', ambassador.degreeProgram],
    ['Semester', ambassador.semester], ['Status', ambassador.status],
  ]
  const getLetter = async () => {
    setBusy(true); setMessage('')
    try { const cfg = await settingsService.get(); await downloadAmbassadorLetter(ambassador, cfg?.ambassadorLetter) }
    catch (error) { setMessage(error.message || 'Could not generate your letter.') }
    finally { setBusy(false) }
  }
  return <AmbassadorLayout active={navKey} ambassador={ambassador}>
    <main className="max-w-5xl mx-auto p-4 sm:p-8 space-y-5">
      <h1 className="text-2xl font-black text-[#0A1B3D]">{titles[navKey]}</h1>
      {navKey === 'profile' && <section className="bg-white rounded-2xl border border-gray-100 p-5 space-y-4">
        <dl className="grid sm:grid-cols-2 gap-4">{fields.filter(([,value]) => value).map(([label,value]) => <div key={label}><dt className="text-xs text-gray-500">{label}</dt><dd className="text-sm font-semibold text-[#0A1B3D] break-words">{value}</dd></div>)}</dl>
        {ambassador.status === 'Active' && <Link className="inline-block text-sm font-semibold text-blue-700" to={'/ambassadors/' + encodeURIComponent(ambassador.id)}>View public profile</Link>}
      </section>}
      {navKey === 'card' && <section className="bg-white rounded-2xl border border-gray-100 p-5 space-y-4">
        {isCardIssued(ambassador) ? <><img src={ambassador.cardImageUrl} alt="Your MEDWEB ambassador card" className="max-w-md w-full rounded-xl"/><a className="inline-block text-blue-700 font-semibold text-sm" href={ambassador.cardImageUrl} download="MEDWEB-Ambassador-Card.jpg" target="_blank" rel="noreferrer">Download card</a></> : <p className="text-sm text-gray-500">Your ambassador card is not available yet.</p>}
        <div>{isLetterIssued(ambassador) ? <button disabled={busy} onClick={getLetter} className="rounded-lg bg-[#1655c3] px-4 py-2 text-sm font-semibold text-white disabled:opacity-50">{busy ? 'Preparing…' : 'Download appointment letter'}</button> : <p className="text-sm text-gray-500">Your appointment letter is not available yet.</p>}</div>
        {message && <p role="alert" className="text-sm text-red-700">{message}</p>}
      </section>}
      {['referral-link', 'referrals'].includes(navKey) && <><CourseReferralPanel partner={ambassador}/><Link to="/ambassador/dashboard" className="text-sm font-semibold text-blue-700">View webinar referrals and points on dashboard</Link></>}
    </main>
  </AmbassadorLayout>
}

