import type { Extension, Handle } from 'mdast-util-from-markdown'

declare module 'mdast-util-from-markdown' {
  interface CompileData {
    inTable?: boolean
  }
}

const enterTable: Handle = function (token) {
  if (!token._align) throw new Error('Expected alignment on a GFM table')
  this.enter(
    {
      type: 'table',
      align: token._align.map((alignment) =>
        alignment === 'none' ? null : alignment,
      ),
      children: [],
      position: undefined,
    },
    token,
  )
  this.data.inTable = true
}

const exitTable: Handle = function (token) {
  this.exit(token)
  this.data.inTable = undefined
}

const enterRow: Handle = function (token) {
  this.enter({ type: 'tableRow', children: [], position: undefined }, token)
}

const enterCell: Handle = function (token) {
  this.enter({ type: 'tableCell', children: [], position: undefined }, token)
}

const exit: Handle = function (token) {
  this.exit(token)
}

const exitCodeText: Handle = function (token) {
  const value = this.resume()
  const node = this.stack.at(-1)
  if (node?.type !== 'inlineCode')
    throw new Error('Expected an inline code node')
  // A pipe can be escaped inside table code. A backslash cannot escape another backslash there.
  node.value = this.data.inTable
    ? value.replace(/\\([\\|])/g, (pair, character: string) =>
        character === '|' ? character : pair,
      )
    : value
  this.exit(token)
}

export const tableFromMarkdown: Extension = {
  enter: {
    table: enterTable,
    tableData: enterCell,
    tableHeader: enterCell,
    tableRow: enterRow,
  },
  exit: {
    codeText: exitCodeText,
    table: exitTable,
    tableData: exit,
    tableHeader: exit,
    tableRow: exit,
  },
}
