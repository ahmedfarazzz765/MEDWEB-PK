import { useEffect, useState } from 'react'
import { useParams, useNavigate } from 'react-router-dom'
import { createUserWithEmailAndPassword, signInWithEmailAndPassword, sendPasswordResetEmail } from 'firebase/auth'
import { auth } from '../firebase/config'
import { ambassadorInvitesService } from '../firebase/services'
import { Megaphone, Eye, EyeOff, Lock, User, Mail, CheckCircle, XCircle } from 'lucide-react'
import AdminButton from '../admin/components/AdminButton'
import { authenticateInviteAccount, inviteAuthError } from '../lib/ambassadorInviteAuth'

// Public route /ambassador/invite/:token — mirrors AcceptInvite.jsx exactly
// (see that file's comment for why account creation must happen in the
// invitee's own browser). The one structural difference: this doesn't
// create a brand-new doc after claiming — the ambassadors/{id} doc already
// exists (created by the admin beforehand), so claiming just stamps that
// existing doc with the new Firebase Auth UID plus a referral code.
export default function AmbassadorAcceptInvite() {
  const { token } = useParams()
  const navigate = useNavigate()
  const [state, setState] = useState('loading') // loading | invalid | claimed | ready | success
  const [invite, setInvite] = useState(null)
  const [password, setPassword] = useState('')
  const [confirm, setConfirm] = useState('')
  const [showPw, setShowPw] = useState(false)
  const [error, setError] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const [mode, setMode] = useState('new')
  const [notice, setNotice] = useState('')
  const [resetting, setResetting] = useState(false)

  function changeMode(next, message = '') {
    setMode(next)
    setPassword('')
    setConfirm('')
    setError('')
    setNotice(message)
  }

  async function handleReset() {
    if (!invite || submitting || resetting) return
    setResetting(true)
    setError('')
    setNotice('')
    try {
      await sendPasswordResetEmail(auth, invite.email)
      setNotice('If an account exists, a password reset link will be sent to your invited email. Check your inbox and spam folder. Set your new password, then return to this original invitation link and select Sign In & Activate.')
    } catch (err) {
      if (err.code === 'auth/user-not-found') {
        setNotice('If an account exists, check your inbox and spam folder for a reset link. Then return to this invitation to finish activation.')
      } else {
        setError(inviteAuthError(err, 'existing'))
      }
    } finally { setResetting(false) }
  }

  useEffect(() => {
    ambassadorInvitesService.getByToken(token)
      .then(inv => {
        if (!inv) { setState('invalid'); return }
        if (inv.claimed) { setState('claimed'); return }
        setInvite(inv)
        setState('ready')
      })
      .catch(() => setState('invalid'))
  }, [token])

  const handleAccept = async () => {
    if (!invite || submitting || resetting) return
    if (!password || (mode === 'new' && password.length < 6)) {
      setError(mode === 'new' ? 'Password must be at least 6 characters.' : 'Enter your existing account password.')
      return
    }
    if (mode === 'new' && password !== confirm) { setError('Passwords do not match.'); return }
    setSubmitting(true)
    setError('')
    setNotice('')
    let authenticated = false
    try {
      const result = await authenticateInviteAccount({
        mode, email: invite.email, password,
        createAccount: (email, pw) => createUserWithEmailAndPassword(auth, email, pw),
        signIn: (email, pw) => signInWithEmailAndPassword(auth, email, pw),
      })
      if (result === 'existing') {
        changeMode('existing', 'An account already exists for this email. Sign in with its existing password, or reset your password below. Your invitation still needs to be activated.')
        return
      }
      authenticated = true
      await ambassadorInvitesService.claimForAccount(token, invite)
      setState('success')
      setPassword('')
      setConfirm('')
      setTimeout(() => navigate('/ambassador/dashboard'), 1500)
    } catch (err) {
      if (authenticated) changeMode('existing')
      setError(inviteAuthError(err, mode, authenticated))
    } finally { setSubmitting(false) }
  }

  return (
    <div className="min-h-screen flex bg-[#f0faff]">
      {/* Left branding */}
      <div className="hidden lg:flex flex-col justify-center items-center w-[45%] px-16 relative bg-[#123f8f]">
        <div className="absolute inset-0 opacity-10" style={{ backgroundImage: 'radial-gradient(circle, white 1px, transparent 1px)', backgroundSize: '28px 28px' }} />
        <div className="relative z-10 text-center">
          <div className="w-20 h-20 rounded-3xl bg-white/20 flex items-center justify-center mx-auto mb-6"><Megaphone size={36} className="text-white" /></div>
          <div className="text-4xl font-black text-white mb-2">MED<span style={{ color: '#95d348' }}>WEB</span></div>
          <div className="text-white/60 font-medium tracking-widest text-sm uppercase mb-10">Ambassador Invite</div>
          <p className="text-white/70 text-sm max-w-xs">You've been invited to your own MEDWEB Ambassador dashboard — track referrals, points, and your rank.</p>
        </div>
      </div>

      {/* Right form */}
      <div className="flex-1 min-w-0 flex items-center justify-center px-4 sm:px-6 py-8">
        <div className="w-full min-w-0 max-w-md">
          <div className="lg:hidden text-center mb-8">
            <div className="text-3xl font-black text-[#1655c3]">MED<span style={{ color: '#64ac37' }}>WEB</span></div>
            <div className="text-gray-500 text-sm font-medium">Ambassador Invite</div>
          </div>

          <div className="bg-white rounded-3xl shadow-xl border border-gray-100 p-5 sm:p-8">
            {state === 'loading' && (
              <p className="text-center text-gray-400 text-sm py-8">Loading invite…</p>
            )}

            {state === 'invalid' && (
              <div className="text-center py-6">
                <div className="w-14 h-14 rounded-2xl bg-red-50 flex items-center justify-center mx-auto mb-4"><XCircle size={26} className="text-red-400" /></div>
                <h1 className="text-xl font-black text-[#1a1a1a] mb-2">Invalid Invite Link</h1>
                <p className="text-gray-500 text-sm mb-6">This invitation is unavailable or may already have been used. If you already activated your account, sign in. Otherwise, contact MEDWEB for help.</p>
                <a href="/ambassador/login" className="inline-block px-6 py-2.5 rounded-xl text-sm font-bold text-white bg-[#1655c3]">Go to Sign In</a>
              </div>
            )}

            {state === 'claimed' && (
              <div className="text-center py-6">
                <div className="w-14 h-14 rounded-2xl bg-yellow-50 flex items-center justify-center mx-auto mb-4"><XCircle size={26} className="text-yellow-500" /></div>
                <h1 className="text-xl font-black text-[#1a1a1a] mb-2">This Invite Has Already Been Used</h1>
                <p className="text-gray-500 text-sm mb-6">If this is your account, sign in instead.</p>
                <a href="/ambassador/login" className="inline-block px-6 py-2.5 rounded-xl text-sm font-bold text-white bg-[#1655c3] hover:bg-[#123f8f] transition-colors">Go to Sign In</a>
              </div>
            )}

            {state === 'success' && (
              <div className="text-center py-6">
                <div className="w-14 h-14 rounded-2xl bg-green-50 flex items-center justify-center mx-auto mb-4"><CheckCircle size={26} className="text-green-600" /></div>
                <h1 className="text-xl font-black text-[#1a1a1a] mb-2">You're All Set!</h1>
                <p className="text-gray-500 text-sm">Taking you to your dashboard…</p>
              </div>
            )}

            {state === 'ready' && (
              <>
                <div className="mb-8">
                  <h1 className="text-2xl font-black text-[#1a1a1a]">{mode === 'existing' ? 'Sign in to activate your account' : 'Set up your account'}</h1>
                  <p className="text-gray-500 text-sm mt-1">{mode === 'existing' ? 'Use your existing MEDWEB account password to link this invitation.' : 'Choose a password to activate your Ambassador dashboard.'}</p>
                </div>

                {error && <div role="alert" className="mb-5 px-4 py-3 rounded-xl bg-red-50 border border-red-100 text-red-600 text-sm font-medium">{error}</div>}

                {notice && <div role="status" className="mb-5 px-4 py-3 rounded-xl bg-blue-50 border border-blue-100 text-blue-800 text-sm">{notice}</div>}
                <div className="space-y-4">
                  <div>
                    <label className="text-xs font-bold text-gray-500 uppercase tracking-wider mb-1.5 block">Name</label>
                    <div className="flex items-center gap-3 border border-gray-200 rounded-xl px-4 py-3 bg-gray-100">
                      <User size={16} className="text-gray-400 shrink-0" />
                      <span className="min-w-0 break-all text-sm text-gray-600">{invite.name}</span>
                    </div>
                  </div>
                  <div>
                    <label className="text-xs font-bold text-gray-500 uppercase tracking-wider mb-1.5 block">Email</label>
                    <div className="flex items-center gap-3 border border-gray-200 rounded-xl px-4 py-3 bg-gray-100">
                      <Mail size={16} className="text-gray-400 shrink-0" />
                      <span className="min-w-0 break-all text-sm text-gray-600">{invite.email}</span>
                    </div>
                  </div>
                  <div>
                    <label className="text-xs font-bold text-gray-500 uppercase tracking-wider mb-1.5 block">Password</label>
                    <div className="flex items-center gap-3 border border-gray-200 rounded-xl px-4 py-3 focus-within:border-[#1655c3] focus-within:ring-2 focus-within:ring-blue-100 transition-all bg-gray-50">
                      <Lock size={16} className="text-gray-400 shrink-0" />
                      <input type={showPw ? 'text' : 'password'} autoComplete={mode === 'existing' ? 'current-password' : 'new-password'} placeholder={mode === 'existing' ? 'Existing account password' : 'At least 6 characters'} value={password} onChange={e => { setPassword(e.target.value); setError('') }} onKeyDown={e => e.key === 'Enter' && mode === 'existing' && handleAccept()} className="min-w-0 flex-1 bg-transparent text-sm text-gray-700 outline-none placeholder-gray-400" />
                      <button onClick={() => setShowPw(!showPw)} className="text-gray-400 hover:text-gray-600 transition-colors">{showPw ? <EyeOff size={16} /> : <Eye size={16} />}</button>
                    </div>
                  </div>
                  {mode === 'new' && <div>
                    <label className="text-xs font-bold text-gray-500 uppercase tracking-wider mb-1.5 block">Confirm Password</label>
                    <div className="flex items-center gap-3 border border-gray-200 rounded-xl px-4 py-3 focus-within:border-[#1655c3] focus-within:ring-2 focus-within:ring-blue-100 transition-all bg-gray-50">
                      <Lock size={16} className="text-gray-400 shrink-0" />
                      <input type={showPw ? 'text' : 'password'} autoComplete="new-password" placeholder="Re-enter password" value={confirm} onChange={e => { setConfirm(e.target.value); setError('') }} onKeyDown={e => e.key === 'Enter' && handleAccept()} className="min-w-0 flex-1 bg-transparent text-sm text-gray-700 outline-none placeholder-gray-400" />
                    </div>
                  </div>}

                  <AdminButton variant="primary" size="md" className="w-full mt-2" onClick={handleAccept} disabled={submitting || resetting}>
                    {submitting ? 'Activating…' : mode === 'existing' ? 'Sign In & Activate' : 'Create My Account'}
                  </AdminButton>
                  {mode === 'existing' ? (
                    <div className="space-y-3 text-center">
                      <button type="button" disabled={submitting || resetting} onClick={handleReset} className="text-sm font-semibold text-[#1655c3] hover:underline disabled:opacity-50">{resetting ? 'Requesting reset…' : 'Forgot password? Send reset link'}</button>
                      <div><button type="button" disabled={submitting || resetting} onClick={() => changeMode('new')} className="text-sm text-gray-600 hover:underline">Create a new account instead</button></div>
                    </div>
                  ) : (
                    <button type="button" disabled={submitting || resetting} onClick={() => changeMode('existing')} className="block w-full text-sm font-semibold text-[#1655c3] hover:underline">Already have an account? Sign in to activate</button>
                  )}
                </div>
              </>
            )}
          </div>
        </div>
      </div>
    </div>
  )
}
