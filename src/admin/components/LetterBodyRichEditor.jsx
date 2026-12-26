import { useEditor, EditorContent } from '@tiptap/react'
import StarterKit from '@tiptap/starter-kit'
import Highlight from '@tiptap/extension-highlight'
import TextAlign from '@tiptap/extension-text-align'
import { TextStyle, FontSize, FontFamily, Color } from '@tiptap/extension-text-style'
import EditorFontSize from './EditorFontSize'
import { EditorLineSpacing, LINE_SPACING } from './editorLineSpacing'
import { Bold, Italic, Underline, Strikethrough, Highlighter, List, ListOrdered, AlignLeft, AlignCenter, AlignRight, AlignJustify, Undo2, Redo2, Eraser, Indent, Outdent } from 'lucide-react'

const FONTS = [
  { label: 'Default font', value: '' },
  { label: 'Arial', value: 'Arial, sans-serif' },
  { label: 'Calibri', value: 'Calibri, Arial, sans-serif' },
  { label: 'Times New Roman', value: 'Times New Roman, serif' },
  { label: 'Georgia', value: 'Georgia, serif' },
  { label: 'Courier New', value: 'Courier New, monospace' },
]
const COLORS = ['#111827','#0A1B3D','#1655c3','#15803d','#b91c1c','#6b7280']

export default function LetterBodyRichEditor({ value, onChange, onBlur }) {
  const editor = useEditor({
    extensions: [
      StarterKit.configure({ heading: { levels: [2, 3] }, code: false, codeBlock: false, horizontalRule: false, link: false }),
      Highlight,
      TextStyle,
      FontSize,
      FontFamily,
      Color,
      TextAlign.configure({ types: ['heading', 'paragraph', 'listItem'], alignments: ['left', 'center', 'right', 'justify'] }),
      EditorLineSpacing,
    ],
    content: value || '',
    shouldRerenderOnTransaction: true,
    editorProps: {
      attributes: { class: 'letter-body min-h-[240px] px-4 py-3 focus:outline-none', 'aria-label': 'Ambassador letter body', role: 'textbox', 'aria-multiline': 'true' },
    },
    onUpdate: ({ editor }) => onChange(editor.getHTML()),
    onBlur: ({ editor }) => onBlur?.(editor.getHTML()),
  })
  if (!editor) return null

  // Formatting buttons may run after the editor blurs. Persist the resulting
  // markup, not just the pre-command HTML, for the downloaded letter.
  const apply = command => {
    const before = editor.getHTML()
    command(editor.chain().focus()).run()
    const after = editor.getHTML()
    if (before !== after) onBlur?.(after)
  }
  const action = (label, Icon, command, active = false, disabled = false, toggle = true) =>
    <button type="button" aria-label={label} title={label} aria-pressed={toggle ? active : undefined} disabled={disabled}
      onMouseDown={e => e.preventDefault()} onClick={() => apply(command)}
      className={'p-2 rounded-md disabled:opacity-30 transition-colors ' + (active ? 'bg-[#1655c3] text-white' : 'text-gray-600 hover:bg-gray-100')}><Icon size={16} /></button>

  const divider = <span className="w-px h-6 bg-gray-200 mx-1" aria-hidden="true" />
  const dropdown = 'text-xs border border-gray-200 rounded-md px-2 py-1.5 bg-white'
  const activeFont = editor.getAttributes('textStyle').fontFamily || ''
  const activeColor = editor.getAttributes('textStyle').color || ''
  const activeSpacing = editor.getAttributes('paragraph').lineHeight || editor.getAttributes('heading').lineHeight || editor.getAttributes('listItem').lineHeight || '1'
  const format = editor.isActive('heading', { level: 2 }) ? 'h2' : editor.isActive('heading', { level: 3 }) ? 'h3' : 'paragraph'
  return (
    <div className="border border-gray-200 rounded-xl overflow-hidden bg-white">
      <div role="group" aria-label="Letter formatting" className="flex flex-wrap items-center gap-1 p-2 border-b border-gray-200 bg-gray-50">
        <select aria-label="Paragraph style" className={dropdown} value={format} onChange={e => apply(c => e.target.value === 'h2' ? c.setHeading({ level: 2 }) : e.target.value === 'h3' ? c.setHeading({ level: 3 }) : c.setParagraph())}>
          <option value="paragraph">Normal text</option><option value="h2">Heading</option><option value="h3">Subheading</option>
        </select>
        <select aria-label="Font family" className={dropdown} value={activeFont} onChange={e => apply(c => e.target.value ? c.setFontFamily(e.target.value) : c.unsetFontFamily())}>
          {activeFont && !FONTS.some(f => f.value === activeFont) && <option value={activeFont}>{activeFont}</option>}
          {FONTS.map(f => <option key={f.value} value={f.value}>{f.label}</option>)}
        </select>
        <EditorFontSize editor={editor} onApply={onBlur} />
        <select aria-label="Text color" className={dropdown} value={activeColor} onChange={e => apply(c => e.target.value ? c.setColor(e.target.value) : c.unsetColor())}>
          <option value="">Text color</option>
          {activeColor && !COLORS.includes(activeColor) && <option value={activeColor}>{activeColor}</option>}
          {COLORS.map((c, i) => <option key={c} value={c} style={{ color: c }}>{['Black','Navy','Blue','Green','Red','Gray'][i]}</option>)}
        </select>
        {divider}
        {action('Bold', Bold, c => c.toggleBold(), editor.isActive('bold'))}
        {action('Italic', Italic, c => c.toggleItalic(), editor.isActive('italic'))}
        {action('Underline', Underline, c => c.toggleUnderline(), editor.isActive('underline'))}
        {action('Strikethrough', Strikethrough, c => c.toggleStrike(), editor.isActive('strike'))}
        {action('Highlight', Highlighter, c => c.toggleHighlight(), editor.isActive('highlight'))}
        {divider}
        {action('Bullet list', List, c => c.toggleBulletList(), editor.isActive('bulletList'))}
        {action('Numbered list', ListOrdered, c => c.toggleOrderedList(), editor.isActive('orderedList'))}
        {action('Decrease list indent', Outdent, c => c.liftListItem('listItem'), false, !editor.can().liftListItem('listItem'), false)}
        {action('Increase list indent', Indent, c => c.sinkListItem('listItem'), false, !editor.can().sinkListItem('listItem'), false)}
        {divider}
        {action('Align left', AlignLeft, c => c.setTextAlign('left'), editor.isActive({ textAlign: 'left' }))}
        {action('Align center', AlignCenter, c => c.setTextAlign('center'), editor.isActive({ textAlign: 'center' }))}
        {action('Align right', AlignRight, c => c.setTextAlign('right'), editor.isActive({ textAlign: 'right' }))}
        {action('Justify', AlignJustify, c => c.setTextAlign('justify'), editor.isActive({ textAlign: 'justify' }))}
        <select aria-label="Line spacing" title="Line spacing" className={dropdown} value={activeSpacing} onChange={e => apply(c => c.setLineHeight(e.target.value))}>
          {LINE_SPACING.map(n => <option key={n} value={n}>{n === '1' ? 'Single' : n === '2' ? 'Double' : n + ' ×'}</option>)}
        </select>
        {divider}
        {action('Clear text formatting', Eraser, c => c.unsetAllMarks(), false, false, false)}
        {action('Undo', Undo2, c => c.undo(), false, !editor.can().undo(), false)}
        {action('Redo', Redo2, c => c.redo(), false, !editor.can().redo(), false)}
      </div>
      <div className="bg-white max-h-[360px] overflow-y-auto"><EditorContent editor={editor} /></div>
      <p className="border-t border-gray-100 px-3 py-2 text-xs text-gray-500">Choose a size or type a custom number and press Enter. Formatting is saved when applied or when you leave the editor.</p>
    </div>
  )
}
