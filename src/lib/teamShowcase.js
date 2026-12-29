import { displayAppointmentRole } from './ambassadorAppointments.js'

const normalized = text => String(text || '').toLowerCase().replace(/[^a-z0-9]+/g,' ').trim()
const active = row => row && row.status !== 'Inactive'
const advisoryCategory = row => /\badvisor(?:y)?s?\b/.test(normalized(row.category)) || /\badvis(?:or|ory|er)\b/.test(normalized(row.role))
const executiveCategory = row => /\bexecutives?\b/.test(normalized(row.category)) || /\b(?:ceo|founder|director|executive officer|chief executive)\b/.test(normalized(row.role))
const chiefRole = row => /\b(?:chief|cheif) advis(?:or|ory|er)\b/.test(normalized(row.role)) || /\b(?:chief|cheif) advis(?:or|ory|er)\b/.test(normalized(row.qualification))
export function groupTeamProfiles(team=[], board=[], includeBoard=true) {
  const eligible=team.filter(active)
  const exec=[], other=[], advisors=[]
  const seen=new Set()
  const addAdvisor=(row,source)=>{
    const key=normalized(row.name) || source+':'+row.id
    if(seen.has(key)) return
    seen.add(key);advisors.push({...row,source})
  }
  // Prefer the dedicated advisory record when both public collections contain the same member.
  if(includeBoard) board.filter(active).forEach(row=>addAdvisor(row,'advisory'))
  for(const row of eligible) {
    if(advisoryCategory(row)) { if(includeBoard) addAdvisor(row,'team') }
    else if(executiveCategory(row)||!row.category) exec.push({...row,source:'team'})
    else other.push({...row,source:'team'})
  }
  const chief=advisors.find(chiefRole)||null
  return {executives:exec,other,chief,advisors:advisors.filter(r=>r!==chief)}
}
const councilRoles=new Set(['president','vice president','campus general secretary','general secretary','department head','general manager','head ambassador','male head ambassador','female head ambassador','regional lead'])
export function splitStudentProfiles(rows=[]) {
  const council=[],community=[]
  for(const row of rows) {
    if(row.status!=='Active') continue
    ;(councilRoles.has(normalized(displayAppointmentRole(row)))?council:community).push(row)
  }
  return {council,community}
}
