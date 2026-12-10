import { createSignal } from 'solid-js'
import { Sheet } from '@wfe/components/sheet'
import { ChunkBoundary, inventoryChunk } from './ChunkBoundary'
import { commandTitle } from './routes'
import type { Command } from './routes'
import type { Inventory, InventoryRow } from './store'

const posting = inventoryChunk(
  'PostingSheet.tsx',
  () => import('./PostingSheet'),
)

export function PostingDrawer(props: {
  command: Command
  rows: readonly InventoryRow[]
  store: Inventory
  close: () => void
  restoreFocus?: () => HTMLElement | undefined
}) {
  const [selectedCount, setSelectedCount] = createSignal(
    () => props.rows.length,
  )
  let drawer: HTMLElement | undefined
  let canClose = () => true
  const editorControl = () =>
    drawer?.querySelector<HTMLElement>('[data-slot="select-trigger"]') ??
    undefined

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
          class="inventory-posting-sheet"
          ref={(node) => {
            drawer = node
          }}
          initialFocus={() => editorControl() ?? drawer}
          restoreFocus={props.restoreFocus}
        >
          <Sheet.Title>{commandTitle(props.command)}</Sheet.Title>
          <Sheet.Description>
            {props.command === 'inventory.open'
              ? 'Enter one inventory record per line.'
              : `Selected inventory records: ${selectedCount()}.`}
          </Sheet.Description>
          <ChunkBoundary
            source={posting}
            label="posting form"
            cancel={props.close}
          >
            {({ PostingSheet }) => (
              <PostingSheet
                command={props.command}
                rows={props.rows}
                store={props.store}
                close={props.close}
                canClose={(guard) => {
                  canClose = guard
                }}
                setSelectedCount={setSelectedCount}
                focusEditor={() => {
                  if (
                    drawer &&
                    (!drawer.contains(document.activeElement) ||
                      document.activeElement === drawer)
                  ) {
                    editorControl()?.focus({ preventScroll: true })
                  }
                }}
              />
            )}
          </ChunkBoundary>
        </Sheet.Content>
      </Sheet.Portal>
    </Sheet>
  )
}
