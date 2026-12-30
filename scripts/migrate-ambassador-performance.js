// Moves points/ranking off the publicly readable ambassador documents into the
// private ambassadorPerformance collection. Idempotent; values are preserved
// and public visibility starts disabled until an admin turns it on.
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
    if (!record || (!('points' in record) && !('ranking' in record))) return false
    const target = db.collection('ambassadorPerformance').doc(profile.id)
    if (!(await tx.get(target)).exists) {
      tx.set(target, {
        points: Math.max(0, Math.round(Number(record.points) || 0)),
        rating: Math.min(5, Math.max(0, Number(record.ranking) || 0)),
        showPoints: false, showRating: false,
        updatedAt: FieldValue.serverTimestamp(),
      })
    }
    tx.update(profile.ref, { points: FieldValue.delete(), ranking: FieldValue.delete() })
    return true
  })
  if (done) moved++
}

// The public site cache holds a copy of the same two fields.
const cacheRef = db.collection('public').doc('siteData')
await db.runTransaction(async tx => {
  const rows = (await tx.get(cacheRef)).data()?.ambassadors
  if (!Array.isArray(rows) || !rows.some(r => 'points' in r || 'ranking' in r)) return
  tx.update(cacheRef, { ambassadors: rows.map(({ points, ranking, ...rest }) => rest), updatedAt: Date.now() })
})
console.log('Ambassador performance migration completed for ' + moved + ' profiles.')
await admin.app().delete()
