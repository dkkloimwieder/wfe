import { richAttribute } from './rich-attributes'
import type { Node as PMNode } from 'prosemirror-model'
import { Decoration } from 'prosemirror-view'
import { schema } from './rich-model'

type TaskSlot = {
  host: HTMLElement
  position: number
  checked: boolean
  label: string
}

export type TaskLayout = ReadonlyMap<string, TaskSlot>

export function layoutTasks(
  document: Document,
  doc: PMNode,
  prior?: TaskLayout,
): TaskLayout {
  const tasks = new Map<string, TaskSlot>()
  function visit(parent: PMNode, start: number, key: string) {
    parent.forEach((node, offset, index) => {
      const at = start + offset
      const path =
        key +
        '/' +
        (parent === doc ? (richAttribute(node, 'sourceKey') ?? index) : index)
      const checked =
        node.type === schema.nodes.list_item
          ? richAttribute(node, 'checked')
          : null
      if (typeof checked === 'boolean') {
        tasks.set(path, {
          host: prior?.get(path)?.host ?? document.createElement('span'),
          position: at,
          checked,
          label: node.firstChild?.textContent.trim() ?? '',
        })
      }
      if (!node.isTextblock && !node.isLeaf) visit(node, at + 1, path)
    })
  }
  visit(doc, 0, '')
  return tasks
}

export function taskWidgets(tasks: TaskLayout) {
  return Array.from(tasks, ([key, { host, position }]) =>
    Decoration.widget(position + 1, host, {
      key: 'task' + key,
      side: -1,
      stopEvent: () => true,
      ignoreSelection: true,
    }),
  )
}
