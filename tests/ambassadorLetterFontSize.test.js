import test from 'node:test'
import assert from 'node:assert/strict'
import { JSDOM } from 'jsdom'
import { readFile } from 'node:fs/promises'

test('letter formatting toolbar stores selected font sizes in HTML without changing other text', async () => {
  const dom = new JSDOM('<!doctype html><html><body></body></html>', { pretendToBeVisual: true })
  const prev = new Map()
  for (const key of ['window','document','navigator','Node','HTMLElement','DOMParser','getComputedStyle','requestAnimationFrame','cancelAnimationFrame','MutationObserver']) {
    prev.set(key, Object.getOwnPropertyDescriptor(globalThis,key))
    Object.defineProperty(globalThis,key,{configurable:true,writable:true,value:typeof dom.window[key] === 'function' && ['getComputedStyle','requestAnimationFrame','cancelAnimationFrame'].includes(key) ? dom.window[key].bind(dom.window) : dom.window[key]})
  }
  let editor, reload
  try {
    // These are the actual extensions used by the letter toolbar.
    const { Editor } = await import('@tiptap/core')
    const { default: StarterKit } = await import('@tiptap/starter-kit')
    const { TextStyle, FontSize } = await import('@tiptap/extension-text-style')
    const extensions = [StarterKit.configure({heading:false}), TextStyle, FontSize]
    editor = new Editor({ element:document.createElement('div'), extensions, content:'<p><strong>Appointment letter</strong></p><p>Dear {{name}},</p>' })
    const source = await readFile(new URL('../src/admin/components/LetterBodyRichEditor.jsx',import.meta.url),'utf8')
    assert.match(source,/\bTextStyle,\s*\n\s*FontSize,/)
    const sharedSize = await readFile(new URL('../src/admin/components/EditorFontSize.jsx',import.meta.url),'utf8')
    assert.match(source, /<EditorFontSize/)
    assert.match(sharedSize,/chain\.setFontSize\(size\)/)
    assert.match(sharedSize,/chain\.unsetFontSize\(\)/)
    editor.commands.setTextSelection({from:1,to:19})
    editor.commands.setFontSize('30px')
    const html = editor.getHTML()
    const parsed = new DOMParser().parseFromString(html,'text/html')
    assert.equal(parsed.querySelector('p span').style.fontSize,'30px')
    assert.equal(parsed.querySelector('p span').textContent,'Appointment letter')
    assert.equal(parsed.querySelector('p strong').textContent,'Appointment letter')
    assert.equal(parsed.querySelectorAll('p')[1].textContent,'Dear {{name}},')
    assert.equal(parsed.querySelectorAll('p')[1].querySelector('span'),null)
    reload = new Editor({element:document.createElement('div'),extensions,content:html})
    reload.commands.setTextSelection({from:1,to:19})
    assert.equal(reload.getAttributes('textStyle').fontSize,'30px')
    reload.commands.unsetFontSize()
    const reset = new DOMParser().parseFromString(reload.getHTML(),'text/html')
    assert.equal(reset.querySelector('span[style*="font-size"]'),null)
    assert.equal(reset.querySelector('p strong').textContent,'Appointment letter')
    assert.equal(reset.querySelectorAll('p')[1].textContent,'Dear {{name}},')
  } finally {
    editor?.destroy()
    reload?.destroy()
    dom.window.close()
    for(const [key,descriptor] of prev) {
      if(descriptor) Object.defineProperty(globalThis,key,descriptor)
      else delete globalThis[key]
    }
  }
})
