import {
  Show,
  createMemo,
  createRenderEffect,
  createSignal,
  latest,
  onCleanup,
  untrack,
} from 'solid-js'
import {
  Button,
  Icon,
  IconButton,
  ToggleGroup,
  createUndoStack,
  uiDensity,
} from '@wfe/components'
import { iconRedo2, iconSparkles, iconUndo2 } from '@wfe/components/icons'
import { nativeEvents } from '@wfe/components/events'
import {
  createRangeEdits,
  createTable,
  createTableSelection,
  Table,
  TablePagination,
  TableRow,
  TableWorkspace,
  tableMessages,
  type NativeColumn,
  type TableRangeEditRequest,
} from '@wfe/components/table'
import {
  createTableClientPagination,
  defaultTablePageSizes,
} from '@wfe/components/table/client-pagination'
import { VirtualRows, createTableVirtualizer } from '@wfe/components/virtual'

type Feedback = {
  rowNumber: number
  customer: string
  feedback: string
  feeling: string
  nextStep: string
}
const fields = ['customer', 'feedback', 'feeling', 'nextStep'] as const
const feedback = [
  [
    'Acme',
    'Checkout keeps timing out on my phone.',
    'Frustrated',
    'Investigate mobile checkout',
  ],
  [
    'Globex',
    "Love the new dashboard, it's so much faster.",
    'Happy',
    'Request a testimonial',
  ],
  [
    'Initech',
    "We can't roll this out until you support SSO.",
    'Blocked',
    'Share the SSO roadmap',
  ],
  [
    'Umbrella',
    'The pricing page is confusing for teams.',
    'Confused',
    'Clarify team pricing',
  ],
  [
    'Hooli',
    'Exports are great, but the dates in the CSV are wrong.',
    'Mixed',
    'Standardize export dates',
  ],
  [
    'Stark',
    'Support answered in minutes. Thank you!',
    'Happy',
    'Share with support',
  ],
] as const

const rowCount = 5000
const customers = [
  'Acme',
  'Globex',
  'Initech',
  'Umbrella',
  'Hooli',
  'Stark',
  'Wayne',
  'Tyrell',
  'Soylent',
  'Cyberdyne',
  'Wonka',
  'Gringotts',
] as const

// The first rows keep the plain names. Later rows add a branch number.
function customerName(index: number) {
  const name = customers[index % customers.length]!
  const branch = Math.floor(index / customers.length)
  return branch === 0 ? name : `${name} ${branch + 1}`
}

const ids = Array.from({ length: rowCount }, (_, index) => String(index + 1))
const initial = new Map(
  ids.map((id, index): [string, Feedback] => [
    id,
    {
      rowNumber: index + 2,
      customer: customerName(index),
      feedback: feedback[index % feedback.length]![1],
      feeling: '',
      nextStep: '',
    },
  ]),
)
const answers = new Map(
  ids.map((id, index) => {
    const item = feedback[index % feedback.length]!
    return [id, { feeling: item[2], nextStep: item[3] }]
  }),
)

export function SpreadsheetExample() {
  const [records, setRecords] =
    createSignal<ReadonlyMap<string, Feedback>>(initial)
  const [message, setMessage] = createSignal('')
  const [view, setView] = createSignal('pages')
  const scrolling = () => view() === 'scroll'
  const table = createTable({
    source: { ids: () => ids, get: (id) => records().get(id) },
    columns: [
      { id: 'rowNumber', accessorKey: 'rowNumber', header: '1' },
      { id: 'customer', accessorKey: 'customer', header: 'Customer' },
      { id: 'feedback', accessorKey: 'feedback', header: 'Feedback' },
      { id: 'feeling', accessorKey: 'feeling', header: 'Feeling' },
      { id: 'nextStep', accessorKey: 'nextStep', header: 'Next step' },
    ],
  })
  const page = createTableClientPagination(
    table,
    () => ({ pageSizes: defaultTablePageSizes }),
    () => false,
    { pageStatus: tableMessages.pageStatus },
  )
  const rowIds = () =>
    scrolling() ? table.getRowIds() : (page.rows() ?? table.getRowIds())
  let element: HTMLTableElement | undefined
  let scroll: HTMLDivElement | undefined
  let virtualizer: ReturnType<typeof createTableVirtualizer<string>> | undefined
  const selection = createTableSelection({
    rows: rowIds,
    columns: () => fields,
    getText: ({ row, column }) =>
      records().get(row)?.[column as (typeof fields)[number]] ?? '',
    onReveal: ({ row }) => virtualizer?.scrollToKey(row),
  })
  const history = createUndoStack<ReadonlyMap<string, Feedback>>({
    apply(next, previous, direction) {
      if (latest(records) !== previous) return false
      setRecords(next)
      setMessage(direction === 'undo' ? 'Change undone.' : 'Change redone.')
      return true
    },
  })
  function accept(request: TableRangeEditRequest) {
    const before = latest(records)
    const after = new Map(before)
    let changed = 0
    for (const { row, column, value } of request.changes) {
      const current = after.get(row)
      const field = fields.find((field) => field === column)
      if (!current || !field || current[field] === value) continue
      after.set(row, { ...current, [field]: value })
      changed++
    }
    if (!changed) {
      setMessage('No cells changed.')
      return
    }
    setRecords(after)
    history.record(before, after)
    setMessage(`${changed} ${changed === 1 ? 'cell' : 'cells'} updated.`)
  }
  const edits = createRangeEdits({ selection, onChange: accept })
  const filled = createMemo(() => {
    let count = 0
    const values = records()
    for (const id of answers.keys()) {
      const record = values.get(id)
      if (record?.feeling) count++
      if (record?.nextStep) count++
    }
    return count
  })
  createRenderEffect(rowIds, () => {
    if (scroll) scroll.scrollTop = 0
  })
  const density = uiDensity()
  let rowHeight: number = density.rowHeight
  // The range table can have taller rows than the standard density tokens.
  function readRowHeight() {
    return (
      element?.querySelector('tr[data-row]')?.getBoundingClientRect().height ||
      rowHeight
    )
  }
  const columnAlignment = { rowNumber: 'center' } as const
  function formatValue(value: unknown, column: NativeColumn<Feedback>) {
    if (column.id === 'rowNumber' && typeof value === 'number')
      return <span class="ui-system-label">{value}</span>
    return undefined
  }
  function VirtualBody() {
    const window = createTableVirtualizer({
      mode: 'fixed',
      get count() {
        return table.getRowIds().length
      },
      get getItemKey() {
        const ids = table.getRowIds()
        return (index: number) => ids[index]!
      },
      getIndexForKey: (key) => untrack(() => table.getRowIds().indexOf(key)),
      getScrollElement: () => scroll ?? null,
      get rowHeight() {
        return readRowHeight()
      },
      get scrollMargin() {
        return (
          element?.tHead?.getBoundingClientRect().height ?? density.headerHeight
        )
      },
      observeElements: () => (element?.tHead ? [element.tHead] : []),
    })
    virtualizer = window
    onCleanup(() => {
      virtualizer = undefined
    })
    return (
      <VirtualRows
        window={window}
        layout="table"
        columns={() => table.getVisibleColumns().length}
        renderRow={(id) => (
          <TableRow
            table={table}
            id={id}
            columnAlignment={columnAlignment}
            formatValue={formatValue}
          />
        )}
      />
    )
  }
  const renderBody = () => <VirtualBody />
  function run() {
    const changed = edits.fill(({ row, column }) => {
      const answer = answers.get(row)
      return column === 'feeling' || column === 'nextStep'
        ? answer?.[column]
        : undefined
    })
    if (!changed)
      setMessage(
        'Select cells under Feeling or Next step in the feedback rows.',
      )
    element?.focus({ preventScroll: true })
  }

  return (
    <section
      class="gallery-example-fill ui-stack"
      aria-label="Spreadsheet example"
      ref={nativeEvents({ keydown: history.onKeyDown })}
    >
      <header class="ui-action-bar">
        <h1 class="ui-action-bar-text ui-metric">Spreadsheet</h1>
        <ToggleGroup
          aria-label="Row navigation"
          items={[
            { value: 'pages', label: 'Pages' },
            { value: 'scroll', label: 'Scroll' },
          ]}
          value={view()}
          allowEmpty={false}
          onValueChange={(next) => {
            if (!next) return
            rowHeight = readRowHeight()
            setView(next)
          }}
        />
        <output aria-live="polite">
          <span class="ui-metric">
            {filled()}/{answers.size * 2}
          </span>{' '}
          <span class="ui-system-label">cells filled</span>
        </output>
      </header>
      <TableWorkspace
        fill
        layout="form"
        label="Customer feedback"
        controlsEnabled={false}
        controls={undefined}
        controlsHeader={
          <div
            class="ui-action-bar table-selection-actions"
            data-framed=""
            style={{ width: '100%' }}
          >
            <Icon glyph={iconSparkles} aria-hidden="true" />
            <span class="ui-action-bar-text">
              Fill this in from the feedback
            </span>
            <Button
              tone="primary"
              variant="filled"
              onClick={run}
              disabled={!selection.range}
            >
              Run
            </Button>
          </div>
        }
        footerActions={
          <div
            class="ui-action-bar table-selection-actions"
            style={{ flex: 1 }}
          >
            <IconButton
              aria-label="Undo"
              title="Undo"
              disabled={!history.canUndo()}
              onClick={history.undo}
            >
              <Icon glyph={iconUndo2} />
            </IconButton>
            <IconButton
              aria-label="Redo"
              title="Redo"
              disabled={!history.canRedo()}
              onClick={history.redo}
            >
              <Icon glyph={iconRedo2} />
            </IconButton>
            <Button
              disabled={!selection.range}
              onClick={() => {
                edits.clear()
                element?.focus({ preventScroll: true })
              }}
            >
              Clear
            </Button>
            <output
              class="ui-action-bar-text ui-system-label"
              aria-live="polite"
            >
              {message() ||
                'Select cells under Feeling or Next step, then press Run'}
              {selection.range &&
                ` · ${selection.rowCount} × ${selection.columnCount} selected`}
            </output>
          </div>
        }
      >
        <div
          class="table-scroll"
          role="region"
          aria-label="Feedback cells"
          ref={(node) => {
            scroll = node
          }}
        >
          <Table
            table={table}
            rangeEdits={edits}
            rowIds={rowIds()}
            renderBody={scrolling() ? renderBody : undefined}
            accessibleLabel="Customer feedback spreadsheet"
            header={(column) => (
              <span class="column-title">
                {typeof column.columnDef?.header === 'string'
                  ? column.columnDef.header
                  : column.id}
              </span>
            )}
            minWidth="34rem"
            columnWidths={{
              rowNumber: '5%',
              customer: '13.5%',
              feedback: '39%',
              feeling: '15.5%',
              nextStep: '27%',
            }}
            columnAlignment={columnAlignment}
            formatValue={formatValue}
            cellWrap="ellipsis"
            elementRef={(node) => {
              element = node
            }}
          />
        </div>
      </TableWorkspace>
      <footer class="ui-action-bar">
        <p class="ui-action-bar-text ui-help">
          Drag or Shift+arrow to select cells. Enter or type to edit, Escape to
          cancel. Copy, cut and paste with your usual shortcuts. Delete clears
          the range. Undo reverses a whole change.
        </p>
        <Show when={!scrolling()}>
          <TablePagination {...page.pagination} />
        </Show>
      </footer>
    </section>
  )
}
