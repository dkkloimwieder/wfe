import { createMemo, createSignal, onCleanup, Show, untrack } from 'solid-js'
import { EmptyState, InlineAlert } from '@wfe/components/display'
import { Button, Textarea } from '@wfe/components/fields'
import { Resizable } from '@wfe/components/resizable'
import { SelectField } from '@wfe/components/select'
import { useToaster } from '@wfe/components/toast'
import { Tree } from '@wfe/components/tree'
import { csvLine } from '../shared/csv'
import { LoadingArea } from '../shared/loading/LoadingArea'
import { databaseOf, stationOf, type Database } from './data'
import { protectEdits, useNarrow, List, type Col, type PageProps } from './kit'

type Cell = string | number | undefined
const mesExamples = [
  {
    value: 'late',
    label: 'Late work orders',
    sql: "select id, station_id, status, quantity, completed_quantity, due_at\nfrom work_order\nwhere status = 'released' and due_at < now()\norder by due_at\nlimit 200;",
  },
  {
    value: 'scrap',
    label: 'Scrap by station',
    sql: 'select s.name, sum(x.quantity) as scrap, count(*) as records\nfrom scrap x\njoin work_order w on w.id = x.work_order_id\njoin station s on s.id = w.station_id\ngroup by s.name\norder by scrap desc;',
  },
  {
    value: 'cut',
    label: 'All counts',
    sql: 'select * from production_count;',
  },
  {
    value: 'write',
    label: 'Refused write',
    sql: "update work_order\nset status = 'closed'\nwhere id = 4500101;",
  },
  {
    value: 'slow',
    label: 'Time limit',
    sql: 'select pg_sleep(30);',
  },
]

type Column = { name: string; type: string }
type Result = {
  columns: Column[]
  /** The page stands for a server reply. It never reports a total in advance. */
  page: (offset: number) => { rows: Cell[][]; more: boolean }
  ms: number
}
type Outcome =
  | { state: 'idle' }
  | { state: 'running' }
  | { state: 'rows'; result: Result }
  | { state: 'refused'; text: string }

const pageSize = 1000
const unsupported: Outcome = {
  state: 'refused',
  text: 'This demo cannot answer that statement. Choose an example or select * from a listed table.',
}
const quantity = (i: number) => 200 + (i % 5) * 40
function answer(sql: string, db: Database): Outcome {
  const tables = db.schema
  const count = (id: string) => db.tables.find((t) => t.id === id)!.rows
  const station = (i: number) => stationOf(i, count('station'))
  const text = sql.trim().replace(/;$/, '').trim()
  const late = tables.work_order && text === mesExamples[0]!.sql.slice(0, -1)
  const scrap = tables.scrap && text === mesExamples[1]!.sql.slice(0, -1)
  if (/^select\s+pg_sleep\(30\)$/i.test(text))
    return {
      state: 'refused',
      text: 'The statement exceeded the 5 second limit.',
    }
  if (/^update\b/i.test(text))
    return {
      state: 'refused',
      text: 'This demo cannot run updates. The database is read-only.',
    }
  const select =
    /^select\s+\*\s+from\s+(?:public\.)?([a-z_]+)(?:\s+limit\s+(\d+))?$/i.exec(
      text,
    )
  const table = late ? 'work_order' : (select?.[1]?.toLowerCase() ?? '')
  if (!scrap && !Object.hasOwn(tables, table)) return unsupported
  const paged =
    (total: number, row: (index: number) => Cell[]) => (offset: number) => {
      const end = Math.min(offset + pageSize, total)
      return {
        rows: Array.from({ length: Math.max(0, end - offset) }, (_, i) =>
          row(offset + i),
        ),
        more: end < total,
      }
    }
  if (scrap) {
    const groups = Array.from(
      { length: count('station') },
      (_, i): [string, number, number] => ['Station ' + (12 + i), 0, 0],
    )
    const records = count('scrap')
    for (let i = 0; i < records; i++) {
      const group = groups[station(i) - 12]!
      group[1] += quantity(i)
      group[2]++
    }
    groups.sort((a, b) => b[1] - a[1])
    return {
      state: 'rows',
      result: {
        columns: [
          { name: 'name', type: 'text' },
          { name: 'scrap', type: 'bigint' },
          { name: 'records', type: 'bigint' },
        ],
        ms: 148,
        page: paged(groups.length, (i) => groups[i]!),
      },
    }
  }
  const columns = tables[table]!.filter(
    (c) => !late || c !== 'version integer',
  ).map((column): Column => {
    const [name = '', type = ''] = column.split(' ')
    return { name, type }
  })
  const now = Date.now()
  const total = count(table)
  const limit = late ? 200 : Number(select?.[2] ?? Infinity)
  const cell = (column: string, i: number): Cell => {
    if (column === 'id') return table === 'station' ? 12 + i : 4500100 + i
    if (column === 'work_order_id') return 4500100 + i
    if (column === 'ended_at' && i % 9 === 0) return undefined
    if (column.endsWith('_at'))
      return new Date(now - (i * 37 + 90) * 60_000).toISOString()
    if (column === 'status') return 'released'
    if (column === 'name')
      return table === 'station' ? 'Station ' + (12 + i) : table + ' ' + (i + 1)
    if (column === 'line') return 'Line ' + ((i % 3) + 1)
    if (column === 'active') return i % 7 ? 'true' : 'false'
    if (column.endsWith('_id')) return station(i)
    if (column === 'completed_quantity') return (i * 13) % 200
    if (column === 'quantity') return quantity(i)
    return i
  }
  return {
    state: 'rows',
    result: {
      columns,
      ms: 21,
      page: paged(Math.min(limit, total), (i) =>
        columns.map((column) => cell(column.name, late ? total - 1 - i : i)),
      ),
    },
  }
}

const numeric = /^(smallint|integer|bigint|numeric|real|double precision)\b/

/** One page of rows at a time. Next requests a page that was not read before. */
function SqlResult(props: {
  result: Result
  file: string
  exporting: (busy: boolean) => void
}) {
  const { columns, page, ms } = untrack(() => props.result)
  const toaster = useToaster()
  const [current, setCurrent] = createSignal(0)
  const reply = createMemo(() => page(current() * pageSize))
  const rows = createMemo(() =>
    reply().rows.map((cells, index) => ({
      id: String(current() * pageSize + index),
      cells,
    })),
  )
  const more = () => reply().more
  const range = () => {
    const start = current() * pageSize
    const span =
      (start + 1).toLocaleString('en-US') +
      ' to ' +
      (start + rows().length).toLocaleString('en-US')
    if (!rows().length) return 'No rows'
    return 'Rows ' + span + (more() ? '' : ', end of result')
  }
  const [exported, setExported] = createSignal<number>()
  let download: ReturnType<typeof setTimeout> | undefined
  let previousUrl: string | undefined
  onCleanup(() => {
    clearTimeout(download)
    if (previousUrl) URL.revokeObjectURL(previousUrl)
  })
  // Two result columns can have one name, so the position identifies a column.
  type Row = { id: string; cells: Cell[] }
  const shown = columns.map(({ name, type }, index): Col<Row> => ({
    id: 'c' + index,
    label: name,
    value: (row) => row.cells[index],
    kind: numeric.test(type)
      ? 'number'
      : type.startsWith('timestamp')
        ? 'date'
        : 'text',
    width: type.startsWith('timestamp') ? '14rem' : '12rem',
    render: type.startsWith('timestamp')
      ? undefined
      : (row) =>
          row.cells[index] === undefined ? (
            <em>null</em>
          ) : (
            String(row.cells[index])
          ),
  }))
  // The export reads the result from its start, not the rows on the screen.
  const exportAll = () => {
    const parts = [csvLine(columns.map((column) => column.name))]
    let offset = 0
    const step = () => {
      const part = page(offset)
      parts.push(...part.rows.map(csvLine))
      offset += part.rows.length
      setExported(offset)
      if (part.more) {
        download = setTimeout(step, 40)
        return
      }
      const url = URL.createObjectURL(
        new Blob(parts, { type: 'text/csv;charset=utf-8' }),
      )
      const link = document.createElement('a')
      link.href = url
      link.download = props.file
      link.click()
      if (previousUrl) URL.revokeObjectURL(previousUrl)
      previousUrl = url
      props.exporting(false)
      setExported(undefined)
      toaster.show({
        title: 'Export complete',
        description: offset.toLocaleString('en-US') + ' rows',
        tone: 'success',
      })
    }
    props.exporting(true)
    setExported(0)
    download = setTimeout(step, 40)
  }
  return (
    <div class="console-table">
      <List
        title="Result"
        viewId={'sql-' + columns.map((column) => column.name).join('-')}
        rows={rows()}
        columns={shown}
        empty="The statement returned no rows."
        toolbar={
          <>
            <span role="status">
              {range()} · {ms} ms
            </span>
            <Button disabled={exported() !== undefined} onClick={exportAll}>
              {exported() === undefined
                ? 'Export all to CSV'
                : 'Exporting ' + exported()!.toLocaleString('en-US') + ' rows'}
            </Button>
          </>
        }
        pagination={{
          get hasPrevious() {
            return current() > 0
          },
          get hasNext() {
            return more()
          },
          get status() {
            return 'Page ' + (current() + 1)
          },
          onPrevious: () => setCurrent((n) => n - 1),
          onNext: () => setCurrent((n) => n + 1),
        }}
      />
    </div>
  )
}

export function SqlPage(props: PageProps) {
  const db = untrack(() => databaseOf(props.route))
  const tables = db.schema
  const nodes = [
    {
      id: 'public',
      label: 'public',
      children: Object.entries(tables).map(([table, columns]) => ({
        id: table,
        label: table,
        children: columns.map((column) => ({
          id: table + '.' + column,
          label: column,
        })),
      })),
    },
  ]
  const examples = tables.work_order
    ? mesExamples
    : [
        ...Object.keys(tables).map((value) => ({
          value,
          label: value,
          sql: 'select * from ' + value + ' limit 100;',
        })),
        mesExamples[4]!,
      ]
  const [exporting, setExporting] = createSignal(false)
  const narrow = useNarrow()
  const scope = props.route.env + ' / ' + props.route.project
  const [example, setExample] = createSignal(examples[0]!.value)
  const [sql, setSql] = createSignal(examples[0]!.sql)
  const [outcome, setOutcome] = createSignal<Outcome>({ state: 'idle' })
  const [selected, setSelected] = createSignal<readonly string[]>([])
  const [expanded, setExpanded] = createSignal<readonly string[]>([
    'public',
    Object.keys(tables)[0]!,
  ])
  let timer: ReturnType<typeof setTimeout> | undefined
  onCleanup(() => {
    clearTimeout(timer)
  })
  const [baseline, setBaseline] = createSignal(examples[0]!.sql)
  protectEdits(() => sql() !== baseline() || exporting())
  function replace(text: string) {
    if (
      sql() !== baseline() &&
      !window.confirm('Discard the edited statement?')
    )
      return false
    setSql(text)
    setBaseline(text)
    return true
  }
  const run = () => {
    if (running() || exporting()) return
    setOutcome({ state: 'running' })
    const text = sql()
    timer = setTimeout(
      () => {
        try {
          setOutcome(answer(text, db))
        } catch {
          setOutcome(unsupported)
        }
      },
      /pg_sleep/i.test(text) ? 5000 : 450,
    )
  }
  const stop = () => {
    clearTimeout(timer)
    setOutcome({ state: 'refused', text: 'You stopped the statement.' })
  }
  const running = () => outcome().state === 'running'
  const result = () => {
    const current = outcome()
    return current.state === 'rows' ? current.result : undefined
  }
  const refusal = () => {
    const current = outcome()
    return current.state === 'refused' ? current.text : undefined
  }
  return (
    <Resizable
      class="console-sql"
      primaryLabel="Schema"
      defaultCollapsed={narrow()}
      secondaryLabel="Statement and result"
      defaultSize={20}
      primary={
        <div class="console-sql-schema">
          <Tree
            label="Schema"
            nodes={nodes}
            toggleGlyph="chevron"
            selected={selected()}
            expanded={expanded()}
            onExpandedChange={setExpanded}
            onSelectionChange={(ids) => {
              setSelected(ids)
              const table = ids[0]
              if (table && Object.hasOwn(tables, table))
                replace('select *\nfrom ' + table + '\nlimit 100;')
            }}
          />
        </div>
      }
    >
      <Resizable
        class="console-sql"
        orientation="vertical"
        primaryLabel="Statement"
        secondaryLabel="Result"
        defaultSize={narrow() ? 48 : 36}
        primary={
          <div class="console-sql-editor">
            <div class="console-filters">
              <Button
                variant="filled"
                disabled={running() || exporting()}
                onClick={run}
              >
                Run
              </Button>
              <Button disabled={!running()} onClick={stop}>
                Stop
              </Button>
              <SelectField
                label="Example"
                choices={examples}
                value={example()}
                onValueChange={(value) => {
                  if (replace(examples.find((e) => e.value === value)!.sql))
                    setExample(value)
                }}
              />
              <span class="console-note">
                {scope} · read-only · 5 seconds · pages of 1,000 rows
              </span>
            </div>
            <Textarea
              aria-label="SQL statement"
              frameClass="console-editor"
              spellcheck={false}
              value={sql()}
              onValueChange={setSql}
              onKeyDown={(event: KeyboardEvent) => {
                if (event.key === 'Enter' && (event.ctrlKey || event.metaKey)) {
                  event.preventDefault()
                  run()
                }
              }}
            />
          </div>
        }
      >
        <div class="console-sql-result">
          <Show when={outcome().state === 'idle'}>
            <EmptyState>Press Ctrl+Enter or select Run.</EmptyState>
          </Show>
          <Show when={running()}>
            <LoadingArea label="Running" />
          </Show>
          <Show when={refusal()}>
            {(text) => (
              <div class="console-strip">
                <InlineAlert tone="error" announce="assertive">
                  {text()}
                </InlineAlert>
              </div>
            )}
          </Show>
          <Show when={result()} keyed>
            {(current) => (
              <SqlResult
                result={current}
                exporting={setExporting}
                file={
                  props.route.env + '-' + props.route.project + '-result.csv'
                }
              />
            )}
          </Show>
        </div>
      </Resizable>
    </Resizable>
  )
}
