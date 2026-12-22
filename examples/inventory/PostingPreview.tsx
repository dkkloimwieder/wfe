import { createMemo, untrack } from 'solid-js'
import { FormSection } from '@wfe/components/form-layout'
import type { NativeColumnDef } from '@wfe/components/table/core'
import { formatDate } from '../shared/issue-workflow/formatDate'
import { FormTable } from '../shared/controls/FormTable'
import {
  postingDestinationField,
  postingHeaderColumns,
} from '../shared/inventory/postingFields'
import type { PostingLineFields } from '../shared/inventory/postingFields'
import { RecordFieldColumns } from './RecordFields'
import { commandTitle } from './routes'
import { StatusBadge } from './Tables'
import { itemLabel, locations } from '../shared/inventory/store'
import type {
  Command,
  PostingDraft,
  PostingLine,
} from '../shared/inventory/store'

const previewPagination = {}

const locationLabel = (id: string) =>
  locations.find(({ value }) => value === id)?.label ?? id

function previewColumns(command: Command, fields: PostingLineFields) {
  const columns = fields.flatMap<NativeColumnDef<PostingLine>>(
    ({ field, label }) =>
      field === 'now'
        ? []
        : [
            {
              id: field,
              header: label,
              accessorFn: (line) => {
                if (field === 'item') return itemLabel(line.item)
                if (field === 'location') return locationLabel(line.location)
                return line[field]
              },
            },
          ],
  )
  if (command === 'inventory.open')
    columns.unshift({
      id: 'id',
      header: 'Inventory number',
      accessorFn: () => 'TO BE GENERATED',
    })
  return columns
}

export function PostingPreview(props: {
  command: Command
  draft: PostingDraft
  lineFields: PostingLineFields
  page: boolean
}) {
  const command = untrack(() => props.command)
  const columns = untrack(() => previewColumns(command, props.lineFields))
  const destination = postingDestinationField(command)
  if (destination) {
    columns.push({
      id: destination.field,
      header: destination.label,
      accessorFn: () =>
        destination.control === 'reference'
          ? locationLabel(props.draft.destination)
          : props.draft.destination,
    })
  }
  const header = createMemo(() => {
    const [left, right] = postingHeaderColumns(command, props.page)
    function detail(
      column: (typeof left | typeof right)[number],
    ): readonly [string, string, 'multiline'?] {
      const { field, label, control } = column
      const value = props.draft[field]
      if (control === 'datetime' && value)
        return [label, formatDate(value, !column.compact)]
      if (control === 'reference') return [label, locationLabel(value)]
      return [label, value, field === 'memo' ? 'multiline' : undefined]
    }
    const first = left.map(detail)
    const second = right.map(detail)
    const type = ['Transaction type', commandTitle(command)] as const
    if (props.page) second.push(type)
    else first.unshift(type)
    return [first, second] as const
  })

  return (
    <>
      <FormSection label="Transaction details" hideLabel={props.page} framed>
        <RecordFieldColumns columns={header()} />
      </FormSection>
      <FormTable
        label="Posting preview"
        hideLabel={props.page}
        rows={props.draft.lines}
        rowId={(line) => line.id}
        columns={columns}
        clientPagination={previewPagination}
        selectable
        columnAlignment={{ quantity: 'right' }}
        renderCell={(cell) =>
          cell.column.id === 'status' ||
          (command === 'Status' && cell.column.id === 'destination') ? (
            <StatusBadge value={String(cell.getValue())} />
          ) : (
            String(cell.getValue() ?? '')
          )
        }
      />
    </>
  )
}
