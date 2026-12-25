import test from 'node:test'
import assert from 'node:assert/strict'
import { parseCourseReferral, referralAmount, summarizeCredits } from '../src/lib/courseReferrals.js'
const course = { type: 'Paid', status: 'Active', ambassadorReferralAmount: 500, collaboratorReferralAmount: 300, referralCollaboratorIds: ['partner1'] }
test('accepts only valid typed referral IDs', () => {
  assert.deepEqual(parseCourseReferral('A.legacy_id'), {kind:'ambassador',id:'legacy_id'})
  assert.deepEqual(parseCourseReferral('C.partner1'), {kind:'collaborator',id:'partner1'})
  for (const v of ['', null, 'A.a/b', 'C.', 'A.some.id', 'x.foo']) assert.equal(parseCourseReferral(v), null)
})
test('only configured course and assigned collaborator are eligible', () => {
  assert.equal(referralAmount(course,'ambassador','any'),500)
  assert.equal(referralAmount(course,'collaborator','partner1'),300)
  assert.equal(referralAmount(course,'collaborator','unassigned'),null)
  assert.equal(referralAmount({...course,type:'Free'},'ambassador','any'),null)
  assert.equal(referralAmount({...course,status:'Draft'},'ambassador','any'),null)
  assert.equal(referralAmount({...course,status:'Archived'},'ambassador','any'),null)
  assert.equal(referralAmount({...course,status:'Archived'},'ambassador','any',{forApproval:true}),500)
  assert.equal(referralAmount({...course,ambassadorReferralAmount:''},'ambassador','any'),null)
  assert.equal(referralAmount({...course,ambassadorReferralAmount:0},'ambassador','any'),0)
  assert.equal(referralAmount({...course,ambassadorReferralAmount:-1},'ambassador','any'),null)
  assert.equal(referralAmount({...course,ambassadorReferralAmount:1.5},'ambassador','any'),null)
})
test('approved ledger totals preserve per-enrollment rates and exclude revoked/unpaid', () => {
  assert.deepEqual(summarizeCredits([{status:'Approved',amount:500},{status:'Approved',amount:300},{status:'Revoked',amount:900},{status:'Pending',amount:999}]),{count:2,amount:800})
})
