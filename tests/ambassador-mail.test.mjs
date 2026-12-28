import test from 'node:test'
import assert from 'node:assert/strict'
import {approvedMailProfiles, uniqueRecipients, validAddress, WELCOME_BODY, WELCOME_SUBJECT} from '../src/lib/ambassadorMail.js'
test('only active profiles are eligible; drafts remain excluded',()=>{
 assert.deepEqual(approvedMailProfiles([{id:1,status:'Active'},{id:2,status:'Draft'},{id:3,status:'Inactive'},{id:4,status:'approved'}]).map(x=>x.id),[1])
})
test('addresses are validated and deduplicated case-insensitively',()=>{
 assert.equal(validAddress('bad'),false)
 assert.deepEqual(uniqueRecipients([{id:1,email:' TEST@example.com '},{id:2,email:'test@example.com'},{id:3,email:'bad'},{id:4,email:'other@example.com'}]).map(x=>x.id),[1,4])
})
test('welcome template preserves the provisional period and manual credentials',()=>{
 assert.match(WELCOME_SUBJECT,/2027/)
 assert.match(WELCOME_BODY,/two-month period/)
 assert.match(WELCOME_BODY,/provisional/)
 assert.match(WELCOME_BODY,/issued by the administration/)
})
