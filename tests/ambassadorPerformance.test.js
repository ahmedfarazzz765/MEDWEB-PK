import test from 'node:test'
import assert from 'node:assert/strict'
import { normalizePerformance, mergePerformance } from '../src/lib/ambassadorPerformance.js'
test('performance values are validated and visibility defaults off', () => {
  assert.deepEqual(normalizePerformance({ points: '120', rating: '4.84' }), { points: 120, rating: 4.8, showPoints: false, showRating: false })
  for (const bad of [{ points: -1 }, { points: 1.5 }, { rating: 6 }, { rating: 'x' }]) assert.throws(() => normalizePerformance(bad))
})
test('private values replace legacy public ones in merged profiles', () => {
  const row = mergePerformance({ id: 'a', points: 9, ranking: 3 }, undefined)
  assert.equal(row.points, 0); assert.equal(row.ranking, 0); assert.equal(row.showPoints, false)
})
