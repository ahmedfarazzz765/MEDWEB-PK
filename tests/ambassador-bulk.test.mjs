import test from 'node:test'
import assert from 'node:assert/strict'
import {directorySelectedIds,filterAmbassadorDirectory} from '../src/lib/ambassadorDirectory.js'
import {applyBulkAction} from '../src/lib/ambassadorBulk.js'
const rows=Array.from({length:50},(_,i)=>({id:String(i),status:i%2?'Inactive':'Active',name:'Member '+i}))
test('all 50 can be selected across pages and filters including inactive profiles',()=>{
 const selected=new Set(rows.map(r=>r.id))
 assert.equal(filterAmbassadorDirectory(rows,{status:'Active'}).length,25)
 assert.equal(directorySelectedIds(rows,selected).length,50)
 selected.delete('11');assert.equal(directorySelectedIds(rows,selected).length,49)
})
function mock(overrides={}){
 const calls=[]
 const api={getOne:async()=>({name:'Member',status:'Active'}),getEmail:async()=> 'member@example.com',listInvites:async()=>[],createInvite:async()=>{calls.push('create');return 'token'},sendInvite:async()=>{calls.push('send');return {sent:true}},inviteUrl:t=>'https://example.com/'+t,update:async(id,data)=>calls.push(data),sendNotice:async()=>{calls.push('notice');return {sent:true}},...overrides}
 return {api,calls}
}
test('new invite sends secure link and records successful send',async()=>{
 const {api,calls}=mock()
 assert.equal((await applyBulkAction('1','invite',api)).state,'success')
 assert.deepEqual(calls.slice(0,2),['create','send'])
 assert.ok(calls[2].inviteSentAt)
})
test('active login, inactive member, existing sent invite or existing token skip new sends',async()=>{
 for(const profile of [{status:'Active',hasLogin:true},{status:'Inactive'},{status:'Active',inviteSentAt:'yes'}]){
   const {api,calls}=mock({getOne:async()=>profile});assert.equal((await applyBulkAction('1','invite',api)).state,'skipped');assert.deepEqual(calls,[])
 }
 const {api,calls}=mock({listInvites:async()=>[{id:'old',email:'member@example.com'}]})
 assert.equal((await applyBulkAction('1','invite',api)).state,'skipped')
 assert.equal((await applyBulkAction('1','resend',api)).state,'success')
 assert.equal(calls.includes('create'),false)
})
test('no email success flag means no recorded invite date',async()=>{
 const {api,calls}=mock({sendInvite:async()=>({sent:false})})
 assert.equal((await applyBulkAction('1','invite',api)).state,'failed');assert.deepEqual(calls,['create'])
})
test('deactivation changes only status and sends notice; failed notice is reported without rollback',async()=>{
 const {api,calls}=mock({sendNotice:async()=>({sent:false})})
 assert.equal((await applyBulkAction('1','deactivate',api)).state,'warning')
 assert.deepEqual(calls,[{status:'Inactive'}])
})
test('activation restores status only',async()=>{
 const {api,calls}=mock({getOne:async()=>({status:'Inactive'})})
 assert.equal((await applyBulkAction('1','activate',api)).state,'success')
 assert.deepEqual(calls,[{status:'Active'}])
})
