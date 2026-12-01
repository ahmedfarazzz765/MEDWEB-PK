// Receives course certificates issued in the MEDWEB app (project medweb-app-8981b) and
// stores them in this project's `certificates` collection, in the same shape the webinar
// flow writes (src/lib/certificateGenerator.js), so /certificate/:code and the
// Certificate Verification section treat them like any other certificate.
//
// Auth: a shared secret in the `x-bridge-secret` header, compared with the
// APP_BRIDGE_SECRET environment variable (functions/.env, never committed).
// The app's Vercel function (api/certificate-sync.js) holds the same secret and has
// already checked that the signed-in student owns the certificate.

const crypto = require('crypto')
const functions = require('firebase-functions')
const admin = require('firebase-admin')

const CODE_RE = /^[A-Za-z0-9-]{6,40}$/
const DATE_RE = /^\d{4}-\d{2}-\d{2}$/

function secretMatches(given) {
  const expected = process.env.APP_BRIDGE_SECRET || ''
  if (!expected || typeof given !== 'string') return false
  const a = crypto.createHash('sha256').update(given).digest()
  const b = crypto.createHash('sha256').update(expected).digest()
  return crypto.timingSafeEqual(a, b)
}

const clean = (v, max) => String(v || '').trim().slice(0, max)

exports.receiveAppCertificate = functions.https.onRequest(async (req, res) => {
  if (req.method !== 'POST') return res.status(405).json({ error: 'POST only' })
  if (!secretMatches(req.get('x-bridge-secret'))) return res.status(401).json({ error: 'Unauthorized' })

  const body = req.body || {}
  const certCode = clean(body.certCode, 40)
  const studentName = clean(body.studentName, 120)
  const courseTitle = clean(body.courseTitle, 200)
  const issueDate = clean(body.issueDate, 10)
  if (body.source !== 'app-course') return res.status(400).json({ error: 'Unknown source' })
  if (!CODE_RE.test(certCode) || !studentName || !courseTitle || !DATE_RE.test(issueDate)) {
    return res.status(400).json({ error: 'Invalid payload' })
  }

  const db = admin.firestore()
  try {
    // The code is the document id, so a retry of the same certificate is a no-op.
    const ref = db.collection('certificates').doc(certCode)
    const existing = await ref.get()
    if (existing.exists) {
      return res.status(200).json({ ok: true, duplicate: true })
    }
    // A webinar certificate that happens to use the same code must never be overwritten.
    const clash = await db.collection('certificates').where('certCode', '==', certCode).limit(1).get()
    if (!clash.empty) return res.status(409).json({ error: 'Code already in use' })

    const now = admin.firestore.FieldValue.serverTimestamp()
    await ref.create({
      certCode,
      recipient: studentName,
      studentName,
      title: courseTitle,
      body: `has successfully completed the course ${courseTitle}`,
      sourceType: 'app-course',
      source: 'app-course',
      issued: issueDate,
      issuedAt: `${issueDate}T00:00:00.000Z`,
      verifications: 0,
      status: 'Valid',
      createdAt: now,
      updatedAt: now,
    })
    return res.status(200).json({ ok: true })
  } catch (err) {
    console.error('receiveAppCertificate failed:', err)
    return res.status(500).json({ error: 'Could not save the certificate' })
  }
})
