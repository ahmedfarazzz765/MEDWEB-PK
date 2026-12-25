import { doc, runTransaction, serverTimestamp } from 'firebase/firestore'
import { parseCourseReferral, referralAmount } from '../lib/courseReferrals.js'

// Isolated transaction: exactly one ledger document per enrollment.
export async function updateCourseEnrollmentStatus(db, id, status, extra = {}) {
  return runTransaction(db, async tx => {
    const enrollmentRef = doc(db, 'courseEnrollments', id)
    const creditRef = doc(db, 'courseReferralCredits', id)
    const [enrollment, priorCredit] = await Promise.all([tx.get(enrollmentRef), tx.get(creditRef)])
    if (!enrollment.exists()) throw new Error('Enrollment not found.')
    const row = enrollment.data()
    if (status === 'Approved' && row.status === 'Approved') return
    let credit = null
    if (status === 'Approved') {
      const ref = parseCourseReferral(row.courseReferralCode)
      if (ref) {
        const [c,p] = await Promise.all([tx.get(doc(db, 'courses', row.courseId)), tx.get(doc(db, ref.kind === 'ambassador' ? 'ambassadors' : 'courseCollaborators', ref.id))])
        const rate = referralAmount(c.exists() ? c.data() : null, ref.kind, ref.id, { forApproval: true })
        if (p.exists() && p.data().status === 'Active' && p.data().authUid && rate !== null) {
          credit = { partnerId: ref.id, partnerKind: ref.kind, ownerUid: p.data().authUid, partnerName: p.data().name || '', courseId: row.courseId, courseTitle: row.courseTitle || '', amount: rate, status: 'Approved', approvedAt: serverTimestamp() }
        }
      }
    }
    if (credit) tx.set(creditRef, credit)
    else if (priorCredit.exists()) tx.update(creditRef, { status: 'Revoked' })
    tx.update(enrollmentRef, { ...extra, status, referralPartnerName: credit?.partnerName || '', referralCommission: credit?.amount ?? null, updatedAt: serverTimestamp() })
  })
}
