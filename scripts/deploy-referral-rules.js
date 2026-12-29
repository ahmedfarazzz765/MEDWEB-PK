// Guarded MEDWEB production release. Never print the service account or rules.
import { createHash } from 'node:crypto'
import { readFileSync, writeFileSync, mkdtempSync, mkdirSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { spawnSync } from 'node:child_process'
import { pathToFileURL } from 'node:url'
import { initializeApp, cert } from 'firebase-admin/app'
import { getSecurityRules } from 'firebase-admin/security-rules'

const PROJECT = 'medwebadmin'
// Reviewed original master c1e133b46809c6c2f272514892569e05c8fb179d.
const BASE_COMMIT = 'c1e133b46809c6c2f272514892569e05c8fb179d'
const REVIEWED_BASE = '4f1407c5fb587ba0056327a25f5a98c5df41a23e30f1a19a39dbd6d4de6754a3'
// Live source independently read from Firebase Console and byte-compared to prior master
// 71da30e809ab094c7fff9970489489ea7debdb6c before portal release. Any other fingerprint stops deployment.
const REVIEWED_LIVE_BASE = '6d85e96f4af778e408d214f759842bfe10add1c6c38e67fa8d27870c334602a3'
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


export function reconcileRules(live, base, target) {
  if (hashRules(live) === hashRules(target)) return live
  if (hashRules(live) === hashRules(base)) return target
  const dir = mkdtempSync(join(tmpdir(), 'medweb-rules-'))
  try {
    const paths = ['live', 'base', 'target'].map((name, i) => {
      const path = join(dir, name)
      writeFileSync(path, [live, base, target][i].replace(/\r\n/g, '\n'), { mode: 0o600 })
      return path
    })
    const merged = spawnSync('git', ['merge-file', '-p', ...paths], { encoding:'utf8', maxBuffer:2*1024*1024 })
    if (merged.status !== 0) throw new Error('Live rules overlap a reviewed rule change; manual Firebase reconciliation required. No rules published.')
    return merged.stdout
  } finally { rmSync(dir, { recursive:true, force:true }) }
}

export function selectManuallyReviewedCandidate(liveHash, target, reviewedLiveHash = REVIEWED_LIVE_BASE) {
  if (liveHash !== reviewedLiveHash && liveHash !== hashRules(target)) {
    throw new Error('Production rules changed after manual review; release stopped. No rules published.')
  }
  return target
}

export async function prepareReconciliation(service, base, target, dir) {
  if (hashRules(base) !== REVIEWED_BASE) throw new Error('Reviewed base fingerprint is incorrect; release stopped.')
  const previous = await service.getFirestoreRuleset()
  const liveHash = fingerprint(previous)
  const candidate = selectManuallyReviewedCandidate(liveHash, target)
  mkdirSync(dir, { recursive:true, mode:0o700 })
  writeFileSync(join(dir,'candidate.rules'), candidate, { mode:0o600 })
  writeFileSync(join(dir,'snapshot.json'), JSON.stringify({name:previous.name, liveHash, candidateHash:hashRules(candidate)}), { mode:0o600 })
  console.log('Exact manually reviewed production baseline verified. Candidate will undergo emulator tests before publish.')
}

export async function publishReconciliation(service, dir) {
  const snapshot = JSON.parse(readFileSync(join(dir,'snapshot.json'),'utf8'))
  const source = readFileSync(join(dir,'candidate.rules'),'utf8')
  if (hashRules(source) !== snapshot.candidateHash) throw new Error('Candidate changed after preparation; release stopped.')
  const previous = await service.getFirestoreRuleset()
  if (previous.name !== snapshot.name || fingerprint(previous) !== snapshot.liveHash) throw new Error('Live rules changed since preparation; release stopped.')
  if (snapshot.liveHash === snapshot.candidateHash) { console.log('Verified live rules already include the tested changes.'); return }
  console.log('Prior verified ruleset retained for rollback: ' + previous.name)
  const staged = await service.createRuleset(service.createRulesFileFromSource('firestore.rules', source))
  const fresh = await service.getFirestoreRuleset()
  if (fresh.name !== previous.name || fingerprint(fresh) !== snapshot.liveHash) throw new Error('Live rules changed while staging; release stopped.')
  await service.releaseFirestoreRuleset(staged)
  if (fingerprint(await service.getFirestoreRuleset()) !== snapshot.candidateHash) throw new Error('Could not verify the published candidate; frontend release stopped.')
  console.log('Verified tested Firestore candidate published: ' + staged.name)
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  try {
    let account
    try { account = JSON.parse(process.env.FIREBASE_SERVICE_ACCOUNT || '{}') } catch { throw new Error('Invalid service account configuration.') }
    if (account.project_id !== PROJECT || !account.client_email || !account.private_key) {
      throw new Error('Missing or unexpected production service account. Website deployment stopped.')
    }
    const app = initializeApp({ projectId: PROJECT, credential: cert(account) })
    const service = getSecurityRules(app)
    const dir = process.env.RUNNER_TEMP && join(process.env.RUNNER_TEMP, 'medweb-referral-release')
    if (!dir) throw new Error('Production runner temp directory missing.')
    if (process.argv[2] === 'prepare') {
      const base = spawnSync('git', ['show', BASE_COMMIT + ':firestore.rules'], { encoding:'utf8', maxBuffer:2*1024*1024 })
      if (base.status !== 0) throw new Error('Reviewed base not available; release stopped.')
      await prepareReconciliation(service, base.stdout, readFileSync('firestore.rules','utf8'), dir)
    } else if (process.argv[2] === 'publish') {
      await publishReconciliation(service, dir)
    } else throw new Error('Specify prepare or publish.')
  } catch (error) {
    // Only report sanitized SDK code; avoid logging request objects or credentials.
    const safe = error.code ? 'Firebase rules API error: ' + error.code : error.message
    console.error(safe === 'Unexpected end of JSON input' ? 'Invalid service account configuration.' : safe)
    process.exitCode = 1
  }
}
