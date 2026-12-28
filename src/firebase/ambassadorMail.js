import { collection, doc, getDocs, query, orderBy, limit, runTransaction, updateDoc, serverTimestamp } from 'firebase/firestore'
import DOMPurify from 'dompurify'
import { db, auth } from './config'
import { loadEmailConfig, isEmailEnabled, sendEmail } from './email'
import { getApprovedDraftContact } from './ambassadorDrafts'
import { approvedMailProfiles, normalizeAddress } from '../lib/ambassadorMail'

const logs = collection(db, 'ambassadorEmailLog')
export function sanitizeMailBody(html) {
  return DOMPurify.sanitize(html, {
    ALLOWED_TAGS: ['p','br','strong','b','em','i','u','s','strike','h2','h3','ul','ol','li','blockquote','a','img','span','sub','sup','hr'],
    ALLOWED_ATTR: ['href','src','alt','title','style'],
    ALLOW_DATA_ATTR: false,
    ALLOWED_URI_REGEXP: /^(?:https:\/\/|mailto:)/i,
  })
}
export function emailMarkup(body) {
  return '<!DOCTYPE html><html><body style="margin:0;background:#f1f5f9;font-family:Arial,sans-serif;color:#17263c">' +
    '<table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr><td align="center" style="padding:24px 12px">' +
    '<table role="presentation" width="100%" style="max-width:640px;background:#fff;border:1px solid #e2e8f0" cellpadding="0" cellspacing="0">' +
    '<tr><td style="padding:24px;background:#0A1B3D;color:#fff;border-bottom:4px solid #64AC37"><strong style="font-size:23px">MEDWEB<span style="color:#64AC37">-PK</span></strong><br><span style="font-size:13px">Connecting Medical Minds</span></td></tr>' +
    '<tr><td style="padding:24px;line-height:1.65;font-size:15px;overflow-wrap:anywhere">' + sanitizeMailBody(body) +
    '</td></tr><tr><td style="padding:20px;background:#f8fafc;color:#64748b;font-size:12px;text-align:center"><a href="https://medwebpk.com">medwebpk.com</a> · MEDWEB-PK</td></tr></table></td></tr></table></body></html>'
}

export async function resolveMailRecipients(profiles) {
  const approved = approvedMailProfiles(profiles)
  const result = []
  for (let i=0;i<approved.length;i+=8) {
    result.push(...await Promise.all(approved.slice(i,i+8).map(async row=>{
      try {
        const contact = await getApprovedDraftContact(row.id)
        return {...row, email:normalizeAddress(contact ? contact.email : row.email)}
      } catch {
        return {...row,email:'',contactError:true}
      }
    })))
  }
  return result
}
export async function listMailHistory() {
  const snap = await getDocs(query(logs,orderBy('updatedAt','desc'),limit(100)))
  return snap.docs.map(d=>({id:d.id,...d.data()}))
}
async function addressKey(email) {
  const bytes = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(normalizeAddress(email)))
  return Array.from(new Uint8Array(bytes), b=>b.toString(16).padStart(2,'0')).join('')
}

export async function sendAmbassadorCampaignOne({campaign, row, subject, body}) {
  if (!isEmailEnabled(await loadEmailConfig(true))) return {status:'failed', detail:'Email is disabled or not configured.'}
  const ref = doc(logs, campaign+'_'+await addressKey(row.email))
  // Reserve the recipient before contacting Brevo. If a browser disconnects
  // after a send, the reserved status prevents an accidental duplicate.
  const reserved = await runTransaction(db, async tx => {
    const snap = await tx.get(ref)
    if (snap.exists()) return false
    tx.set(ref,{campaign,profileId:row.id,recipientName:row.name||'',subject,status:'sending',sentBy:auth.currentUser?.uid||'',updatedAt:serverTimestamp()})
    return true
  })
  if (!reserved) return {status:'skipped',detail:'Already attempted in this campaign. Check email history.'}
  let status='unknown', detail=''
  try {
    const result = await sendEmail({to_name:row.name,to_email:row.email,subject,htmlContent:emailMarkup(body)})
    status = result.sent ? 'accepted' : result.skipped ? 'failed' : 'unknown'
    detail = result.sent ? 'Accepted by Brevo; inbox delivery is not confirmed.' : 'Not confirmed by Brevo. Check the provider before resending.'
  } catch { detail='Send result unknown. Check the provider before resending.' }
  try { await updateDoc(ref,{status,detail,updatedAt:serverTimestamp()}) }
  catch { return {status:'unknown',detail:'Could not record result; check Brevo before resending.'} }
  return {status,detail}
}
