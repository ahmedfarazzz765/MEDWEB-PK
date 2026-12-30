import test from 'node:test'
import assert from 'node:assert/strict'
import { existsSync, mkdtempSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { writeAmbassadorPages } from '../scripts/ambassador-pages.js'
import { TEMPLATE_NOINDEX } from '../scripts/generate-static-meta.js'

const shell = `<html><head><title>x</title>${TEMPLATE_NOINDEX}</head><body><div id="root"></div></body></html>`
const out = () => mkdtempSync(join(tmpdir(), 'amb-'))

test('writes the list and profile pages, indexable, and drops stale ones', () => {
  const dir = out()
  mkdirSync(join(dir, 'ambassadors', 'gone'), { recursive: true })
  writeFileSync(join(dir, 'ambassadors', 'gone', 'index.html'), 'old')
  assert.equal(writeAmbassadorPages(shell, [{ id: 'abc', name: 'Test Person', role: 'President' }], dir), 1)
  const page = readFileSync(join(dir, 'ambassadors', 'abc', 'index.html'), 'utf8')
  assert.match(page, /<title>Test Person — President \| MEDWEB-PK<\/title>/)
  assert.match(page, /canonical" href="https:\/\/medwebpk\.com\/ambassadors\/abc"/)
  assert.doesNotMatch(page, /noindex/)
  assert.ok(existsSync(join(dir, 'ambassadors', 'index.html')))
  assert.ok(!existsSync(join(dir, 'ambassadors', 'gone')))
})

test('refuses input that would wipe or corrupt the published pages', () => {
  assert.throws(() => writeAmbassadorPages(shell, [], out()), /No active ambassadors/)
  assert.throws(() => writeAmbassadorPages('<html></html>', [{ id: 'a' }], out()), /template/)
  assert.throws(() => writeAmbassadorPages(shell, [{ id: '../x' }], out()), /Unsafe/)
})
