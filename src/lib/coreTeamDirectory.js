import { groupTeamProfiles, splitStudentProfiles } from './teamShowcase.js'
import { displayAppointmentRole } from './ambassadorAppointments.js'

const norm=value=>String(value||'').toLowerCase().trim().replace(/[^a-z0-9]+/g,' ').trim()
const definitions=[
 ['executive','Executive Leadership','Leadership, strategy and MEDWEB’s mission.','Award',['Executives','Chief Executive','Executive Leadership']],
 ['advisory','Advisory Board','Healthcare and education experts guiding MEDWEB.','ShieldCheck',['Medical Advisory','Advisory Board','Advisory']],
 ['ambassador-leadership','Ambassador Leadership','Campus presidents, secretaries, department heads and student leaders.','Award',['Campus Leadership','Student Leadership Council','Ambassador Leadership']],
 ['general-ambassadors','General Ambassadors','General and campus ambassadors representing MEDWEB.','Users',['General / Campus Ambassador','General Ambassadors','Campus Ambassador','Ambassadors']],
 ['media-design','Media & Design','Photography, video editing and visual design.','Sparkles',['Media & Design','Graphic Designer','Graphic Designers','Media and Design']],
 ['content','Content Writers','Writers creating educational and community content.','BookOpen',['Content Writer','Content Writers','Content Team']],
 ['social','Social Media','Social media strategy, outreach and communications.','Radio',['Social Media Head','Social Media','Social Media Team']],
 ['technical','Technical Team','Development, technology and digital infrastructure.','UserCheck',['Technical Team','Development Team','Technical Head','Website Developer']],
]
const byId=new Map(definitions.map(d=>[d[0],d]))
const matchDefinition=name=>definitions.find(d=>d[4].some(a=>norm(a)===norm(name))||norm(d[1])===norm(name))
const customKey=name=>'custom:'+norm(name)
export const memberKey=m=>m.source+':'+m.id
export const teamProfileUrl=m=>m.source==='ambassador'?'/ambassadors/'+encodeURIComponent(m.id):'/team?member='+encodeURIComponent(memberKey(m))
export const coreCategoryUrl=id=>'/team?category='+encodeURIComponent(id)
function manualKey(member){
 const category=member.category||'Team Members'
 return matchDefinition(category)?.[0]||customKey(category)
}
function ambassadorKey(member,leadership){
 if(leadership.has(member.id))return 'ambassador-leadership'
 const role=norm(displayAppointmentRole(member))
 if(/\b(photo|photographer|graphic|video|media and design|media design)\b/.test(role))return 'media-design'
 if(/\bcontent writer\b/.test(role))return 'content'
 if(/\bsocial media\b/.test(role))return 'social'
 if(/\b(technical|developer|development)\b/.test(role))return 'technical'
 return ({A:'ambassador-leadership',B:'ambassador-leadership',C:'ambassador-leadership',D:'general-ambassadors',E:'media-design',F:'content',G:'social'})[member.appointmentCategory]||'general-ambassadors'
}
export function buildCoreTeamDirectory({team=[],advisory=[],ambassadors=[],teamCategories=[]}={}){
 const groups=new Map()
 const ensure=(key,name)=>{
   if(!groups.has(key)){
     const d=byId.get(key)
     groups.set(key,{id:key,name:d?.[1]||name||'Team Members',desc:d?.[2]||'',icon:d?.[3]||'Users',accent:key==='advisory'||key==='general-ambassadors'||key==='media-design'?'green':'blue',members:[],manual:false})
   }
   return groups.get(key)
 }
 const add=(key,member,name)=>{
   if(!member.id)return
   const group=ensure(key,name)
   if(!group.members.some(x=>memberKey(x)===memberKey(member)))group.members.push(member)
 }
 const g=groupTeamProfiles(team,advisory,true)
 g.executives.forEach(m=>add('executive',m))
 ;[g.chief,...g.advisors].filter(Boolean).forEach(m=>add('advisory',m))
 g.other.forEach(m=>add(manualKey(m),m,m.category))
 const {council,community}=splitStudentProfiles(ambassadors)
 const leadership=new Set(council.map(m=>m.id))
 ;[...council,...community].forEach(m=>add(ambassadorKey(m,leadership),{...m,source:'ambassador',role:displayAppointmentRole(m)}))
 // Existing custom cards are presentation overrides, not duplicate member records.
 // Keep the canonical category names, IDs and sources; custom names remain editable.
 for(const c of teamCategories){
   if(!c.name||c.status==='Inactive'||c.enabled===false)continue
   const key=matchDefinition(c.name)?.[0]||customKey(c.name)
   const group=ensure(key,c.name)
   if(group.manual)continue
   Object.assign(group,{manual:true,manualName:c.name,imageUrl:c.imageUrl||'',desc:c.desc||group.desc,accent:c.accent||group.accent,icon:c.icon||group.icon,applyEnabled:c.applyEnabled,applyFormId:c.applyFormId,label1:!byId.has(key)?c.label1:undefined,label2:!byId.has(key)?c.label2:undefined})
 }
 return [...groups.values()].filter(g=>g.members.length>0||(g.manual&&g.applyEnabled&&g.applyFormId)).sort((a,b)=>{
   const index=x=>definitions.findIndex(d=>d[0]===x.id)
   return (index(a)<0?99:index(a))-(index(b)<0?99:index(b))
 })
}
export function findCoreCategory(categories,query){
 const key=matchDefinition(query)?.[0]||customKey(query)
 return categories.find(c=>c.id===query||c.id===key||norm(c.name)===norm(query))
}
export function findCoreMember(categories,key){
 for(const category of categories){
   const member=category.members.find(m=>memberKey(m)===key)
   if(member)return {category,member}
 }
 return null
}
export function homepagePeopleVisibility(flags={}){
 const team=flags.team!==false
 return {team,advisory:team&&flags.advisoryBoard!==false,ambassadors:flags.ambassadors!==false}
}
