// Separate from legacy webinar referral points. A referral is only a claim
// until an admin confirms the enrollment; the ledger snapshots the rate.
export function parseCourseReferral(value) {
  const match = /^(A|C)\.([A-Za-z0-9_-]{1,100})$/.exec(String(value || ''))
  return match ? { kind: match[1] === 'A' ? 'ambassador' : 'collaborator', id: match[2] } : null
}
export function currentCourseReferral() {
  const ref = new URLSearchParams(window.location.search).get('ref')
  return parseCourseReferral(ref) ? ref : ''
}
export function referralAmount(course, kind, id, { forApproval = false } = {}) {
  if (!course || (course.status !== 'Active' && !(forApproval && course.status === 'Archived')) || course.type !== 'Paid') return null
  if (kind === 'collaborator' && !(course.referralCollaboratorIds || []).includes(id)) return null
  const amount = kind === 'ambassador' ? course.ambassadorReferralAmount : course.collaboratorReferralAmount
  if (amount == null || amount === '') return null
  const rate = Number(amount)
  return Number.isSafeInteger(rate) && rate >= 0 ? rate : null
}
export function summarizeCredits(credits) {
  return credits.reduce((acc, credit) => {
    if (credit.status !== 'Approved') return acc
    acc.count += 1
    acc.amount += Number(credit.amount) || 0
    return acc
  }, { count: 0, amount: 0 })
}
