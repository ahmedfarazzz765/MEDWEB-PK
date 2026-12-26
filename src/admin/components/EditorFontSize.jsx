import { useId, useState } from 'react'

const PRESETS = [2,4,6,8,9,10,11,12,14,16,18,20,22,24,26,28,32,36,40,48,60,72,96,120]

// Unitless display, with a custom entry just like a desktop word processor.
// Keep existing stored pixel sizes so older letters do not change visually.
export default function EditorFontSize({ editor, onApply }) {
  const id = useId()
  const active = (editor.getAttributes('textStyle').fontSize || '').replace(/px$/, '')
  const [draft, setDraft] = useState(null)
  const commit = () => {
    if (draft === null) return
    const text = draft.trim()
    setDraft(null)
    if (text && (!/^\d+(?:\.\d+)?$/.test(text) || Number(text) < 2 || Number(text) > 120)) return
    const size = text ? Number(text) + 'px' : ''
    if (text === active) return
    const chain = editor.chain()
    if (size) chain.setFontSize(size).run()
    else chain.unsetFontSize().run()
    onApply?.(editor.getHTML())
  }
  return <label className="flex items-center gap-1 text-xs text-gray-600">
    <span>Size</span>
    <input aria-label="Font size" title="Choose or type a size from 2 to 120, then press Enter" type="text" inputMode="decimal" list={id}
      placeholder="Default" value={draft ?? active} onChange={e => setDraft(e.target.value)} onBlur={commit}
      onKeyDown={e => { if (e.key === 'Enter') { e.preventDefault(); commit(); editor.commands.focus() } else if (e.key === 'Escape') { e.preventDefault(); setDraft(null); editor.commands.focus() } }}
      className="w-20 border border-gray-200 rounded-md bg-white px-2 py-1.5 text-xs" />
    <datalist id={id}>{PRESETS.map(n => <option key={n} value={n} />)}</datalist>
  </label>
}
