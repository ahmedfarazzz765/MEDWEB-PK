import { useEffect, useState } from 'react'
import { useParams, useNavigate } from 'react-router-dom'
import { onAuthStateChanged, createUserWithEmailAndPassword, signInWithEmailAndPassword, signOut, sendPasswordResetEmail } from 'firebase/auth'
import { auth } from '../firebase/config'
import { referralPartners } from '../firebase/referralPartners'
import CourseReferralPanel from '../components/CourseReferralPanel'
import logo from '../assets/medweb.webp'
export default function CollaboratorPortal() {
  const { token } = useParams(), navigate = useNavigate()
  const [user,setUser] = useState(undefined), [partner,setPartner] = useState(undefined), [invite,setInvite] = useState(null), [email,setEmail] = useState(''), [password,setPassword] = useState(''), [message,setMessage] = useState(''), [busy,setBusy] = useState(false)
  useEffect(() => onAuthStateChanged(auth, u => { setUser(u); setPartner(undefined); if (u) referralPartners.own(u.uid).then(setPartner).catch(e => {setPartner(null); setMessage(e.message)}) }), [])
  useEffect(() => { if(token) referralPartners.invite(token).then(i => {setInvite(i); if(i) setEmail(i.email); else setMessage('Invalid invitation.')}).catch(e=>setMessage(e.message)) }, [token])
  async function submit(e) {
    e.preventDefault(); setBusy(true); setMessage('')
    try {
      if (token && invite && !invite.claimed) {
        if (!auth.currentUser || auth.currentUser.email.toLowerCase() !== invite.email) {
          try { await createUserWithEmailAndPassword(auth, invite.email, password) }
          catch (err) { if (err.code !== 'auth/email-already-in-use') throw err; await signInWithEmailAndPassword(auth, invite.email, password) }
        }
        await referralPartners.claim(token, invite)
        setPartner(await referralPartners.own(auth.currentUser.uid)); navigate('/collaborator/dashboard', { replace: true })
      } else await signInWithEmailAndPassword(auth, email.trim(), password)
    } catch(err) {setMessage(err.message)} finally {setBusy(false)}
  }
  return <main className="min-h-screen bg-slate-50 p-5 sm:p-10"><div className="max-w-4xl mx-auto space-y-6">
    <header className="flex items-center justify-between gap-4"><div className="flex items-center gap-3"><img src={logo} className="w-16 h-16 object-contain" alt="MEDWEB"/><div><h1 className="text-xl font-black text-[#0A1B3D]">MEDWEB Collaborator Portal</h1><p className="text-sm text-gray-500">Course partnerships</p></div></div>{user && <button onClick={() => signOut(auth)} className="text-sm border rounded-lg p-2">Sign out</button>}</header>
    {message && <p role="status" className="text-sm text-gray-700">{message}</p>}
    {user === undefined || (user && partner === undefined && !token) ? <p>Loading…</p> : partner && partner.status === 'Active' && !token ? <><section className="bg-[#0A1B3D] text-white rounded-xl p-6"><h2 className="text-2xl font-bold">{partner.name}</h2><p>{partner.email}</p></section><CourseReferralPanel partner={partner} kind="collaborator"/></> :
      <form onSubmit={submit} className="max-w-md mx-auto bg-white rounded-2xl p-6 shadow-sm space-y-4"><h2 className="text-lg font-bold">{token ? 'Activate invitation' : 'Sign in'}</h2>{token && (!invite || invite.claimed) ? <p>{invite?.claimed ? 'Invitation already claimed. Sign in instead.' : 'Awaiting a valid invitation.'} <a href="/collaborator/login" className="text-blue-700">Login</a></p> : <><label className="block text-sm">Email<input type="email" className="block border rounded-lg p-3 w-full" value={email} readOnly={!!token} onChange={e=>setEmail(e.target.value)} required/></label><label className="block text-sm">Password<input type="password" minLength={6} className="block border rounded-lg p-3 w-full" value={password} onChange={e=>setPassword(e.target.value)} required/></label><button disabled={busy} className="bg-[#1655c3] text-white w-full rounded-xl p-3 font-bold">{busy?'Please wait…':token?'Activate account':'Sign in'}</button>{!token && <button type="button" className="text-blue-700 text-sm" onClick={async()=>{try{await sendPasswordResetEmail(auth,email.trim());setMessage('Password reset requested. Check your email.')}catch(e){setMessage(e.message)}}}>Forgot password?</button>}</>}{user && !partner && !token && <p className="text-sm">No active collaborator profile is connected to this account. Contact MEDWEB.</p>}</form>}
  </div></main>
}
