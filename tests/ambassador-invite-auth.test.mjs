import test from 'node:test'
import assert from 'node:assert/strict'
import {authenticateInviteAccount, inviteAuthError} from '../src/lib/ambassadorInviteAuth.js'

test('new invitation authenticates new accounts without a sign-in attempt', async () => {
  let called = 0
  assert.equal(await authenticateInviteAccount({mode:'new',email:'student@example.test',password:'test-password',createAccount:async()=>{called++},signIn:async()=>assert.fail('unexpected sign in')}),'authenticated')
  assert.equal(called,1)
})
test('existing email switches to recovery mode and never tries the new password', async () => {
  assert.equal(await authenticateInviteAccount({mode:'new',email:'student@example.test',password:'new-password',createAccount:async()=>{throw {code:'auth/email-already-in-use'}},signIn:async()=>assert.fail('must not use newly chosen password')}),'existing')
})
test('existing account uses sign-in only, with the provided existing or reset password', async () => {
  assert.equal(await authenticateInviteAccount({mode:'existing',email:'student@example.test',password:'reset-password',createAccount:async()=>assert.fail('must not create duplicate'),signIn:async(e,p)=>assert.deepEqual([e,p],['student@example.test','reset-password'])}),'authenticated')
})
test('invalid existing credential has clear reset guidance; no raw error is displayed', async () => {
  const error={code:'auth/invalid-credential',message:'raw Firebase error'}
  await assert.rejects(authenticateInviteAccount({mode:'existing',signIn:async()=>{throw error}}),e=>e===error)
  assert.match(inviteAuthError(error,'existing'),/Forgot password/)
  assert.doesNotMatch(inviteAuthError(error,'existing'),/raw Firebase/)
  assert.match(inviteAuthError({code:'permission-denied'},'new',true),/invitation could not be linked/)
})
