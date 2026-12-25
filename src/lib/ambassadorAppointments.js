// Shared appointment taxonomy: application category is not the assigned position.
import { AMB_ROLES } from '../constants/ambassadorForms.js'

export const LEGACY_ROLES = [
  'Head Ambassador', 'Senior Ambassador', 'Regional Ambassador', 'Regional Lead',
  'Campus Ambassador', 'Male Head Ambassador', 'Female Head Ambassador', 'Ambassador',
]
const PROGRAMME_POSITIONS = {
  A: ['President', 'Vice-President'],
  B: ['Campus General Secretary'],
  C: ['Department Head'],
  D: ['General Ambassador', 'Campus Ambassador'],
  E: ['Media & Design', 'Photographer', 'Video Editor', 'Graphic Designer'],
  F: ['Content Writer'],
  G: ['Social Media Head'],
}
export const APPOINTMENT_CATEGORIES = [
  ...AMB_ROLES.map(({ key, title }) => ({ key, title, roles: PROGRAMME_POSITIONS[key] })),
  { key: 'legacy', title: 'Existing ambassador ranks', roles: LEGACY_ROLES },
]
export const APPOINTMENT_ROLES = [...new Set(APPOINTMENT_CATEGORIES.flatMap(c => c.roles))]
export const categoryTitle = key => APPOINTMENT_CATEGORIES.find(c => c.key === key)?.title || 'Existing / other'
export const isCategory = key => APPOINTMENT_CATEGORIES.some(c => c.key === key)
export const rolesForCategory = key => APPOINTMENT_CATEGORIES.find(c => c.key === key)?.roles || []
export const validAppointment = (category, role) => rolesForCategory(category).includes(role)
export const categoryForRole = role => APPOINTMENT_CATEGORIES.find(c => c.roles.includes(role))?.key || 'legacy'

// No arbitrary President defaults. A leadership application requires a human choice.
export function suggestedAppointment(app = {}) {
  const category = isCategory(app.role) ? app.role : 'legacy'
  const role = category === 'A' ? '' : category === 'D'
    ? (app.ambassadorType === 'Campus' ? 'Campus Ambassador' : 'General Ambassador')
    : category === 'E'
      ? (rolesForCategory('E').find(x => x.toLowerCase() === String(app.mediaRoleType || '').toLowerCase()) || 'Media & Design')
      : category === 'legacy'
        ? (validAppointment(category, app.roleTitle) ? app.roleTitle : '')
        : rolesForCategory(category)[0] || ''
  return { category, role }
}
export const editableFields = ['fullName','email','whatsapp','universityName','universityOther','department','semester','gender','city','photoDataUrl']
export function effectiveDraft(row) {
  const app = row.application || {}
  const saved = row.appointment || {}
  const suggestion = suggestedAppointment(app)
  return {
    category: saved.category || suggestion.category, role: saved.role ?? suggestion.role,
    details: Object.fromEntries(editableFields.map(field => [field, saved.details?.[field] ?? app[field] ?? ''])),
  }
}

export function normalizeDraftAppointment(input, { requireRole = false } = {}) {
  const category = String(input.category || '')
  const role = String(input.role || '')
  if (!isCategory(category) || (role && !validAppointment(category, role)) || (requireRole && !role)) throw new Error('Select a valid category and appointment role.')
  const details = Object.fromEntries(editableFields.map(field => [field, String(input.details?.[field] || '').trim()]))
  details.email = details.email.toLowerCase()
  if (!details.fullName || details.fullName.length > 200) throw new Error('A valid full name is required.')
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(details.email) || details.email.length > 200) throw new Error('A valid email is required.')
  if (details.whatsapp.length > 30 || ['universityName','universityOther','department','semester','gender','city'].some(k => details[k].length > 250)) throw new Error('One or more details are too long.')
  if (details.photoDataUrl && (!/^data:image\/(?:jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/.test(details.photoDataUrl) || details.photoDataUrl.length > 250000)) throw new Error('Please select a compressed JPEG, PNG or WebP photo.')
  return { category, role, details }
}
export const appointmentFingerprint = appointment => JSON.stringify([appointment.category, appointment.role, ...editableFields.map(k => appointment.details?.[k] || '')])
export function identityFingerprint(details) {
  return JSON.stringify([String(details?.fullName || '').trim(), String(details?.photoDataUrl || '').trim()])
}
export function draftHasConsent(row, appointment = effectiveDraft(row)) {
  const app = row.application || {}
  return (app.displayConsent === true && identityFingerprint(app) === identityFingerprint(appointment.details)) ||
    (row.displayConsent?.identity === identityFingerprint(appointment.details))
}

// Existing custom labels can still be displayed without a destructive migration.
export const displayAppointmentRole = profile => profile.appointmentRole || profile.rank || profile.role || 'Ambassador'
