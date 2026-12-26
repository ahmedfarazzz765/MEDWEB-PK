import { Extension } from '@tiptap/core'

export const LINE_SPACING = ['1', '1.15', '1.5', '2', '2.5', '3']

export const EditorLineSpacing = Extension.create({
  name: 'lineHeight',
  addGlobalAttributes() {
    return [{
      types: ['paragraph', 'heading', 'listItem'],
      attributes: {
        lineHeight: {
          default: null,
          parseHTML: el => el.style.lineHeight || null,
          renderHTML: attrs => attrs.lineHeight ? { style: 'line-height: ' + attrs.lineHeight } : {},
        },
      },
    }]
  },
  addCommands() {
    return {
      setLineHeight: lineHeight => ({ commands }) => {
        if (!LINE_SPACING.includes(lineHeight)) return false
        for (const type of ['paragraph','heading','listItem']) commands.updateAttributes(type, { lineHeight })
        return true
      },
    }
  },
})
