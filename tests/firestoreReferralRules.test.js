// Emulator only. Never run against production.
import { after, before, test } from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import { initializeTestEnvironment, assertFails, assertSucceeds } from '@firebase/rules-unit-testing'
import { collection, doc, getDoc, getDocs, query, serverTimestamp, setDoc, updateDoc, where, writeBatch } from 'firebase/firestore'

import { updateCourseEnrollmentStatus } from '../src/firebase/courseReferralLedger.js'

let env
const projectId = 'demo-medweb-referral-review'
const ref = (db, path) => doc(db, path)
const fixture = {
  'adminUsers/editor@example.test': { role: 'editor' },
  'adminUsers/viewer@example.test': { role: 'viewer' },
  'ambApplications/app1': { fullName: 'Demo Student', email: 'amb@example.test', status: 'received', displayConsent: true },
  'ambassadorDrafts/app1': { status: 'Draft', profileId: 'amb1' },
  'ambassadors/amb1': { name: 'Demo Ambassador', status: 'Active', points: 0, students: 0, hasLogin: false },
  'ambassadorInvites/ambtoken': { ambassadorId: 'amb1', email: 'amb@example.test', claimed: false },
  'courseCollaborators/c1': { name: 'Partner 1', email: 'partner@example.test', authUid: '', status: 'Active', inviteToken: 'ctoken' },
  'courseCollaborators/c2': { name: 'Partner 2', email: 'other@example.test', authUid: 'other', status: 'Active', inviteToken: 'other-token' },
  'courseCollaboratorInvites/ctoken': { collaboratorId: 'c1', email: 'partner@example.test', claimed: false },
  'courseReferralCredits/enr1': { ownerUid: 'partner', partnerId: 'c1', courseId: 'course1', amount: 300, status: 'Approved' },
  'courseReferralCredits/enr2': { ownerUid: 'other', partnerId: 'c2', courseId: 'course1', amount: 900, status: 'Approved' },
  'courses/course1': { title: 'Demo Course', type: 'Paid', status: 'Active', enrollmentSeq: 0, originalPrice: 5000, collaboratorReferralAmount: 300, ambassadorReferralAmount: 500, referralCollaboratorIds: ['c1'] },
  'ambBallot/old': { candidate: 'Historic record' },
}
const db = (uid, email) => env.authenticatedContext(uid, { email }).firestore()
const editor = () => db('editor', 'editor@example.test')
const viewer = () => db('viewer', 'viewer@example.test')
const partner = () => db('partner', 'partner@example.test')
const other = () => db('other', 'other@example.test')
const anon = () => env.unauthenticatedContext().firestore()
before(async () => {
  if (!process.env.FIRESTORE_EMULATOR_HOST) throw new Error('FIRESTORE_EMULATOR_HOST is required; refusing to connect to a live project.')
  env = await initializeTestEnvironment({ projectId, firestore: { rules: fs.readFileSync(process.env.MEDWEB_REVIEW_RULES_FILE || new URL('../firestore.rules', import.meta.url), 'utf8') } })
  await env.clearFirestore()
  await env.withSecurityRulesDisabled(async ctx => {
    const fixtureDb = ctx.firestore()
    const batch = writeBatch(fixtureDb)
    for (const [path, value] of Object.entries(fixture)) batch.set(ref(fixtureDb, path), value)
    await batch.commit()
  })
})
after(async () => { if (env) await env.cleanup() })

test('applications and drafts stay private; viewer cannot promote a draft', async () => {
  await assertFails(getDoc(ref(anon(), 'ambApplications/app1')))
  await assertFails(getDoc(ref(partner(), 'ambassadorDrafts/app1')))
  await assertSucceeds(getDoc(ref(viewer(), 'ambassadorDrafts/app1')))
  await assertFails(updateDoc(ref(viewer(), 'ambassadorDrafts/app1'), { status: 'Active' }))
  await assertSucceeds(updateDoc(ref(editor(), 'ambassadorDrafts/app1'), { status: 'Active' }))
})
test('old election data is admin-only and voting cannot be recreated', async () => {
  await assertFails(getDoc(ref(anon(), 'ambBallot/old')))
  await assertSucceeds(getDoc(ref(editor(), 'ambBallot/old')))
  for (const path of ['ambBallot/new', 'ambVotes/new', 'ambVoterKeys/new', 'ambResults/new']) {
    await assertFails(setDoc(ref(anon(), path), { sample: true }))
    await assertFails(setDoc(ref(editor(), path), { sample: true }))
  }
})
test('anonymous enrollment is pending only; public counter increment is narrow', async () => {
  await assertSucceeds(setDoc(ref(anon(), 'courseEnrollments/new'), { courseId: 'course1', email: 'student@example.test', amountDue: 5000, status: 'Pending', courseReferralCode: 'C.c1' }))
  await assertFails(setDoc(ref(anon(), 'courseEnrollments/fake'), { courseId: 'course1', email: 'student@example.test', amountDue: 5000, status: 'Approved', courseReferralCode: 'C.c1' }))
  await assertFails(setDoc(ref(anon(), 'courseEnrollments/fake2'), { courseId: 'course1', email: 'student@example.test', amountDue: 5000, status: 'Pending', referralCommission: 1000 }))
  await assertFails(updateDoc(ref(anon(), 'courseEnrollments/new'), { status: 'Approved' }))
  await assertSucceeds(updateDoc(ref(anon(), 'courses/course1'), { enrollmentSeq: 1 }))
  await assertFails(updateDoc(ref(anon(), 'courses/course1'), { enrollmentSeq: 10 }))
  await assertFails(updateDoc(ref(anon(), 'courses/course1'), { ambassadorReferralAmount: 999 }))
})
test('commission ledger is private to the credited user; only editors can mint or revoke', async () => {
  await assertFails(getDoc(ref(anon(), 'courseReferralCredits/enr1')))
  await assertFails(getDoc(ref(other(), 'courseReferralCredits/enr1')))
  await assertSucceeds(getDoc(ref(partner(), 'courseReferralCredits/enr1')))
  const own = await assertSucceeds(getDocs(query(collection(partner(), 'courseReferralCredits'), where('ownerUid', '==', 'partner'))))
  assert.equal(own.size, 1)
  await assertFails(setDoc(ref(partner(), 'courseReferralCredits/fake'), { ownerUid: 'partner', status: 'Approved', amount: 999 }))
  await assertFails(updateDoc(ref(viewer(), 'courseReferralCredits/enr1'), { amount: 999 }))
  await assertSucceeds(updateDoc(ref(editor(), 'courseReferralCredits/enr1'), { status: 'Revoked' }))
})
test('ambassador invitation must be claimed atomically by the invited email; repeat claim denied', async () => {
  function claim(d, uid) {
    const batch = writeBatch(d)
    batch.update(ref(d, 'ambassadors/amb1'), { authUid: uid, hasLogin: true, referralCode: 'DEMO' })
    batch.set(ref(d, 'ambassadorPrivateProfiles/amb1'), { inviteToken: 'ambtoken' }, { merge: true })
    batch.update(ref(d, 'ambassadorInvites/ambtoken'), { claimed: true, claimedBy: uid })
    return batch.commit()
  }
  await assertFails(claim(other(), 'other'))
  const amb = db('amb', 'amb@example.test')
  await assertFails(updateDoc(ref(amb, 'ambassadors/amb1'), { authUid: 'amb', hasLogin: true, referralCode: 'DEMO' }))
  await assertSucceeds(claim(amb, 'amb'))
  await assertFails(claim(amb, 'amb'))
  await assertFails(getDoc(ref(anon(), 'ambassadorInvites/ambtoken')))
  await assertSucceeds(getDoc(ref(amb, 'ambassadorInvites/ambtoken')))
})
test('collaborator profile is private, linked in a one-time atomic invitation claim', async () => {
  function claim(d, uid) {
    const batch = writeBatch(d)
    batch.update(ref(d, 'courseCollaborators/c1'), { authUid: uid })
    batch.update(ref(d, 'courseCollaboratorInvites/ctoken'), { claimed: true, claimedBy: uid })
    return batch.commit()
  }
  await assertFails(getDoc(ref(anon(), 'courseCollaborators/c1')))
  await assertFails(claim(other(), 'other'))
  await assertSucceeds(claim(partner(), 'partner'))
  await assertSucceeds(getDoc(ref(partner(), 'courseCollaborators/c1')))
  await assertFails(getDoc(ref(partner(), 'courseCollaborators/c2')))
  const own = await assertSucceeds(getDocs(query(collection(partner(), 'courseCollaborators'), where('authUid', '==', 'partner'))))
  assert.equal(own.size, 1)
  await assertFails(claim(partner(), 'partner'))
  await assertFails(getDoc(ref(anon(), 'courseCollaboratorInvites/ctoken')))
  await assertSucceeds(getDoc(ref(partner(), 'courseCollaboratorInvites/ctoken')))
})

test('actual enrollment service credits only admin approval, snapshots rate, deduplicates and revokes', async () => {
  const admin = editor()
  const caseId = 'actual-ledger'
  await assertSucceeds(setDoc(ref(anon(), 'courseEnrollments/' + caseId), { courseId: 'course1', email: 'student@example.test', amountDue: 5000, courseTitle: 'Demo Course', status: 'Pending', courseReferralCode: 'C.c1' }))
  assert.equal((await getDoc(ref(admin, 'courseReferralCredits/' + caseId))).exists(), false)
  await assertFails(updateCourseEnrollmentStatus(partner(), caseId, 'Approved'))
  await assertSucceeds(updateCourseEnrollmentStatus(admin, caseId, 'Approved'))
  const credit = () => getDoc(ref(admin, 'courseReferralCredits/' + caseId))
  const enrollment = () => getDoc(ref(admin, 'courseEnrollments/' + caseId))
  assert.equal((await credit()).data().amount, 300)
  assert.equal((await credit()).data().ownerUid, 'partner')
  assert.equal((await enrollment()).data().referralCommission, 300)
  await assertSucceeds(updateDoc(ref(admin, 'courses/course1'), { collaboratorReferralAmount: 999 }))
  await assertSucceeds(updateCourseEnrollmentStatus(admin, caseId, 'Approved'))
  assert.equal((await credit()).data().amount, 300)
  await assertSucceeds(updateCourseEnrollmentStatus(admin, caseId, 'Rejected'))
  assert.equal((await credit()).data().status, 'Revoked')
  assert.equal((await enrollment()).data().referralCommission, null)
})
test('unassigned collaborator and malformed referral cannot receive credit', async () => {
  const admin = editor()
  for (const [id, claim] of [['unassigned', 'C.c2'], ['malformed', 'C.x/y']]) {
    await assertSucceeds(setDoc(ref(anon(), 'courseEnrollments/' + id), { courseId: 'course1', email: 'student@example.test', amountDue: 5000, status: 'Pending', courseReferralCode: claim }))
    await assertSucceeds(updateCourseEnrollmentStatus(admin, id, 'Approved'))
    assert.equal((await getDoc(ref(admin, 'courseReferralCredits/' + id))).exists(), false)
  }
})

test('production pricing and enrollment deadline remain enforced', async () => {
  const enrollment = { courseId: 'course1', email: 'student@example.test', amountDue: 5000, status: 'Pending' }
  await assertFails(setDoc(ref(anon(), 'courseEnrollments/wrong-price'), { ...enrollment, amountDue: 1 }))
  await assertSucceeds(updateDoc(ref(editor(), 'courses/course1'), { registrationClosesAtMs: 1 }))
  await assertFails(setDoc(ref(anon(), 'courseEnrollments/closed'), enrollment))
  await assertSucceeds(updateDoc(ref(editor(), 'courses/course1'), { registrationClosesAtMs: 0 }))
})
test('uninvited accounts cannot manufacture admin privileges and invited roles cannot be elevated', async () => {
  const attacker = db('attacker', 'attacker@example.test')
  await assertFails(setDoc(ref(attacker, 'adminUsers/attacker@example.test'), { email:'attacker@example.test', role:'editor' }))
  await assertFails(setDoc(ref(attacker, 'adminUsers/editor@example.test'), { email:'attacker@example.test', role:'editor' }))
  await assertFails(setDoc(ref(attacker, 'adminInvites/fake'), { email:'attacker@example.test', role:'editor', claimed:false }))
  await env.withSecurityRulesDisabled(async ctx => {
    await setDoc(ref(ctx.firestore(), 'adminInvites/valid'), { email:'invitee@example.test', name:'Invitee', role:'viewer', allowedSections:['courses'], claimed:false })
  })
  const invitee = db('invitee', 'invitee@example.test')
  const data = { email:'invitee@example.test', name:'Invitee', inviteToken:'valid', allowedSections:['courses'] }
  await assertFails(setDoc(ref(invitee, 'adminUsers/invitee@example.test'), { ...data, role:'editor' }))
  await assertSucceeds(setDoc(ref(invitee, 'adminUsers/invitee@example.test'), { ...data, role:'viewer' }))
  await assertSucceeds(updateDoc(ref(invitee, 'adminInvites/valid'), { claimed:true }))
  await assertFails(setDoc(ref(invitee, 'courseReferralCredits/fake'), { ownerUid:'invitee', amount:999 }))
})


test('private ambassador credentials are readable only by active owner and admin, never public or other ambassadors', async () => {
  const owner=db('owner-credentials','owner@example.test')
  const credential='ambassadorCredentials/private-test/documents/card'
  await env.withSecurityRulesDisabled(async ctx=>{
    const fixtureDb=ctx.firestore()
    await setDoc(ref(fixtureDb,'ambassadors/private-test'),{name:'Owner',status:'Active',hasLogin:true,authUid:'owner-credentials',cardIssued:true,cardPrivate:true})
    await setDoc(ref(fixtureDb,credential),{cardImageUrl:'data:image/jpeg;base64,AAAA'})
  })
  await assertSucceeds(getDoc(ref(anon(),'ambassadors/private-test')))
  await assertFails(getDoc(ref(anon(),credential)))
  await assertFails(getDoc(ref(other(),credential)))
  await assertSucceeds(getDoc(ref(owner,credential)))
  await assertSucceeds(getDoc(ref(editor(),credential)))
  await assertFails(setDoc(ref(owner,credential),{cardImageUrl:'fake'}))
  await assertFails(updateDoc(ref(editor(),'ambassadors/private-test'),{cardImageUrl:'data:image/jpeg;base64,AAAA'}))
  await assertSucceeds(updateDoc(ref(owner,'ambassadors/private-test'),{imageUrl:'data:image/jpeg;base64,AAAA'}))
  await assertFails(updateDoc(ref(other(),'ambassadors/private-test'),{imageUrl:'data:image/jpeg;base64,AAAA'}))
  await assertFails(updateDoc(ref(owner,'ambassadors/private-test'),{rank:'President'}))
  await assertSucceeds(setDoc(ref(editor(),'ambassadorLetterTemplates/President'),{role:'President',config:{bodyText:'President letter'}}))
  await assertFails(getDoc(ref(anon(),'ambassadorLetterTemplates/President')))
  await assertFails(getDoc(ref(owner,'ambassadorLetterTemplates/President')))
  await assertSucceeds(getDoc(ref(editor(),'ambassadorLetterTemplates/President')))
  await assertSucceeds(setDoc(ref(editor(),'ambassadorLetterTemplates/shared-default-template'),{role:'shared-default-template',config:{bodyText:'Shared template'}}))
  await assertSucceeds(getDoc(ref(editor(),'ambassadorLetterTemplates/shared-default-template')))
  await assertFails(getDoc(ref(anon(),'ambassadorLetterTemplates/shared-default-template')))
  await assertFails(getDoc(ref(owner,'ambassadorLetterTemplates/shared-default-template')))
  await assertSucceeds(updateDoc(ref(editor(),'ambassadors/private-test'),{status:'Inactive'}))
  await assertFails(getDoc(ref(owner,credential)))
})


test('other-platform disclosure is accepted for admin review, never automatic rejection', async () => {
  const applicant = {role:'A', fullName:'Demo Applicant', gender:'Female', city:'Islamabad', universityId:'uni', universityName:'Demo University', universityOther:'', department:'Pharmacy', semester:'3', whatsapp:'03000000000', email:'demo@example.test', consentWhatsapp:true, volunteerAgreement:true, accuracyDeclaration:true, status:'received', otherPlatform:'yes', declaration:false, plan:'Campus plan', photoDataUrl:'data:image/jpeg;base64,AAAA'}
  await assertSucceeds(setDoc(ref(anon(),'ambApplications/disclosed-name'),{...applicant,otherPlatformName:'Demo Organisation'}))
  await assertSucceeds(setDoc(ref(anon(),'ambApplications/disclosed-unnamed'),applicant))
  await assertFails(setDoc(ref(anon(),'ambApplications/auto-rejected'),{...applicant,status:'rejected_other_platform'}))
  await assertFails(setDoc(ref(anon(),'ambApplications/approved-by-applicant'),{...applicant,status:'approved'}))
  await assertFails(setDoc(ref(anon(),'ambApplications/invalid-name'),{...applicant,otherPlatformName:'x'.repeat(201)}))
  await assertSucceeds(setDoc(ref(anon(),'ambApplications/non-leadership-affiliation'),{...applicant,role:'D',otherPlatformName:'Demo Organisation'}))
  await assertFails(getDoc(ref(anon(),'ambApplications/disclosed-name')))
  await assertSucceeds(getDoc(ref(editor(),'ambApplications/disclosed-name')))
  await assertFails(updateDoc(ref(anon(),'ambApplications/disclosed-name'),{status:'approved'}))
  await assertSucceeds(updateDoc(ref(editor(),'ambApplications/disclosed-name'),{status:'verified'}))
})


test('ambassador mail campaign records are private and only editors can write', async () => {
  const path = 'ambassadorEmailLog/welcome-test';
  const record = { campaign: 'unit-test', status: 'sending', recipientName: 'Example' };
  await assertFails(setDoc(ref(anon(), path), record));
  await assertFails(setDoc(ref(viewer(), path), record));
  await assertSucceeds(setDoc(ref(editor(), path), record));
  await assertFails(getDoc(ref(anon(), path)));
  await assertFails(getDoc(ref(partner(), path)));
  await assertSucceeds(getDoc(ref(viewer(), path)));
  await assertSucceeds(updateDoc(ref(editor(), path), { status: 'accepted' }));
  await assertFails(updateDoc(ref(viewer(), path), { status: 'accepted' }));
});

test('portal owner edits whitelisted fields and contact only; protected fields remain locked', async () => {
  const owner=db('portal-owner','portal@example.test'), path='ambassadors/portal-owner', priv='ambassadorPrivateProfiles/portal-owner'
  await env.withSecurityRulesDisabled(async ctx=>{await setDoc(ref(ctx.firestore(),path),{name:'Portal member',status:'Active',hasLogin:true,authUid:'portal-owner',points:0,cardIssued:false})})
  await assertSucceeds(updateDoc(ref(owner,path),{name:'Updated member',city:'Islamabad',university:'Demo University',semester:'9th',gender:'female',socialLinks:{linkedin:'https://www.linkedin.com/in/demo'}}))
  await assertFails(updateDoc(ref(other(),path),{name:'Wrong owner'}))
  await assertFails(updateDoc(ref(owner,path),{points:1000}))
  await assertFails(updateDoc(ref(owner,path),{cardIssued:true}))
  await assertFails(updateDoc(ref(owner,path),{socialLinks:{linkedin:'javascript:alert(1)'}}))
  await assertFails(setDoc(ref(owner,priv),{email:'fake@example.test'}))
  await assertSucceeds(setDoc(ref(owner,priv),{phone:'03000000000',cnic:'12345-1234567-1'}))
  await assertSucceeds(getDoc(ref(owner,priv)))
  await assertSucceeds(getDoc(ref(editor(),priv)))
  await assertFails(getDoc(ref(anon(),priv)))
  await assertFails(getDoc(ref(other(),priv)))
  await assertFails(updateDoc(ref(owner,priv),{email:'fake@example.test'}))
  await assertSucceeds(updateDoc(ref(editor(),path),{status:'Inactive'}))
  await assertFails(updateDoc(ref(owner,priv),{phone:'03000000001'}))
})
test('webinar registration queries are owner-scoped and public cannot list or mutate registered students',async()=>{
  const owner=db('webinar-owner','webinar@example.test')
  await assertSucceeds(setDoc(ref(anon(),'webinarRegistrations/portal-example'),{name:'Demo',referredByUid:'webinar-owner'}))
  await assertSucceeds(getDocs(query(collection(owner,'webinarRegistrations'),where('referredByUid','==','webinar-owner'))))
  await assertFails(getDocs(collection(owner,'webinarRegistrations')))
  await assertFails(getDoc(ref(other(),'webinarRegistrations/portal-example')))
  await assertFails(getDoc(ref(anon(),'webinarRegistrations/portal-example')))
  await assertFails(updateDoc(ref(owner,'webinarRegistrations/portal-example'),{name:'Changed'}))
  await assertSucceeds(getDoc(ref(editor(),'webinarRegistrations/portal-example')))
})

test('points and rating are private, admin-only to write, and public only when both switches are on', async () => {
  const path = 'ambassadors/perf-owner', priv = 'ambassadorPerformance/perf-owner'
  const pub = 'ambassadorPublicPoints/perf-owner', stars = 'ambassadorPublicRating/perf-owner'
  const owner = db('perf-owner', 'perf@example.test')
  await env.withSecurityRulesDisabled(async ctx => { await setDoc(ref(ctx.firestore(), path), { name: 'Perf', status: 'Active', hasLogin: true, authUid: 'perf-owner' }) })
  const value = { points: 120, rating: 4.8, showPoints: true, showRating: false }
  await assertFails(setDoc(ref(anon(), priv), value))
  await assertFails(setDoc(ref(owner, priv), value))
  await assertFails(setDoc(ref(viewer(), priv), value))
  for (const bad of [{ points: -1 }, { points: 1.5 }, { points: '9' }, { rating: 5.1 }, { rating: -1 }, { showPoints: 'yes' }, { extra: true }]) {
    await assertFails(setDoc(ref(editor(), priv), { ...value, ...bad }))
  }
  const adminDb = editor()
  const batch = writeBatch(adminDb)
  batch.set(ref(adminDb, priv), value)
  batch.set(ref(adminDb, pub), { value: 120 })
  await assertSucceeds(batch.commit())
  await assertFails(setDoc(ref(editor(), pub), { value: 999 }))
  await assertFails(setDoc(ref(owner, pub), { value: 120 }))
  await assertFails(updateDoc(ref(owner, priv), { points: 1000 }))
  await assertSucceeds(getDoc(ref(owner, priv)))
  await assertFails(getDoc(ref(anon(), priv)))
  await assertFails(getDoc(ref(other(), priv)))
  await assertFails(getDoc(ref(anon(), pub))) // global switch still off
  await assertFails(setDoc(ref(viewer(), 'ambassadorPerformanceConfig/global'), { showPoints: true, showRating: true }))
  await assertFails(setDoc(ref(owner, 'ambassadorPerformanceConfig/global'), { showPoints: true, showRating: true }))
  await assertSucceeds(setDoc(ref(editor(), 'ambassadorPerformanceConfig/global'), { showPoints: true, showRating: true }))
  await assertSucceeds(getDoc(ref(anon(), pub)))
  await assertFails(getDoc(ref(anon(), stars))) // individual rating switch off
  await assertSucceeds(updateDoc(ref(editor(), priv), { showPoints: false }))
  await assertFails(getDoc(ref(anon(), pub)))
  await assertFails(updateDoc(ref(editor(), path), { points: 5 }))
  await assertFails(setDoc(ref(editor(), 'ambassadors/perf-new'), { name: 'New', ranking: 5 }))
  await assertSucceeds(updateDoc(ref(editor(), path), { city: 'Lahore' }))
})

test('email and invite token are private: never on the public doc, claim still works, owner cannot edit them', async () => {
  const path = 'ambassadors/priv1', priv = 'ambassadorPrivateProfiles/priv1', invite = 'ambassadorInvites/privtoken'
  await env.withSecurityRulesDisabled(async ctx => {
    const d = ctx.firestore()
    await setDoc(ref(d, path), { name: 'Private', status: 'Active', hasLogin: false })
    await setDoc(ref(d, priv), { email: 'contact@example.test', phone: '03000000000' })
    await setDoc(ref(d, invite), { ambassadorId: 'priv1', email: 'priv@example.test', claimed: false })
  })
  await assertFails(updateDoc(ref(editor(), path), { email: 'leak@example.test' }))
  await assertFails(updateDoc(ref(editor(), path), { inviteToken: 'leak' }))
  await assertFails(setDoc(ref(editor(), 'ambassadors/priv2'), { name: 'New', email: 'leak@example.test' }))
  const claim = (who, { token = 'privtoken', extra = {}, profile = {} } = {}) => {
    const d = db(who, who + '@example.test'), batch = writeBatch(d)
    batch.update(ref(d, path), { authUid: who, hasLogin: true, referralCode: 'PRIV', ...profile })
    batch.set(ref(d, priv), { inviteToken: token, ...extra }, { merge: true })
    batch.update(ref(d, invite), { claimed: true, claimedBy: who })
    return batch.commit()
  }
  await assertFails(claim('intruder'))
  await assertFails(claim('priv', { token: 'ambtoken' }))
  await assertFails(claim('priv', { extra: { email: 'changed@example.test' } }))
  await assertFails(claim('priv', { profile: { inviteToken: 'privtoken' } }))
  await assertFails(setDoc(ref(db('priv', 'priv@example.test'), priv), { inviteToken: 'privtoken' }, { merge: true }))
  await assertSucceeds(claim('priv'))
  const publicData = (await getDoc(ref(anon(), path))).data()
  assert.equal('email' in publicData, false)
  assert.equal('inviteToken' in publicData, false)
  await assertFails(getDoc(ref(anon(), priv)))
  const owner = db('priv', 'priv@example.test')
  assert.equal((await getDoc(ref(owner, priv))).data().email, 'contact@example.test')
  await assertFails(updateDoc(ref(owner, priv), { email: 'other@example.test' }))
  await assertFails(updateDoc(ref(owner, priv), { inviteToken: 'other' }))
  await assertFails(updateDoc(ref(owner, path), { email: 'other@example.test' }))
  await assertSucceeds(updateDoc(ref(owner, priv), { phone: '03000000001' }))
})

test('enrollment markers: new ones must be hashed, old ones stay readable', async () => {
  const data = { courseId: 'course1', createdAt: serverTimestamp() }
  await assertSucceeds(setDoc(ref(anon(), 'courseEnrollmentKeys/course1__' + 'a'.repeat(64)), data))
  await assertFails(setDoc(ref(anon(), 'courseEnrollmentKeys/course1__student@example.test'), data))
  await assertSucceeds(getDoc(ref(anon(), 'courseEnrollmentKeys/course1__student@example.test')))
})
