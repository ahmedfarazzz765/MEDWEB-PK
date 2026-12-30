import { collection, doc, getDocs, getDoc, query, where, runTransaction, serverTimestamp } from 'firebase/firestore'
import { db } from './config'
import { getPrivateProfile } from './ambassadorProfileStore'
import { ambassadorsService } from './services'
import { newAmbassadorIssuanceState } from '../lib/ambassadorDocuments'
import { effectiveDraft, normalizeDraftAppointment, appointmentFingerprint, draftHasConsent, identityFingerprint } from '../lib/ambassadorAppointments' 
const drafts = collection(db, 'ambassadorDrafts')
const apps = collection(db, 'ambApplications')
const ambassadors = collection(db, 'ambassadors')
const eligible = app => ['received', 'verified', 'approved'].includes(app.status)
const normal = value => String(value || '').trim().toLowerCase()
const phone = value => String(value || '').replace(/\D/g, '').replace(/^92/, '0')
export async function listDrafts() {
  const [a, d] = await Promise.all([getDocs(apps), getDocs(drafts)])
  const appMap = new Map(a.docs.map(x => [x.id, x.data()]))
  return d.docs.map(x => ({ ...x.data(), id: x.id, application: appMap.get(x.id) }))
}
export async function stageApplication(id) {
  const ref = doc(drafts, id)
  return runTransaction(db, async tx => {
    const [app, draft] = await Promise.all([tx.get(doc(apps, id)), tx.get(ref)])
    if (!app.exists() || (!eligible(app.data()) && app.data().status !== 'rejected_other_platform')) throw new Error('Application is not eligible for a draft.')
    if (app.data().status === 'rejected_other_platform') tx.update(doc(apps,id), { status:'received', updatedAt:serverTimestamp() })
    if (draft.exists()) return false
    tx.set(ref, { status: 'Draft', profileId: crypto.randomUUID(), createdAt: serverTimestamp() })
    return true
  })
}
export async function syncAmbassadorDrafts() {
  const [source, profiles, contacts, currentDrafts] = await Promise.all([getDocs(apps), ambassadorsService.getAll(), getDocs(collection(db, 'ambassadorPrivateProfiles')), getDocs(drafts)])
  // Contact details live in the private records, not on the public profile.
  const contactById = new Map(contacts.docs.map(d => [d.id, d.data()]))
  const existing = profiles.map(p => ({ ...p, ...contactById.get(p.id) }))
  const existingIds = new Set(currentDrafts.docs.map(d => d.id))
  let staged = 0
  for (const a of source.docs) {
    const app = a.data()
    if (!eligible(app) || app.ambassadorProfileId || existingIds.has(a.id)) continue
    if (existing.some(p => (normal(p.email) && normal(p.email) === normal(app.email)) || (phone(p.phone) && phone(p.phone) === phone(app.whatsapp)))) continue
    if (await stageApplication(a.id)) staged++
  }
  return staged
}
export async function saveDraftAppointment(id, input) {
  const appointment = normalizeDraftAppointment(input)
  return runTransaction(db, async tx => {
    const draftRef = doc(drafts, id), appRef = doc(apps, id)
    const [d, a] = await Promise.all([tx.get(draftRef), tx.get(appRef)])
    if (!d.exists() || d.data().status !== 'Draft' || !a.exists() || !eligible(a.data())) throw new Error('Draft is no longer editable.')
    tx.update(draftRef, { appointment, updatedAt: serverTimestamp() })
    return appointment
  })
}

export async function recordDraftDisplayConsent(id, expectedIdentity) {
  return runTransaction(db, async tx => {
    const draftRef = doc(drafts, id), appRef = doc(apps, id)
    const [d,a] = await Promise.all([tx.get(draftRef),tx.get(appRef)])
    if (!d.exists() || d.data().status !== 'Draft' || !a.exists() || !eligible(a.data())) throw new Error('Draft is no longer editable.')
    const actual = effectiveDraft({ ...d.data(), application:a.data() })
    if (identityFingerprint(actual.details) !== expectedIdentity) throw new Error('Applicant details changed. Review before recording consent.')
    tx.update(draftRef, { displayConsent: { identity:expectedIdentity, recordedAt:serverTimestamp() }, updatedAt:serverTimestamp() })
  })
}

export async function activateDraft(id, expectedAppointment) {
  const draftRef = doc(drafts, id), appRef = doc(apps, id)
  const draftSnap = await getDoc(draftRef)
  const publicId = draftSnap.data()?.profileId
  if (!publicId) throw new Error('Draft is missing a profile ID.')
  const ref = doc(ambassadors, publicId)
  const appSnap = await getDoc(appRef)
  if (!appSnap.exists()) throw new Error('Application no longer exists.')
  const appointment = normalizeDraftAppointment(expectedAppointment, { requireRole:true })
  const email = appointment.details.email
  const contact = appointment.details.whatsapp
  const [existing, contactDocs] = await Promise.all([ambassadorsService.getAll(),getDocs(collection(db,'ambassadorPrivateProfiles'))])
  const contactMap=new Map(contactDocs.docs.map(x=>[x.id,x.data()]))
  if (existing.some(p => { const c=contactMap.get(p.id)||p; return p.id !== publicId && ((normal(c.email) && normal(c.email) === email) || (phone(c.phone) && phone(c.phone) === phone(contact))) })) throw new Error('A matching manual profile already exists; review it instead of creating a duplicate.')
  const profile = await runTransaction(db, async tx => {
    const [a,d,p] = await Promise.all([tx.get(appRef),tx.get(draftRef),tx.get(ref)])
    if (!a.exists() || !d.exists() || d.data().status !== 'Draft' || p.exists() || !eligible(a.data())) throw new Error('Draft is no longer eligible.')
    const row = { ...d.data(), application:a.data() }
    const current = normalizeDraftAppointment(effectiveDraft(row), { requireRole:true })
    if (appointmentFingerprint(current) !== appointmentFingerprint(appointment)) throw new Error('Draft changed. Refresh and review before approving.')
    if (!draftHasConsent(row,current)) throw new Error('Applicant has not consented to public name/photo display. Obtain their consent before activation.')
    const app = current.details, rank = current.role
    const payload = {
      name: app.fullName, university: app.universityName || app.universityOther, degreeProgram: app.department,
      semester: app.semester, gender: app.gender.toLowerCase(), city: app.city, rank, role:rank, appointmentRole:rank,
      appointmentCategory:current.category, applicationCategory:a.data().role || '', rankMigrated:true,
      status:'Active', students:0,
      ambCode:'MW-AMB-'+publicId.replace(/-/g,'').slice(-12).toUpperCase(), imageUrl:app.photoDataUrl, ...newAmbassadorIssuanceState(),
      appointmentDate:new Date().toISOString().slice(0,10),
      createdAt:serverTimestamp(), updatedAt:serverTimestamp(),
    }
    tx.set(ref,payload)
    tx.set(doc(db,'ambassadorPrivateProfiles',publicId),{email:app.email,phone:app.whatsapp||'',cnic:'',updatedAt:serverTimestamp()})
    tx.update(draftRef,{status:'Active',profileId:publicId,loginEmail:app.email,appointedRole:rank,activatedAt:serverTimestamp()})
    tx.update(appRef,{status:'approved',ambassadorProfileId:publicId,updatedAt:serverTimestamp()})
    return payload
  })
  // Existing public-list rebuild mechanism is triggered by service update.
  await ambassadorsService.update(publicId,{}).catch(()=>{})
  return {profile:{id:publicId,...profile}}
}


// Admin-only lookup: do not expose an application email on the public profile.
// The approved draft retains the address needed for a later manual invitation.
export async function getApprovedDraftContact(profileId) {
  const [snap, privateDetails] = await Promise.all([getDocs(query(drafts, where('profileId','==',profileId))),getPrivateProfile(profileId)])
  const approved = snap.docs.filter(d=>d.data().status === 'Active')
  if (approved.length > 1) throw new Error('More than one approved draft matches this profile.')
  if (!approved.length) return privateDetails || null
  const d = approved[0], record = d.data()
  const a = await getDoc(doc(apps,d.id))
  return { id:d.id, email:normal(privateDetails?.email || record.loginEmail || record.appointment?.details?.email || a.data()?.email),
    phone:privateDetails?.phone ?? record.contactPhone ?? record.appointment?.details?.whatsapp ?? a.data()?.whatsapp ?? '',
    cnic:privateDetails?.cnic ?? record.contactCnic ?? '' }
}
export async function getApprovedDraftLoginEmail(profileId) {
  return (await getApprovedDraftContact(profileId))?.email || ''
}
export async function updateApprovedDraftContact(draftId, profileId, contact) {
  return runTransaction(db, async tx=>{
    const r=doc(drafts,draftId), d=await tx.get(r)
    if(!d.exists()||d.data().status!=='Active'||d.data().profileId!==profileId)throw new Error('Approved draft changed. Reopen the editor.')
    tx.update(r,{loginEmail:normal(contact.email),contactPhone:contact.phone||'',contactCnic:contact.cnic||'',updatedAt:serverTimestamp()})
  })
}
