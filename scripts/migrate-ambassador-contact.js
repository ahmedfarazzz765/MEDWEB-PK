// Moves email / inviteToken off the publicly readable ambassador documents into
// ambassadorPrivateProfiles. Additive and idempotent: an existing private value
// is never overwritten, and a differing public email is kept alongside it.
import admin from 'firebase-admin'
const raw = process.env.FIREBASE_SERVICE_ACCOUNT
if (!raw) throw new Error('Missing Firebase service account; refusing migration.')
admin.initializeApp({ credential: admin.credential.cert(JSON.parse(raw)) })
const db = admin.firestore()
const { FieldValue } = admin.firestore

const profiles = await db.collection('ambassadors').get()
let moved = 0
for (const profile of profiles.docs) {
  const done = await db.runTransaction(async tx => {
    const record = (await tx.get(profile.ref)).data()
    if (!record || (!('email' in record) && !('inviteToken' in record))) return false
    const target = db.collection('ambassadorPrivateProfiles').doc(profile.id)
    const existing = (await tx.get(target)).data() || {}
    const fields = {}
    for (const key of ['email', 'inviteToken']) {
      const value = String(record[key] ?? '').trim()
      if (!value) continue
      if (!existing[key]) fields[key] = value
      else if (key === 'email' && existing.email.toLowerCase() !== value.toLowerCase()) fields.legacyPublicEmail = value
    }
    if (Object.keys(fields).length) tx.set(target, { ...fields, updatedAt: FieldValue.serverTimestamp() }, { merge: true })
    tx.update(profile.ref, { email: FieldValue.delete(), inviteToken: FieldValue.delete() })
    return true
  })
  if (done) moved++
}
console.log('Ambassador contact migration completed for ' + moved + ' profiles.')
await admin.app().delete()
