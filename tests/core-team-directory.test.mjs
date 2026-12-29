import test from 'node:test'
import assert from 'node:assert/strict'
import {buildCoreTeamDirectory,findCoreCategory,findCoreMember,teamProfileUrl,homepagePeopleVisibility} from '../src/lib/coreTeamDirectory.js'
import {groupTeamProfiles} from '../src/lib/teamShowcase.js'
const data={
 team:[{id:'e',name:'Exec',category:'Executives',status:'Active'},{id:'a',name:'Chief',category:'Advisory Board',role:'Chief Advisor',status:'Active'},{id:'t',name:'Dev',category:'Development Team',status:'Active'},{id:'x',name:'Custom',category:'Operations',status:'Active'},{id:'i',category:'Executives',status:'Inactive'}],
 advisory:[{id:'a2',name:'Chief',role:'Chief Advisor',status:'Active'}],
 ambassadors:[{id:'1',status:'Active',appointmentRole:'President'},{id:'2',status:'Active',appointmentRole:'Campus General Secretary'},{id:'3',status:'Active',appointmentRole:'General Ambassador'},{id:'4',status:'Active',appointmentRole:'Graphic Designer'},{id:'5',status:'Active',appointmentRole:'Content Writer'},{id:'6',status:'Active',appointmentRole:'Social Media Head'},{id:'7',status:'Inactive',appointmentRole:'President'},{id:'8',status:'Draft',appointmentRole:'President'},{id:'9',status:'Active',appointmentRole:'Campus Ambassador'}],
 teamCategories:[{id:'c',name:'Executives',imageUrl:'cover.jpg'},{id:'d',name:'Operations',desc:'Custom text'}]
}
test('automatically group active approved members and match manual covers without duplicate cards',()=>{
 const categories=buildCoreTeamDirectory(data)
 const get=id=>categories.find(c=>c.id===id)
 assert.deepEqual(get('ambassador-leadership').members.map(m=>m.id),['1','2'])
 assert.deepEqual(get('general-ambassadors').members.map(m=>m.id),['3','9'])
 assert.equal(get('media-design').members.length,1)
 assert.equal(get('content').members.length,1)
 assert.equal(get('social').members.length,1)
 assert.equal(get('advisory').members.length,1)
 assert.equal(get('executive').imageUrl,'cover.jpg')
 assert.equal(get('technical').members.length,1)
 assert.equal(get('custom:operations').desc,'Custom text')
 assert.equal(categories.flatMap(c=>c.members).length,11)
})
test('legacy category links and distinct individual profiles resolve',()=>{
 const c=buildCoreTeamDirectory(data)
 assert.equal(findCoreCategory(c,'Executives').id,'executive')
 assert.equal(findCoreCategory(c,'Advisory Board').id,'advisory')
 assert.equal(findCoreMember(c,'advisory:a2').member.name,'Chief')
 assert.equal(teamProfileUrl(findCoreMember(c,'team:e').member),'/team?member=team%3Ae')
 assert.equal(teamProfileUrl(findCoreMember(c,'ambassador:1').member),'/ambassadors/1')
})
test('hide whole Our Team or advisory subsection; directory data stays intact',()=>{
 assert.deepEqual(homepagePeopleVisibility({team:false,advisoryBoard:true}),{team:false,advisory:false,ambassadors:true})
 assert.deepEqual(homepagePeopleVisibility({advisoryBoard:false,ambassadors:false}),{team:true,advisory:false,ambassadors:false})
 const g=groupTeamProfiles(data.team,data.advisory,false)
 assert.equal(g.chief,null);assert.equal(g.advisors.length,0);assert.equal(g.other.some(m=>m.id==='a'),false)
 assert.ok(buildCoreTeamDirectory(data).some(c=>c.id==='advisory'))
 assert.equal(groupTeamProfiles([{id:'x',name:'C',category:'Advisory Board',role:'Cheif Advisor'}],[]).chief.id,'x')
})
