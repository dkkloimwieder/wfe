import { createSignal, createUniqueId } from 'solid-js'
import { Sheet } from '@wfe/components/sheet'
import { ChunkBoundary, inventoryChunk } from './ChunkBoundary'
import { commandTitle } from './routes'
import type { Command } from './routes'
import type { Inventory, InventoryRow } from '../shared/inventory/store'

export const postingForm = inventoryChunk({
  file: 'PostingSheet.tsx',
  load: () => import('./PostingSheet'),
  exports: ['PostingSheet'],
})

export function PostingDrawer(props: {
  command: Command
  rows: readonly InventoryRow[]
  store: Inventory
  close: () => void
  restoreFocus?: () => HTMLElement | undefined
}) {
  const [selection, setSelection] = createSignal<() => number>(
    () => () => props.rows.length,
    { ownedWrite: true },
  )
  const titleId = `inventory-posting-title-${createUniqueId()}`
  let drawer: HTMLElement | undefined
  let canClose = () => true
  const [editor, setEditor] = createSignal<HTMLElement | undefined>(undefined, {
    ownedWrite: true,
  })

  return (
    <Sheet
      open
      onOpenChange={(open) => {
        if (!open && canClose()) props.close()
      }}
    >
      <Sheet.Portal>
        <Sheet.Overlay />
        <Sheet.Content
          size="wide"
          scroll="body"
          ref={(node) => {
            drawer = node
          }}
          initialFocus={() => editor() ?? drawer}
          focusKey={editor()}
          restoreFocus={props.restoreFocus}
        >
          <Sheet.Title id={titleId}>{commandTitle(props.command)}</Sheet.Title>
          <Sheet.Description>
            {props.command === 'inventory.open'
              ? 'Enter one inventory record per line.'
              : `Selected inventory records: ${selection()()}.`}
          </Sheet.Description>
          <ChunkBoundary
            source={postingForm}
            label="posting form"
            cancel={props.close}
          >
            {({ PostingSheet }) => (
              <PostingSheet
                command={props.command}
                rows={props.rows}
                store={props.store}
                host={{
                  type: 'drawer',
                  titleId,
                  close: props.close,
                  canClose: (guard) => {
                    canClose = guard
                  },
                  selection: (count) => setSelection(() => count),
                  editorRef: setEditor,
                }}
              />
            )}
          </ChunkBoundary>
        </Sheet.Content>
      </Sheet.Portal>
    </Sheet>
  )
}
