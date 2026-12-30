// One-time: hides the temporary QA profile. Removed from the workflow after use.
import admin from 'firebase-admin'
const raw = process.env.FIREBASE_SERVICE_ACCOUNT
if (!raw) throw new Error('Missing Firebase service account.')
admin.initializeApp({ credential: admin.credential.cert(JSON.parse(raw)) })
const db = admin.firestore()
const ID = 'Ln0HfhXzn5MQbBP9J7Yd'
await db.runTransaction(async tx => {
  const profile = db.collection('ambassadors').doc(ID)
  const siteData = db.collection('public').doc('siteData')
  const [record, site] = [await tx.get(profile), await tx.get(siteData)]
  if (record.data()?.name !== 'MEDWEB QA - Temporary Test') throw new Error('QA profile not found under the expected name; nothing changed.')
  tx.update(profile, { status: 'Inactive', updatedAt: admin.firestore.FieldValue.serverTimestamp() })
  const list = site.data()?.ambassadors
  if (Array.isArray(list)) tx.update(siteData, { ambassadors: list.filter(a => a.id !== ID), updatedAt: Date.now() })
})
console.log('QA ambassador profile deactivated.')
await admin.app().delete()
