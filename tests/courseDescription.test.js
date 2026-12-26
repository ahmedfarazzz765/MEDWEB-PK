import test from 'node:test'
import assert from 'node:assert/strict'
import { JSDOM } from 'jsdom'
import createDOMPurify from 'dompurify'
import { plainDescriptionToHtml, sanitizeCourseDescription } from '../src/lib/courseDescription.js'

const purifier = createDOMPurify(new JSDOM('').window)
const sanitize = html => sanitizeCourseDescription(html, purifier)

test('legacy plain text escapes HTML and retains blank lines', () => {
  assert.equal(plainDescriptionToHtml('Introduction\n\nA < B & C'), '<p>Introduction</p><p><br></p><p>A &lt; B &amp; C</p>')
})
test('rich formatting survives sanitization', () => {
  const html = sanitize('<h2 style="text-align:center">Heading</h2><p><strong>Bold</strong> <u>Underlined</u> <span style="font-size:20px">Large</span></p><ul><li><p>Bullet</p></li></ul><ol start="2"><li><p>Number</p></li></ol>')
  assert.match(html, /<h2 style="text-align: center;">Heading<\/h2>/)
  assert.match(html, /<strong>Bold<\/strong>/)
  assert.match(html, /<u>Underlined<\/u>/)
  assert.match(html, /font-size: 20px/)
  assert.match(html, /<ul><li><p>Bullet/)
  assert.match(html, /<ol start="2">/)
})
test('custom numeric size and line spacing survive', () => {
  assert.match(sanitize('<p style="line-height:1.15"><span style="font-size:42.5px">Text</span></p>'), /line-height: 1.15;.*font-size: 42.5px/)
})
test('script, arbitrary CSS, media and event handlers are rejected', () => {
  const html = sanitize('<p style="position:fixed;background:url(evil);text-align:right" onclick="alert(1)">Text</p><script>alert(1)</script><img src=x onerror=alert(1)><a href="javascript:alert(1)">Link</a><span style="font-size:9999px">Big</span>')
  assert.equal(html, '<p style="text-align: right;">Text</p>Link<span>Big</span>')
})
