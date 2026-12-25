import { collection, doc, getDocs, getDoc, runTransaction, serverTimestamp } from 'firebase/firestore'
import { db } from './config'
import { ambassadorsService } from './services'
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
    if (!app.exists() || !eligible(app.data())) throw new Error('Application is not eligible for a draft.')
    if (draft.exists()) return false
    tx.set(ref, { status: 'Draft', profileId: crypto.randomUUID(), createdAt: serverTimestamp() })
    return true
  })
}
export async function syncAmbassadorDrafts() {
  const [source, existing] = await Promise.all([getDocs(apps), ambassadorsService.getAll()])
  let staged = 0
  for (const a of source.docs) {
    const app = a.data()
    if (!eligible(app) || app.ambassadorProfileId) continue
    if (existing.some(p => (normal(p.email) && normal(p.email) === normal(app.email)) || (phone(p.phone) && phone(p.phone) === phone(app.whatsapp)))) continue
    if (await stageApplication(a.id)) staged++
  }
  return staged
}
export async function activateDraft(id, rank, cardImageUrl) {
  const token = crypto.randomUUID().replace(/-/g, '')
  const draftRef = doc(drafts, id)
  const draftSnap = await getDoc(draftRef)
  const publicId = draftSnap.data()?.profileId
  if (!publicId) throw new Error('Draft is missing a profile ID.')
  const ref = doc(ambassadors, publicId)
  const appRef = doc(apps, id)
  // Deterministic profile ID prevents duplicate final approvals. Check the
  // legacy directory too, without overwriting manual profiles.
  const appSnap = await getDoc(appRef)
  if (!appSnap.exists()) throw new Error('Application no longer exists.')
  const original = appSnap.data()
  const email = normal(original.email)
  if (!email || !rank.trim()) throw new Error('Email and rank are required.')
  const existing = await ambassadorsService.getAll()
  if (existing.some(p => p.id !== publicId && ((normal(p.email) && normal(p.email) === email) || (phone(p.phone) && phone(p.phone) === phone(original.whatsapp))))) throw new Error('A matching manual profile already exists; review it instead of creating a duplicate.')
  const profile = await runTransaction(db, async tx => {
    const [a, d, p] = await Promise.all([tx.get(appRef), tx.get(draftRef), tx.get(ref)])
    if (!a.exists() || !d.exists() || d.data().status !== 'Draft' || p.exists() || !eligible(a.data())) throw new Error('Draft is no longer eligible.')
    const app = a.data()
    if (app.displayConsent !== true) throw new Error('Applicant has not consented to public name/photo display. Obtain their consent before activation.')
    if (normal(app.email) !== email) throw new Error('Application changed; refresh before approving.')
    const payload = {
      name: app.fullName || '', university: app.universityName || app.universityOther || '',
      degreeProgram: app.department || '', semester: app.semester || '', gender: app.gender || '',
      city: app.city || '', rank: rank.trim(), role: app.roleTitle || '', applicationCategory: app.role || '',
      status: 'Active', points: 0, students: 0, ranking: 0, ambCode: 'MW-AMB-' + publicId.replace(/-/g, '').slice(-12).toUpperCase(),
      imageUrl: app.photoDataUrl || '', cardImageUrl, letterIssued: true,
      appointmentDate: new Date().toISOString().slice(0, 10), hasLogin: false,
      createdAt: serverTimestamp(), updatedAt: serverTimestamp(),
    }
    tx.set(ref, payload)
    tx.set(doc(db, 'ambassadorInvites', token), { ambassadorId: publicId, name: payload.name, email, claimed: false, createdAt: serverTimestamp() })
    tx.update(draftRef, { status: 'Active', profileId: publicId, inviteToken: token, activatedAt: serverTimestamp() })
    tx.update(appRef, { status: 'approved', ambassadorProfileId: publicId, updatedAt: serverTimestamp() })
    return payload
  })
  // Existing public-list rebuild mechanism is triggered by service update.
  await ambassadorsService.update(publicId, { letterIssued: true }).catch(() => {})
  return { profile: { id: publicId, ...profile }, token }
}
