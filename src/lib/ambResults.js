// MEDWEB 2027 Ambassador Programme — Results & Counting engine.
// docs/ambassador-spec.md, "Counting rules" section. Pure functions only
// (no Firestore calls here) so the admin Results screen (and, in theory, a
// future test) can feed it plain arrays of votes/ballot/applications and
// get back a deterministic result — all computation happens client-side on
// the admin's own browser (Firebase Spark plan: no Cloud Functions).
//
// IMPORTANT: everything this file returns that might end up on a PUBLIC
// page must go through `buildPublicWinners()` — that is the one function
// that strips vote counts/rejection reasons down to "name, photo,
// candidateId, post, university" only, per the spec's explicit "never
// expose voter phone/email publicly" + "winners only" requirement.

import { normalizeWhatsApp } from './ambCrypto'
import { effectiveUniversityId } from './universityMatch'

// ── WhatsApp group membership (union of all 3 groups) ───────────────────────
// Accepts a free-text paste or an uploaded .txt/.csv's contents — one number
// per line, or comma/semicolon separated. Every number is normalized with
// the same `normalizeWhatsApp` the rest of the app uses (03XX/92XX/+92XX).
export function parseGroupNumbers(text) {
  const set = new Set()
  String(text || '')
    .split(/[\n,;\t]+/)
    .map(s => s.trim())
    .filter(Boolean)
    .forEach(raw => {
      const n = normalizeWhatsApp(raw)
      if (n) set.add(n)
    })
  return set
}

// Union of all 3 groups' member numbers — a voter verified against ANY one
// of them counts as "in the group".
export function unionGroupNumbers(groupTexts) {
  const union = new Set()
  ;(groupTexts || []).forEach(t => parseGroupNumbers(t).forEach(n => union.add(n)))
  return union
}

function toMillis(ts) {
  if (!ts) return null
  if (typeof ts.toMillis === 'function') return ts.toMillis()
  if (ts instanceof Date) return ts.getTime()
  if (typeof ts === 'number') return ts
  const d = new Date(ts)
  return isNaN(d.getTime()) ? null : d.getTime()
}
export { toMillis }

// ── Classify every vote: verified, or rejected with a reason ───────────────
// Rejection reasons (docs/ambassador-spec.md "Counting rules"):
//   wrongCampus   - voter's effective university != candidate's effective
//                   university (campus-only check, via effective canonical
//                   ids so spelling variants of the same campus match).
//   notInGroup    - voter's normalized WhatsApp isn't in the union of the 3
//                   pasted/uploaded group member lists.
//   duplicate     - more than one vote doc shares the same
//                   whatsapp+pool+election (or email+pool+election) — the
//                   create-time rules/doc-id scheme should already prevent
//                   this, so this is a defensive check for any data that
//                   slipped through manual cleanup.
//   outOfWindow   - vote's createdAt is outside ambConfig/election's
//                   votingStart/votingEnd.
//   missingCandidate - the vote's candidateId doesn't resolve to any ballot
//                   doc anymore (e.g. candidate removed after voting) —
//                   not one of the spec's 4 named reasons, tracked
//                   separately so it never silently vanishes from the count.
// A vote can carry more than one reason; `reasonCounts` tallies every
// reason that applies (so the counts can sum to more than the number of
// rejected votes), matching "show per-reason counts" literally.
export function classifyVotes({ votes, ballotByCandidateId, uniMap, groupNumbers, config }) {
  const windowStart = config?.votingStart ? new Date(config.votingStart).getTime() : null
  const windowEnd = config?.votingEnd ? new Date(config.votingEnd).getTime() : null

  const waSeen = new Map()
  const emailSeen = new Map()
  votes.forEach(v => {
    const waKey = `${v.electionId}|${v.pool}|${v.whatsapp}`
    waSeen.set(waKey, (waSeen.get(waKey) || 0) + 1)
    const emKey = `${v.electionId}|${v.pool}|${v.email}`
    emailSeen.set(emKey, (emailSeen.get(emKey) || 0) + 1)
  })

  const verified = []
  const rejected = []
  const reasonCounts = { wrongCampus: 0, notInGroup: 0, duplicate: 0, outOfWindow: 0, missingCandidate: 0 }

  votes.forEach(v => {
    const reasons = []
    const candidate = ballotByCandidateId.get(v.candidateId) || null

    if (!candidate) {
      reasons.push('missingCandidate')
    } else {
      const voterEffId = effectiveUniversityId({ universityId: v.universityId }, uniMap)
      const candEffId = effectiveUniversityId({ universityId: candidate.universityId }, uniMap)
      if (!voterEffId || !candEffId || voterEffId !== candEffId) reasons.push('wrongCampus')
    }

    const normWa = normalizeWhatsApp(v.whatsapp)
    if (!normWa || !groupNumbers.has(normWa)) reasons.push('notInGroup')

    const waKey = `${v.electionId}|${v.pool}|${v.whatsapp}`
    const emKey = `${v.electionId}|${v.pool}|${v.email}`
    if ((waSeen.get(waKey) || 0) > 1 || (emailSeen.get(emKey) || 0) > 1) reasons.push('duplicate')

    const t = toMillis(v.createdAt)
    if (t != null && ((windowStart && t < windowStart) || (windowEnd && t > windowEnd))) reasons.push('outOfWindow')

    if (reasons.length === 0) {
      verified.push(v)
    } else {
      reasons.forEach(r => { reasonCounts[r] = (reasonCounts[r] || 0) + 1 })
      rejected.push({ ...v, rejectReasons: reasons })
    }
  })

  return { verified, rejected, reasonCounts }
}

// ── Per-candidate verified vote totals ──────────────────────────────────────
export function computeCandidateTotals(verifiedVotes) {
  const totals = new Map()
  verifiedVotes.forEach(v => totals.set(v.candidateId, (totals.get(v.candidateId) || 0) + 1))
  return totals
}

// Tie-break rule (docs/ambassador-spec.md "Counting rules"): more distinct
// departments among a candidate's verified voters wins. NOTE: the voting
// page (src/pages/AmbassadorVote.jsx) only records the VOTER's own
// department on `departmentKey` for the Department Head pool — for
// Leadership/GS votes that field is the CANDIDATE's own department
// (identical for every voter of that candidate), so this count is only ever
// meaningfully diverse for the Department Head pool with today's vote
// shape. Kept generic (and harmless) for Leadership/GS, which will compute
// diversity 0-or-1 and fall through to "flag for CEO decision" exactly as
// the spec allows when a tie truly isn't decidable from recorded data.
export function deptDiversity(candidateId, verifiedVotes) {
  const depts = new Set()
  verifiedVotes.forEach(v => { if (v.candidateId === candidateId && v.departmentKey) depts.add(v.departmentKey) })
  return depts.size
}

// Picks the winner of a single post among `candidates` (all contesting the
// SAME post, e.g. one university's Leadership pool, or one department's
// Dept Head pool). Single-candidate rule: exactly one active candidate is
// appointed without a vote. Ties broken by distinct-department count among
// verified voters; if still tied, `tied: true` and no winner — flag for CEO
// decision, per spec.
export function pickWinner(candidates, totals, verifiedVotes) {
  if (!candidates || candidates.length === 0) {
    return { winner: null, singleCandidate: false, tied: false, votes: 0, contenders: [] }
  }
  if (candidates.length === 1) {
    return { winner: candidates[0], singleCandidate: true, tied: false, votes: totals.get(candidates[0].candidateId) || 0, contenders: candidates }
  }
  const withVotes = candidates.map(c => ({ c, votes: totals.get(c.candidateId) || 0 }))
  const maxVotes = Math.max(...withVotes.map(w => w.votes))
  const top = withVotes.filter(w => w.votes === maxVotes)
  if (top.length === 1) {
    return { winner: top[0].c, singleCandidate: false, tied: false, votes: maxVotes, contenders: candidates }
  }
  const withDept = top.map(w => ({ ...w, depts: deptDiversity(w.c.candidateId, verifiedVotes) }))
  const maxDept = Math.max(...withDept.map(w => w.depts))
  const finalTop = withDept.filter(w => w.depts === maxDept)
  if (finalTop.length === 1) {
    return { winner: finalTop[0].c, singleCandidate: false, tied: false, votes: maxVotes, contenders: candidates, tieBrokenByDept: true }
  }
  return { winner: null, singleCandidate: false, tied: true, votes: maxVotes, contenders: finalTop.map(w => w.c) }
}

// VP rule: next-highest candidate of the OPPOSITE gender to the President;
// if none exists among the remaining candidates, next highest overall.
// `genderByCandidateId` is built from `ambApplications` docs (gender lives
// on the private application, not the public ballot doc).
export function pickVp(remainingCandidates, totals, verifiedVotes, presidentGender, genderByCandidateId) {
  const opposite = presidentGender === 'Male' ? 'Female' : presidentGender === 'Female' ? 'Male' : null
  let pool = remainingCandidates
  if (opposite) {
    const oppositeCandidates = remainingCandidates.filter(c => genderByCandidateId.get(c.candidateId) === opposite)
    if (oppositeCandidates.length > 0) pool = oppositeCandidates
  }
  return pickWinner(pool, totals, verifiedVotes)
}

// ── Full per-university results: President, VP, GS, Department Heads ──────
export function computeResults(ballot, applications, verifiedVotes) {
  const totals = computeCandidateTotals(verifiedVotes)
  const genderByCandidateId = new Map()
  applications.forEach(a => { if (a.candidateId) genderByCandidateId.set(a.candidateId, a.gender) })

  const byUni = new Map()
  ballot.filter(c => c.active !== false).forEach(c => {
    const uid = c.universityId || 'unknown'
    if (!byUni.has(uid)) byUni.set(uid, { leadership: [], gs: [], dept: new Map(), universityName: c.universityName })
    const bucket = byUni.get(uid)
    if (!bucket.universityName && c.universityName) bucket.universityName = c.universityName
    if (c.pool === 'leadership') bucket.leadership.push(c)
    else if (c.pool === 'gs') bucket.gs.push(c)
    else if (c.pool === 'dept') {
      const key = c.departmentKey || 'Unknown'
      if (!bucket.dept.has(key)) bucket.dept.set(key, [])
      bucket.dept.get(key).push(c)
    }
  })

  const results = []
  for (const [uid, bucket] of byUni.entries()) {
    const entry = {
      universityId: uid,
      universityName: bucket.universityName || uid,
      president: null,
      vp: null,
      gs: null,
      departmentHeads: [],
    }

    const presRes = pickWinner(bucket.leadership, totals, verifiedVotes)
    entry.president = presRes

    if (presRes.winner) {
      const remaining = bucket.leadership.filter(c => c.candidateId !== presRes.winner.candidateId)
      const presidentGender = genderByCandidateId.get(presRes.winner.candidateId)
      entry.vp = remaining.length
        ? pickVp(remaining, totals, verifiedVotes, presidentGender, genderByCandidateId)
        : { winner: null, singleCandidate: false, tied: false, votes: 0, contenders: [] }
    } else {
      entry.vp = { winner: null, singleCandidate: false, tied: presRes.tied, votes: 0, contenders: [] }
    }

    entry.gs = pickWinner(bucket.gs, totals, verifiedVotes)

    for (const [deptKey, cands] of bucket.dept.entries()) {
      entry.departmentHeads.push({
        departmentKey: deptKey,
        departmentLabel: cands[0]?.departmentLabel || deptKey,
        ...pickWinner(cands, totals, verifiedVotes),
      })
    }
    entry.departmentHeads.sort((a, b) => (a.departmentLabel || '').localeCompare(b.departmentLabel || ''))

    results.push(entry)
  }
  results.sort((a, b) => (a.universityName || '').localeCompare(b.universityName || ''))
  return results
}

// ── Hourly vote counts, for the spike-detection chart ───────────────────────
export function hourlyBuckets(votes) {
  const buckets = new Map()
  votes.forEach(v => {
    const t = toMillis(v.createdAt)
    if (t == null) return
    const d = new Date(t)
    d.setMinutes(0, 0, 0)
    const key = d.toISOString()
    buckets.set(key, (buckets.get(key) || 0) + 1)
  })
  return Array.from(buckets.entries())
    .sort((a, b) => a[0].localeCompare(b[0]))
    .map(([hour, count]) => ({ hour, count }))
}

// ── Public-safe winners list — name, photo, candidateId, post, university
// ONLY. This is the one function allowed to feed a public page; never pass
// the full `computeResults()` output (which carries vote counts/contenders/
// tie flags) anywhere a non-admin can read it.
export function buildPublicWinners(results) {
  const list = []
  const row = (r, post, c) => ({
    universityId: r.universityId,
    universityName: r.universityName,
    post,
    candidateId: c.candidateId,
    name: c.name || '',
    photo: c.photo || '',
  })
  results.forEach(r => {
    if (r.president?.winner) list.push(row(r, 'President', r.president.winner))
    if (r.vp?.winner) list.push(row(r, 'Vice President', r.vp.winner))
    if (r.gs?.winner) list.push(row(r, 'General Secretary', r.gs.winner))
    r.departmentHeads.forEach(dh => {
      if (dh.winner) list.push(row(r, `Department Head — ${dh.departmentLabel}`, dh.winner))
    })
  })
  return list
}

// Reason -> human label, shared by the admin breakdown table/chart and CSV.
export const REASON_LABELS = {
  wrongCampus: 'Wrong campus',
  notInGroup: 'Not in WhatsApp group',
  duplicate: 'Duplicate vote',
  outOfWindow: 'Outside voting window',
  missingCandidate: 'Candidate no longer on ballot',
}
