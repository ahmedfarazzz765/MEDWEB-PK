import test from 'node:test'
import assert from 'node:assert/strict'
import { filterAmbassadorDirectory,directoryDocuments,directoryLogin,directoryMailIds } from '../src/lib/ambassadorDirectory.js'
const rows=[
 {id:'1',name:'Example One',appointmentRole:'President',university:'Example University',city:'Islamabad',status:'Active',hasLogin:true,authUid:'a',cardPrivate:true,cardIssued:true,letterIssued:false},
 {id:'2',name:'Example Two',appointmentRole:'Department Head',university:'Other University',city:'Rawalpindi',status:'Active',inviteSentAt:'1'},
 {id:'3',name:'Example Three',status:'Inactive',letterIssued:true}
]
test('search combines with exact role and city filters',()=>{
 assert.deepEqual(filterAmbassadorDirectory(rows,{search:'example',role:'President',city:'islamabad'}).map(r=>r.id),['1'])
 assert.equal(filterAmbassadorDirectory(rows,{documents:'Pending'}).length,1)
})
test('documents and login reflect actual credential state',()=>{
 assert.equal(directoryDocuments(rows[0]),'Partially issued')
 assert.equal(directoryDocuments({...rows[0],cardIssued:false}),'Pending')
 assert.equal(directoryLogin(rows[0]),'Active')
 assert.equal(directoryLogin(rows[1]),'Invite sent')
})
test('bulk compose selects active only, never sends',()=>{
 assert.deepEqual(directoryMailIds(rows,new Set(['1','3'])),['1'])
})
