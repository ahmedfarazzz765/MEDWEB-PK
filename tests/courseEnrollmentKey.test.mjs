import test from 'node:test'
import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { courseEnrollmentKeyIds } from '../src/firebase/courseEnrollmentKey.js'

test('new marker ID hashes the normalised email; legacy ID keeps the old format', async () => {
  const { keyId, legacyKeyId } = await courseEnrollmentKeyIds('course1', '  Student@Example.TEST ')
  assert.equal(keyId, 'course1__' + createHash('sha256').update('student@example.test').digest('hex'))
  assert.equal(legacyKeyId, 'course1__student@example.test')
  assert.doesNotMatch(keyId, /@|student/)
})
