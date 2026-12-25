import test from 'node:test'
import assert from 'node:assert/strict'
import { ensureReferralRules, hashRules } from '../scripts/deploy-referral-rules.js'
const old = 'reviewed source'
const next = 'new source'
const oldRuleset = {name:'old',source:[{name:'firestore.rules',content:old}]}
const nextRuleset = {name:'next',source:[{name:'firestore.rules',content:next}]}
const mock = (initial=oldRuleset) => {
  let live=initial, publishes=0
  return {
    getFirestoreRuleset: async()=>live,
    createRulesFileFromSource:(name,content)=>({name,content}),
    createRuleset:async file=>({name:'next',source:[file]}),
    releaseFirestoreRuleset:async item=>{publishes++;live=item},
    publishes:()=>publishes,
  }
}
const run=(service)=>ensureReferralRules(service,next,()=>{},hashRules(old))
test('rules already match: no publish', async()=>{const s=mock(nextRuleset);assert.equal((await run(s)).changed,false);assert.equal(s.publishes(),0)})
test('expected previous source: publish and verify',async()=>{const s=mock();assert.equal((await run(s)).changed,true);assert.equal(s.publishes(),1)})
test('unexpected production rules: never publish',async()=>{const s=mock({name:'other',source:[{content:'unknown live rules'}]});await assert.rejects(run(s),/differ/);assert.equal(s.publishes(),0)})
test('intervening change: never publish',async()=>{const s=mock();const read=s.getFirestoreRuleset;let calls=0;s.getFirestoreRuleset=async()=>++calls===1?read():{name:'other',source:[{content:'other'}]};await assert.rejects(run(s),/changed during/);assert.equal(s.publishes(),0)})
test('unverified release blocks website',async()=>{const s=mock();s.releaseFirestoreRuleset=async()=>{};await assert.rejects(run(s),/Cannot verify/);assert.equal(s.publishes(),0)})

import { reconcileRules } from '../scripts/deploy-referral-rules.js'
test('three-way reconciliation preserves an unrelated live edit', () => {
  const base='a\nb\nc\nd\ne\nf\ng\nh\ni\nj\nk\n'
  const live=base.replace('b\n','LIVE\n')
  const target=base.replace('j\n','NEW\n')
  assert.equal(reconcileRules(live,base,target),base.replace('b\n','LIVE\n').replace('j\n','NEW\n'))
})
test('overlapping live and reviewed changes are never auto-published', () => {
  const base='a\nb\nc\n'
  assert.throws(()=>reconcileRules(base.replace('b\n','LIVE\n'),base,base.replace('b\n','NEW\n')),/overlap/)
})

import { selectManuallyReviewedCandidate } from '../scripts/deploy-referral-rules.js'
test('manual reconciliation accepts only the exact reviewed live fingerprint or already-deployed target', () => {
  assert.equal(selectManuallyReviewedCandidate(hashRules(old), next, hashRules(old)), next)
  assert.equal(selectManuallyReviewedCandidate(hashRules(next), next, hashRules(old)), next)
  assert.throws(() => selectManuallyReviewedCandidate(hashRules('unexpected'), next, hashRules(old)), /changed after manual review/)
})
