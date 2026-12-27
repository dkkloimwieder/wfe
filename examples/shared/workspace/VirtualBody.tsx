import { For, Show, untrack } from 'solid-js'
import type { JSX } from '@solidjs/web'
import { uiDensity } from '@wfe/components'
import { VirtualRows, createTableVirtualizer } from '@wfe/components/virtual'

const drawAll = 100

function VisibleRows(props: {
  ids: readonly string[]
  columns: number
  table: () => HTMLTableElement | undefined
  row: (id: string) => JSX.Element
}) {
  const density = uiDensity()
  function rowOf(id: string) {
    const row = props
      .table()
      ?.querySelector(`:scope > tbody > tr[data-row="${CSS.escape(id)}"]`)
    return row?.parentElement ?? undefined
  }
  const window = createTableVirtualizer({
    mode: 'measured',
    anchorAtStart: false,
    get keys() {
      return props.ids
    },
    estimateSize: () => density.rowHeight,
    getScrollElement: () =>
      props.table()?.closest<HTMLElement>('.table-scroll') ?? null,
    get scrollMargin() {
      return props.table()?.tHead?.offsetHeight ?? density.headerHeight
    },
    observeElements: () => {
      const head = props.table()?.tHead
      return head ? [head] : []
    },
    overscan: 20,
  })
  return (
    <VirtualRows
      window={window}
      layout="table"
      columns={() => props.columns}
      renderRow={(id) => {
        window.observeRow(() => rowOf(id), id)
        return props.row(id)
      }}
    />
  )
}

/** Draw only the rows near the visible part of a large page. */
export function VirtualBody(props: {
  ids: readonly string[]
  /** Keep the rendering mode stable as rows in a tree expand and collapse. */
  sourceCount?: number
  columns: number
  table: () => HTMLTableElement | undefined
  row: (id: string) => JSX.Element
}) {
  const row = untrack(() => props.row)
  return (
    <Show
      when={(props.sourceCount ?? props.ids.length) > drawAll}
      fallback={<For each={props.ids}>{row}</For>}
    >
      <VisibleRows {...props} />
    </Show>
  )
}
