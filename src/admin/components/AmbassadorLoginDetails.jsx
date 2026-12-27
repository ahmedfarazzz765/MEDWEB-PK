import { useEffect, useState } from 'react'
import { Mail, Copy, KeyRound } from 'lucide-react'
import { sendPasswordResetEmail } from 'firebase/auth'
import { auth } from '../../firebase/config'
import { ambassadorInvitesService, ambassadorsService } from '../../firebase/services'
import { getApprovedDraftLoginEmail } from '../../firebase/ambassadorDrafts'
import { sendAmbassadorLoginInviteEmail } from '../../firebase/email'
import Modal from './Modal'
import { useConfirm } from './ConfirmDialog'

function millis(value) {
  if (!value) return 0
  return typeof value.toMillis === 'function' ? value.toMillis() : Date.parse(value) || 0
}
function dateLabel(value) {
  const time = millis(value)
  return time ? new Date(time).toLocaleString('en-PK', {timeZone:'Asia/Karachi'}) : 'Not recorded'
}
const action = 'inline-flex items-center justify-center gap-2 rounded-xl border border-blue-200 px-4 py-2.5 text-sm font-bold text-[#1655c3] hover:bg-blue-50 disabled:opacity-50'
export default function AmbassadorLoginDetails({row, canWrite, onClose}) {
  const [invites,setInvites] = useState(null)
  const [draftEmail,setDraftEmail] = useState('')
  const [busy,setBusy] = useState(false)
  const [message,setMessage] = useState('')
  const [error,setError] = useState('')
  const confirm = useConfirm()
  const active = !!(row.hasLogin || row.authUid)
  useEffect(() => {
    let cancelled = false
    setInvites(null)
    setDraftEmail('')
    Promise.all([ambassadorInvitesService.listForAmbassador(row.id),getApprovedDraftLoginEmail(row.id)]).then(([list, approvedEmail]) => {
      if (!cancelled) {
        setDraftEmail(approvedEmail)
        setInvites(list.sort((a,b)=>millis(b.createdAt)-millis(a.createdAt)))
      }
    }).catch(()=>{ if(!cancelled){setError('Could not load login records. Close and try again.');setInvites([])} })
    return () => { cancelled = true }
  },[row.id])
  const claimed = invites?.find(i=>i.claimed && row.authUid && i.claimedBy===row.authUid)
    || invites?.find(i=>i.claimed && !row.authUid)
  const pending = invites?.find(i=>!i.claimed)
  // Prefer the registered account's original invite, not an edited contact email.
  const email = (active ? claimed?.email || (!invites?.length ? row.email : '') : pending?.email || draftEmail || row.email) || ''
  const inviteUrl = pending && !active ? window.location.origin+'/ambassador/invite/'+pending.id : ''
  async function issue() {
    if(!canWrite || busy || active || !email || row.status!=='Active' || error) return
    if(!await confirm((pending?'Resend login invitation to ':'Issue login invitation to ')+email+'?')) return
    setBusy(true);setMessage('');setError('')
    try {
      // Recheck state before issuing; never create another account for an activated profile.
      const fresh = await ambassadorsService.getOne(row.id)
      if (!fresh || fresh.hasLogin || fresh.authUid || fresh.status !== 'Active') throw new Error('Account status changed. Close and reopen Login details.')
      const records = await ambassadorInvitesService.listForAmbassador(row.id)
      const existing = records.filter(i=>!i.claimed).sort((a,b)=>millis(b.createdAt)-millis(a.createdAt))[0]
      const destination = existing?.email || await getApprovedDraftLoginEmail(row.id) || fresh.email
      if(destination !== email) throw new Error('Login email changed. Close and reopen Login details.')
      const token = existing?.id || await ambassadorInvitesService.create({ambassadorId:row.id,name:row.name,email})
      const link = window.location.origin+'/ambassador/invite/'+token
      setInvites(await ambassadorInvitesService.listForAmbassador(row.id))
      const result = await sendAmbassadorLoginInviteEmail({name:row.name,email,link})
      if (!result?.sent) { setMessage('Email was not sent. You can copy and share the invitation manually, or try sending again.'); return }
      setMessage('Invitation accepted by the email service. They can set their own password using the link.')
      try { await ambassadorsService.update(row.id,{inviteSentAt:new Date().toISOString()}) }
      catch { setMessage('Email accepted by the service, but recording the send date failed.') }
    } catch(e){setError(e.message)} finally {setBusy(false)}
  }
  async function reset() {
    if(!canWrite || busy || !active || !email || error) return
    if(!await confirm('Send a password reset link to '+email+'? Their password will not change until they use the link.')) return
    setBusy(true);setError('');setMessage('')
    try {
      await sendPasswordResetEmail(auth,email)
      setMessage('Password reset requested through Firebase. If the account exists, the reset link is sent to its email.')
      try {await ambassadorsService.update(row.id,{loginResetRequestedAt:new Date().toISOString()})}
      catch {setMessage('Reset requested, but the request date could not be recorded.')}
    } catch(e){setError(e.message)} finally {setBusy(false)}
  }
  async function copy(value) {
    try {await navigator.clipboard.writeText(value);setMessage('Copied.')}
    catch {setMessage('Copy failed. Select the text and copy manually.')}
  }
  return <Modal title={'Login details — '+row.name} onClose={()=>{if(!busy)onClose()}}>
    {invites===null?<p className="text-sm text-gray-500">Loading private login record…</p>:<div className="space-y-4">
      <div className="flex items-center justify-between gap-3"><span className="font-semibold text-sm">Account status</span><span className={'rounded-full px-3 py-1 text-xs font-bold '+(active?'bg-green-100 text-green-700':pending?'bg-amber-100 text-amber-800':'bg-slate-100 text-slate-600')}>{active?'Active':pending?'Invitation pending':'Not issued'}</span></div>
      <div className="rounded-xl bg-slate-50 p-4 space-y-3 text-sm">
        <div><p className="text-xs text-slate-500">Login email / ID</p><div className="flex items-start gap-2"><strong className="min-w-0 break-all">{email||'Not available'}</strong>{email&&<button type="button" aria-label="Copy login email" onClick={()=>copy(email)}><Copy size={15}/></button>}</div></div>
        <div><p className="text-xs text-slate-500">Ambassador code</p><p className="break-all font-semibold">{row.ambCode||'Not assigned'}</p></div>
        <div><p className="text-xs text-slate-500">Password</p><p>Private — the ambassador sets it themselves.</p></div>
        <div><p className="text-xs text-slate-500">Last recorded invitation email</p><p>{dateLabel(row.inviteSentAt)}</p></div>
        <div><p className="text-xs text-slate-500">Account activated</p><p>{dateLabel(claimed?.claimedAt)}</p></div>
        <div><p className="text-xs text-slate-500">Last admin reset request</p><p>{dateLabel(row.loginResetRequestedAt)}</p></div>
      </div>
      <div className="flex flex-wrap gap-2">
        <button className={action} onClick={()=>copy(window.location.origin+'/ambassador/login')}><Copy size={15}/> Copy login page</button>
        {canWrite && active && <button className={action} disabled={busy||!email||!!error} onClick={reset}><KeyRound size={15}/> Send password reset</button>}
        {canWrite && !active && <button className={action} disabled={busy||!email||!!error||row.status!=='Active'} onClick={issue}><Mail size={15}/> {pending?'Resend invitation':'Issue login invitation'}</button>}
      </div>
      {canWrite && inviteUrl && <div><p className="text-xs text-slate-500 mb-1">Private setup link (share only with this ambassador)</p><div className="flex gap-2 items-center rounded-lg border p-2"><input readOnly value={inviteUrl} aria-label="Private setup link" className="min-w-0 flex-1 text-xs bg-transparent"/><button onClick={()=>copy(inviteUrl)} className="shrink-0 text-blue-700 font-bold text-xs">Copy</button></div></div>}
      {!email && <p className="text-xs text-amber-800">No confirmed login email on record. Review the original application or account before sending anything.</p>}
      {message&&<p role="status" className="rounded-lg bg-blue-50 p-3 text-sm text-blue-800">{message}</p>}
      {error&&<p role="alert" className="rounded-lg bg-red-50 p-3 text-sm text-red-800">{error}</p>}
    </div>}
  </Modal>
}
