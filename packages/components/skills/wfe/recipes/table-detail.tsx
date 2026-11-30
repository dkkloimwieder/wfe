import { createSignal, Show } from 'solid-js'
import { Button } from '@wfe/components/fields'
import { DashboardShell } from '@wfe/components/layout'
import { Sheet } from '@wfe/components/sheet'
import { createTable, ReadOnlyTable } from '@wfe/components/table'

const projects = [
  { id: 'north', name: 'North', owner: 'Ada' },
  { id: 'south', name: 'South', owner: 'Lin' },
]
const ids = projects.map(({ id }) => id)

export function TableDetailRecipe() {
  const [selected, setSelected] = createSignal<{
    name: string
    owner: string
  }>()
  const [open, setOpen] = createSignal(false)
  let trigger: HTMLButtonElement | undefined
  const table = createTable({
    source: {
      ids: () => ids,
      get: (id) => projects.find((project) => project.id === id),
    },
    columns: [
      { id: 'name', accessorKey: 'name', header: 'Project' },
      { id: 'owner', accessorKey: 'owner', header: 'Owner' },
    ],
  })

  return (
    <DashboardShell
      title="Project records"
      mainAs="section"
      mainLabel="Project records"
      scroll="content"
    >
      <ReadOnlyTable
        table={table}
        title="Projects"
        fill
        toolbarLayout="wrap"
        controlsEnabled={false}
        refreshEnabled={false}
        footerEnabled={false}
        renderRowActions={(row) => (
          <Show when={row.original} keyed>
            {(record) => (
              <Button
                aria-label={`View ${record.name} details`}
                onClick={(event) => {
                  trigger = event.currentTarget
                  setSelected(record)
                  setOpen(true)
                }}
              >
                Details
              </Button>
            )}
          </Show>
        )}
      />
      <Sheet open={open()} onOpenChange={setOpen}>
        <Sheet.Portal>
          <Sheet.Overlay />
          <Sheet.Content size="wide" restoreFocus={() => trigger}>
            <Sheet.Title>{selected()?.name}</Sheet.Title>
            <Sheet.Description>Owner: {selected()?.owner}</Sheet.Description>
            <Sheet.CloseButton aria-label="Close">Close</Sheet.CloseButton>
          </Sheet.Content>
        </Sheet.Portal>
      </Sheet>
    </DashboardShell>
  )
}
