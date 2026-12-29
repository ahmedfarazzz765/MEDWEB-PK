import { displayAppointmentRole } from './ambassadorAppointments.js'
import { isCardIssued, isLetterIssued, canIssueAmbassadorDocuments } from './ambassadorDocuments.js'

const normalize = value => String(value ?? '').trim().toLowerCase()
export const directoryRole = row => displayAppointmentRole(row)
export const directoryLogin = row => canIssueAmbassadorDocuments({...row,status:'Active'}) ? 'Active' : row.inviteSentAt ? 'Invite sent' : 'Not set up'
export const directoryDocuments = row => isCardIssued(row) && isLetterIssued(row) ? 'Both issued' : isCardIssued(row) || isLetterIssued(row) ? 'Partially issued' : 'Pending'
export const directoryFilters = { search:'', role:'', status:'', university:'', city:'', documents:'', login:'' }
export function filterAmbassadorDirectory(rows, filters = directoryFilters) {
  return rows.filter(row => {
    const search = normalize(filters.search)
    const haystack = [row.name,row.university,row.city,row.ambCode,row.referralCode,directoryRole(row)].map(normalize).join(' ')
    return (!search || haystack.includes(search)) && [
      ['role',directoryRole(row)],['status',row.status],['university',row.university],['city',row.city],
      ['documents',directoryDocuments(row)],['login',directoryLogin(row)]
    ].every(([key,value]) => !filters[key] || normalize(filters[key]) === normalize(value))
  })
}
export const directoryMailIds = (rows, selected) => rows.filter(r => r.status === 'Active' && selected.has(r.id)).map(r=>r.id)

export const directorySelectedIds = (rows, selected) => rows.filter(r => selected.has(r.id)).map(r=>r.id)
