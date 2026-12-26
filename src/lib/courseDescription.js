import DOMPurify from 'dompurify'

const validSize = size => /^\d+(?:\.\d+)?px$/.test(size) && parseFloat(size) >= 2 && parseFloat(size) <= 120
const LINE_SPACING = ['1', '1.15', '1.5', '2', '2.5', '3']
const ALIGNMENTS = ['left', 'center', 'right', 'justify']
const escapeText = text => text.replace(/[&<>"']/g, char => ({
  '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;',
})[char])

// Existing descriptions are plain text, not trusted markup. Preserve every
// line (including blank lines) when opening them in the rich editor.
export function plainDescriptionToHtml(text = '') {
  if (!text) return ''
  return String(text).split(/\r\n|\r|\n/).map(line => '<p>' + (escapeText(line) || '<br>') + '</p>').join('')
}

// Allow only formatting supported by the course editor. Strip executable
// markup, links, embedded media and arbitrary CSS even if data was modified
// outside the admin UI. Keep the plain description independently for SEO.
export function sanitizeCourseDescription(html, purifier = DOMPurify) {
  if (!html) return ''
  const fragment = purifier.sanitize(String(html), {
    ALLOWED_TAGS: ['p', 'br', 'h2', 'h3', 'strong', 'b', 'em', 'i', 'u', 's', 'strike', 'ul', 'ol', 'li', 'blockquote', 'span', 'mark'],
    ALLOWED_ATTR: ['style', 'start'],
    ALLOW_DATA_ATTR: false,
    ALLOW_ARIA_ATTR: false,
    RETURN_DOM_FRAGMENT: true,
  })
  for (const el of fragment.querySelectorAll('[style]')) {
    const align = el.style.textAlign
    const size = el.style.fontSize
    const spacing = el.style.lineHeight
    el.removeAttribute('style')
    if (['P', 'H2', 'H3'].includes(el.tagName) && ALIGNMENTS.includes(align)) el.style.textAlign = align
    if (el.tagName === 'SPAN' && validSize(size)) el.style.fontSize = size
    if (['P', 'H2', 'H3', 'LI'].includes(el.tagName) && LINE_SPACING.includes(spacing)) el.style.lineHeight = spacing
  }
  const container = fragment.ownerDocument.createElement('div')
  container.append(fragment)
  return container.innerHTML
}

// Tailwind preflight resets browser list and heading styles. Use identical
// formatting styles in the editing surface and the published description.
export const courseDescriptionClass = 'text-gray-700 text-[15px] leading-relaxed break-words [&_p]:my-2 [&_h2]:text-2xl [&_h2]:font-bold [&_h2]:text-[#0A1B3D] [&_h2]:mt-5 [&_h2]:mb-2 [&_h3]:text-lg [&_h3]:font-semibold [&_h3]:text-[#0A1B3D] [&_h3]:mt-4 [&_h3]:mb-2 [&_ul]:list-disc [&_ol]:list-decimal [&_ul]:pl-6 [&_ol]:pl-6 [&_li]:my-1 [&_li_p]:my-0 [&_blockquote]:border-l-4 [&_blockquote]:border-[#64AC37] [&_blockquote]:pl-4 [&_blockquote]:italic [&_mark]:bg-yellow-200 [&_strong]:font-bold [&_u]:underline [&_s]:line-through [&_p:empty]:min-h-[1.5em]'
