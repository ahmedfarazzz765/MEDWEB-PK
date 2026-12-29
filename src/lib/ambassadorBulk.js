// Operations intentionally do not issue/revoke documents or reset passwords.
// The caller supplies authenticated services and must confirm the operation.
export const bulkActions = {
  invite: {label:'Send login invitations',description:'Send setup links to active members who have never been invited.'},
  resend: {label:'Resend pending invitations',description:'Reuse existing unclaimed links; never reset an active account.'},
  activate: {label:'Activate selected',description:'Restore inactive profiles and their existing access.'},
  deactivate: {label:'Deactivate selected',description:'Hide profiles and disable ambassador access; send status notices where an email is available.'},
}
const result = (state,message) => ({state,message})
const validEmail = value => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value)
const time = value => typeof value?.toMillis==='function'?value.toMillis():Date.parse(value)||0
export function bulkEligibility(row,action) {
  if (!row) return 'Profile no longer exists.'
  if (action==='activate') return row.status==='Inactive'?'':'Not inactive.'
  if (action==='deactivate') return row.status==='Active'?'':'Not active.'
  if (row.status!=='Active') return 'Profile is not active.'
  if (row.hasLogin||row.authUid) return 'Login already active.'
  if (action==='invite'&&row.inviteSentAt) return 'Invitation already sent.'
  return ''
}
export async function applyBulkAction(id,action,api) {
  if (!Object.hasOwn(bulkActions,action)) throw new Error('Unknown action')
  const fresh=await api.getOne(id)
  const reason=bulkEligibility(fresh,action)
  if(reason)return result('skipped',reason)
  if(action==='activate'||action==='deactivate'){
    // Resolve private contact before mutation; email failure cannot undo status.
    let email='',contactError=false
    if(action==='deactivate')try{email=await api.getEmail(id)||fresh.email||''}catch{contactError=true}
    await api.update(id,{status:action==='activate'?'Active':'Inactive'})
    if(action==='activate')return result('success','Activated.')
    if(contactError)return result('warning','Deactivated; contact lookup failed.')
    if(!validEmail(email))return result('warning','Deactivated; no valid notice email.')
    try{
      const notice=await api.sendNotice({name:fresh.name,email})
      return notice?.sent?result('success','Deactivated; notice accepted.'):result('warning','Deactivated; notice not sent.')
    }catch{return result('warning','Deactivated; notice failed.')}
  }
  const records=await api.listInvites(id)
  if(records.some(i=>i.claimed))return result('skipped','A claimed invitation exists; review login record.')
  const pending=records.filter(i=>!i.claimed).sort((a,b)=>time(b.createdAt)-time(a.createdAt))[0]
  if(action==='invite'&&pending)return result('skipped','Pending setup link exists; use Resend pending invitations.')
  if(action==='resend'&&!pending)return result('skipped','No pending invitation.')
  const email=String(pending?.email||await api.getEmail(id)||fresh.email||'').trim().toLowerCase()
  if(!validEmail(email))return result('skipped','No valid login email.')
  // Recheck immediately before creating/sending a link.
  const latest=await api.getOne(id)
  const changed=bulkEligibility(latest,action)
  if(changed)return result('skipped',changed)
  const token=pending?.id||await api.createInvite({ambassadorId:id,name:latest.name,email})
  let response
  try{response=await api.sendInvite({name:latest.name,email,link:api.inviteUrl(token)})}
  catch{return result('failed','Email send failed; setup link retained for resend.')}
  if(!response?.sent)return result('failed','Email not accepted; setup link retained for resend.')
  try{await api.update(id,{inviteSentAt:new Date().toISOString()})}
  catch{return result('warning','Email accepted; send date not recorded.')}
  return result('success','Invitation accepted by email service.')
}
