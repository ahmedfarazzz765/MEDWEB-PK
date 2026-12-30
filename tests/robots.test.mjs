import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'

// Google/Bing path matching: prefix match, "*" wildcard, trailing "$" anchor.
const rules = readFileSync(new URL('../public/robots.txt', import.meta.url), 'utf8')
  .split(/\r?\n/).filter(l => l.startsWith('Disallow:')).map(l => l.slice(9).trim()).filter(Boolean)
const blocked = path => rules.some(rule => new RegExp('^' + rule.replace(/[.?+^{}()|[\]\\]/g, '\\$&').replace(/\*/g, '.*')).test(path))

test('public ambassador pages are crawlable', () => {
  for (const path of ['/ambassadors', '/ambassadors/', '/ambassadors/abc123', '/ambassadors?x=1']) assert.equal(blocked(path), false, path)
})
test('programme, application and account pages stay blocked', () => {
  for (const path of ['/ambassador', '/ambassador?ref=1', '/ambassador/', '/ambassador/apply/campus', '/ambassador/login', '/ambassador/invite/token', '/admin', '/form/x']) assert.equal(blocked(path), true, path)
})
