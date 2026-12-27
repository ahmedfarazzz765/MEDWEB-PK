import test from 'node:test'
import assert from 'node:assert/strict'
import {newAmbassadorIssuanceState, canIssueAmbassadorDocuments, isCardIssued, isLetterIssued} from '../src/lib/ambassadorDocuments.js'

test('approval publishes profile with all independent issuance flags disabled', () => {
  const profile={status:'Active',...newAmbassadorIssuanceState()}
  assert.equal(profile.hasLogin,false)
  assert.equal(isCardIssued(profile),false)
  assert.equal(isLetterIssued(profile),false)
  assert.equal(canIssueAmbassadorDocuments(profile),false)
})

test('invitation alone does not unlock documents; a claimed active login does', () => {
  const profile={status:'Active',...newAmbassadorIssuanceState(),inviteSentAt:'2027-01-01'}
  assert.equal(canIssueAmbassadorDocuments(profile),false)
  assert.equal(canIssueAmbassadorDocuments({...profile,hasLogin:true}),false)
  const activated={...profile,hasLogin:true,authUid:'firebase-uid'}
  assert.equal(canIssueAmbassadorDocuments(activated),true)
  assert.equal(isCardIssued(activated),false)
  assert.equal(isLetterIssued(activated),false)
  assert.equal(canIssueAmbassadorDocuments({...activated,status:'Inactive'}),false)
})

test('admin can independently issue documents after activation, preserving legacy grants', () => {
  const active={status:'Active',hasLogin:true,authUid:'uid',...{cardIssued:false,letterIssued:false,cardImageUrl:''}}
  assert.equal(isLetterIssued({...active,letterIssued:true}),true)
  assert.equal(isCardIssued({...active,letterIssued:true}),false)
  assert.equal(isCardIssued({...active,cardIssued:true,cardImageUrl:'example'}),true)
  assert.equal(isLetterIssued({...active,cardIssued:true,cardImageUrl:'example'}),false)
  assert.equal(isCardIssued({cardImageUrl:'legacy'}),true)
})
