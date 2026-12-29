import { useState, useEffect } from 'react'
import AmbassadorLayout from './AmbassadorLayout'
import useAmbassador from './useAmbassador'
import CourseReferralPanel from '../components/CourseReferralPanel'
import { listenCredential } from '../firebase/ambassadorCredentialStore'
import AmbassadorProfileEditor from './AmbassadorProfileEditor'
import PortalExtras from './PortalExtras'
import { downloadAmbassadorLetter, previewAmbassadorLetter } from '../lib/ambassadorLetterGenerator'

const titles = { profile: 'My Profile', card: 'My Documents', 'referral-link': 'Referral Campaigns', referrals: 'Referrals & Earnings', rewards:'Rewards & Certificates', help:'Help & Support' }

export default function AmbassadorAccountPage({ navKey }) {
  const ambassador = useAmbassador()
  const [message, setMessage] = useState('')
  const [busy, setBusy] = useState(false)
  const [card,setCard]=useState(null),[letter,setLetter]=useState(null),[preview,setPreview]=useState(''),[loadingDocs,setLoadingDocs]=useState(false)

  useEffect(()=>{
    setCard(null);setLetter(null);setPreview('')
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

  const getLetter = async () => {
    setBusy(true); setMessage('')
    try { if(!letter?.profile||!letter?.config)throw new Error('No issued letter available.'); await downloadAmbassadorLetter(letter.profile,letter.config) }
    catch (error) { setMessage(error.message || 'Could not generate your letter.') }
    finally { setBusy(false) }
  }
  return <AmbassadorLayout active={navKey} ambassador={ambassador}>
    <main className="max-w-5xl mx-auto p-4 sm:p-8 space-y-5">
      <h1 className="text-2xl font-black text-[#0A1B3D]">{titles[navKey]}</h1>
      {navKey === 'profile' && <AmbassadorProfileEditor ambassador={ambassador}/> }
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
      {['referral-link', 'referrals'].includes(navKey) && <><CourseReferralPanel partner={ambassador} mode={navKey}/><PortalExtras section={navKey} ambassador={ambassador}/></>}
      {['rewards','help'].includes(navKey)&&<PortalExtras section={navKey} ambassador={ambassador}/>}
    </main>
  </AmbassadorLayout>
}

