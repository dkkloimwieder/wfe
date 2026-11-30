import { createTable, ReadOnlyTable } from '@wfe/components/table'

const projects = [
  { id: 'north', name: 'North', owner: 'Ada' },
  { id: 'south', name: 'South', owner: 'Lin' },
]
const ids = projects.map(({ id }) => id)

export default function ProjectTable() {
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
    <ReadOnlyTable
      table={table}
      title="Projects"
      controlsEnabled={false}
      refreshEnabled={false}
    />
  )
}
