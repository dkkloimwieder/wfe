import { createTable, ReadOnlyTable } from '@wfe/components/table'

export function TreeTableExample() {
  const rows = [
    { id: 'office', name: 'Office', children: ['desk', 'chair'] },
    { id: 'desk', name: 'Desk', children: ['drawer'] },
    { id: 'drawer', name: 'Drawer' },
    { id: 'chair', name: 'Chair' },
    { id: 'studio', name: 'Studio' },
  ]
  const table = createTable({
    source: {
      ids: () => rows.map((row) => row.id),
      get: (id) => rows.find((row) => row.id === id),
    },
    getSubRowIds: (row) => row.children,
    initialState: { expanded: { office: true } },
    columns: [
      {
        id: 'name',
        header: 'Name',
        accessorKey: 'name',
        sortFn: (a, b) => String(a).localeCompare(String(b)),
        filterFn: (value, filter) =>
          String(value).toLowerCase().includes(String(filter).toLowerCase()),
      },
      { id: 'id', header: 'ID', accessorKey: 'id' },
    ],
  })
  return (
    <ReadOnlyTable
      title="Tree rows"
      table={table}
      clientPagination={{ pageSizes: [5, 10] }}
    />
  )
}
