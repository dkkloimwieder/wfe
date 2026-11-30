import type { Extension, Handle } from 'mdast-util-from-markdown'

const exitCheck: Handle = function (token) {
  const item = this.stack.at(-2)
  if (item?.type !== 'listItem')
    throw new Error('Expected a GFM task list item')
  item.checked = token.type === 'taskListCheckValueChecked'
  item.data = { ...item.data, marker: token.start.offset }
}

const exitParagraph: Handle = function (token) {
  const item = this.stack.at(-2)
  const paragraph = this.stack.at(-1)
  if (
    item?.type === 'listItem' &&
    typeof item.checked === 'boolean' &&
    paragraph?.type === 'paragraph' &&
    item.children.find((child) => child.type === 'paragraph') === paragraph
  ) {
    const first = paragraph.children[0]
    if (first?.type === 'text') {
      // The tokenizer leaves the separator after the task marker in the first text node.
      first.value = first.value.slice(1)
      const start = first.position?.start
      if (first.value.length === 0) paragraph.children.shift()
      else if (paragraph.position && start?.offset !== undefined) {
        start.column++
        start.offset++
        paragraph.position.start = { ...start }
      }
    }
  }
  this.exit(token)
}

export const taskListFromMarkdown: Extension = {
  exit: {
    taskListCheckValueChecked: exitCheck,
    taskListCheckValueUnchecked: exitCheck,
    paragraph: exitParagraph,
  },
}
