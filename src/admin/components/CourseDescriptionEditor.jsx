import { useEditor, EditorContent } from '@tiptap/react'
import StarterKit from '@tiptap/starter-kit'
import TextAlign from '@tiptap/extension-text-align'
import { TextStyle, FontSize } from '@tiptap/extension-text-style'
import Highlight from '@tiptap/extension-highlight'
import EditorFontSize from './EditorFontSize'
import { EditorLineSpacing, LINE_SPACING } from './editorLineSpacing'
import { Bold, Italic, Underline, Strikethrough, Highlighter, List, ListOrdered, AlignLeft, AlignCenter, AlignRight, AlignJustify, Quote, Undo2, Redo2 } from 'lucide-react'
import { plainDescriptionToHtml, sanitizeCourseDescription, courseDescriptionClass } from '../../lib/courseDescription'

export default function CourseDescriptionEditor({ value, plainText, onChange }) {
  const editor = useEditor({
    extensions: [
      StarterKit.configure({ heading: { levels: [2, 3] }, code: false, codeBlock: false, horizontalRule: false, link: false }),
      TextAlign.configure({ types: ['heading', 'paragraph'], alignments: ['left', 'center', 'right', 'justify'] }),
      TextStyle, FontSize, Highlight, EditorLineSpacing,
    ],
    content: value ? sanitizeCourseDescription(value) : plainDescriptionToHtml(plainText),
    shouldRerenderOnTransaction: true,
    editorProps: { attributes: { class: courseDescriptionClass + ' min-h-[240px] px-4 py-3 focus:outline-none', 'aria-label': 'Full course description', role: 'textbox', 'aria-multiline': 'true' } },
    onUpdate: ({ editor }) => {
      const plain = editor.getText({ blockSeparator: '\n' })
      onChange(plain.trim() ? sanitizeCourseDescription(editor.getHTML()) : '', plain.trim() ? plain : '')
    },
  })
  if (!editor) return null

  const action = (label, Icon, command, active = false, disabled = false, toggle = true) => (
    <button type="button" title={label} aria-label={label} aria-pressed={toggle ? active : undefined} disabled={disabled}
      onMouseDown={event => event.preventDefault()} onClick={() => command(editor.chain().focus()).run()}
      className={'p-2 rounded-md transition-colors disabled:opacity-30 ' + (active ? 'bg-[#1655c3] text-white' : 'text-gray-600 hover:bg-gray-100')}>
      <Icon size={17} />
    </button>
  )
  const separator = <span className="w-px h-6 bg-gray-200 mx-1" aria-hidden="true" />
  const format = editor.isActive('heading', { level: 2 }) ? 'h2' : editor.isActive('heading', { level: 3 }) ? 'h3' : 'paragraph'

  return <div className="border border-gray-200 rounded-xl overflow-hidden bg-white">
    <div role="group" aria-label="Description formatting" className="flex flex-wrap items-center gap-1 border-b border-gray-200 bg-gray-50 p-2">
      <select aria-label="Paragraph style" value={format} onChange={e => {
        const chain = editor.chain().focus()
        if (e.target.value === 'h2') chain.setHeading({ level: 2 }).run()
        else if (e.target.value === 'h3') chain.setHeading({ level: 3 }).run()
        else chain.setParagraph().run()
      }} className="rounded-md border border-gray-200 bg-white px-2 py-1.5 text-xs">
        <option value="paragraph">Normal text</option><option value="h2">Heading</option><option value="h3">Subheading</option>
      </select>
      <EditorFontSize editor={editor} />
      <select aria-label="Line spacing" title="Line spacing" value={editor.getAttributes('paragraph').lineHeight || editor.getAttributes('heading').lineHeight || '1.5'} onChange={e => editor.chain().focus().setLineHeight(e.target.value).run()} className="rounded-md border border-gray-200 bg-white px-2 py-1.5 text-xs">
        {LINE_SPACING.map(n => <option key={n} value={n}>{n === '1' ? 'Single' : n === '2' ? 'Double' : n + ' ×'}</option>)}
      </select>
      {separator}
      {action('Bold', Bold, c => c.toggleBold(), editor.isActive('bold'))}
      {action('Italic', Italic, c => c.toggleItalic(), editor.isActive('italic'))}
      {action('Underline', Underline, c => c.toggleUnderline(), editor.isActive('underline'))}
      {action('Strikethrough', Strikethrough, c => c.toggleStrike(), editor.isActive('strike'))}
      {action('Highlight', Highlighter, c => c.toggleHighlight(), editor.isActive('highlight'))}
      {separator}
      {action('Bullet list', List, c => c.toggleBulletList(), editor.isActive('bulletList'))}
      {action('Numbered list', ListOrdered, c => c.toggleOrderedList(), editor.isActive('orderedList'))}
      {action('Block quote', Quote, c => c.toggleBlockquote(), editor.isActive('blockquote'))}
      {separator}
      {action('Align left', AlignLeft, c => c.setTextAlign('left'), editor.isActive({ textAlign: 'left' }))}
      {action('Align center', AlignCenter, c => c.setTextAlign('center'), editor.isActive({ textAlign: 'center' }))}
      {action('Align right', AlignRight, c => c.setTextAlign('right'), editor.isActive({ textAlign: 'right' }))}
      {action('Justify', AlignJustify, c => c.setTextAlign('justify'), editor.isActive({ textAlign: 'justify' }))}
      {separator}
      {action('Undo', Undo2, c => c.undo(), false, !editor.can().undo(), false)}
      {action('Redo', Redo2, c => c.redo(), false, !editor.can().redo(), false)}
    </div>
    <div className="max-h-[440px] overflow-y-auto"><EditorContent editor={editor} /></div>
    <p className="border-t border-gray-100 px-3 py-2 text-xs text-gray-500">Select text to format it. Save Changes to publish your formatting on the course page.</p>
  </div>
}
