import test from 'node:test'
import assert from 'node:assert/strict'
import { groupTeamProfiles, splitStudentProfiles } from '../src/lib/teamShowcase.js'
test('chief is selected only from explicitly named active advisors; duplicates excluded',()=>{
 const team=[{id:'1',name:'Chief A',category:'Advisory Board',role:'Chief Advisor'},{id:'2',name:'Exec',category:'Executives'},{id:'3',name:'Developer',category:'Development Team'}]
 const board=[{id:'4',name:'Chief A',role:'Chief Advisor'},{id:'5',name:'Inactive',role:'Chief Advisor',status:'Inactive'},{id:'6',name:'Advisor',role:'Advisor'}]
 const result=groupTeamProfiles(team,board)
 assert.equal(result.chief.id,'4');assert.deepEqual(result.advisors.map(x=>x.id),['6']);assert.equal(result.executives[0].id,'2');assert.equal(result.other[0].id,'3')
 assert.equal(groupTeamProfiles([], [{name:'Ordinary',role:'Advisor'}]).chief,null)
})
test('leadership and community use assigned roles, not guessed categories, no duplicate members',()=>{
 const records=[{id:'1',status:'Active',appointmentRole:'Vice-President'},{id:'2',status:'Active',appointmentRole:'Campus General Secretary'},{id:'3',status:'Active',appointmentRole:'Social Media Head'},{id:'4',status:'Active',appointmentRole:'Content Writer'},{id:'5',status:'Inactive',appointmentRole:'President'}]
 const x=splitStudentProfiles(records);assert.deepEqual(x.council.map(r=>r.id),['1','2']);assert.deepEqual(x.community.map(r=>r.id),['3','4'])
})
