// One-time: hides the "Email Test" QA profile and disables its sign-in account.
// Safe to re-run. Remove this and its workflow step after it has run once.
import admin from 'firebase-admin'
const raw = process.env.FIREBASE_SERVICE_ACCOUNT
if (!raw) throw new Error('Missing Firebase service account.')
admin.initializeApp({ credential: admin.credential.cert(JSON.parse(raw)) })
const db = admin.firestore()
const auth = admin.auth()
const ID = 'a2tRKZOedrJ2PKrx39wj'
const profile = db.collection('ambassadors').doc(ID)

const record = (await profile.get()).data()
if (record?.name !== 'MEDWEB QA \u2013 Email Test') throw new Error('QA profile not found under the expected name; nothing changed.')
const uid = record.authUid

// Never disable an account that anything else depends on.
if (uid) {
  const user = await auth.getUser(uid)
  const email = String(user.email || '').toLowerCase()
  const [others, collaborators, adminById, adminByEmail] = await Promise.all([
    db.collection('ambassadors').where('authUid', '==', uid).get(),
    db.collection('courseCollaborators').where('authUid', '==', uid).get(),
    db.collection('adminUsers').doc(uid).get(),
    db.collection('adminUsers').where('email', '==', email).get(),
  ])
  if (others.docs.some(d => d.id !== ID) || !collaborators.empty || adminById.exists || !adminByEmail.empty) {
    throw new Error('The sign-in account is shared with another record; nothing changed.')
  }
}

await db.runTransaction(async tx => {
  const siteData = db.collection('public').doc('siteData')
  const list = (await tx.get(siteData)).data()?.ambassadors
  tx.update(profile, { status: 'Inactive', updatedAt: admin.firestore.FieldValue.serverTimestamp() })
  if (Array.isArray(list)) tx.update(siteData, { ambassadors: list.filter(a => a.id !== ID), updatedAt: Date.now() })
})
// authUid stays on the record: the admin gate uses it to keep this account out.
if (uid) {
  await auth.updateUser(uid, { disabled: true })
  await auth.revokeRefreshTokens(uid)
}
console.log('QA email-test ambassador deactivated and sign-in disabled.')
await admin.app().delete()
