import { createTableCore, DisplayTable } from '@wfe/components/table/core'

const stock = new Map([
  ['a4', { item: 'A4 paper', quantity: 12 }],
  ['markers', { item: 'Markers', quantity: 8 }],
  ['folders', { item: 'Folders', quantity: 24 }],
])

export function DisplayTableExample() {
  const table = createTableCore({
    source: { ids: () => [...stock.keys()], get: (id) => stock.get(id) },
    columns: [
      { id: 'item', accessorKey: 'item', header: 'Item' },
      {
        id: 'quantity',
        accessorKey: 'quantity',
        header: 'Quantity',
        size: 120,
      },
    ],
  })
  return (
    <DisplayTable
      table={table}
      caption="Office supplies"
      columnAlignment={{ quantity: 'right' }}
    />
  )
}
