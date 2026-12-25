import test from 'node:test'
import assert from 'node:assert/strict'
import { APPOINTMENT_CATEGORIES, APPOINTMENT_ROLES, LEGACY_ROLES, rolesForCategory, suggestedAppointment, effectiveDraft, normalizeDraftAppointment, validAppointment, draftHasConsent, identityFingerprint, appointmentFingerprint, displayAppointmentRole } from '../src/lib/ambassadorAppointments.js'
const app={role:'A',roleTitle:'Campus Leadership',fullName:'Sample Student',email:'STUDENT@example.test',whatsapp:'03000000000',universityName:'Sample University',displayConsent:true}
test('all 7 programme categories and legacy roles are present; leadership requires explicit choice',()=>{
  assert.deepEqual(APPOINTMENT_CATEGORIES.map(c=>c.key),['A','B','C','D','E','F','G','legacy'])
  assert.deepEqual(rolesForCategory('A'),['President','Vice-President'])
  assert.equal(suggestedAppointment(app).role,'')
  assert.equal(validAppointment('A','Campus Leadership'),false)
  assert.equal(validAppointment('A','Vice-President'),true)
  assert.ok(LEGACY_ROLES.every(r=>APPOINTMENT_ROLES.includes(r)))
  assert.equal(suggestedAppointment({role:'D',ambassadorType:'Campus'}).role,'Campus Ambassador')
  assert.equal(suggestedAppointment({role:'E',mediaRoleType:'Video editor'}).role,'Video Editor')
})
test('private saved details override the source without modifying submitted application',()=>{
  const row={application:app}
  const selection=effectiveDraft(row)
  assert.throws(()=>normalizeDraftAppointment(selection,{requireRole:true}),/Select/)
  const normalized=normalizeDraftAppointment({...selection,role:'President',details:{...selection.details,city:'Islamabad'}},{requireRole:true})
  assert.equal(normalized.details.email,'student@example.test')
  const edited=effectiveDraft({...row,appointment:normalized})
  assert.equal(edited.role,'President')
  assert.equal(edited.details.city,'Islamabad')
  assert.equal(app.city,undefined)
  assert.equal(app.role,'A')
  assert.throws(()=>normalizeDraftAppointment({...edited,category:'C'},{requireRole:true}),/Select/)
  assert.notEqual(appointmentFingerprint(edited),appointmentFingerprint({...edited,role:'Vice-President'}))
})
test('consent remains valid for role changes but not for changed identity or photo',()=>{
  const row={application:app}
  const a=effectiveDraft(row)
  assert.equal(draftHasConsent(row,{...a,role:'Vice-President'}),true)
  const correction={...a,details:{...a.details,fullName:'Corrected Student'}}
  assert.equal(draftHasConsent(row,correction),false)
  assert.equal(draftHasConsent({...row,displayConsent:{identity:identityFingerprint(correction.details)}},correction),true)
  assert.equal(draftHasConsent({...row,application:{...app,displayConsent:false}},a),false)
})
test('existing and newly assigned roles are displayed without destructive migration',()=>{
  assert.equal(displayAppointmentRole({role:'Campus Leadership',rank:'President',appointmentRole:'President'}),'President')
  assert.equal(displayAppointmentRole({rank:'Regional Ambassador',role:'Regional Lead'}),'Regional Ambassador')
  assert.equal(displayAppointmentRole({role:'Senior Ambassador'}),'Senior Ambassador')
})
