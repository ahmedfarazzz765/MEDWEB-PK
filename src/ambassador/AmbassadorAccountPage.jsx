import { useState, useEffect } from 'react'
import { Link } from 'react-router-dom'
import AmbassadorLayout from './AmbassadorLayout'
import useAmbassador from './useAmbassador'
import CourseReferralPanel from '../components/CourseReferralPanel'
import { listenCredential, updateOwnPhoto } from '../firebase/ambassadorCredentialStore'
import PhotoCropField from '../components/PhotoCropField'
import { displayAppointmentRole } from '../lib/ambassadorAppointments'
import { downloadAmbassadorLetter, previewAmbassadorLetter } from '../lib/ambassadorLetterGenerator'

const titles = { profile: 'My Profile', card: 'Ambassador Card', 'referral-link': 'Referral Links', referrals: 'My Referrals' }

export default function AmbassadorAccountPage({ navKey }) {
  const ambassador = useAmbassador()
  const [message, setMessage] = useState('')
  const [busy, setBusy] = useState(false)
  const [card,setCard]=useState(null),[letter,setLetter]=useState(null),[preview,setPreview]=useState(''),[loadingDocs,setLoadingDocs]=useState(false)
  const [cropped,setCropped]=useState(null)
  useEffect(()=>{
    setCard(null);setLetter(null);setPreview('');setCropped(null)
    if(!ambassador?.id||navKey!=='card')return
    setLoadingDocs(true)
    let cardReady=false,letterReady=false
    const done=()=>{if(cardReady&&letterReady)setLoadingDocs(false)}
    const stopCard=listenCredential(ambassador.id,'card',value=>{setCard(value);cardReady=true;done()},()=>{cardReady=true;done();setMessage('Card access unavailable.')})
    const stopLetter=listenCredential(ambassador.id,'letter',value=>{setLetter(value);letterReady=true;done()},()=>{letterReady=true;done();setMessage('Letter access unavailable.')})
    return ()=>{stopCard();stopLetter()}
  },[ambassador?.id,navKey])
  useEffect(()=>{
    let cancelled=false;setPreview('')
    if(letter?.profile&&letter?.config)previewAmbassadorLetter(letter.profile,letter.config).then(img=>{if(!cancelled)setPreview(img)}).catch(e=>{if(!cancelled)setMessage(e.message)})
    return()=>{cancelled=true}
  },[letter])
  if (!ambassador) return <div className="min-h-screen grid place-items-center text-sm text-gray-500">{ambassador === undefined ? 'Loading…' : 'Session expired — please sign in again.'}</div>

  const fields = [
    ['Name', ambassador.name], ['Ambassador code', ambassador.ambCode || ambassador.referralCode],
    ['Assigned role', displayAppointmentRole(ambassador)], ['University', ambassador.university], ['Degree programme', ambassador.degreeProgram],
    ['Semester', ambassador.semester], ['Status', ambassador.status],
  ]
  const getLetter = async () => {
    setBusy(true); setMessage('')
    try { if(!letter?.profile||!letter?.config)throw new Error('No issued letter available.'); await downloadAmbassadorLetter(letter.profile,letter.config) }
    catch (error) { setMessage(error.message || 'Could not generate your letter.') }
    finally { setBusy(false) }
  }
  return <AmbassadorLayout active={navKey} ambassador={ambassador}>
    <main className="max-w-5xl mx-auto p-4 sm:p-8 space-y-5">
      <h1 className="text-2xl font-black text-[#0A1B3D]">{titles[navKey]}</h1>
      {navKey === 'profile' && <section className="bg-white rounded-2xl border border-gray-100 p-5 space-y-4">
        <PhotoCropField value={cropped||ambassador.imageUrl} onChange={setCropped} disabled={busy}/>
        {cropped&&<button disabled={busy} className="bg-[#1655c3] text-white rounded-lg px-4 py-2 text-sm font-bold" onClick={async()=>{setBusy(true);setMessage('');try{await updateOwnPhoto(ambassador.id,cropped);setCropped(null);setMessage('Profile photo saved.')}catch(e){setMessage(e.message)}finally{setBusy(false)}}}>Save public profile photo</button>}
        {message&&<p role="status" className="text-sm text-slate-600">{message}</p>}
        <dl className="grid sm:grid-cols-2 gap-4">{fields.filter(([,value]) => value).map(([label,value]) => <div key={label}><dt className="text-xs text-gray-500">{label}</dt><dd className="text-sm font-semibold text-[#0A1B3D] break-words">{value}</dd></div>)}</dl>
        {ambassador.status === 'Active' && <Link className="inline-block text-sm font-semibold text-blue-700" to={'/ambassadors/' + encodeURIComponent(ambassador.id)}>View public profile</Link>}
      </section>}
      {navKey === 'card' && <section className="bg-white rounded-2xl border border-gray-100 p-5 space-y-4">
        {loadingDocs&&<p className="text-sm text-gray-500">Loading your private documents…</p>}
        {!loadingDocs&&<div className="grid md:grid-cols-2 gap-4">
          <article className="border rounded-xl p-4 space-y-3"><h2 className="font-bold">ID card</h2>
          {card?.cardImageUrl ? <><img src={card.cardImageUrl} alt="Your MEDWEB ambassador card" className="w-full rounded-xl"/><a className="inline-block text-blue-700 font-semibold text-sm" href={card.cardImageUrl} download="MEDWEB-Ambassador-Card.jpg">Download card</a></> : <p className="text-sm text-gray-500">Your card is pending or unavailable.</p>}</article>
          <article className="border rounded-xl p-4 space-y-3"><h2 className="font-bold">Appointment letter</h2>
          {letter?.profile&&letter?.config ? <>{preview?<img src={preview} alt="Your issued appointment letter" className="max-h-[420px] w-full object-contain border"/>:<p className="text-sm text-gray-500">Preparing letter preview…</p>}<button disabled={busy} onClick={getLetter} className="rounded-lg bg-[#1655c3] px-4 py-2 text-sm font-semibold text-white disabled:opacity-50">{busy ? 'Preparing…' : 'Download appointment letter'}</button></> : <p className="text-sm text-gray-500">Your appointment letter is pending or unavailable.</p>}</article>
        </div>}
        {message && <p role="alert" className="text-sm text-red-700">{message}</p>}
      </section>}
      {['referral-link', 'referrals'].includes(navKey) && <><CourseReferralPanel partner={ambassador}/><Link to="/ambassador/dashboard" className="text-sm font-semibold text-blue-700">View webinar referrals and points on dashboard</Link></>}
    </main>
  </AmbassadorLayout>
}

