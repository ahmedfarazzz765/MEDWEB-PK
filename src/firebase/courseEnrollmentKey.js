// IDs of the duplicate-enrollment markers in courseEnrollmentKeys. Markers are
// readable by anyone who knows the ID, so new ones carry a hash of the email.
import { sha256Hex } from '../lib/ambCrypto.js'

export async function courseEnrollmentKeyIds(courseId, email) {
  const normEmail = String(email || '').trim().toLowerCase()
  return {
    keyId: `${courseId}__${await sha256Hex(normEmail)}`,
    // Markers written before hashing. Only ever read, so that people who
    // already enrolled still cannot enroll twice.
    legacyKeyId: `${courseId}__${normEmail.replace(/[^a-z0-9@._+-]/g, '_')}`,
  }
}
