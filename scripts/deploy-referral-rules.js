// Guarded MEDWEB production release. Never print the service account or rules.
import { createHash } from 'node:crypto'
import { readFileSync } from 'node:fs'
import { pathToFileURL } from 'node:url'
import { initializeApp, cert } from 'firebase-admin/app'
import { getSecurityRules } from 'firebase-admin/security-rules'

const PROJECT = 'medwebadmin'
// Reviewed original master c1e133b46809c6c2f272514892569e05c8fb179d.
const REVIEWED_BASE = '4f1407c5fb587ba0056327a25f5a98c5df41a23e30f1a19a39dbd6d4de6754a3'
export const hashRules = text => createHash('sha256').update(text.replace(/\r\n/g, '\n').trim()).digest('hex')

function fingerprint(ruleset) {
  if (!Array.isArray(ruleset.source) || ruleset.source.length !== 1 ||
      typeof ruleset.source[0].content !== 'string') {
    throw new Error('Unexpected live rule source; review manually before release.')
  }
  return hashRules(ruleset.source[0].content)
}

export async function ensureReferralRules(service, source, log = console.log, reviewedBase = REVIEWED_BASE) {
  const target = hashRules(source)
  const previous = await service.getFirestoreRuleset()
  const live = fingerprint(previous)
  if (live === target) {
    log('Live Firestore rules already match the reviewed release.')
    return { changed: false }
  }
  if (live !== reviewedBase) {
    throw new Error('Live rules differ from both reviewed master and requested release; stopping before website deployment. Review the current rules in Firebase and reconcile.')
  }
  // Retain the prior Firebase ruleset for rollback; no data is modified.
  log('Verified original live ruleset: ' + previous.name)
  const staged = await service.createRuleset(service.createRulesFileFromSource('firestore.rules', source))
  // A second read narrows the chance of overwriting an intervening admin change.
  const fresh = await service.getFirestoreRuleset()
  if (fresh.name !== previous.name || fingerprint(fresh) !== live) throw new Error('Live rules changed during preparation; stopping.')
  await service.releaseFirestoreRuleset(staged)
  const deployed = await service.getFirestoreRuleset()
  if (fingerprint(deployed) !== target) throw new Error('Cannot verify the released rules; stopping before website deployment.')
  log('Verified new live Firestore ruleset: ' + deployed.name)
  return { changed: true, previous: previous.name, deployed: deployed.name }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  try {
    let account
    try { account = JSON.parse(process.env.FIREBASE_SERVICE_ACCOUNT || '{}') } catch { throw new Error('Invalid service account configuration.') }
    if (account.project_id !== PROJECT || !account.client_email || !account.private_key) {
      throw new Error('Missing or unexpected production service account. Website deployment stopped.')
    }
    const app = initializeApp({ projectId: PROJECT, credential: cert(account) })
    await ensureReferralRules(getSecurityRules(app), readFileSync('firestore.rules', 'utf8'))
  } catch (error) {
    // Only report sanitized SDK code; avoid logging request objects or credentials.
    const safe = error.code ? 'Firebase rules API error: ' + error.code : error.message
    console.error(safe === 'Unexpected end of JSON input' ? 'Invalid service account configuration.' : safe)
    process.exitCode = 1
  }
}
