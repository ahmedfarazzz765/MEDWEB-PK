// MEDWEB 2027 Ambassador Programme — hashing + normalization helpers.
// docs/ambassador-spec.md: doc ids are sha256 of the normalized WhatsApp
// number / email, so a submission can be de-duplicated and blacklist-checked
// without ever letting the public list the real collections (rules only
// allow `get` on a known id, never `list`).

export async function sha256Hex(text) {
  const data = new TextEncoder().encode(String(text || ''))
  const digest = await crypto.subtle.digest('SHA-256', data)
  return Array.from(new Uint8Array(digest)).map(b => b.toString(16).padStart(2, '0')).join('')
}

// Accepts 03XX-XXXXXXX, 92XXXXXXXXXX or +92XXXXXXXXXX and returns the
// canonical +92XXXXXXXXXX form, or '' if it doesn't look like a valid
// Pakistani mobile number.
export function normalizeWhatsApp(raw) {
  let digits = String(raw || '').replace(/[^\d+]/g, '')
  digits = digits.replace(/^\+/, '')
  if (digits.startsWith('0')) digits = '92' + digits.slice(1)
  if (!digits.startsWith('92')) digits = '92' + digits
  if (!/^92\d{10}$/.test(digits)) return ''
  return '+' + digits
}

export function normalizeEmail(raw) {
  return String(raw || '').trim().toLowerCase()
}

export async function whatsappHash(raw) {
  return sha256Hex(normalizeWhatsApp(raw))
}

export async function emailHash(raw) {
  return sha256Hex(normalizeEmail(raw))
}
